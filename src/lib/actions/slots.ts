"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth/current-user";
import {
  getEffectiveBreakConfig,
  getTodaySnapshot,
} from "@/lib/break-service";
import { startOfUtcDay } from "@/lib/utils";

export type SlotActionState = { error: string | null };

const slotSchema = z.object({
  id: z.string().optional(),
  time: z
    .string()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Pick a valid start time."),
  duration: z.coerce
    .number()
    .int()
    .min(5, "A break slot needs at least 5 minutes.")
    .max(240, "A single slot cannot exceed 4 hours."),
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
    return { error: parsed.error.issues[0]?.message ?? "Check the slot details." };
  }

  const { id, time, duration, note } = parsed.data;
  const [hours, minutes] = time.split(":").map(Number);
  const dayStart = startOfUtcDay();
  const plannedStart = new Date(
    dayStart.getTime() + (hours * 60 + minutes) * 60_000,
  );

  const [config, snapshot] = await Promise.all([
    getEffectiveBreakConfig(user.id),
    getTodaySnapshot(user.id),
  ]);

  const otherSlots = snapshot.slots.filter(
    (slot) => slot.status === "PLANNED" && slot.id !== id,
  );

  const plannedMinutes = otherSlots.reduce(
    (total, slot) => total + slot.plannedDurationMinutes,
    0,
  );
  const availableMinutes =
    config.dailyAllowanceMinutes - snapshot.usedMinutes - plannedMinutes;

  if (duration > availableMinutes) {
    return {
      error:
        availableMinutes > 0
          ? `Only ${availableMinutes} minutes are left to plan today.`
          : "No unallocated break time is left for today.",
    };
  }

  if (!config.allowOverlappingSlots) {
    const newStart = plannedStart.getTime();
    const newEnd = newStart + duration * 60_000;

    const overlap = otherSlots.find((slot) => {
      const slotStart = new Date(slot.plannedStart).getTime();
      const slotEnd = slotStart + slot.plannedDurationMinutes * 60_000;
      return newStart < slotEnd && slotStart < newEnd;
    });

    if (overlap) {
      return {
        error:
          "This slot overlaps another planned break. Choose a different time or adjust the other slot.",
      };
    }
  }

  try {
    await db.$transaction(async (tx) => {
      if (id) {
        const updated = await tx.breakSlot.updateMany({
          where: { id, userId: user.id },
          data: {
            plannedStart,
            plannedDurationMinutes: duration,
            note: note || null,
            breakPolicyId: config.policyId,
          },
        });
        if (updated.count === 0) {
          throw new Error("SLOT_NOT_FOUND");
        }
      } else {
        await tx.breakSlot.create({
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
    });
  } catch (error) {
    if ((error as Error).message === "SLOT_NOT_FOUND") {
      return { error: "That break slot could not be found." };
    }
    return { error: "Failed to save break slot. Please try again." };
  }

  revalidatePath("/breaks");
  revalidatePath("/home");
  redirect("/breaks");
}

export async function deleteSlotAction(formData: FormData): Promise<void> {
  const user = await requireUser();
  const id = formData.get("id");

  if (typeof id !== "string" || !id) return;

  await db.breakSlot.deleteMany({ where: { id, userId: user.id } });

  revalidatePath("/breaks");
  revalidatePath("/home");
  redirect("/breaks");
}
