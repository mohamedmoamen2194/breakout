"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth/current-user";
import {
  getAllowanceForShift,
  getEffectiveBreakConfig,
  getTodaySnapshot,
} from "@/lib/break-service";
import {
  formatShiftTimeRange,
  resolveTimeInShiftWindow,
} from "@/lib/shifts";
import { getZonedDayStart } from "@/lib/utils";

export type SlotActionState = {
  error: string | null;
  savedAt: number | null;
};

const slotSchema = z.object({
  id: z.string().optional(),
  time: z
    .string()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Pick a valid start time."),
  duration: z.coerce
    .number()
    .int("Enter a whole number of minutes.")
    .min(1, "A break slot needs at least 1 minute."),
  note: z.string().trim().max(80, "Keep the note under 80 characters.").optional(),
});

export async function saveSlotAction(
  _previous: SlotActionState,
  formData: FormData,
): Promise<SlotActionState> {
  const user = await requireUser();
  const parsed = slotSchema.safeParse({
    id: (formData.get("id") as string) || undefined,
    time: formData.get("time"),
    duration: formData.get("duration"),
    note: (formData.get("note") as string) || undefined,
  });

  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Check the slot details.",
      savedAt: null,
    };
  }

  const { id, time, duration, note } = parsed.data;
  const timeZone = user.timezone;

  const [config, snapshot] = await Promise.all([
    getEffectiveBreakConfig(user.id),
    getTodaySnapshot(user.id, timeZone),
  ]);

  if (!snapshot.shift) {
    return {
      error: "Choose today's shift before adding break slots.",
      savedAt: null,
    };
  }

  const shift = snapshot.shift;
  const dayStart = getZonedDayStart(shift.windowStart, timeZone);
  const plannedStart = resolveTimeInShiftWindow(
    shift.dayKey,
    shift.startTime,
    shift.endTime,
    time,
    timeZone,
  );
  const plannedEnd = plannedStart.getTime() + duration * 60_000;

  if (
    plannedStart.getTime() < shift.windowStart.getTime() ||
    plannedEnd > shift.windowEnd.getTime()
  ) {
    return {
      error: `Break slots must fit inside ${shift.name} (${formatShiftTimeRange(shift.startTime, shift.endTime)}).`,
      savedAt: null,
    };
  }

  const otherSlots = snapshot.slots.filter(
    (slot) => slot.status === "PLANNED" && slot.id !== id,
  );

  const allowanceMinutes = getAllowanceForShift(
    config.dailyAllowanceMinutes,
    shift,
  );
  const plannedMinutes = otherSlots.reduce(
    (total, slot) => total + slot.plannedDurationMinutes,
    0,
  );

  if (duration > allowanceMinutes) {
    return {
      error: `A single break cannot exceed your daily allowance of ${allowanceMinutes} minutes.`,
      savedAt: null,
    };
  }

  if (plannedMinutes + duration > allowanceMinutes) {
    const planRemaining = Math.max(0, allowanceMinutes - plannedMinutes);
    return {
      error:
        planRemaining > 0
          ? `Your planned breaks cannot exceed your daily allowance. Only ${planRemaining} minutes are left to plan.`
          : "Your planned breaks have already used today's full daily allowance.",
      savedAt: null,
    };
  }

  const remainingMinutes = allowanceMinutes - snapshot.usedMinutes;
  if (plannedMinutes + duration > remainingMinutes) {
    const availableMinutes = Math.max(0, remainingMinutes - plannedMinutes);
    return {
      error:
        availableMinutes > 0
          ? `Only ${availableMinutes} minutes remain in today's allowance after breaks already taken.`
          : "No allowance remains today after breaks already taken.",
      savedAt: null,
    };
  }

  if (!config.allowOverlappingSlots) {
    const overlap = otherSlots.find((slot) => {
      const slotStart = new Date(slot.plannedStart).getTime();
      const slotEnd = slotStart + slot.plannedDurationMinutes * 60_000;
      return plannedStart.getTime() < slotEnd && slotStart < plannedEnd;
    });

    if (overlap) {
      return {
        error:
          "This slot overlaps another planned break. Choose a different time or adjust the other slot.",
        savedAt: null,
      };
    }
  }

  try {
    if (id) {
      const updated = await db.breakSlot.updateMany({
        where: { id, userId: user.id },
        data: {
          day: dayStart,
          plannedStart,
          plannedDurationMinutes: duration,
          note: note || null,
          breakPolicyId: config.policyId,
        },
      });
      if (updated.count === 0) {
        return { error: "That break slot could not be found.", savedAt: null };
      }
    } else {
      await db.breakSlot.create({
        data: {
          userId: user.id,
          breakPolicyId: config.policyId,
          day: dayStart,
          plannedStart,
          plannedDurationMinutes: duration,
          note: note || null,
          status: "PLANNED",
        },
      });
    }
  } catch {
    return {
      error: "Failed to save break slot. Please try again.",
      savedAt: null,
    };
  }

  revalidatePath("/breaks");
  revalidatePath("/home");

  return { error: null, savedAt: Date.now() };
}

export async function deleteSlotAction(formData: FormData): Promise<void> {
  const user = await requireUser();
  const id = formData.get("id");

  if (typeof id !== "string" || !id) return;

  await db.breakSlot.deleteMany({ where: { id, userId: user.id } });

  revalidatePath("/breaks");
  revalidatePath("/home");
}
