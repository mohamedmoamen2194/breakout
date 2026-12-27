import { getZonedDateKey, zonedWallTimeToUtc } from "@/lib/utils";

export type CycleWindow = {
  start: Date;
  end: Date;
  startKey: string;
  startDay: number;
};

function pad2(value: number): string {
  return String(value).padStart(2, "0");
}

function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

function parseDateKey(
  dateKey: string,
): { year: number; month: number; day: number } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > daysInMonth(year, month)
  ) {
    return null;
  }

  return { year, month, day };
}

function resolveCycleStartDay(cycleStartDay: number): number {
  if (!Number.isFinite(cycleStartDay)) return 1;
  return Math.min(Math.max(Math.trunc(cycleStartDay), 1), 31);
}

function cycleStartAt(
  year: number,
  month: number,
  cycleStartDay: number,
  timeZone: string,
): { date: Date; key: string } {
  const day = Math.min(cycleStartDay, daysInMonth(year, month));
  return {
    date: zonedWallTimeToUtc(year, month, day, 0, 0, 0, timeZone),
    key: `${year}-${pad2(month)}-${pad2(day)}`,
  };
}

export function getCycleWindowForDate(
  date: Date | string,
  timeZone: string,
  cycleStartDay: number,
): CycleWindow {
  const startDay = resolveCycleStartDay(cycleStartDay);
  const [year, month] = getZonedDateKey(date, timeZone)
    .split("-")
    .map(Number);

  const currentMonthStart = cycleStartAt(year, month, startDay, timeZone);
  let startYear = year;
  let startMonth = month;

  if (new Date(date).getTime() < currentMonthStart.date.getTime()) {
    startMonth -= 1;
    if (startMonth < 1) {
      startMonth = 12;
      startYear -= 1;
    }
  }

  const start = cycleStartAt(startYear, startMonth, startDay, timeZone);
  let endYear = startYear;
  let endMonth = startMonth + 1;
  if (endMonth > 12) {
    endMonth = 1;
    endYear += 1;
  }
  const end = cycleStartAt(endYear, endMonth, startDay, timeZone);

  return {
    start: start.date,
    end: end.date,
    startKey: start.key,
    startDay,
  };
}

export function getCycleWindowFromStartKey(
  startKey: string,
  timeZone: string,
  cycleStartDay: number,
): CycleWindow | null {
  const parsed = parseDateKey(startKey);
  if (!parsed) return null;

  const startDay = resolveCycleStartDay(cycleStartDay);
  const expectedStart = cycleStartAt(
    parsed.year,
    parsed.month,
    startDay,
    timeZone,
  );
  if (expectedStart.key !== startKey) return null;

  const start = expectedStart.date;

  let endYear = parsed.year;
  let endMonth = parsed.month + 1;
  if (endMonth > 12) {
    endMonth = 1;
    endYear += 1;
  }
  const end = cycleStartAt(endYear, endMonth, startDay, timeZone);

  return {
    start,
    end: end.date,
    startKey,
    startDay,
  };
}

export function formatDayMonthKey(dateKey: string): string {
  const parsed = parseDateKey(dateKey);
  if (!parsed) return dateKey;
  return `${pad2(parsed.day)}/${pad2(parsed.month)}`;
}

export function formatCycleRange(
  cycle: CycleWindow,
  timeZone: string,
): string {
  const formatter = new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone,
  });
  const lastDay = new Date(cycle.end.getTime() - 1);
  return `${formatter.format(cycle.start)} – ${formatter.format(lastDay)}`;
}

export function formatHoursMinutes(totalMinutes: number): string {
  const safe = Math.max(0, Math.round(totalMinutes));
  const hours = Math.floor(safe / 60);
  const minutes = safe % 60;
  return `${pad2(hours)}:${pad2(minutes)}`;
}
