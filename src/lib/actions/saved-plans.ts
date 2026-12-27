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
import {
  formatSavedPlanTime,
  parseSavedPlanSlots,
  resolveSavedPlanCandidates,
  type SavedPlanSlot,
} from "@/lib/saved-plans";
import { getZonedDayStart } from "@/lib/utils";

export type SavePlanActionState = {
  error: string | null;
  message: string | null;
  savedAt: number | null;
};

const planNameSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Give this plan a name.")
    .max(50, "Keep the plan name under 50 characters."),
});

function revalidateSavedPlanPaths() {
  revalidatePath("/breaks");
  revalidatePath("/breaks/active");
  revalidatePath("/home");
}

export async function saveCurrentPlanAction(
  _previous: SavePlanActionState,
  formData: FormData,
): Promise<SavePlanActionState> {
  const user = await requireUser();
  const parsedName = planNameSchema.safeParse({
    name: formData.get("name") ?? "",
  });
  const alwaysKeep = formData.get("alwaysKeep") === "on";

  if (!parsedName.success) {
    return {
      error: parsedName.error.issues[0]?.message ?? "Check the plan name.",
      message: null,
      savedAt: null,
    };
  }

  const timeZone = user.timezone;
  const snapshot = await getTodaySnapshot(user.id, timeZone);
  if (snapshot.slots.length === 0) {
    return {
      error: "Add at least one planned break slot before saving this plan.",
      message: null,
      savedAt: null,
    };
  }

  const slots: SavedPlanSlot[] = snapshot.slots.map((slot) => ({
    time: formatSavedPlanTime(slot.plannedStart, timeZone),
    duration: slot.plannedDurationMinutes,
    note: slot.note,
  }));

  try {
    const plan = await db.savedBreakPlan.create({
      data: {
        userId: user.id,
        name: parsedName.data.name,
        slots,
        alwaysKeep,
        lastAutoAppliedDayKey:
          alwaysKeep && snapshot.shift ? snapshot.shift.dayKey : null,
      },
    });

    revalidateSavedPlanPaths();

    return {
      error: null,
      message: alwaysKeep
        ? `Saved “${plan.name}”. It will auto-apply every day.`
        : `Saved “${plan.name}”.`,
      savedAt: Date.now(),
    };
  } catch {
    return {
      error: "Could not save this plan. Please try again.",
      message: null,
      savedAt: null,
    };
  }
}

export async function saveSharedPlanAction(
  _previous: SavePlanActionState,
  formData: FormData,
): Promise<SavePlanActionState> {
  const user = await requireUser();
  const circleId = formData.get("circleId");
  const messageId = formData.get("messageId");
  const parsedName = planNameSchema.safeParse({
    name: formData.get("name") ?? "",
  });
  const alwaysKeep = formData.get("alwaysKeep") === "on";

  if (typeof circleId !== "string" || typeof messageId !== "string") {
    return {
      error: "This shared plan could not be found.",
      message: null,
      savedAt: null,
    };
  }
  if (!parsedName.success) {
    return {
      error: parsedName.error.issues[0]?.message ?? "Check the plan name.",
      message: null,
      savedAt: null,
    };
  }

  const membership = await db.circleMembership.findUnique({
    where: { circleId_userId: { circleId, userId: user.id } },
    select: { status: true },
  });
  if (!membership || membership.status !== "ACTIVE") {
    return {
      error: "You are not a member of this circle.",
      message: null,
      savedAt: null,
    };
  }

  const message = await db.message.findFirst({
    where: { id: messageId, circleId, type: "GROUP_BREAK" },
    select: { body: true },
  });
  if (!message) {
    return {
      error: "This shared plan could not be found.",
      message: null,
      savedAt: null,
    };
  }

  let body: unknown;
  try {
    body = JSON.parse(message.body);
  } catch {
    return {
      error: "This shared plan could not be read.",
      message: null,
      savedAt: null,
    };
  }

  const parsed = body as { kind?: unknown; slots?: unknown };
  const slots =
    parsed.kind === "break-plan" ? parseSavedPlanSlots(parsed.slots) : [];
  if (slots.length === 0) {
    return {
      error: "This shared plan has no usable break slots.",
      message: null,
      savedAt: null,
    };
  }

  try {
    const plan = await db.savedBreakPlan.create({
      data: {
        userId: user.id,
        name: parsedName.data.name,
        slots,
        alwaysKeep,
        lastAutoAppliedDayKey: null,
      },
    });

    revalidateSavedPlanPaths();

    return {
      error: null,
      message: alwaysKeep
        ? `Saved “${plan.name}”. It will auto-apply every day.`
        : `Saved “${plan.name}”.`,
      savedAt: Date.now(),
    };
  } catch {
    return {
      error: "Could not save this plan. Please try again.",
      message: null,
      savedAt: null,
    };
  }
}

export async function applySavedPlanAction(formData: FormData): Promise<void> {
  const user = await requireUser();
  const planId = formData.get("planId");
  if (typeof planId !== "string" || !planId) {
    redirect("/breaks?applied=0");
  }

  const plan = await db.savedBreakPlan.findFirst({
    where: { id: planId, userId: user.id },
  });
  if (!plan) redirect("/breaks?applied=0");

  const timeZone = user.timezone;
  const [config, snapshot] = await Promise.all([
    getEffectiveBreakConfig(user.id),
    getTodaySnapshot(user.id, timeZone),
  ]);
  if (!snapshot.shift) redirect("/breaks?applied=0");

  const candidates = resolveSavedPlanCandidates({
    slots: parseSavedPlanSlots(plan.slots),
    shift: snapshot.shift,
    allowOverlappingSlots: config.allowOverlappingSlots,
    existingSlots: snapshot.planSlots,
    timeZone,
  });

  if (candidates.length > 0) {
    const day = getZonedDayStart(snapshot.shift.windowStart, timeZone);
    await db.breakSlot.createMany({
      data: candidates.map((slot) => ({
        userId: user.id,
        breakPolicyId: config.policyId,
        day,
        plannedStart: slot.plannedStart,
        plannedDurationMinutes: slot.plannedDurationMinutes,
        note: slot.note,
        status: "PLANNED" as const,
      })),
    });
    if (plan.alwaysKeep) {
      await db.savedBreakPlan.update({
        where: { id: plan.id },
        data: { lastAutoAppliedDayKey: snapshot.shift.dayKey },
      });
    }
  }

  revalidateSavedPlanPaths();
  redirect(`/breaks?applied=${candidates.length}`);
}

export async function setSavedPlanAlwaysKeepAction(
  formData: FormData,
): Promise<void> {
  const user = await requireUser();
  const planId = formData.get("planId");
  if (typeof planId !== "string" || !planId) return;
  const alwaysKeep = formData.get("alwaysKeep") === "on";

  const updated = await db.savedBreakPlan.updateMany({
    where: { id: planId, userId: user.id },
    data: alwaysKeep
      ? { alwaysKeep: true, lastAutoAppliedDayKey: null }
      : { alwaysKeep: false },
  });
  if (updated.count > 0) revalidateSavedPlanPaths();
}

export async function deleteSavedPlanAction(formData: FormData): Promise<void> {
  const user = await requireUser();
  const planId = formData.get("planId");
  if (typeof planId !== "string" || !planId) return;

  const deleted = await db.savedBreakPlan.deleteMany({
    where: { id: planId, userId: user.id },
  });
  if (deleted.count > 0) revalidateSavedPlanPaths();
}
