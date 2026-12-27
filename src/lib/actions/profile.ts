"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth/current-user";
import { parseFlexibleShiftsJson, TIME_PATTERN } from "@/lib/shifts";

export type ProfileActionState = {
  error: string | null;
  message: string | null;
};

const availabilitySchema = z.object({
  status: z.enum(["AVAILABLE", "ON_BREAK", "BUSY", "AWAY"]),
  note: z.string().trim().max(120, "Keep the note under 120 characters."),
  duration: z.coerce.number().int().min(15).max(480),
  audience: z.enum(["CIRCLE", "ORGANIZATION"]),
});

export async function updateAvailabilityAction(
  _previous: ProfileActionState,
  formData: FormData,
): Promise<ProfileActionState> {
  const user = await requireUser();
  const parsed = availabilitySchema.safeParse({
    status: formData.get("status"),
    note: formData.get("note") ?? "",
    duration: formData.get("duration"),
    audience: formData.get("audience"),
  });

  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Check the availability details.",
      message: null,
    };
  }

  const expiresAt = new Date(Date.now() + parsed.data.duration * 60_000);

  await db.availability.create({
    data: {
      userId: user.id,
      status: parsed.data.status,
      note: parsed.data.note || null,
      audience: parsed.data.audience,
      startsAt: new Date(),
      expiresAt,
    },
  });

  revalidatePath("/profile");
  revalidatePath("/home");
  revalidatePath("/circles");

  return {
    error: null,
    message: "Availability updated. Only people in your selected audience can see it.",
  };
}

export async function clearAvailabilityAction(): Promise<void> {
  const user = await requireUser();

  await db.availability.deleteMany({ where: { userId: user.id } });

  revalidatePath("/profile");
  revalidatePath("/home");
  revalidatePath("/circles");
}

const profileSchema = z.object({
  displayName: z
    .string()
    .trim()
    .min(2, "Enter your name (at least 2 characters).")
    .max(60, "That name is too long."),
  bio: z.string().trim().max(280, "Keep your bio under 280 characters."),
});

export async function updateProfileAction(
  _previous: ProfileActionState,
  formData: FormData,
): Promise<ProfileActionState> {
  const user = await requireUser();
  const parsed = profileSchema.safeParse({
    displayName: formData.get("displayName"),
    bio: formData.get("bio") ?? "",
  });

  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Check your profile details.",
      message: null,
    };
  }

  await db.user.update({
    where: { id: user.id },
    data: {
      displayName: parsed.data.displayName,
      profile: {
        upsert: {
          create: { bio: parsed.data.bio || null },
          update: { bio: parsed.data.bio || null },
        },
      },
    },
  });

  revalidatePath("/profile");
  revalidatePath("/home");

  return { error: null, message: "Profile updated." };
}

const preferenceCategories = ["break", "circles", "invitations"] as const;

export async function updateNotificationPreferencesAction(
  _previous: ProfileActionState,
  formData: FormData,
): Promise<ProfileActionState> {
  const user = await requireUser();

  await Promise.all(
    preferenceCategories.map((category) =>
      db.notificationPreference.upsert({
        where: { userId_category: { userId: user.id, category } },
        update: {
          inAppEnabled: formData.get(`category-${category}`) === "on",
        },
        create: {
          userId: user.id,
          category,
          inAppEnabled: formData.get(`category-${category}`) === "on",
          pushEnabled: false,
        },
      }),
    ),
  );

  revalidatePath("/profile");
  revalidatePath("/activity");

  return {
    error: null,
    message: "Notification preferences saved.",
  };
}

export async function updateBreakCycleStartDayAction(
  _previous: ProfileActionState,
  formData: FormData,
): Promise<ProfileActionState> {
  const user = await requireUser();
  const parsed = z
    .object({
      cycleStartDay: z.coerce
        .number()
        .int()
        .min(1, "Choose a cycle start day between 1 and 31.")
        .max(31, "Choose a cycle start day between 1 and 31."),
    })
    .safeParse({
      cycleStartDay: formData.get("cycleStartDay"),
    });

  if (!parsed.success) {
    return {
      error:
        parsed.error.issues[0]?.message ??
        "Choose a cycle start day between 1 and 31.",
      message: null,
    };
  }

  await db.personalBreakSettings.upsert({
    where: { userId: user.id },
    update: { cycleStartDay: parsed.data.cycleStartDay },
    create: {
      userId: user.id,
      cycleStartDay: parsed.data.cycleStartDay,
      timezone: user.timezone,
    },
  });

  revalidatePath("/profile");
  revalidatePath("/breaks");
  revalidatePath("/home");
  revalidatePath("/breaks/exceeding", "layout");

  return {
    error: null,
    message: `Break cycles now start on day ${parsed.data.cycleStartDay} of each month.`,
  };
}

