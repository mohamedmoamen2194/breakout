"use server";

import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { createSession, destroySession } from "@/lib/auth/session";
import {
  parseFlexibleShiftsJson,
  TIME_PATTERN,
} from "@/lib/shifts";

export type AuthState = { error: string | null };

const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[^\s@]+@[^\s@]+\.[^\s@]+$/, "Enter a valid email address.");

const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Enter your password."),
});

const registerSchema = z
  .object({
    displayName: z
      .string()
      .trim()
      .min(2, "Enter your name (at least 2 characters).")
      .max(60, "That name is too long."),
    email: emailSchema,
    password: z
      .string()
      .min(8, "Use at least 8 characters for your password.")
      .max(100, "That password is too long."),
    confirmPassword: z.string(),
    organizationId: z.string().default("none"),
    newOrganizationName: z.string().default(""),
    timezone: z.string().default("UTC"),
    dailyAllowanceMinutes: z.coerce
      .number()
      .int("Enter a whole number of minutes.")
      .min(15, "Use at least 15 minutes for your break allowance.")
      .max(480, "Keep the daily allowance under 8 hours."),
    shiftType: z.enum(["FIXED", "FLEXIBLE"], {
      message: "Choose a shift type.",
    }),
    fixedStartTime: z.string().trim().default(""),
    fixedEndTime: z.string().trim().default(""),
    flexibleShifts: z.string().default("[]"),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match.",
    path: ["confirmPassword"],
  })
  .superRefine((data, ctx) => {
    if (data.organizationId === "create-new") {
      if (!data.newOrganizationName?.trim()) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Enter an organization name.",
          path: ["newOrganizationName"],
        });
      }
    }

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
          message: "The from and to times for your fixed shift cannot be the same.",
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
  });

const ACCENTS = [
  "#D9381E",
  "#F5B700",
  "#8D464A",
  "#006D3F",
  "#795900",
  "#B51D04",
];

export async function loginAction(
  _previous: AuthState,
  formData: FormData,
): Promise<AuthState> {
  let userId = "";
  let userEmail = "";

  try {
    const parsed = loginSchema.safeParse({
      email: formData.get("email"),
      password: formData.get("password"),
    });

    if (!parsed.success) {
      return { error: parsed.error.issues[0]?.message ?? "Check your details." };
    }

    const user = await db.user.findUnique({
      where: { email: parsed.data.email },
    });

    const validPassword = user
      ? await bcrypt.compare(parsed.data.password, user.passwordHash)
      : false;

    if (!user || !validPassword) {
      return { error: "Email or password is incorrect." };
    }

    if (user.status !== "ACTIVE") {
      return { error: "This account is not available right now." };
    }

    userId = user.id;
    userEmail = user.email;

    await db.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });
  } catch {
    return { error: "Unable to sign in. Please try again." };
  }

  await createSession({ userId, email: userEmail });
  redirect("/home");
}

export async function registerAction(
  _previous: AuthState,
  formData: FormData,
): Promise<AuthState> {
  let userId = "";
  let userEmail = "";

  try {
    const parsed = registerSchema.safeParse({
      displayName: formData.get("displayName"),
      email: formData.get("email"),
      password: formData.get("password"),
      confirmPassword: formData.get("confirmPassword"),
      organizationId: formData.get("organizationId") ?? "none",
      newOrganizationName: formData.get("newOrganizationName") ?? "",
      timezone: formData.get("timezone") ?? "UTC",
      dailyAllowanceMinutes: formData.get("dailyAllowanceMinutes"),
      shiftType: formData.get("shiftType") ?? "FLEXIBLE",
      fixedStartTime: formData.get("fixedStartTime") ?? "",
      fixedEndTime: formData.get("fixedEndTime") ?? "",
      flexibleShifts: formData.get("flexibleShifts") ?? "[]",
    });

    if (!parsed.success) {
      return { error: parsed.error.issues[0]?.message ?? "Check your details." };
    }

    const existing = await db.user.findUnique({
      where: { email: parsed.data.email },
      select: { id: true },
    });

    if (existing) {
      return {
        error:
          "We could not create an account with those details. If you already have one, try signing in.",
      };
    }

    const passwordHash = await bcrypt.hash(parsed.data.password, 10);
    const accent =
      ACCENTS[parsed.data.displayName.length % ACCENTS.length] ?? ACCENTS[0];
    const flexibleShifts =
      parsed.data.shiftType === "FLEXIBLE"
        ? parseFlexibleShiftsJson(parsed.data.flexibleShifts).shifts
        : [];

    let organizationId: string | null = null;
    let membershipRole: "OWNER" | "ADMIN" | "MANAGER" | "EMPLOYEE" = "EMPLOYEE";

    if (parsed.data.organizationId === "create-new") {
      const newOrg = await db.organization.create({
        data: {
          name: parsed.data.newOrganizationName.trim(),
          slug: parsed.data.newOrganizationName
            .trim()
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/^-|-$/g, ""),
          status: "ACTIVE",
        },
      });
      organizationId = newOrg.id;
      membershipRole = "OWNER";
    } else if (parsed.data.organizationId && parsed.data.organizationId !== "none") {
      organizationId = parsed.data.organizationId;
      membershipRole = "EMPLOYEE";
    }

    const user = await db.user.create({
      data: {
        email: parsed.data.email,
        displayName: parsed.data.displayName,
        passwordHash,
        avatarColor: accent,
        timezone: parsed.data.timezone,
        profile: { create: {} },
        personalSettings: {
          create: {
            dailyAllowanceMinutes: parsed.data.dailyAllowanceMinutes,
            shiftType: parsed.data.shiftType,
            fixedStartTime:
              parsed.data.shiftType === "FIXED"
                ? parsed.data.fixedStartTime
                : null,
            fixedEndTime:
              parsed.data.shiftType === "FIXED"
                ? parsed.data.fixedEndTime
                : null,
            timezone: parsed.data.timezone,
          },
        },
        shifts:
          flexibleShifts.length > 0
            ? {
                create: flexibleShifts.map((shift) => ({
                  name: shift.name,
                  startTime: shift.startTime,
                  endTime: shift.endTime,
                  durationMinutes: shift.durationMinutes,
                })),
              }
            : undefined,
        memberships:
          organizationId
            ? {
                create: {
                  organizationId,
                  role: membershipRole,
                  status: "ACTIVE",
                },
              }
            : undefined,
        notificationPreferences: {
          create: [
            { category: "break", inAppEnabled: true, pushEnabled: false },
            { category: "circles", inAppEnabled: true, pushEnabled: false },
            { category: "invitations", inAppEnabled: true, pushEnabled: false },
          ],
        },
        notifications: {
          create: {
            type: "BREAK_COMPLETED",
            title: "Welcome to BreakOut",
            body: "Set up your break allowance and plan your first break when you are ready.",
            href: "/profile",
          },
        },
      },
    });

    userId = user.id;
    userEmail = user.email;
  } catch {
    return { error: "Unable to create account. Please try again." };
  }

  await createSession({ userId, email: userEmail });
  redirect("/home");
}

export async function getOrganizations() {
  const organizations = await db.organization.findMany({
    where: { status: "ACTIVE" },
    select: { id: true, name: true },
    orderBy: { name: "asc" },
    take: 50,
  });
  return organizations;
}

export async function logoutAction(): Promise<void> {
  await destroySession();
  redirect("/login");
}
