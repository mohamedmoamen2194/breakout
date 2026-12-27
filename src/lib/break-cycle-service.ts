import "server-only";
import { db } from "@/lib/db";
import {
  getAllowanceForShift,
  getEffectiveBreakConfig,
} from "@/lib/break-service";
import { shiftDurationMinutes } from "@/lib/shifts";
import {
  dayKeyToZonedDate,
  resolveShiftDayKey,
  type ShiftSchedule,
} from "@/lib/shift-day";
import {
  getCycleWindowForDate,
  getCycleWindowFromStartKey,
  type CycleWindow,
} from "@/lib/break-cycles";

export type CycleDayExceeding = {
  dayKey: string;
  usedMinutes: number;
  allowanceMinutes: number;
  exceededMinutes: number;
  sessionCount: number;
};

export type CycleExceedingSummary = {
  cycle: CycleWindow;
  totalExceededMinutes: number;
  days: CycleDayExceeding[];
  sessionCount: number;
};

type CycleBaseData = {
  dailyAllowanceMinutes: number;
  fixedShiftDuration: number;
  shiftDurationByDay: Map<string, number>;
  shiftSchedule: ShiftSchedule;
  cycleStartDay: number;
};

type SessionSlice = {
  startedAt: Date;
  actualDurationMinutes: number | null;
};

async function loadBaseData(userId: string): Promise<CycleBaseData> {
  const [config, settings, selections] = await Promise.all([
    getEffectiveBreakConfig(userId),
    db.personalBreakSettings.findUnique({ where: { userId } }),
    db.dailyShiftSelection.findMany({
      where: { userId },
      select: {
        dayKey: true,
        startTime: true,
        endTime: true,
        durationMinutes: true,
      },
    }),
  ]);

  const fixedShiftDuration =
    settings?.shiftType === "FIXED"
      ? shiftDurationMinutes(
          settings.fixedStartTime ?? "",
          settings.fixedEndTime ?? "",
        )
      : 0;
  const shiftDurationByDay = new Map<string, number>();
  for (const selection of selections) {
    shiftDurationByDay.set(selection.dayKey, selection.durationMinutes);
  }

  return {
    dailyAllowanceMinutes: config.dailyAllowanceMinutes,
    fixedShiftDuration,
    shiftDurationByDay,
    shiftSchedule: {
      settings: settings
        ? {
            shiftType: settings.shiftType,
            fixedStartTime: settings.fixedStartTime,
            fixedEndTime: settings.fixedEndTime,
          }
        : null,
      selections,
    },
    cycleStartDay: settings?.cycleStartDay ?? 1,
  };
}

function emptySummary(cycle: CycleWindow): CycleExceedingSummary {
  return {
    cycle,
    totalExceededMinutes: 0,
    days: [],
    sessionCount: 0,
  };
}

function computeSummaries(
  sessions: SessionSlice[],
  base: CycleBaseData,
  timeZone: string,
): Map<string, CycleExceedingSummary> {
  const days = new Map<
    string,
    {
      dayKey: string;
      usedMinutes: number;
      sessionCount: number;
      referenceDate: Date;
    }
  >();

  for (const session of sessions) {
    if (session.actualDurationMinutes === null) continue;
    const dayKey = resolveShiftDayKey(
      session.startedAt,
      timeZone,
      base.shiftSchedule,
    );
    const existing = days.get(dayKey);
    if (existing) {
      existing.usedMinutes += session.actualDurationMinutes;
      existing.sessionCount += 1;
    } else {
      days.set(dayKey, {
        dayKey,
        usedMinutes: session.actualDurationMinutes,
        sessionCount: 1,
        referenceDate: dayKeyToZonedDate(dayKey, timeZone),
      });
    }
  }

  const summaries = new Map<string, CycleExceedingSummary>();

  for (const day of days.values()) {
    const cycle = getCycleWindowForDate(
      day.referenceDate,
      timeZone,
      base.cycleStartDay,
    );
    let summary = summaries.get(cycle.startKey);
    if (!summary) {
      summary = emptySummary(cycle);
      summaries.set(cycle.startKey, summary);
    }
    summary.sessionCount += day.sessionCount;

    const shiftDuration =
      base.shiftDurationByDay.get(day.dayKey) ?? base.fixedShiftDuration;
    const allowanceMinutes = getAllowanceForShift(
      base.dailyAllowanceMinutes,
      shiftDuration > 0 ? { durationMinutes: shiftDuration } : null,
    );
    const exceededMinutes = Math.max(
      0,
      day.usedMinutes - allowanceMinutes,
    );

    if (exceededMinutes > 0) {
      summary.totalExceededMinutes += exceededMinutes;
      summary.days.push({
        dayKey: day.dayKey,
        usedMinutes: day.usedMinutes,
        allowanceMinutes,
        exceededMinutes,
        sessionCount: day.sessionCount,
      });
    }
  }

  for (const summary of summaries.values()) {
    summary.days.sort((a, b) => b.dayKey.localeCompare(a.dayKey));
  }

  return summaries;
}

