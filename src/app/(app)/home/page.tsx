import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  Bell,
  CalendarClock,
  CheckCircle2,
  Coffee,
  Play,
  Timer,
  Users,
} from "lucide-react";
import { requireUser } from "@/lib/auth/current-user";
import { db } from "@/lib/db";
import {
  getAllowanceForShift,
  getEffectiveBreakConfig,
  getShiftOptions,
  getTodaySnapshot,
} from "@/lib/break-service";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { SectionHeading } from "@/components/ui/section-heading";
import { Avatar, AvatarGroup } from "@/components/ui/avatar";
import { EmptyState } from "@/components/ui/empty-state";
import { StartBreakButton } from "@/components/break/start-break-button";
import { DailyShiftPicker } from "@/components/shifts/daily-shift-picker";
import { FixedShiftSummary } from "@/components/shifts/fixed-shift-summary";
import { getShiftElapsedMinutes } from "@/lib/shifts";
import {
  cn,
  formatClock,
  formatDayLabel,
  formatMinutes,
  formatRelativeTime,
  formatTimeRange,
} from "@/lib/utils";

export const metadata: Metadata = { title: "Home" };

const availabilityTone = {
  AVAILABLE: "success",
  ON_BREAK: "warning",
  BUSY: "neutral",
  AWAY: "outline",
} as const;

