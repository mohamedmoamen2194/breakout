import "server-only";
import { cache } from "react";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/current-user";
import { getZonedDateKey, getZonedDayBounds } from "@/lib/utils";
import { ensureAlwaysKeepPlansApplied } from "@/lib/saved-plans";
import {
  FIXED_SHIFT_NAME,
  getShiftWindow,
  shiftDurationMinutes,
  type ShiftTypeValue,
} from "@/lib/shifts";

export type EffectiveBreakConfig = {
  dailyAllowanceMinutes: number;
  warningThresholdMinutes: number;
  allowUnscheduledBreaks: boolean;
  allowOverlappingSlots: boolean;
  source: "organization" | "personal";
  policyId: string | null;
  policyName: string | null;
  organizationId: string | null;
  organizationName: string | null;
};

export { computeBreakTiming } from "@/lib/break-timing";
export type { BreakTiming } from "@/lib/break-timing";

export const getEffectiveBreakConfig = cache(
  async (userId: string): Promise<EffectiveBreakConfig> => {
    const currentUser = await getCurrentUser();
    const isCurrentUser = currentUser?.id === userId;

    const membership = isCurrentUser
      ? currentUser.memberships[0] ?? null
      : await db.organizationMembership.findFirst({
          where: { userId, status: "ACTIVE" },
          include: { organization: true },
          orderBy: { createdAt: "asc" },
        });

    if (membership) {
      const now = new Date();
      const assignment = await db.policyAssignment.findFirst({
        where: {
          targetType: "ORGANIZATION",
          targetId: membership.organizationId,
          effectiveFrom: { lte: now },
          OR: [{ effectiveUntil: null }, { effectiveUntil: { gt: now } }],
        },
        include: { policy: true },
        orderBy: { effectiveFrom: "desc" },
      });

      if (assignment) {
        return {
          dailyAllowanceMinutes: assignment.policy.dailyAllowanceMinutes,
          warningThresholdMinutes: assignment.policy.warningThresholdMinutes,
          allowUnscheduledBreaks: assignment.policy.allowUnscheduledBreaks,
          allowOverlappingSlots: assignment.policy.allowOverlappingSlots,
          source: "organization",
          policyId: assignment.policy.id,
          policyName: assignment.policy.name,
          organizationId: membership.organizationId,
          organizationName: membership.organization.name,
        };
      }
    }

    const personal = isCurrentUser
      ? currentUser.personalSettings
      : await db.personalBreakSettings.findUnique({ where: { userId } });

    return {
      dailyAllowanceMinutes: personal?.dailyAllowanceMinutes ?? 60,
      warningThresholdMinutes: personal?.warningThresholdMinutes ?? 5,
      allowUnscheduledBreaks: personal?.allowUnscheduledBreaks ?? true,
      allowOverlappingSlots: false,
      source: "personal",
      policyId: null,
      policyName: null,
      organizationId: membership?.organizationId ?? null,
      organizationName: membership?.organization.name ?? null,
    };
  },
);

export type TodayShift = {
  dayKey: string;
  shiftId: string | null;
  name: string;
  startTime: string;
  endTime: string;
  durationMinutes: number;
  windowStart: Date;
  windowEnd: Date;
};

export type ShiftOption = {
  value: string;
  name: string;
  startTime: string;
  endTime: string;
  durationMinutes: number;
};

export const getActiveSession = cache(async (userId: string) => {
  return db.breakSession.findFirst({
    where: { userId, status: "RUNNING", endedAt: null },
    orderBy: { startedAt: "desc" },
  });
});

export const getTodayShift = cache(
  async (
    userId: string,
    timeZone = "UTC",
    now: Date = new Date(),
  ): Promise<TodayShift | null> => {
    let dayKey = getZonedDateKey(now, timeZone);
    const settings = await db.personalBreakSettings.findUnique({
      where: { userId },
    });

    if (settings?.shiftType === "FIXED") {
      const startTime = settings.fixedStartTime ?? "";
      const endTime = settings.fixedEndTime ?? "";
      const fixedDuration = shiftDurationMinutes(startTime, endTime);
      if (fixedDuration > 0) {
        const todayKey = getZonedDateKey(now, timeZone);
        let fixedDayKey = todayKey;
        let window = getShiftWindow(
          fixedDayKey,
          startTime,
          endTime,
          timeZone,
        );

        if (now.getTime() < window.start.getTime()) {
          const [year, month, day] = todayKey.split("-").map(Number);
          const previous = new Date(Date.UTC(year, month - 1, day - 1));
          const previousKey = `${previous.getUTCFullYear()}-${String(
            previous.getUTCMonth() + 1,
          ).padStart(2, "0")}-${String(previous.getUTCDate()).padStart(2, "0")}`;
          const previousWindow = getShiftWindow(
            previousKey,
            startTime,
            endTime,
            timeZone,
          );
          if (
            now.getTime() >= previousWindow.start.getTime() &&
            now.getTime() < previousWindow.end.getTime()
          ) {
            fixedDayKey = previousKey;
            window = previousWindow;
          }
        }

        return {
          dayKey: fixedDayKey,
          shiftId: null,
          name: FIXED_SHIFT_NAME,
          startTime,
          endTime,
          durationMinutes: fixedDuration,
          windowStart: window.start,
          windowEnd: window.end,
        };
      }
    }

    let selection = await db.dailyShiftSelection.findUnique({
      where: { userId_dayKey: { userId, dayKey } },
    });

    if (!selection) {
      const [year, month, day] = dayKey.split("-").map(Number);
      const previous = new Date(Date.UTC(year, month - 1, day - 1));
      const previousKey = `${previous.getUTCFullYear()}-${String(
        previous.getUTCMonth() + 1,
      ).padStart(2, "0")}-${String(previous.getUTCDate()).padStart(2, "0")}`;
      const previousSelection = await db.dailyShiftSelection.findUnique({
        where: { userId_dayKey: { userId, dayKey: previousKey } },
      });
      if (previousSelection) {
        const previousWindow = getShiftWindow(
          previousKey,
          previousSelection.startTime,
          previousSelection.endTime,
          timeZone,
        );
        if (
          now.getTime() >= previousWindow.start.getTime() &&
          now.getTime() < previousWindow.end.getTime()
        ) {
          selection = previousSelection;
          dayKey = previousKey;
        }
      }
    }

    if (!selection) return null;

    const durationMinutes =
      shiftDurationMinutes(selection.startTime, selection.endTime) ||
      selection.durationMinutes;
    const { start, end } = getShiftWindow(
      dayKey,
      selection.startTime,
      selection.endTime,
      timeZone,
    );

    return {
      dayKey,
      shiftId: selection.shiftId,
      name: selection.name,
      startTime: selection.startTime,
      endTime: selection.endTime,
      durationMinutes,
      windowStart: start,
      windowEnd: end,
    };
  },
);

