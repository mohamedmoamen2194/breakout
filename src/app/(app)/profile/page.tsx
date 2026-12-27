import type { Metadata } from "next";
import {
  Building2,
  Clock3,
  LogOut,
  Palette,
  ShieldCheck,
  Sparkles,
  UserRound,
} from "lucide-react";
import { requireUser } from "@/lib/auth/current-user";
import { db } from "@/lib/db";
import { logoutAction } from "@/lib/actions/auth";
import { getEffectiveBreakConfig } from "@/lib/break-service";
import { PageHeader } from "@/components/ui/page-header";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Avatar } from "@/components/ui/avatar";
import { SectionHeading } from "@/components/ui/section-heading";
import { ThemeSelector } from "@/components/account/theme-selector";
import { ProfileForm } from "@/components/account/profile-form";
import { AvailabilityForm } from "@/components/account/availability-form";
import { NotificationPreferencesForm } from "@/components/account/notification-preferences-form";
import { PersonalSettingsForm } from "@/components/account/personal-settings-form";
import { CycleSettingsForm } from "@/components/account/cycle-settings-form";
import { formatClock } from "@/lib/utils";

export const metadata: Metadata = { title: "Profile" };

const roleLabel: Record<string, string> = {
  OWNER: "Owner",
  ADMIN: "Admin",
  MANAGER: "Manager",
  EMPLOYEE: "Employee",
};

