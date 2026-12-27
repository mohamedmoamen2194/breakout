"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireUserLite } from "@/lib/auth/current-user";
import { getTodayShift } from "@/lib/break-service";
import { getZonedDateKey } from "@/lib/utils";
import {
  FIXED_SHIFT_NAME,
  shiftDurationMinutes,
  TIME_PATTERN,
} from "@/lib/shifts";

export type DailyShiftActionState = {
  error: string | null;
  message: string | null;
  savedAt: number | null;
};

export async function clearDailyShiftAction(): Promise<void> {
  const user = await requireUserLite();
  const todayShift = await getTodayShift(user.id, user.timezone);
  const dayKey =
    todayShift?.dayKey ?? getZonedDateKey(new Date(), user.timezone);

  await db.dailyShiftSelection.deleteMany({
    where: { userId: user.id, dayKey },
  });

  revalidatePath("/home");
  revalidatePath("/breaks");
  revalidatePath("/breaks/active");
}

export async function setDailyShiftAction(
  _previous: DailyShiftActionState,
  formData: FormData,
): Promise<DailyShiftActionState> {
  const user = await requireUserLite();
  const shiftId = formData.get("shiftId");
  const now = new Date();
  const dayKey = getZonedDateKey(now, user.timezone);

  if (typeof shiftId !== "string" || !shiftId) {
    return {
      error: "Choose a shift for today.",
      message: null,
      savedAt: null,
    };
  }

  const settings = user.personalSettings;
  if (!settings) {
    return {
      error: "Set up your shift in profile first.",
      message: null,
      savedAt: null,
    };
  }

  let name: string;
  let startTime: string;
  let endTime: string;
  let resolvedShiftId: string | null = null;

  if (settings.shiftType === "FIXED") {
    if (shiftId !== "fixed") {
      return {
        error: "Choose your fixed shift for today.",
        message: null,
        savedAt: null,
      };
    }
    startTime = settings.fixedStartTime ?? "";
    endTime = settings.fixedEndTime ?? "";
    name = FIXED_SHIFT_NAME;
  } else {
    const shift = await db.shift.findFirst({
      where: { id: shiftId, userId: user.id },
    });
    if (!shift) {
      return {
        error: "That shift could not be found. Refresh and try again.",
        message: null,
        savedAt: null,
      };
    }
    resolvedShiftId = shift.id;
    name = shift.name;
    startTime = shift.startTime;
    endTime = shift.endTime;
  }

  const durationMinutes = shiftDurationMinutes(startTime, endTime);
  if (
    !TIME_PATTERN.test(startTime) ||
    !TIME_PATTERN.test(endTime) ||
    durationMinutes <= 0
  ) {
    return {
      error: "Your shift hours are incomplete. Update them in profile first.",
      message: null,
      savedAt: null,
    };
  }

  await db.dailyShiftSelection.upsert({
    where: { userId_dayKey: { userId: user.id, dayKey } },
    update: {
      shiftId: resolvedShiftId,
      name,
      startTime,
      endTime,
      durationMinutes,
    },
    create: {
      userId: user.id,
      dayKey,
      shiftId: resolvedShiftId,
      name,
      startTime,
      endTime,
      durationMinutes,
    },
  });

  revalidatePath("/home");
  revalidatePath("/breaks");
  revalidatePath("/breaks/active");

  return {
    error: null,
    message: `${name} selected for today.`,
    savedAt: Date.now(),
  };
}
