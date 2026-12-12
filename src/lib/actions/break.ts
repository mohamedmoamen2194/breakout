"use server";

import { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth/current-user";
import {
  getActiveSession,
  getEffectiveBreakConfig,
  getTodaySnapshot,
  minutesBetween,
} from "@/lib/break-service";

export type BreakActionState = { error: string | null };

function isUniqueConstraintError(error: unknown) {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2002"
  );
}

export async function startBreakAction(
  _previous: BreakActionState,
  _formData: FormData,
): Promise<BreakActionState> {
  void _previous;
  void _formData;
  const user = await requireUser();

  const existing = await getActiveSession(user.id);
  if (existing) {
    redirect("/breaks/active");
  }

  const config = await getEffectiveBreakConfig(user.id);
  const snapshot = await getTodaySnapshot(user.id);
  const remainingMinutes = Math.max(
    0,
    config.dailyAllowanceMinutes - snapshot.usedMinutes,
  );

  if (remainingMinutes <= 0) {
    return {
      error:
        "You have used your full break allowance for today, so a new break cannot be started.",
    };
  }

  const now = new Date();
  const startableSlot = snapshot.slots.find((slot) => {
    const deltaMinutes =
      (new Date(slot.plannedStart).getTime() - now.getTime()) / 60_000;
    return deltaMinutes >= -10 && deltaMinutes <= 15;
  });

  if (!startableSlot && !config.allowUnscheduledBreaks) {
    return {
      error:
        "Your break policy requires starting from a planned slot. Add or adjust a slot in the planner first.",
    };
  }

  const plannedDurationMinutes =
    startableSlot?.plannedDurationMinutes ?? Math.min(15, remainingMinutes);

  try {
    await db.breakSession.create({
      data: {
        userId: user.id,
        organizationId: config.organizationId,
        breakPolicyId: config.policyId,
        breakSlotId: startableSlot?.id ?? null,
        startedAt: now,
        plannedDurationMinutes,
        status: "RUNNING",
      },
    });
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      redirect("/breaks/active");
    }
    throw error;
  }

  if (startableSlot) {
    await db.breakSlot.update({
      where: { id: startableSlot.id },
      data: { status: "CONSUMED" },
    });
  }

  revalidatePath("/home");
  revalidatePath("/breaks");
  revalidatePath("/breaks/active");
  redirect("/breaks/active");
}

export async function endBreakAction(
  _previous: BreakActionState,
  formData: FormData,
): Promise<BreakActionState> {
  const user = await requireUser();
  const sessionId = formData.get("sessionId");

  if (typeof sessionId !== "string" || !sessionId) {
    return { error: "The break session is missing. Refresh and try again." };
  }

  const session = await db.breakSession.findFirst({
    where: { id: sessionId, userId: user.id },
  });

  if (!session) {
    return { error: "That break session could not be found." };
  }

  if (session.status !== "RUNNING") {
    redirect("/home");
  }

  const now = new Date();
  const actualDurationMinutes = minutesBetween(session.startedAt, now);
  const config = await getEffectiveBreakConfig(user.id);

  await db.breakSession.update({
    where: { id: session.id },
    data: {
      endedAt: now,
      actualDurationMinutes,
      status: "COMPLETED",
    },
  });

  if (session.breakSlotId) {
    await db.breakSlot.update({
      where: { id: session.breakSlotId },
      data: { status: "CONSUMED" },
    });
  }

  const dayStart = new Date(now);
  dayStart.setUTCHours(0, 0, 0, 0);
  const dayEnd = new Date(dayStart.getTime() + 24 * 60 * 60 * 1000);

  const completedToday = await db.breakSession.aggregate({
    where: {
      userId: user.id,
      status: "COMPLETED",
      startedAt: { gte: dayStart, lt: dayEnd },
    },
    _sum: { actualDurationMinutes: true },
  });

  const usedMinutes = completedToday._sum.actualDurationMinutes ?? 0;
  const allowanceExceeded = usedMinutes > config.dailyAllowanceMinutes;
  const dayKey = dayStart.toISOString().slice(0, 10);

  await db.notification
    .create({
      data: {
        recipientId: user.id,
        type: "BREAK_COMPLETED",
        title: "Break recorded",
        body: `Your ${actualDurationMinutes}-minute break was saved.`,
        href: "/breaks/history",
        dedupeKey: `break-completed:${session.id}`,
      },
    })
    .catch((error: unknown) => {
      if (!isUniqueConstraintError(error)) throw error;
    });

  if (allowanceExceeded) {
    await db.notification
      .create({
        data: {
          recipientId: user.id,
          type: "ALLOWANCE_EXCEEDED",
          title: "Daily break allowance exceeded",
          body: `You have used ${usedMinutes} of ${config.dailyAllowanceMinutes} minutes today.`,
          href: "/breaks",
          dedupeKey: `allowance-exceeded:${user.id}:${dayKey}`,
        },
      })
      .catch((error: unknown) => {
        if (!isUniqueConstraintError(error)) throw error;
      });
  }

  revalidatePath("/home");
  revalidatePath("/breaks");
  revalidatePath("/breaks/history");
  revalidatePath("/breaks/active");
  revalidatePath("/activity");

  redirect(`/home?ended=${actualDurationMinutes}${allowanceExceeded ? "&exceeded=1" : ""}`);
}
