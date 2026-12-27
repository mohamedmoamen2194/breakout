import type { Metadata } from "next";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  Coffee,
  History,
  Pencil,
  Timer,
  Trash2,
  TrendingUp,
} from "lucide-react";
import { requireUser } from "@/lib/auth/current-user";
import { db } from "@/lib/db";
import {
  getActiveSession,
  getAllowanceForShift,
  getEffectiveBreakConfig,
  getShiftOptions,
  getTodaySnapshot,
} from "@/lib/break-service";
import { getCurrentCycleSummary } from "@/lib/break-cycle-service";
import { formatHoursMinutes } from "@/lib/break-cycles";
import {
  dayKeyToZonedDate,
  getShiftScheduleForUser,
  resolveShiftDayKey,
} from "@/lib/shift-day";
import { parseSavedPlanSlots } from "@/lib/saved-plans";
import { deleteSlotAction } from "@/lib/actions/slots";
import { PageHeader } from "@/components/ui/page-header";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { SectionHeading } from "@/components/ui/section-heading";
import { EmptyState } from "@/components/ui/empty-state";
import { SlotForm } from "@/components/break/slot-form";
import { StartBreakButton } from "@/components/break/start-break-button";
import { SaveCurrentPlanButton } from "@/components/break/save-plan-button";
import { SavedPlansList } from "@/components/break/saved-plans-list";
import { DailyShiftPicker } from "@/components/shifts/daily-shift-picker";
import { FixedShiftSummary } from "@/components/shifts/fixed-shift-summary";
import { getShiftElapsedMinutes } from "@/lib/shifts";
import {
  addMinutes,
  formatClock,
  formatDayLabel,
  formatMinutes,
  formatTimeRange,
} from "@/lib/utils";
import {
  getPlanSlotStatus,
  planSlotStatusLabel,
  planSlotStatusVariant,
} from "@/lib/plan-status";

export const metadata: Metadata = { title: "Breaks" };

function toTimeInput(date: Date, timeZone: string) {
  return new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone,
  }).format(date);
}

