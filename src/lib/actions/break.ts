"use server";

import { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth/current-user";
import {
  getAllowanceForShift,
  getEffectiveBreakConfig,
  getTodayShift,
  getTodaySnapshot,
  minutesBetween,
} from "@/lib/break-service";
import { formatShiftTimeRange } from "@/lib/shifts";

import { getZonedDateKey, getZonedDayBounds } from "@/lib/utils";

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
    getTodaySnapshot(user.id, user.timezone),
  ]);

  if (snapshot.active) {
    redirect("/breaks/active");
  }

  const now = new Date();

  if (!snapshot.shift) {
    return {
      error: "Choose today's shift before starting a break.",
    };
  }

  if (
    now.getTime() < snapshot.shift.windowStart.getTime() ||
    now.getTime() >= snapshot.shift.windowEnd.getTime()
  ) {
    return {
      error: `You can start breaks during your selected shift: ${snapshot.shift.name} (${formatShiftTimeRange(snapshot.shift.startTime, snapshot.shift.endTime)}).`,
    };
  }

  const startableSlot = snapshot.slots[0] ?? null;

  if (!startableSlot && !config.allowUnscheduledBreaks) {
    return {
      error:
        "Your break policy requires starting from a planned slot. Add or adjust a slot in the planner first.",
    };
  }

  const plannedDurationMinutes =
    startableSlot?.plannedDurationMinutes ?? null;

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

  const [session, config, todayShift] = await Promise.all([
    db.breakSession.findFirst({
      where: { id: sessionId, userId: user.id },
    }),
    getEffectiveBreakConfig(user.id),
    getTodayShift(user.id, user.timezone),
  ]);

  if (!session) {
    return { error: "That break session could not be found." };
  }

  if (session.status !== "RUNNING") {
    redirect("/home");
  }

  const now = new Date();
  const actualDurationMinutes = minutesBetween(session.startedAt, now);

  const calendarBounds = getZonedDayBounds(now, user.timezone);
  const dayStart = todayShift?.windowStart ?? calendarBounds.start;
  const dayEnd = todayShift?.windowEnd ?? calendarBounds.end;

  const overflowBase =
    session.breakSlotId && session.plannedDurationMinutes
      ? Math.max(0, actualDurationMinutes - session.plannedDurationMinutes)
      : 0;
  const overflowMinutes =
    overflowBase > 0 ? Math.ceil(overflowBase / 5) * 5 : 0;

  const nextSlots =
    session.breakSlotId && overflowMinutes > 0
      ? await db.breakSlot.findMany({
          where: {
            userId: user.id,
            status: "PLANNED",
            plannedStart: { gte: dayStart, lt: dayEnd },
          },
          orderBy: { plannedStart: "asc" },
        })
      : [];

  const slotUpdates: Prisma.PrismaPromise<unknown>[] = [];
  let overflowLeft = overflowMinutes;
  for (const slot of nextSlots) {
    if (overflowLeft <= 0) break;
    if (slot.plannedDurationMinutes <= overflowLeft) {
      overflowLeft -= slot.plannedDurationMinutes;
      slotUpdates.push(
        db.breakSlot.update({
          where: { id: slot.id },
          data: { status: "CONSUMED" },
        }),
      );
    } else {
      slotUpdates.push(
        db.breakSlot.update({
          where: { id: slot.id },
          data: {
            plannedDurationMinutes: slot.plannedDurationMinutes - overflowLeft,
          },
        }),
      );
      overflowLeft = 0;
    }
  }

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
    ...slotUpdates,
  ]);

  const completedToday = await db.breakSession.aggregate({
    where: {
      userId: user.id,
      status: "COMPLETED",
      startedAt: { gte: dayStart, lt: dayEnd },
    },
    _sum: { actualDurationMinutes: true },
  });

  const usedMinutes = completedToday._sum.actualDurationMinutes ?? 0;
  const allowanceMinutes = getAllowanceForShift(
    config.dailyAllowanceMinutes,
    todayShift,
  );
  const allowanceExceeded = usedMinutes > allowanceMinutes;
  const dayKey = todayShift?.dayKey ?? getZonedDateKey(now, user.timezone);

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
      body: `You have used ${usedMinutes} of ${allowanceMinutes} minutes during today's shift.`,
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
