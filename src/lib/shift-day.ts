import "server-only";
import { db } from "@/lib/db";
import {
  getShiftWindow,
  isOvernightShift,
  shiftDurationMinutes,
  TIME_PATTERN,
  type ShiftTypeValue,
} from "@/lib/shifts";
import { getZonedDateKey, zonedWallTimeToUtc } from "@/lib/utils";

export type ShiftScheduleSettings = {
  shiftType: ShiftTypeValue;
  fixedStartTime: string | null;
  fixedEndTime: string | null;
};

export type ShiftScheduleSelection = {
  dayKey: string;
  startTime: string;
  endTime: string;
};

export type ShiftSchedule = {
  settings: ShiftScheduleSettings | null;
  selections: Iterable<ShiftScheduleSelection>;
};

export function addDaysToDayKey(dayKey: string, days: number): string {
  const [year, month, day] = dayKey.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day + days));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(
    2,
    "0",
  )}-${String(date.getUTCDate()).padStart(2, "0")}`;
}

export function dayKeyToZonedDate(dayKey: string, timeZone: string): Date {
  const [year, month, day] = dayKey.split("-").map(Number);
  if (
    !Number.isFinite(year) ||
    !Number.isFinite(month) ||
    !Number.isFinite(day)
  ) {
    return new Date();
  }
  return zonedWallTimeToUtc(year, month, day, 0, 0, 0, timeZone);
}

function dateFallsInShiftWindow(
  date: Date,
  dayKey: string,
  startTime: string,
  endTime: string,
  timeZone: string,
): boolean {
  if (
    !TIME_PATTERN.test(startTime) ||
    !TIME_PATTERN.test(endTime) ||
    shiftDurationMinutes(startTime, endTime) <= 0
  ) {
    return false;
  }
  const window = getShiftWindow(dayKey, startTime, endTime, timeZone);
  const time = date.getTime();
  return time >= window.start.getTime() && time < window.end.getTime();
}

export function resolveShiftDayKey(
  date: Date | string,
  timeZone: string,
  schedule: ShiftSchedule,
): string {
  const at = new Date(date);
  const localDayKey = getZonedDateKey(at, timeZone);
  const previousDayKey = addDaysToDayKey(localDayKey, -1);

  if (schedule.settings?.shiftType === "FIXED") {
    const startTime = schedule.settings.fixedStartTime ?? "";
    const endTime = schedule.settings.fixedEndTime ?? "";
    if (dateFallsInShiftWindow(at, localDayKey, startTime, endTime, timeZone)) {
      return localDayKey;
    }
    if (
      isOvernightShift(startTime, endTime) &&
      dateFallsInShiftWindow(
        at,
        previousDayKey,
        startTime,
        endTime,
        timeZone,
      )
    ) {
      return previousDayKey;
    }
    return localDayKey;
  }

  const selections = new Map<string, ShiftScheduleSelection>();
  for (const selection of schedule.selections) {
    selections.set(selection.dayKey, selection);
  }

  const todaySelection = selections.get(localDayKey);
  if (
    todaySelection &&
    dateFallsInShiftWindow(
      at,
      localDayKey,
      todaySelection.startTime,
      todaySelection.endTime,
      timeZone,
    )
  ) {
    return localDayKey;
  }

  const previousSelection = selections.get(previousDayKey);
  if (
    previousSelection &&
    dateFallsInShiftWindow(
      at,
      previousDayKey,
      previousSelection.startTime,
      previousSelection.endTime,
      timeZone,
    )
  ) {
    return previousDayKey;
  }

  return localDayKey;
}

export async function getShiftScheduleForUser(
  userId: string,
  settings: {
    shiftType: ShiftTypeValue;
    fixedStartTime: string | null;
    fixedEndTime: string | null;
  } | null,
): Promise<ShiftSchedule> {
  const normalizedSettings = settings
    ? {
        shiftType: settings.shiftType,
        fixedStartTime: settings.fixedStartTime,
        fixedEndTime: settings.fixedEndTime,
      }
    : null;

  if (normalizedSettings?.shiftType === "FIXED") {
    return { settings: normalizedSettings, selections: [] };
  }

  const selections = await db.dailyShiftSelection.findMany({
    where: { userId },
    select: { dayKey: true, startTime: true, endTime: true },
  });

  return { settings: normalizedSettings, selections };
}