const SHIFT_QUERY_PADDING_MS = 24 * 60 * 60 * 1000;

function getCurrentCycleWindow(
  base: CycleBaseData,
  timeZone: string,
): CycleWindow {
  const now = new Date();
  const shiftDayKey = resolveShiftDayKey(now, timeZone, base.shiftSchedule);
  return getCycleWindowForDate(
    dayKeyToZonedDate(shiftDayKey, timeZone),
    timeZone,
    base.cycleStartDay,
  );
}

export async function getCycleSummariesForUser({
  userId,
  timeZone,
}: {
  userId: string;
  timeZone: string;
}): Promise<{
  current: CycleExceedingSummary;
  cycles: CycleExceedingSummary[];
}> {
  const base = await loadBaseData(userId);
  const currentWindow = getCurrentCycleWindow(base, timeZone);
  const sessions = await db.breakSession.findMany({
    where: { userId, status: "COMPLETED" },
    select: { startedAt: true, actualDurationMinutes: true },
    orderBy: { startedAt: "asc" },
  });

  const summaries = computeSummaries(sessions, base, timeZone);
  if (!summaries.has(currentWindow.startKey)) {
    summaries.set(currentWindow.startKey, emptySummary(currentWindow));
  }

  const cycles = Array.from(summaries.values()).sort(
    (a, b) => b.cycle.start.getTime() - a.cycle.start.getTime(),
  );

  return {
    current: summaries.get(currentWindow.startKey) ?? emptySummary(currentWindow),
    cycles,
  };
}

export async function getCurrentCycleSummary({
  userId,
  timeZone,
}: {
  userId: string;
  timeZone: string;
}): Promise<CycleExceedingSummary> {
  const base = await loadBaseData(userId);
  const window = getCurrentCycleWindow(base, timeZone);
  const sessions = await db.breakSession.findMany({
    where: {
      userId,
      status: "COMPLETED",
      startedAt: {
        gte: new Date(window.start.getTime() - SHIFT_QUERY_PADDING_MS),
        lt: new Date(window.end.getTime() + SHIFT_QUERY_PADDING_MS),
      },
    },
    select: { startedAt: true, actualDurationMinutes: true },
  });

  const summaries = computeSummaries(sessions, base, timeZone);
  return summaries.get(window.startKey) ?? emptySummary(window);
}

export async function getCycleSummaryByStartKey({
  userId,
  timeZone,
  startKey,
}: {
  userId: string;
  timeZone: string;
  startKey: string;
}): Promise<CycleExceedingSummary | null> {
  const base = await loadBaseData(userId);
  const window = getCycleWindowFromStartKey(
    startKey,
    timeZone,
    base.cycleStartDay,
  );
  if (!window) return null;

  const sessions = await db.breakSession.findMany({
    where: {
      userId,
      status: "COMPLETED",
      startedAt: {
        gte: new Date(window.start.getTime() - SHIFT_QUERY_PADDING_MS),
        lt: new Date(window.end.getTime() + SHIFT_QUERY_PADDING_MS),
      },
    },
    select: { startedAt: true, actualDurationMinutes: true },
  });

  const summaries = computeSummaries(sessions, base, timeZone);
  return summaries.get(window.startKey) ?? emptySummary(window);
}
