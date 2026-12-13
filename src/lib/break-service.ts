import "server-only";
import { cache } from "react";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/current-user";
import { addMinutes, startOfUtcDay } from "@/lib/utils";

export type EffectiveBreakConfig = {
  dailyAllowanceMinutes: number;
  warningThresholdMinutes: number;
  allowUnscheduledBreaks: boolean;
  allowOverlappingSlots: boolean;
  source: "organization" | "personal";
  policyId: string | null;
  policyName: string | null;
  organizationId: string | null;
  organizationName: string | null;
};

export { computeBreakTiming } from "@/lib/break-timing";
export type { BreakTiming } from "@/lib/break-timing";

export const getEffectiveBreakConfig = cache(
  async (userId: string): Promise<EffectiveBreakConfig> => {
    const currentUser = await getCurrentUser();
    const isCurrentUser = currentUser?.id === userId;

    const membership = isCurrentUser
      ? currentUser.memberships[0] ?? null
      : await db.organizationMembership.findFirst({
          where: { userId, status: "ACTIVE" },
          include: { organization: true },
          orderBy: { createdAt: "asc" },
        });

    if (membership) {
      const now = new Date();
      const assignment = await db.policyAssignment.findFirst({
        where: {
          targetType: "ORGANIZATION",
          targetId: membership.organizationId,
          effectiveFrom: { lte: now },
          OR: [{ effectiveUntil: null }, { effectiveUntil: { gt: now } }],
        },
        include: { policy: true },
        orderBy: { effectiveFrom: "desc" },
      });

      if (assignment) {
        return {
          dailyAllowanceMinutes: assignment.policy.dailyAllowanceMinutes,
          warningThresholdMinutes: assignment.policy.warningThresholdMinutes,
          allowUnscheduledBreaks: assignment.policy.allowUnscheduledBreaks,
          allowOverlappingSlots: assignment.policy.allowOverlappingSlots,
          source: "organization",
          policyId: assignment.policy.id,
          policyName: assignment.policy.name,
          organizationId: membership.organizationId,
          organizationName: membership.organization.name,
        };
      }
    }

    const personal = isCurrentUser
      ? currentUser.personalSettings
      : await db.personalBreakSettings.findUnique({ where: { userId } });

    return {
      dailyAllowanceMinutes: personal?.dailyAllowanceMinutes ?? 60,
      warningThresholdMinutes: personal?.warningThresholdMinutes ?? 5,
      allowUnscheduledBreaks: personal?.allowUnscheduledBreaks ?? true,
      allowOverlappingSlots: false,
      source: "personal",
      policyId: null,
      policyName: null,
      organizationId: membership?.organizationId ?? null,
      organizationName: membership?.organization.name ?? null,
    };
  },
);

export const getActiveSession = cache(async (userId: string) => {
  return db.breakSession.findFirst({
    where: { userId, status: "RUNNING", endedAt: null },
    orderBy: { startedAt: "desc" },
  });
});

export const getTodaySnapshot = cache(
  async (userId: string, now: Date = new Date()) => {
    const dayStart = startOfUtcDay(now);
    const dayEnd = addMinutes(dayStart, 24 * 60);

    const [slots, sessions] = await Promise.all([
      db.breakSlot.findMany({
        where: {
          userId,
          status: "PLANNED",
          day: { gte: dayStart, lt: dayEnd },
        },
        orderBy: { plannedStart: "asc" },
      }),
      db.breakSession.findMany({
        where: {
          userId,
          startedAt: { gte: dayStart, lt: dayEnd },
        },
        orderBy: { startedAt: "desc" },
      }),
    ]);

    const completed = sessions.filter(
      (session) => session.status === "COMPLETED",
    );
    const active =
      sessions.find((session) => session.status === "RUNNING") ?? null;

    const usedMinutes = completed.reduce(
      (total, session) => total + (session.actualDurationMinutes ?? 0),
      0,
    );
    const plannedMinutes = slots.reduce(
      (total, slot) => total + slot.plannedDurationMinutes,
      0,
    );

    return {
      dayStart,
      dayEnd,
      slots,
      sessions,
      active,
      completed,
      usedMinutes,
      plannedMinutes,
    };
  },
);

export function minutesBetween(start: Date, end: Date): number {
  return Math.max(1, Math.round((end.getTime() - start.getTime()) / 60_000));
}