export async function updatePersonalBreakSettingsAction(
  _previous: ProfileActionState,
  formData: FormData,
): Promise<ProfileActionState> {
  const user = await requireUser();

  const activeMembership = user.memberships[0];
  if (activeMembership) {
    const assignment = await db.policyAssignment.findFirst({
      where: {
        targetType: "ORGANIZATION",
        targetId: activeMembership.organizationId,
      },
    });
    if (assignment) {
      return {
        error:
          "Your break allowance is controlled by your company policy. Contact an administrator to change it.",
        message: null,
      };
    }
  }

  const parsed = z
    .object({
      dailyAllowanceMinutes: z.coerce
        .number()
        .int()
        .min(15, "Use at least 15 minutes.")
        .max(480, "Keep the daily allowance under 8 hours."),
      warningThresholdMinutes: z.coerce
        .number()
        .int()
        .min(0, "Warning threshold cannot be negative.")
        .max(60, "Keep the warning threshold under 60 minutes."),
      shiftType: z.enum(["FIXED", "FLEXIBLE"], {
        message: "Choose a shift type.",
      }),
      fixedStartTime: z.string().trim().default(""),
      fixedEndTime: z.string().trim().default(""),
      flexibleShifts: z.string().default("[]"),
    })
    .superRefine((data, ctx) => {
      if (data.shiftType === "FIXED") {
        if (
          !TIME_PATTERN.test(data.fixedStartTime) ||
          !TIME_PATTERN.test(data.fixedEndTime)
        ) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: "Pick valid from and to times for your fixed shift.",
            path: ["fixedStartTime"],
          });
        } else if (data.fixedStartTime === data.fixedEndTime) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message:
              "The from and to times for your fixed shift cannot be the same.",
            path: ["fixedEndTime"],
          });
        }
      } else {
        const parsedShifts = parseFlexibleShiftsJson(data.flexibleShifts);
        if (parsedShifts.error) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: parsedShifts.error,
            path: ["flexibleShifts"],
          });
        }
      }
    })
    .safeParse({
      dailyAllowanceMinutes: formData.get("dailyAllowanceMinutes"),
      warningThresholdMinutes: formData.get("warningThresholdMinutes"),
      shiftType: formData.get("shiftType") ?? "FLEXIBLE",
      fixedStartTime: formData.get("fixedStartTime") ?? "",
      fixedEndTime: formData.get("fixedEndTime") ?? "",
      flexibleShifts: formData.get("flexibleShifts") ?? "[]",
    });

  if (!parsed.success) {
    return {
      error:
        parsed.error.issues[0]?.message ?? "Check the allowance values.",
      message: null,
    };
  }

  const allowUnscheduledBreaks =
    formData.get("allowUnscheduledBreaks") === "on";
  const flexibleShifts =
    parsed.data.shiftType === "FLEXIBLE"
      ? parseFlexibleShiftsJson(parsed.data.flexibleShifts).shifts
      : [];
  const fixedStartTime =
    parsed.data.shiftType === "FIXED" ? parsed.data.fixedStartTime : null;
  const fixedEndTime =
    parsed.data.shiftType === "FIXED" ? parsed.data.fixedEndTime : null;

  await db.$transaction(async (tx) => {
    await tx.personalBreakSettings.upsert({
      where: { userId: user.id },
      update: {
        dailyAllowanceMinutes: parsed.data.dailyAllowanceMinutes,
        warningThresholdMinutes: parsed.data.warningThresholdMinutes,
        allowUnscheduledBreaks,
        shiftType: parsed.data.shiftType,
        fixedStartTime,
        fixedEndTime,
      },
      create: {
        userId: user.id,
        dailyAllowanceMinutes: parsed.data.dailyAllowanceMinutes,
        warningThresholdMinutes: parsed.data.warningThresholdMinutes,
        allowUnscheduledBreaks,
        shiftType: parsed.data.shiftType,
        fixedStartTime,
        fixedEndTime,
        timezone: user.timezone,
      },
    });

    await tx.shift.deleteMany({ where: { userId: user.id } });
    if (flexibleShifts.length > 0) {
      await tx.shift.createMany({
        data: flexibleShifts.map((shift) => ({
          userId: user.id,
          name: shift.name,
          startTime: shift.startTime,
          endTime: shift.endTime,
          durationMinutes: shift.durationMinutes,
        })),
      });
    }
  });

  revalidatePath("/profile");
  revalidatePath("/breaks");
  revalidatePath("/home");

  return { error: null, message: "Personal break settings saved." };
}