export default async function BreaksPage({
  searchParams,
}: {
  searchParams: Promise<{ applied?: string }>;
}) {
  const user = await requireUser();
  const now = new Date();
  const timeZone = user.timezone;
  const { applied } = await searchParams;
  const appliedCount = Number.parseInt(applied ?? "", 10);

  const [
    config,
    snapshot,
    active,
    recentSessions,
    weekSessions,
    shiftSetup,
    cycleSummary,
    savedPlanRows,
    shiftSchedule,
  ] = await Promise.all([
    getEffectiveBreakConfig(user.id),
    getTodaySnapshot(user.id, timeZone),
    getActiveSession(user.id),
    db.breakSession.findMany({
      where: { userId: user.id, status: "COMPLETED" },
      orderBy: { startedAt: "desc" },
      take: 5,
    }),
    db.breakSession.findMany({
      where: {
        userId: user.id,
        status: "COMPLETED",
        startedAt: { gte: addMinutes(now, -7 * 24 * 60) },
      },
      select: { actualDurationMinutes: true, startedAt: true },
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
    getCurrentCycleSummary({ userId: user.id, timeZone }),
    db.savedBreakPlan.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      select: { id: true, name: true, slots: true, alwaysKeep: true },
    }),
    getShiftScheduleForUser(user.id, user.personalSettings),
  ]);
  const savedPlans = savedPlanRows.map((plan) => ({
    id: plan.id,
    name: plan.name,
    alwaysKeep: plan.alwaysKeep,
    slots: parseSavedPlanSlots(plan.slots),
  }));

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

  const weekMinutes = weekSessions.reduce(
    (total, session) => total + (session.actualDurationMinutes ?? 0),
    0,
  );
  const activeDays = new Set(
    weekSessions.map((session) =>
      resolveShiftDayKey(session.startedAt, timeZone, shiftSchedule),
    ),
  ).size;
  const averageMinutes = activeDays > 0 ? Math.round(weekMinutes / activeDays) : 0;
  const longestMinutes = weekSessions.reduce(
    (max, session) => Math.max(max, session.actualDurationMinutes ?? 0),
    0,
  );

  const suggestedTime = toTimeInput(addMinutes(now, 30), timeZone);
  const activeSlotId = active?.breakSlotId ?? null;
  const sessionBySlotId = new Map<
    string,
    (typeof snapshot.sessions)[number]
  >();
  for (const session of snapshot.sessions) {
    if (session.breakSlotId && !sessionBySlotId.has(session.breakSlotId)) {
      sessionBySlotId.set(session.breakSlotId, session);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={formatDayLabel(snapshot.shift?.windowStart ?? now, timeZone)}
        title="Breaks"
        description="Plan flexible slots, start a server-tracked break, and see where your allowance actually goes."
        actions={
          <>
            <Link
              href="/breaks/history"
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              <History aria-hidden="true" />
              History
            </Link>
            {!active ? (
              <StartBreakButton
                size="md"
                label="Start break"
                disabled={!snapshot.shift}
              />
            ) : (
              <Link
                href="/breaks/active"
                className={buttonVariants({ variant: "primary", size: "sm" })}
              >
                <Timer aria-hidden="true" />
                Active break
              </Link>
            )}
          </>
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

      {applied !== undefined && Number.isFinite(appliedCount) ? (
        <Card variant="filled" padding="md" className="flex items-start gap-3">
          {appliedCount > 0 ? (
            <CheckCircle2
              className="mt-0.5 size-5 text-primary"
              aria-hidden="true"
            />
          ) : (
            <AlertCircle
              className="mt-0.5 size-5 text-primary"
              aria-hidden="true"
            />
          )}
          <div>
            <p className="font-display text-base font-semibold text-on-surface">
              {appliedCount > 0 ? "Plan applied" : "No new slots added"}
            </p>
            <p className="text-sm leading-6 text-on-surface-variant">
              {appliedCount > 0
                ? `Added ${appliedCount} break ${appliedCount === 1 ? "slot" : "slots"} to today's plan. Adjust or remove them below.`
                : "This plan may already be applied, overlap existing slots, or fall outside today's shift."}
            </p>
          </div>
        </Card>
      ) : null}

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-4">
        <Card padding="sm" className="min-w-0 space-y-1">
          <p className="label-overline truncate text-on-surface-variant">
            Allowance
          </p>
          <p className="font-display text-2xl font-bold text-on-surface sm:text-3xl">
            {formatMinutes(allowanceMinutes)}
          </p>
          <p className="truncate text-[11px] text-on-surface-variant sm:text-xs">
            {snapshot.shift
              ? `Based on ${snapshot.shift.name} (${formatMinutes(snapshot.shift.durationMinutes)})`
              : config.source === "organization"
              ? `${config.policyName} · ${config.organizationName}`
              : "Personal daily allowance"}
          </p>
        </Card>
        <Card padding="sm" className="min-w-0 space-y-1">
          <p className="label-overline truncate text-on-surface-variant">
            Used today
          </p>
          <p className="font-display text-2xl font-bold text-on-surface sm:text-3xl">
            {formatMinutes(snapshot.usedMinutes)}
          </p>
          <p className="truncate text-[11px] text-on-surface-variant sm:text-xs">
            {formatMinutes(remainingMinutes)} still available
          </p>
        </Card>
        <Card padding="sm" className="min-w-0 space-y-1">
          <p className="label-overline truncate text-on-surface-variant">
            Planned
          </p>
          <p className="font-display text-2xl font-bold text-on-surface sm:text-3xl">
            {formatMinutes(snapshot.plannedMinutes)}
          </p>
          <p className="truncate text-[11px] text-on-surface-variant sm:text-xs">
            {formatMinutes(unallocatedMinutes)} left to plan
          </p>
        </Card>
        <Link
          href="/breaks/exceeding"
          className="block min-w-0 rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          <Card
            padding="sm"
            className="min-w-0 space-y-1 transition-colors hover:bg-surface-container-low"
          >
            <p className="label-overline truncate text-on-surface-variant">
              Cycle exceeded
            </p>
            <p className="font-mono text-2xl font-bold tabular-nums text-on-surface sm:text-3xl">
              {formatHoursMinutes(cycleSummary.totalExceededMinutes)}
            </p>
            <p className="truncate text-[11px] text-on-surface-variant sm:text-xs">
              {cycleSummary.days.length > 0
                ? `${cycleSummary.days.length} ${cycleSummary.days.length === 1 ? "day" : "days"} this cycle`
                : "Current cycle"}
            </p>
          </Card>
        </Link>
      </div>

      {active ? (
        <Card variant="inverse" padding="lg" className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <p className="label-overline text-inverse-on-surface">
              Break in progress
            </p>
            <p className="font-display text-xl font-semibold text-inverse-on-surface">
              Started at {formatClock(active.startedAt, timeZone)}
              {active.plannedDurationMinutes
                ? ` · ${formatMinutes(active.plannedDurationMinutes)} planned`
                : " · open-ended"}
            </p>
            <p className="text-sm text-inverse-on-surface">
              Open the active break to see the live timer and end it safely.
            </p>
          </div>
          <Link
            href="/breaks/active"
            className={buttonVariants({ variant: "secondary", size: "lg" })}
          >
            <Timer aria-hidden="true" />
            View active break
          </Link>
        </Card>
      ) : !snapshot.shift ? null : (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-on-surface-variant">
            {remainingMinutes <= 0
              ? `Daily allowance reached — you can still take a break. Time beyond the allowance counts toward cycle exceeding.`
              : config.allowUnscheduledBreaks
                ? "No plan needed — a flexible break starts a timer from now and counts up."
                : "Your policy requires starting from a planned slot. Add one below first."}
          </p>
          <StartBreakButton
            className="w-full sm:w-56"
            label="Start break now"
          />
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-[1.4fr_1fr]">
        <div className="space-y-5">
        <Card padding="lg" className="space-y-4">
          <SectionHeading
            title="Today's plan"
            action={
              <div className="flex flex-wrap items-center justify-end gap-2">
                <Badge
                  variant={unallocatedMinutes > 0 ? "secondary" : "neutral"}
                  size="md"
                >
                  {formatMinutes(unallocatedMinutes)} unallocated
                </Badge>
                <SaveCurrentPlanButton slotCount={snapshot.slots.length} />
              </div>
            }
          />

          {snapshot.planSlots.length === 0 ? (
            <EmptyState
              icon={<Coffee />}
              title="Nothing planned yet"
              description="Add a slot below to shape your day around real breaks."
            />
          ) : (
            <ul className="space-y-2">
              {snapshot.planSlots.map((slot) => {
                const status = getPlanSlotStatus(slot, activeSlotId, now);
                const session = sessionBySlotId.get(slot.id);
                const actualMinutes =
                  session?.status === "COMPLETED"
                    ? (session.actualDurationMinutes ?? 0)
                    : null;
                const editable = slot.status === "PLANNED";
                const subLabel =
                  status === "ended"
                    ? actualMinutes !== null
                      ? `${formatMinutes(actualMinutes)} taken${slot.note ? ` · ${slot.note}` : ""}`
                      : "Covered by previous break"
                    : (slot.note ?? `${slot.plannedDurationMinutes} minute break`);

                return (
                  <li
                    key={slot.id}
                    className="rounded-xl border border-outline-variant bg-surface-container-lowest p-3"
                  >
                    <div className="flex items-center gap-3">
                      <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-surface-container-high">
                        <Coffee className="size-4 text-primary" aria-hidden="true" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-on-surface">
                          {formatTimeRange(
                            slot.plannedStart,
                            slot.plannedDurationMinutes,
                            timeZone,
                          )}
                        </p>
                        <p className="truncate text-xs text-on-surface-variant">
                          {subLabel}
                        </p>
                      </div>
                      <Badge variant={planSlotStatusVariant[status]} size="md">
                        {planSlotStatusLabel[status]}
                      </Badge>
                      {editable ? (
                        <form action={deleteSlotAction}>
                          <input type="hidden" name="id" value={slot.id} />
                          <Button
                            type="submit"
                            variant="ghost"
                            size="icon-sm"
                            aria-label="Delete break slot"
                          >
                            <Trash2 aria-hidden="true" />
                          </Button>
                        </form>
                      ) : null}
                    </div>

                    {editable ? (
                      <details className="group mt-2 rounded-lg bg-surface-container-low">
                        <summary className="flex cursor-pointer list-none items-center gap-1.5 px-3 py-2 text-xs font-semibold text-on-surface-variant [&::-webkit-details-marker]:hidden">
                          <Pencil className="size-3.5" aria-hidden="true" />
                          Edit slot
                          <ChevronDown
                            className="ml-auto size-3.5 transition-transform group-open:rotate-180"
                            aria-hidden="true"
                          />
                        </summary>
                        <div className="px-3 pb-3">
                          <SlotForm
                            compact
                            slot={{
                              id: slot.id,
                              defaultTime: toTimeInput(slot.plannedStart, timeZone),
                              duration: slot.plannedDurationMinutes,
                              note: slot.note,
                            }}
                          />
                        </div>
                      </details>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          )}

          <div className="border-t border-outline-variant pt-4">
            <p className="mb-3 text-sm font-semibold text-on-surface">
              Add a break slot
            </p>
            {snapshot.shift ? (
              <SlotForm defaultTime={suggestedTime} defaultDuration={15} />
            ) : (
              <p className="text-sm text-on-surface-variant">
                {shiftSetup.shiftType === "FIXED"
                  ? "Set your fixed shift hours in profile, then add break slots inside them."
                  : "Choose today's shift first, then add break slots inside its hours."}
              </p>
            )}
          </div>
        </Card>

          <Card variant="filled" padding="md" className="space-y-2">
            <p className="text-sm font-semibold text-on-surface">
              About your allowance
            </p>
            <p className="text-xs leading-5 text-on-surface-variant">
              {config.source === "organization"
                ? `Set by ${config.organizationName} through the ${config.policyName} policy. Company values are read-only for employees.`
                : "You are tracking breaks personally. Company policies apply if you join an organization."}{" "}
              Today&apos;s usage is counted inside your selected shift and capped
              by its duration. You can keep taking and planning breaks beyond the
              allowance — extra time counts toward cycle exceeding.
            </p>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <Link
                href="/profile"
                className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
              >
                Break & privacy settings
                <ArrowRight className="size-3.5" aria-hidden="true" />
              </Link>
              <Link
                href="/breaks/exceeding"
                className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
              >
                Cycle exceeding
                <ArrowRight className="size-3.5" aria-hidden="true" />
              </Link>
            </div>
          </Card>
        </div>

        <div className="space-y-5">
          <Card padding="lg" className="space-y-4">
            <SectionHeading
              title="Saved plans"
              action={
                <Badge variant="neutral" size="md">
                  {savedPlans.length}
                </Badge>
              }
            />
            <SavedPlansList plans={savedPlans} />
          </Card>

          <Card padding="lg" className="space-y-4">
            <SectionHeading
              title="Last 7 days"
              action={<TrendingUp className="size-4 text-on-surface-variant" />}
            />
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-surface-container p-3">
                <p className="text-xs text-on-surface-variant">Total</p>
                <p className="font-display text-xl font-semibold text-on-surface">
                  {formatMinutes(weekMinutes)}
                </p>
              </div>
              <div className="rounded-xl bg-surface-container p-3">
                <p className="text-xs text-on-surface-variant">Daily average</p>
                <p className="font-display text-xl font-semibold text-on-surface">
                  {formatMinutes(averageMinutes)}
                </p>
              </div>
              <div className="rounded-xl bg-surface-container p-3">
                <p className="text-xs text-on-surface-variant">Longest</p>
                <p className="font-display text-xl font-semibold text-on-surface">
                  {formatMinutes(longestMinutes)}
                </p>
              </div>
              <div className="rounded-xl bg-surface-container p-3">
                <p className="text-xs text-on-surface-variant">Days with breaks</p>
                <p className="font-display text-xl font-semibold text-on-surface">
                  {activeDays}
                </p>
              </div>
            </div>
            <p className="text-xs leading-5 text-on-surface-variant">
              Insights summarize your own recorded sessions. They are not a
              productivity score.
            </p>
          </Card>

          <Card padding="lg" className="space-y-4">
            <SectionHeading
              title="Recent breaks"
              action={
                <Link
                  href="/breaks/history"
                  className="text-xs font-semibold text-primary hover:underline"
                >
                  See all
                </Link>
              }
            />
            {recentSessions.length === 0 ? (
              <p className="text-sm text-on-surface-variant">
                No completed breaks yet.
              </p>
            ) : (
              <ul className="space-y-2">
                {recentSessions.map((session) => (
                  <li
                    key={session.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-outline-variant px-3 py-2.5"
                  >
                    <div>
                      <p className="text-sm font-semibold text-on-surface">
                        {formatClock(session.startedAt, timeZone)} –{" "}
                        {session.endedAt
                          ? formatClock(session.endedAt, timeZone)
                          : "—"}
                      </p>
                      <p className="text-xs text-on-surface-variant">
                        {formatDayLabel(
                          dayKeyToZonedDate(
                            resolveShiftDayKey(
                              session.startedAt,
                              timeZone,
                              shiftSchedule,
                            ),
                            timeZone,
                          ),
                          timeZone,
                        )}
                      </p>
                    </div>
                    <Badge variant="success" size="md">
                      {formatMinutes(session.actualDurationMinutes ?? 0)}
                    </Badge>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
