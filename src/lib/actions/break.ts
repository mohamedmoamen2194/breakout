"use server";

import { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth/current-user";
import {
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

  const [config, snapshot] = await Promise.all([
    getEffectiveBreakConfig(user.id),
    getTodaySnapshot(user.id),
  ]);

  if (snapshot.active) {
    redirect("/breaks/active");
  }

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

  const sessionData = {
    userId: user.id,
    organizationId: config.organizationId,
    breakPolicyId: config.policyId,
    breakSlotId: startableSlot?.id ?? null,
    startedAt: now,
    plannedDurationMinutes,
    status: "RUNNING" as const,
  };

  try {
    if (startableSlot) {
      await db.$transaction([
        db.breakSession.create({ data: sessionData }),
        db.breakSlot.update({
          where: { id: startableSlot.id },
          data: { status: "CONSUMED" },
        }),
      ]);
    } else {
      await db.breakSession.create({ data: sessionData });
    }
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      redirect("/breaks/active");
    }
    throw error;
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

  const [session, config] = await Promise.all([
    db.breakSession.findFirst({
      where: { id: sessionId, userId: user.id },
    }),
    getEffectiveBreakConfig(user.id),
  ]);

  if (!session) {
    return { error: "That break session could not be found." };
  }

  if (session.status !== "RUNNING") {
    redirect("/home");
  }

  const now = new Date();
  const actualDurationMinutes = minutesBetween(session.startedAt, now);

  await db.$transaction([
    db.breakSession.update({
      where: { id: session.id },
      data: {
        endedAt: now,
        actualDurationMinutes,
        status: "COMPLETED",
      },
    }),
    ...(session.breakSlotId
      ? [
          db.breakSlot.update({
            where: { id: session.breakSlotId },
            data: { status: "CONSUMED" },
          }),
        ]
      : []),
  ]);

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

  const notifications: Prisma.NotificationCreateManyInput[] = [
    {
      recipientId: user.id,
      type: "BREAK_COMPLETED",
      title: "Break recorded",
      body: `Your ${actualDurationMinutes}-minute break was saved.`,
      href: "/breaks/history",
      dedupeKey: `break-completed:${session.id}`,
    },
  ];

  if (allowanceExceeded) {
    notifications.push({
      recipientId: user.id,
      type: "ALLOWANCE_EXCEEDED",
      title: "Daily break allowance exceeded",
      body: `You have used ${usedMinutes} of ${config.dailyAllowanceMinutes} minutes today.`,
      href: "/breaks",
      dedupeKey: `allowance-exceeded:${user.id}:${dayKey}`,
    });
  }

  await db.notification.createMany({
    data: notifications,
    skipDuplicates: true,
  });

  revalidatePath("/home");
  revalidatePath("/breaks");
  revalidatePath("/breaks/history");
  revalidatePath("/breaks/active");
  revalidatePath("/activity");

  redirect(`/home?ended=${actualDurationMinutes}${allowanceExceeded ? "&exceeded=1" : ""}`);
}