export default async function ProfilePage() {
  const user = await requireUser();
  const membership = user.memberships[0] ?? null;

  const [config, departmentLink, preferences, availability, shifts] =
    await Promise.all([
    getEffectiveBreakConfig(user.id),
    db.employeeDepartment.findFirst({
      where: { userId: user.id },
      include: { department: true },
    }),
    db.notificationPreference.findMany({ where: { userId: user.id } }),
    db.availability.findFirst({
      where: {
        userId: user.id,
        OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
      },
      orderBy: { updatedAt: "desc" },
    }),
    db.shift.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "asc" },
    }),
  ]);

  const preferenceMap = Object.fromEntries(
    preferences.map((preference) => [preference.category, preference.inAppEnabled]),
  );

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Account"
        title="Profile"
        description="Your identity, sharing preferences, and how breaks work for you."
      />

      <div className="flex flex-col gap-5 lg:grid lg:grid-cols-2 lg:items-start">
        <div className="contents lg:block lg:space-y-5">
          <Card padding="lg" className="order-1 space-y-4">
            <div className="flex items-center gap-4">
              <Avatar
                name={user.displayName}
                src={user.avatarUrl}
                color={user.avatarColor}
                size="xl"
              />
              <div className="min-w-0">
                <h2 className="truncate font-display text-xl font-semibold text-on-surface">
                  {user.displayName}
                </h2>
                <p className="truncate text-sm text-on-surface-variant">
                  {user.jobTitle ?? "Team member"}
                </p>
                <p className="mt-1 truncate text-xs text-on-surface-variant">
                  {user.email}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {membership ? (
                <>
                  <Badge variant="secondary" size="md">
                    <Building2 className="size-3.5" aria-hidden="true" />
                    {membership.organization.name}
                  </Badge>
                  <Badge variant="outline" size="md">
                    {roleLabel[membership.role] ?? membership.role}
                  </Badge>
                </>
              ) : (
                <Badge variant="neutral" size="md">
                  No organization
                </Badge>
              )}
              {departmentLink ? (
                <Badge variant="neutral" size="md">
                  {departmentLink.department.name}
                </Badge>
              ) : null}
            </div>

            <div className="flex items-center gap-2 rounded-xl bg-surface-container-low px-3 py-2 text-xs text-on-surface-variant">
              <Clock3 className="size-3.5 shrink-0" aria-hidden="true" />
              Timezone: {user.timezone}
            </div>
          </Card>

          <Card padding="lg" className="order-3 space-y-3">
            <SectionHeading
              title="Appearance"
              action={<Palette className="size-4 text-on-surface-variant" />}
            />
            <ThemeSelector />
          </Card>

          <Card padding="lg" className="order-5 space-y-4">
            <SectionHeading title="Availability" />
            <p className="text-xs leading-5 text-on-surface-variant">
              Share a status with your circles or organization. Sharing stops
              automatically when the window ends, or you can turn it off any
              time.
            </p>
            <AvailabilityForm
              current={
                availability
                  ? {
                      status: availability.status,
                      note: availability.note,
                      expiresAtLabel: availability.expiresAt
                        ? formatClock(availability.expiresAt, user.timezone)
                        : null,
                    }
                  : null
              }
            />
          </Card>

          <Card
            padding="lg"
            className="order-7 flex items-center justify-between gap-3"
          >
            <div>
              <p className="text-sm font-semibold text-on-surface">
                Signed in as {user.displayName.split(" ")[0]}
              </p>
              <p className="text-xs text-on-surface-variant">
                End this session on this device.
              </p>
            </div>
            <form action={logoutAction}>
              <Button type="submit" variant="outline" size="sm">
                <LogOut aria-hidden="true" />
                Sign out
              </Button>
            </form>
          </Card>
        </div>

        <div className="contents lg:block lg:space-y-5">
          <Card padding="lg" className="order-2 space-y-4">
            <SectionHeading
              title="About you"
              action={<UserRound className="size-4 text-on-surface-variant" />}
            />
            <ProfileForm
              displayName={user.displayName}
              bio={user.profile?.bio ?? ""}
            />
          </Card>

          <Card padding="lg" className="order-4 space-y-4">
            <SectionHeading title="Break allowance" />
            <div className="flex items-start gap-3 rounded-xl bg-surface-container p-3">
              <ShieldCheck
                className="mt-0.5 size-4 shrink-0 text-primary"
                aria-hidden="true"
              />
              <div className="min-w-0 text-xs leading-5 text-on-surface-variant">
                {config.source === "organization" ? (
                  <>
                    <span className="block text-sm font-semibold text-on-surface">
                      {config.policyName ?? "Organization policy"}
                    </span>
                    Your organization sets the allowance:{" "}
                    {config.dailyAllowanceMinutes} minutes per day, with a{" "}
                    {config.warningThresholdMinutes}-minute warning. Personal
                    settings are overridden while this policy applies.
                  </>
                ) : (
                  <>
                    <span className="block text-sm font-semibold text-on-surface">
                      Personal settings
                    </span>
                    No organization policy is assigned, so you control your own
                    allowance and warnings.
                  </>
                )}
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-xl bg-surface-container-lowest p-3">
                <p className="font-display text-xl font-semibold text-primary">
                  {config.dailyAllowanceMinutes}
                </p>
                <p className="text-[11px] text-on-surface-variant">
                  min / day
                </p>
              </div>
              <div className="rounded-xl bg-surface-container-lowest p-3">
                <p className="font-display text-xl font-semibold text-on-surface">
                  {config.warningThresholdMinutes}
                </p>
                <p className="text-[11px] text-on-surface-variant">
                  min warning
                </p>
              </div>
              <div className="rounded-xl bg-surface-container-lowest p-3">
                <p className="font-display text-xl font-semibold text-on-surface">
                  {config.allowUnscheduledBreaks ? "On" : "Off"}
                </p>
                <p className="text-[11px] text-on-surface-variant">
                  unscheduled
                </p>
              </div>
            </div>

            {config.source === "personal" ? (
              <PersonalSettingsForm
                dailyAllowanceMinutes={
                  user.personalSettings?.dailyAllowanceMinutes ??
                  config.dailyAllowanceMinutes
                }
                warningThresholdMinutes={
                  user.personalSettings?.warningThresholdMinutes ??
                  config.warningThresholdMinutes
                }
                allowUnscheduledBreaks={
                  user.personalSettings?.allowUnscheduledBreaks ??
                  config.allowUnscheduledBreaks
                }
                shiftType={
                  user.personalSettings?.shiftType ?? "FLEXIBLE"
                }
                fixedStartTime={
                  user.personalSettings?.fixedStartTime ?? null
                }
                fixedEndTime={user.personalSettings?.fixedEndTime ?? null}
                flexibleShifts={shifts.map((shift) => ({
                  name: shift.name,
                  startTime: shift.startTime,
                  endTime: shift.endTime,
                }))}
              />
            ) : (
              <p className="flex items-start gap-1.5 text-xs text-on-surface-variant">
                <Sparkles className="mt-0.5 size-3 shrink-0" aria-hidden="true" />
                Personal break settings are hidden while an organization policy
                applies. Ask your admin if the policy needs to change.
              </p>
            )}
          </Card>

          <Card padding="lg" className="order-6 space-y-4">
            <SectionHeading title="Break cycle" />
            <p className="text-xs leading-5 text-on-surface-variant">
              Choose when your monthly break cycle starts. Cycle exceeding only
              counts time above each day&apos;s allowance.
            </p>
            <CycleSettingsForm
              cycleStartDay={user.personalSettings?.cycleStartDay ?? 1}
            />
          </Card>

          <Card padding="lg" className="order-8 space-y-4">
            <SectionHeading title="Notifications" />
            <NotificationPreferencesForm preferences={preferenceMap} />
          </Card>
        </div>
      </div>
    </div>
  );
}
