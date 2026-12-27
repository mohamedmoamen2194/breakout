import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AlertTriangle, ArrowLeft, Info, Users } from "lucide-react";
import { requireUser } from "@/lib/auth/current-user";
import {
  getActiveSession,
  getAllowanceForShift,
  getEffectiveBreakConfig,
  getTodaySnapshot,
} from "@/lib/break-service";
import { addMinutes, formatClock, formatMinutes } from "@/lib/utils";
import { PageHeader } from "@/components/ui/page-header";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { ActiveBreakClock } from "@/components/break/active-break-clock";
import { EndBreakButton } from "@/components/break/end-break-button";
import { LiveAllowanceLeft } from "@/components/break/live-allowance";

export const metadata: Metadata = { title: "Active break" };

export default async function ActiveBreakPage() {
  const user = await requireUser();
  const active = await getActiveSession(user.id);

  if (!active) {
    redirect("/breaks");
  }

  const [config, snapshot] = await Promise.all([
    getEffectiveBreakConfig(user.id),
    getTodaySnapshot(user.id, user.timezone),
  ]);

  const timeZone = user.timezone;
  const serverNow = new Date().toISOString();
  const plannedEnd = active.plannedDurationMinutes
    ? addMinutes(active.startedAt, active.plannedDurationMinutes)
    : null;
  const allowanceMinutes = getAllowanceForShift(
    config.dailyAllowanceMinutes,
    snapshot.shift,
  );
  const willExceedAllowance =
    active.plannedDurationMinutes !== null &&
    snapshot.usedMinutes + active.plannedDurationMinutes > allowanceMinutes;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Live timer"
        title="Active break"
        description="This timer is anchored to the server start time. You can background the app or lock your phone."
        actions={
          <Link
            href="/breaks"
            className={buttonVariants({ variant: "ghost", size: "sm" })}
          >
            <ArrowLeft aria-hidden="true" />
            Back to breaks
          </Link>
        }
      />

      <div className="grid gap-5 lg:grid-cols-[1.25fr_1fr]">
        <Card padding="lg" className="flex flex-col items-start gap-6 max-w-md">
          <ActiveBreakClock
            startedAt={active.startedAt.toISOString()}
            plannedDurationMinutes={active.plannedDurationMinutes}
            warningThresholdMinutes={config.warningThresholdMinutes}
            serverNow={serverNow}
            startedLabel={formatClock(active.startedAt, timeZone)}
            plannedEndLabel={
              plannedEnd ? formatClock(plannedEnd, timeZone) : "Open-ended"
            }
          />

          <div className="w-full max-w-sm">
            <EndBreakButton sessionId={active.id} />
          </div>
        </Card>

        <div className="space-y-5">
          <Card padding="lg" className="space-y-4">
            <p className="label-overline text-on-surface-variant">
              Break context
            </p>
            <dl className="space-y-3 text-sm">
              <div className="flex items-center justify-between gap-3">
                <dt className="text-on-surface-variant">Started</dt>
                <dd className="font-semibold text-on-surface">
                  {formatClock(active.startedAt, timeZone)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-on-surface-variant">Planned duration</dt>
                <dd className="font-semibold text-on-surface">
                  {active.plannedDurationMinutes
                    ? formatMinutes(active.plannedDurationMinutes)
                    : "Open-ended"}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-on-surface-variant">Planned end</dt>
                <dd className="font-semibold text-on-surface">
                  {plannedEnd ? formatClock(plannedEnd, timeZone) : "—"}
                </dd>
              </div>
              {snapshot.shift ? (
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-on-surface-variant">Today&apos;s shift</dt>
                  <dd className="font-semibold text-on-surface">
                    {snapshot.shift.name}
                  </dd>
                </div>
              ) : null}
              <div className="flex items-center justify-between gap-3">
                <dt className="text-on-surface-variant">
                  Daily allowance left
                </dt>
                <dd className="font-semibold text-on-surface">
                  <LiveAllowanceLeft
                    allowanceMinutes={allowanceMinutes}
                    completedUsedMinutes={snapshot.usedMinutes}
                    activeStartedAt={active.startedAt.toISOString()}
                    serverNow={serverNow}
                  />
                </dd>
              </div>
            </dl>

            <div className="rounded-xl bg-surface-container p-3 text-xs leading-5 text-on-surface-variant">
              <Info className="mb-1 inline size-3.5" aria-hidden="true" />{" "}
              Exceeding this break&apos;s planned duration is separate from
              exceeding your daily allowance.
            </div>

            {willExceedAllowance ? (
              <div className="flex items-start gap-2 rounded-xl bg-warning-container p-3 text-xs leading-5 text-on-warning-container">
                <AlertTriangle
                  className="mt-0.5 size-4 shrink-0"
                  aria-hidden="true"
                />
                At the planned duration, today&apos;s total break time will pass
                your daily allowance.
              </div>
            ) : null}
          </Card>

          <Card variant="filled" padding="lg" className="space-y-3">
            <div className="flex items-center gap-2">
              <Users className="size-4 text-primary" aria-hidden="true" />
              <p className="text-sm font-semibold text-on-surface">
                Take this break together
              </p>
            </div>
            <p className="text-xs leading-5 text-on-surface-variant">
              Check which teammates are around, or send a quick note in a circle.
            </p>
            <Link
              href="/circles"
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              Open circles
            </Link>
          </Card>

          <div className="flex flex-wrap gap-2">
            <Badge variant="outline" size="md">
              Policy: {config.policyName ?? "Personal"}
            </Badge>
            <Badge variant="outline" size="md">
              Warning at {config.warningThresholdMinutes} min left
            </Badge>
          </div>
        </div>
      </div>
    </div>
  );
}