export async function getShiftOptions(
  userId: string,
  settings: {
    shiftType: ShiftTypeValue;
    fixedStartTime: string | null;
    fixedEndTime: string | null;
  } | null,
): Promise<{ shiftType: ShiftTypeValue; options: ShiftOption[] }> {
  const shiftType = settings?.shiftType ?? "FLEXIBLE";

  if (shiftType === "FIXED") {
    const startTime = settings?.fixedStartTime ?? "";
    const endTime = settings?.fixedEndTime ?? "";
    const durationMinutes = shiftDurationMinutes(startTime, endTime);
    return {
      shiftType,
      options:
        durationMinutes > 0
          ? [
              {
                value: "fixed",
                name: FIXED_SHIFT_NAME,
                startTime,
                endTime,
                durationMinutes,
              },
            ]
          : [],
    };
  }

  const shifts = await db.shift.findMany({
    where: { userId },
    orderBy: { createdAt: "asc" },
  });

  return {
    shiftType,
    options: shifts.map((shift) => ({
      value: shift.id,
      name: shift.name,
      startTime: shift.startTime,
      endTime: shift.endTime,
      durationMinutes:
        shiftDurationMinutes(shift.startTime, shift.endTime) ||
        shift.durationMinutes,
    })),
  };
}

export function getAllowanceForShift(
  configuredAllowanceMinutes: number,
  shift: { durationMinutes: number } | null | undefined,
): number {
  if (!shift || shift.durationMinutes <= 0) return configuredAllowanceMinutes;
  return Math.min(configuredAllowanceMinutes, shift.durationMinutes);
}

export const getTodaySnapshot = cache(
  async (userId: string, timeZone = "UTC", now: Date = new Date()) => {
    const calendarBounds = getZonedDayBounds(now, timeZone);
    const shift = await getTodayShift(userId, timeZone, now);
    const dayStart = shift?.windowStart ?? calendarBounds.start;
    const dayEnd = shift?.windowEnd ?? calendarBounds.end;

    if (shift) {
      const [config, occupiedSlots] = await Promise.all([
        getEffectiveBreakConfig(userId),
        db.breakSlot.findMany({
          where: {
            userId,
            status: { not: "CANCELLED" },
            plannedStart: { gte: dayStart, lt: dayEnd },
          },
          select: {
            plannedStart: true,
            plannedDurationMinutes: true,
          },
        }),
      ]);

      await ensureAlwaysKeepPlansApplied({
        userId,
        timeZone,
        shift,
        config,
        existingSlots: occupiedSlots,
      });
    }

    const [slots, planSlots, sessions, activeSession] = await Promise.all([
      db.breakSlot.findMany({
        where: {
          userId,
          status: "PLANNED",
          plannedStart: { gte: dayStart, lt: dayEnd },
        },
        orderBy: { plannedStart: "asc" },
      }),
      db.breakSlot.findMany({
        where: {
          userId,
          status: { not: "CANCELLED" },
          plannedStart: { gte: dayStart, lt: dayEnd },
        },
        orderBy: { plannedStart: "asc" },
      }),
      db.breakSession.findMany({
        where: {
          userId,
          startedAt: { gte: dayStart, lt: dayEnd },
        },
        orderBy: { startedAt: "desc" },
      }),
      db.breakSession.findFirst({
        where: { userId, status: "RUNNING", endedAt: null },
        orderBy: { startedAt: "desc" },
      }),
    ]);

    const completed = sessions.filter(
      (session) => session.status === "COMPLETED",
    );
    const active =
      activeSession ??
      sessions.find((session) => session.status === "RUNNING") ??
      null;

    const usedMinutes = completed.reduce(
      (total, session) => total + (session.actualDurationMinutes ?? 0),
      0,
    );
    const plannedMinutes = slots.reduce(
      (total, slot) => total + slot.plannedDurationMinutes,
      0,
    );

    return {
      dayStart,
      dayEnd,
      dayKey: shift?.dayKey ?? getZonedDateKey(now, timeZone),
      shift,
      slots,
      planSlots,
      sessions,
      active,
      completed,
      usedMinutes,
      plannedMinutes,
    };
  },
);

export function minutesBetween(start: Date, end: Date): number {
  return Math.max(1, Math.round((end.getTime() - start.getTime()) / 60_000));
}
