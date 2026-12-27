import "server-only";
import { db } from "@/lib/db";
import { TIME_PATTERN, resolveTimeInShiftWindow } from "@/lib/shifts";
import { getZonedDayStart } from "@/lib/utils";

export type SavedPlanSlot = {
  time: string;
  duration: number;
  note: string | null;
};

export type SavedPlanShift = {
  dayKey: string;
  startTime: string;
  endTime: string;
  windowStart: Date;
  windowEnd: Date;
};

export type SavedPlanConfig = {
  allowOverlappingSlots: boolean;
  policyId: string | null;
};

export type ExistingSlotWindow = {
  plannedStart: Date;
  plannedDurationMinutes: number;
};

export type SavedPlanCandidate = {
  plannedStart: Date;
  plannedDurationMinutes: number;
  note: string | null;
};

export function parseSavedPlanSlots(raw: unknown): SavedPlanSlot[] {
  let value = raw;
  if (typeof raw === "string") {
    try {
      value = JSON.parse(raw);
    } catch {
      return [];
    }
  }
  if (!Array.isArray(value)) return [];

  const slots: SavedPlanSlot[] = [];
  for (const item of value) {
    if (!item || typeof item !== "object") continue;
    const candidate = item as Record<string, unknown>;
    if (typeof candidate.time !== "string" || !TIME_PATTERN.test(candidate.time)) {
      continue;
    }
    const duration = Number(candidate.duration);
    if (!Number.isInteger(duration) || duration < 1) continue;

    const note =
      typeof candidate.note === "string" && candidate.note.trim()
        ? candidate.note.trim().slice(0, 80)
        : null;
    slots.push({ time: candidate.time, duration, note });
  }
  return slots;
}

export function formatSavedPlanTime(date: Date, timeZone: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone,
  }).format(date);
}

export function resolveSavedPlanCandidates({
  slots,
  shift,
  allowOverlappingSlots,
  existingSlots,
  timeZone,
}: {
  slots: SavedPlanSlot[];
  shift: SavedPlanShift;
  allowOverlappingSlots: boolean;
  existingSlots: ExistingSlotWindow[];
  timeZone: string;
}): SavedPlanCandidate[] {
  const intervals = existingSlots.map((slot) => {
    const start = new Date(slot.plannedStart).getTime();
    return { start, end: start + slot.plannedDurationMinutes * 60_000 };
  });
  const seen = new Set<string>();
  const candidates: SavedPlanCandidate[] = [];

  for (const slot of slots) {
    const key = `${slot.time}:${slot.duration}`;
    if (seen.has(key)) continue;
    seen.add(key);

    const plannedStart = resolveTimeInShiftWindow(
      shift.dayKey,
      shift.startTime,
      shift.endTime,
      slot.time,
      timeZone,
    );
    const start = plannedStart.getTime();
    const end = start + slot.duration * 60_000;

    if (
      start < shift.windowStart.getTime() ||
      end > shift.windowEnd.getTime()
    ) {
      continue;
    }

    const alreadyPlanned = existingSlots.some((existing) => {
      const existingStart = new Date(existing.plannedStart).getTime();
      return (
        existingStart === start &&
        existing.plannedDurationMinutes === slot.duration
      );
    });
    if (alreadyPlanned) continue;

    if (!allowOverlappingSlots) {
      const clash = intervals.some(
        (interval) => start < interval.end && interval.start < end,
      );
      if (clash) continue;
    }

    candidates.push({
      plannedStart,
      plannedDurationMinutes: slot.duration,
      note: slot.note,
    });
    intervals.push({ start, end });
  }

  return candidates;
}

export async function ensureAlwaysKeepPlansApplied({
  userId,
  timeZone,
  shift,
  config,
  existingSlots,
}: {
  userId: string;
  timeZone: string;
  shift: SavedPlanShift | null;
  config: SavedPlanConfig;
  existingSlots: ExistingSlotWindow[];
}): Promise<number> {
  if (!shift) return 0;

  const pendingPlans = await db.savedBreakPlan.findMany({
    where: {
      userId,
      alwaysKeep: true,
      OR: [
        { lastAutoAppliedDayKey: null },
        { lastAutoAppliedDayKey: { not: shift.dayKey } },
      ],
    },
    orderBy: { createdAt: "asc" },
  });
  if (pendingPlans.length === 0) return 0;

  const occupied = [...existingSlots];
  const day = getZonedDayStart(shift.windowStart, timeZone);
  let appliedCount = 0;

  for (const plan of pendingPlans) {
    const claimed = await db.savedBreakPlan.updateMany({
      where: {
        id: plan.id,
        userId,
        OR: [
          { lastAutoAppliedDayKey: null },
          { lastAutoAppliedDayKey: { not: shift.dayKey } },
        ],
      },
      data: { lastAutoAppliedDayKey: shift.dayKey },
    });
    if (claimed.count === 0) continue;

    const candidates = resolveSavedPlanCandidates({
      slots: parseSavedPlanSlots(plan.slots),
      shift,
      allowOverlappingSlots: config.allowOverlappingSlots,
      existingSlots: occupied,
      timeZone,
    });
    if (candidates.length === 0) continue;

    await db.breakSlot.createMany({
      data: candidates.map((slot) => ({
        userId,
        breakPolicyId: config.policyId,
        day,
        plannedStart: slot.plannedStart,
        plannedDurationMinutes: slot.plannedDurationMinutes,
        note: slot.note,
        status: "PLANNED" as const,
      })),
    });
    occupied.push(
      ...candidates.map((slot) => ({
        plannedStart: slot.plannedStart,
        plannedDurationMinutes: slot.plannedDurationMinutes,
      })),
    );
    appliedCount += candidates.length;
  }

  return appliedCount;
}
