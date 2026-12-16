import { formatTimeLabel, zonedWallTimeToUtc } from "@/lib/utils";

export const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;
export const FIXED_SHIFT_NAME = "Fixed shift";
export const MAX_FLEXIBLE_SHIFTS = 12;

export type ShiftTypeValue = "FIXED" | "FLEXIBLE";

export type FlexibleShiftInput = {
  name: string;
  startTime: string;
  endTime: string;
};

export type ParsedFlexibleShift = FlexibleShiftInput & {
  durationMinutes: number;
};

export type ShiftWindow = {
  start: Date;
  end: Date;
};

export function parseTimeToMinutes(time: string): number | null {
  if (!TIME_PATTERN.test(time)) return null;
  const [hours, minutes] = time.split(":").map(Number);
  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) return null;
  return hours * 60 + minutes;
}

export function shiftDurationMinutes(
  startTime: string,
  endTime: string,
): number {
  const start = parseTimeToMinutes(startTime);
  const end = parseTimeToMinutes(endTime);
  if (start === null || end === null || start === end) return 0;
  return end > start ? end - start : end + 1440 - start;
}

export function isOvernightShift(startTime: string, endTime: string): boolean {
  const start = parseTimeToMinutes(startTime);
  const end = parseTimeToMinutes(endTime);
  if (start === null || end === null) return false;
  return end < start;
}

export function formatShiftTimeRange(
  startTime: string,
  endTime: string,
): string {
  const overnight = isOvernightShift(startTime, endTime);
  return `${formatTimeLabel(startTime)} – ${formatTimeLabel(endTime)}${
    overnight ? " (next day)" : ""
  }`;
}

function parseDayKey(dayKey: string) {
  const [year, month, day] = dayKey.split("-").map(Number);
  return { year, month, day };
}

function wallTimeOnDay(
  dayKey: string,
  time: string,
  timeZone: string,
): Date {
  const { year, month, day } = parseDayKey(dayKey);
  const minutes = parseTimeToMinutes(time) ?? 0;
  return zonedWallTimeToUtc(
    year,
    month,
    day,
    Math.floor(minutes / 60),
    minutes % 60,
    0,
    timeZone,
  );
}

export function getShiftWindow(
  dayKey: string,
  startTime: string,
  endTime: string,
  timeZone: string,
): ShiftWindow {
  const start = wallTimeOnDay(dayKey, startTime, timeZone);
  const overnight = isOvernightShift(startTime, endTime);
  const { year, month, day } = parseDayKey(dayKey);
  const endDate = new Date(
    Date.UTC(year, month - 1, day + (overnight ? 1 : 0)),
  );
  const endKey = `${endDate.getUTCFullYear()}-${String(
    endDate.getUTCMonth() + 1,
  ).padStart(2, "0")}-${String(endDate.getUTCDate()).padStart(2, "0")}`;
  const end = wallTimeOnDay(endKey, endTime, timeZone);
  return { start, end };
}

export function resolveTimeInShiftWindow(
  dayKey: string,
  startTime: string,
  endTime: string,
  time: string,
  timeZone: string,
): Date {
  const window = getShiftWindow(dayKey, startTime, endTime, timeZone);
  let candidate = wallTimeOnDay(dayKey, time, timeZone);
  if (candidate.getTime() < window.start.getTime()) {
    const { year, month, day } = parseDayKey(dayKey);
    const next = new Date(Date.UTC(year, month - 1, day + 1));
    const nextKey = `${next.getUTCFullYear()}-${String(
      next.getUTCMonth() + 1,
    ).padStart(2, "0")}-${String(next.getUTCDate()).padStart(2, "0")}`;
    candidate = wallTimeOnDay(nextKey, time, timeZone);
  }
  return candidate;
}

export function getShiftElapsedMinutes(
  shift: { windowStart: Date; windowEnd: Date; durationMinutes: number },
  now: Date = new Date(),
): number {
  const total = Math.max(
    1,
    shift.windowEnd.getTime() - shift.windowStart.getTime(),
  );
  const elapsed = Math.min(
    Math.max(now.getTime() - shift.windowStart.getTime(), 0),
    total,
  );
  return Math.min(
    shift.durationMinutes,
    Math.max(0, Math.round(elapsed / 60_000)),
  );
}

export function parseFlexibleShiftsJson(raw: string): {
  shifts: ParsedFlexibleShift[];
  error: string | null;
} {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { shifts: [], error: "Could not read your flexible shifts." };
  }

  if (!Array.isArray(parsed) || parsed.length === 0) {
    return {
      shifts: [],
      error: "Add at least one flexible shift with a name and hours.",
    };
  }

  if (parsed.length > MAX_FLEXIBLE_SHIFTS) {
    return {
      shifts: [],
      error: `Keep it to ${MAX_FLEXIBLE_SHIFTS} flexible shifts or fewer.`,
    };
  }

  const shifts: ParsedFlexibleShift[] = [];
  const names = new Set<string>();

  for (const item of parsed) {
    if (!item || typeof item !== "object") {
      return { shifts: [], error: "One of your shifts is incomplete." };
    }
    const candidate = item as Record<string, unknown>;
    const name = typeof candidate.name === "string" ? candidate.name.trim() : "";
    const startTime =
      typeof candidate.startTime === "string" ? candidate.startTime : "";
    const endTime =
      typeof candidate.endTime === "string" ? candidate.endTime : "";

    if (name.length < 1) {
      return { shifts: [], error: "Give every shift a name." };
    }
    if (name.length > 40) {
      return {
        shifts: [],
        error: "Keep shift names under 40 characters.",
      };
    }
    const normalizedName = name.toLowerCase();
    if (names.has(normalizedName)) {
      return { shifts: [], error: "Each shift needs a unique name." };
    }
    names.add(normalizedName);

    if (!TIME_PATTERN.test(startTime) || !TIME_PATTERN.test(endTime)) {
      return {
        shifts: [],
        error: `Pick valid from and to times for ${name}.`,
      };
    }
    if (startTime === endTime) {
      return {
        shifts: [],
        error: `The from and to times for ${name} cannot be the same.`,
      };
    }

    shifts.push({
      name,
      startTime,
      endTime,
      durationMinutes: shiftDurationMinutes(startTime, endTime),
    });
  }

  return { shifts, error: null };
}