const availabilityLabel = {
  AVAILABLE: "Available",
  ON_BREAK: "On break",
  BUSY: "Busy",
  AWAY: "Away",
} as const;

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ ended?: string; exceeded?: string }>;
}) {
  const user = await requireUser();
  const params = await searchParams;
  const now = new Date();
  const timeZone = user.timezone;
  const orgIds = user.memberships.map((membership) => membership.organizationId);

  const [
    config,
    snapshot,
    circles,
    notifications,
    recentSessions,
    availability,
    shiftSetup,
  ] = await Promise.all([
      getEffectiveBreakConfig(user.id),
      getTodaySnapshot(user.id, timeZone),
      db.circle.findMany({
        where: {
          memberships: { some: { userId: user.id, status: "ACTIVE" } },
        },
        include: {
          memberships: {
            where: { status: "ACTIVE" },
            include: {
              user: {
                select: {
                  id: true,
                  displayName: true,
                  avatarColor: true,
                  avatarUrl: true,
                },
              },
            },
          },
          messages: {
            orderBy: { createdAt: "desc" },
            take: 1,
            include: { sender: { select: { displayName: true } } },
          },
        },
        orderBy: { updatedAt: "desc" },
        take: 3,
      }),
      db.notification.findMany({
        where: { recipientId: user.id },
        orderBy: { createdAt: "desc" },
        take: 4,
      }),
      db.breakSession.findMany({
        where: { userId: user.id, status: "COMPLETED" },
        orderBy: { startedAt: "desc" },
        take: 3,
      }),
      db.availability.findMany({
        where: {
          userId: { not: user.id },
          user: {
            circleMemberships: {
              some: {
                status: "ACTIVE",
                circle: {
                  memberships: {
                    some: { userId: user.id, status: "ACTIVE" },
                  },
                },
              },
            },
          },
          AND: [
            {
              OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
            },
            {
              OR: [
                { audience: "CIRCLE" },
                ...(orgIds.length > 0
                  ? [
                      {
                        audience: "ORGANIZATION" as const,
                        user: {
                          memberships: {
                            some: { organizationId: { in: orgIds } },
                          },
                        },
                      },
                    ]
                  : []),
              ],
            },
          ],
        },
        orderBy: { updatedAt: "desc" },
        include: {
          user: {
            select: {
              id: true,
              displayName: true,
              avatarColor: true,
              avatarUrl: true,
            },
          },
        },
      }),
      getShiftOptions(
        user.id,
        user.personalSettings
          ? {
              shiftType: user.personalSettings.shiftType,
              fixedStartTime: user.personalSettings.fixedStartTime,
              fixedEndTime: user.personalSettings.fixedEndTime,
            }
          : null,
      ),
    ]);

  const sharedAvailability = availability.filter(
    (item, index, all) =>
      all.findIndex((candidate) => candidate.userId === item.userId) === index,
  );

  const firstName = user.displayName.split(" ")[0];
  const hour = Number(
    new Intl.DateTimeFormat("en-GB", {
      hour: "numeric",
      hour12: false,
      timeZone,
    }).format(now),
  );
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";

  const allowanceMinutes = getAllowanceForShift(
    config.dailyAllowanceMinutes,
    snapshot.shift,
  );
  const remainingMinutes = Math.max(
    0,
    allowanceMinutes - snapshot.usedMinutes,
  );
  const unallocatedMinutes = Math.max(
    0,
    remainingMinutes - snapshot.plannedMinutes,
  );
  const usedPercentage =
    (snapshot.usedMinutes / Math.max(1, allowanceMinutes)) * 100;
  const nextSlot = snapshot.slots[0] ?? null;
  const active = snapshot.active;
  const endingSoon = nextSlot
    ? (new Date(nextSlot.plannedStart).getTime() - now.getTime()) / 60_000
    : null;

  return (
    <div className="space-y-6">
      {params.ended ? (
        <div
          role="status"
          className={cn(
            "flex items-start gap-2 rounded-xl px-4 py-3 text-sm",
            params.exceeded
              ? "bg-warning-container text-on-warning-container"
              : "bg-success-container text-on-success-container",
          )}
        >
          {params.exceeded ? (
            <Timer className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          ) : (
            <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          )}
          <span>
            Break saved — {params.ended} minutes recorded.
            {params.exceeded
              ? " You have gone over your daily allowance. Tomorrow is a fresh start."
              : " Your allowance and history are up to date."}
          </span>
        </div>
      ) : null}

      <PageHeader
        eyebrow={formatDayLabel(now, timeZone)}
        title={`${greeting}, ${firstName}.`}
        description={
          !snapshot.shift
            ? shiftSetup.shiftType === "FIXED"
              ? "Set your fixed shift hours in profile so your break allowance is counted over its hours."
              : "Choose your shift for today so your break allowance is counted over its hours."
            : remainingMinutes > 0
              ? `You have ${formatMinutes(remainingMinutes)} of break time left today, with ${formatMinutes(unallocatedMinutes)} still unplanned.`
              : "You have used your full break allowance today. Make the rest of the day count."
        }
      />

      {shiftSetup.shiftType === "FLEXIBLE" ? (
        <DailyShiftPicker
          options={shiftSetup.options}
          shiftType={shiftSetup.shiftType}
          nowIso={now.toISOString()}
          timeZone={timeZone}
          selected={
            snapshot.shift
              ? {
                  dayKey: snapshot.shift.dayKey,
                  shiftId: snapshot.shift.shiftId,
                  name: snapshot.shift.name,
                  startTime: snapshot.shift.startTime,
                  endTime: snapshot.shift.endTime,
                  durationMinutes: snapshot.shift.durationMinutes,
                  windowStart: snapshot.shift.windowStart.toISOString(),
                  windowEnd: snapshot.shift.windowEnd.toISOString(),
                  elapsedMinutes: getShiftElapsedMinutes(snapshot.shift, now),
                }
              : null
          }
        />
      ) : snapshot.shift ? (
        <FixedShiftSummary
          shift={{
            name: snapshot.shift.name,
            startTime: snapshot.shift.startTime,
            endTime: snapshot.shift.endTime,
            durationMinutes: snapshot.shift.durationMinutes,
            windowStart: snapshot.shift.windowStart.toISOString(),
            windowEnd: snapshot.shift.windowEnd.toISOString(),
          }}
          initialElapsedMinutes={getShiftElapsedMinutes(snapshot.shift, now)}
        />
      ) : null}

      <div
        className={cn(
          "grid gap-5",
          snapshot.shift && "lg:grid-cols-[1.4fr_1fr]",
        )}
      >
        <Card
          padding="none"
          className="overflow-hidden border-2 border-on-background shadow-[6px_6px_0_0_var(--on-background)]"
        >
          <div className="grid sm:grid-cols-[1.35fr_0.65fr]">
            <div className="p-6 sm:p-8">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <p className="label-overline font-mono text-primary">
                  Today&apos;s allowance
                </p>
                <Badge variant="outline" size="md" className="shrink-0">
                  {config.source === "organization" ? "Company policy" : "Personal"}
                </Badge>
              </div>

              <p className="mt-4 flex flex-wrap items-baseline gap-x-3 gap-y-1 font-mono text-[64px] font-bold leading-none tracking-[-0.05em] font-tabular text-on-surface sm:text-[76px]">
                {remainingMinutes}
                <span className="text-sm font-semibold uppercase tracking-[0.12em] text-on-surface-variant">
                  min left
                </span>
              </p>

              <div className="mt-6 h-3 w-full overflow-hidden bg-surface-container-high">
                <div
                  className="h-full bg-primary transition-[width] duration-500"
                  style={{ width: `${Math.min(100, usedPercentage)}%` }}
                />
              </div>
              <div className="mt-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-on-surface-variant">
                <span>
                  {formatMinutes(snapshot.usedMinutes)} used of{" "}
                  {formatMinutes(allowanceMinutes)}
                </span>
                <span>{formatMinutes(snapshot.plannedMinutes)} planned</span>
              </div>
            </div>

            <div className="flex flex-col justify-between gap-5 border-t border-outline-variant bg-surface-container-low p-6 sm:border-l sm:border-t-0">
              <dl className="space-y-3">
                <div className="flex items-baseline justify-between gap-3 border-b border-outline-variant pb-2">
                  <dt className="text-xs text-on-surface-variant">Unplanned</dt>
                  <dd className="font-mono text-sm font-semibold text-on-surface">
                    {formatMinutes(unallocatedMinutes)}
                  </dd>
                </div>
                <div className="flex items-baseline justify-between gap-3 border-b border-outline-variant pb-2">
                  <dt className="text-xs text-on-surface-variant">Break slots</dt>
                  <dd className="font-mono text-sm font-semibold text-on-surface">
                    {snapshot.slots.length}
                  </dd>
                </div>
                <div className="flex items-baseline justify-between gap-3">
                  <dt className="text-xs text-on-surface-variant">Warning at</dt>
                  <dd className="font-mono text-sm font-semibold text-on-surface">
                    {config.warningThresholdMinutes} min
                  </dd>
                </div>
              </dl>

              <div className="space-y-1 border-t border-outline-variant pt-3">
                <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-on-surface-variant">
                  {config.source === "organization" ? "Policy" : "Workspace"}
                </p>
                <p className="text-sm font-semibold text-on-surface">
                  {config.policyName ?? config.organizationName ?? "Personal tracking"}
                </p>
                {config.organizationName && config.policyName ? (
                  <p className="text-xs text-on-surface-variant">
                    {config.organizationName}
                  </p>
                ) : null}
              </div>
            </div>
          </div>
        </Card>

        {snapshot.shift ? (
          <Card
            variant="secondary"
            padding="lg"
            className="flex flex-col justify-between gap-5 border-2 border-on-background"
          >
            <div className="space-y-2">
              <p className="label-overline font-mono text-on-secondary-container">
                {active ? "Break in progress" : "Your next move"}
              </p>
              <CardTitle className="text-[24px] leading-tight text-on-secondary-container">
                {active
                  ? "You are on a break right now."
                  : remainingMinutes > 0
                    ? "Ready for a breather?"
                    : "Allowance complete for today."}
              </CardTitle>
              <p className="text-sm leading-6 text-on-secondary-container">
                {active
                  ? "The timer keeps running from the server-side start time, even if you close the app."
                  : remainingMinutes > 0
                    ? nextSlot
                      ? `Planned next: ${formatTimeRange(nextSlot.plannedStart, nextSlot.plannedDurationMinutes, timeZone)}.`
                      : "No slots planned — start a flexible 15-minute break or plan one first."
                    : "You can still plan tomorrow. Your history stays available for review."}
              </p>
            </div>

            {active ? (
              <Link
                href="/breaks/active"
                className={buttonVariants({ variant: "primary", size: "lg" })}
              >
                <Timer aria-hidden="true" />
                View active break
              </Link>
            ) : remainingMinutes > 0 ? (
              <StartBreakButton label="Start break" />
            ) : (
              <Link
                href="/breaks"
                className={buttonVariants({ variant: "outline", size: "lg" })}
              >
                Open break planner
                <ArrowRight aria-hidden="true" />
              </Link>
            )}
          </Card>
        ) : null}
      </div>

      <div className="grid gap-5 lg:grid-cols-[1.35fr_1fr]">
        <Card padding="lg" className="space-y-4">
          <SectionHeading
            title="Upcoming breaks"
            action={
              <Link
                href="/breaks"
                className="text-xs font-semibold text-primary hover:underline"
              >
                Plan breaks
              </Link>
            }
          />

          {snapshot.slots.length === 0 ? (
            <EmptyState
              icon={<CalendarClock />}
              title="No breaks planned yet"
              description="Split your allowance into slots so breaks fit around meetings and focus time."
              action={
                <Link
                  href="/breaks"
                  className={buttonVariants({ variant: "primary", size: "sm" })}
                >
                  Add a slot
                </Link>
              }
            />
          ) : (
            <ul className="divide-y divide-outline-variant/60">
              {snapshot.slots.map((slot) => (
                <li key={slot.id} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
                  <span className="flex size-11 shrink-0 flex-col items-center justify-center rounded-xl bg-surface-container-high">
                    <Coffee className="size-4 text-primary" aria-hidden="true" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-on-surface">
                      {formatTimeRange(slot.plannedStart, slot.plannedDurationMinutes, timeZone)}
                    </p>
                    <p className="truncate text-xs text-on-surface-variant">
                      {slot.note ?? `${slot.plannedDurationMinutes} minute break`}
                    </p>
                  </div>
                  {slot.id === nextSlot?.id && endingSoon !== null ? (
                    <Badge
                      variant={endingSoon <= 10 ? "warning" : "secondary"}
                      size="md"
                    >
                      {endingSoon <= 0
                        ? "Now"
                        : `in ${Math.max(1, Math.round(endingSoon))}m`}
                    </Badge>
                  ) : (
                    <Badge variant="neutral" size="md">
                      {formatMinutes(slot.plannedDurationMinutes)}
                    </Badge>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card padding="lg" className="space-y-4">
          <SectionHeading
            title="Who is around"
            action={
              <Link
                href="/circles"
                className="text-xs font-semibold text-primary hover:underline"
              >
                Circles
              </Link>
            }
          />

          {sharedAvailability.length === 0 ? (
            <EmptyState
              icon={<Users />}
              title="No availability shared"
              description="When teammates share availability in your circles, they will appear here."
            />
          ) : (
            <ul className="space-y-3">
              {sharedAvailability.slice(0, 4).map((item) => (
                <li key={item.id} className="flex items-center gap-3">
                  <Avatar
                    name={item.user.displayName}
                    color={item.user.avatarColor}
                    src={item.user.avatarUrl}
                    size="sm"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-on-surface">
                      {item.user.displayName}
                    </p>
                    <p className="truncate text-xs text-on-surface-variant">
                      {item.note ?? "Shared with your circles"}
                    </p>
                  </div>
                  <Badge
                    variant={availabilityTone[item.status]}
                    size="md"
                  >
                    {availabilityLabel[item.status]}
                  </Badge>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <div className="grid items-start gap-5 lg:grid-cols-2">
        <Card padding="lg" className="space-y-4">
          <SectionHeading
            title="Your circles"
            action={
              <Link
                href="/circles"
                className="text-xs font-semibold text-primary hover:underline"
              >
                View all
              </Link>
            }
          />

          {circles.length === 0 ? (
            <EmptyState
              icon={<Users />}
              title="No circles yet"
              description="Join a community or create a circle to coordinate breaks and food with others."
              action={
                <Link
                  href="/circles"
                  className={buttonVariants({ variant: "primary", size: "sm" })}
                >
                  Find circles
                </Link>
              }
            />
          ) : (
            <ul className="space-y-3">
              {circles.map((circle) => {
                const lastMessage = circle.messages[0];
                return (
                  <li key={circle.id}>
                    <Link
                      href={`/circles/${circle.id}`}
                      className="flex items-center gap-3 rounded-xl p-2 -mx-2 transition-colors hover:bg-surface-container-high"
                    >
                      <span
                        className="flex size-11 shrink-0 items-center justify-center rounded-xl font-display text-base font-bold text-white"
                        style={{ backgroundColor: circle.avatarColor }}
                        aria-hidden="true"
                      >
                        {circle.name.slice(0, 1)}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <p className="truncate text-sm font-semibold text-on-surface">
                            {circle.name}
                          </p>
                          <Badge variant="outline" size="sm">
                            {circle.type === "COMPANY" ? "Company" : "Community"}
                          </Badge>
                        </div>
                        <p className="truncate text-xs text-on-surface-variant">
                          {lastMessage
                            ? `${lastMessage.sender.displayName}: ${lastMessage.body}`
                            : "No messages yet"}
                        </p>
                      </div>
                      <AvatarGroup
                        names={circle.memberships.map((membership) => ({
                          name: membership.user.displayName,
                          color: membership.user.avatarColor,
                          src: membership.user.avatarUrl,
                        }))}
                        max={2}
                        size="xs"
                      />
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <Card padding="lg" className="space-y-4">
          <SectionHeading
            title="Recent activity"
            action={
              <Link
                href="/activity"
                className="text-xs font-semibold text-primary hover:underline"
              >
                Notification center
              </Link>
            }
          />

          {notifications.length === 0 ? (
            <EmptyState
              icon={<Bell />}
              title="Nothing new"
              description="Break reminders, invitations, and circle updates will land here."
            />
          ) : (
            <ul className="space-y-1">
              {notifications.map((notification) => (
                <li key={notification.id}>
                  <Link
                    href={notification.href ?? "/activity"}
                    className="flex items-start gap-3 rounded-xl p-2 -mx-2 transition-colors hover:bg-surface-container-high"
                  >
                    <span
                      className={cn(
                        "mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-[3px]",
                        notification.readAt
                          ? "bg-surface-container-high text-on-surface-variant"
                          : "bg-primary-container/15 text-primary",
                      )}
                    >
                      {notification.type.startsWith("BREAK") ||
                      notification.type === "ALLOWANCE_EXCEEDED" ? (
                        <Timer className="size-4" aria-hidden="true" />
                      ) : (
                        <Users className="size-4" aria-hidden="true" />
                      )}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2">
                        <span
                          className={cn(
                            "truncate text-sm",
                            notification.readAt
                              ? "font-medium text-on-surface"
                              : "font-semibold text-on-surface",
                          )}
                        >
                          {notification.title}
                        </span>
                        {!notification.readAt ? (
                          <span className="size-1.5 shrink-0 bg-primary" />
                        ) : null}
                      </span>
                      <span className="mt-0.5 block truncate text-xs text-on-surface-variant">
                        {notification.body ?? formatRelativeTime(notification.createdAt)}
                      </span>
                      <span className="mt-0.5 block font-mono text-[10px] uppercase tracking-[0.06em] text-on-surface-variant">
                        {formatRelativeTime(notification.createdAt)}
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <Card padding="lg" className="space-y-4">
        <SectionHeading
          title="Recent breaks"
          action={
            <Link
              href="/breaks/history"
              className="text-xs font-semibold text-primary hover:underline"
            >
              Full history
            </Link>
          }
        />
        {recentSessions.length === 0 ? (
          <EmptyState
            icon={<Play />}
            title="No completed breaks yet"
            description="Your recorded breaks will show here once you end your first one."
          />
        ) : (
          <ul
            className={cn(
              "grid gap-3",
              recentSessions.length >= 3
                ? "sm:grid-cols-3"
                : recentSessions.length === 2
                  ? "sm:grid-cols-2"
                  : "",
            )}
          >
            {recentSessions.map((session) => (
              <li
                key={session.id}
                className="rounded-xl border border-outline-variant bg-surface-container-low p-3"
              >
                <p className="text-xs font-semibold text-on-surface-variant">
                  {formatDayLabel(session.startedAt, timeZone)}
                </p>
                <p className="mt-1 font-display text-lg font-semibold text-on-surface">
                  {formatMinutes(session.actualDurationMinutes ?? 0)}
                </p>
                <p className="text-xs text-on-surface-variant">
                  {formatClock(session.startedAt, timeZone)} –{" "}
                  {session.endedAt ? formatClock(session.endedAt, timeZone) : "—"}
                </p>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
