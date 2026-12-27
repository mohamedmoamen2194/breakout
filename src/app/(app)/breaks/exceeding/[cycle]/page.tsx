import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, TrendingUp } from "lucide-react";
import { requireUser } from "@/lib/auth/current-user";
import { getCycleSummaryByStartKey } from "@/lib/break-cycle-service";
import {
  formatCycleRange,
  formatDayMonthKey,
  formatHoursMinutes,
  getCycleWindowForDate,
} from "@/lib/break-cycles";
import { PageHeader } from "@/components/ui/page-header";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { SectionHeading } from "@/components/ui/section-heading";

export const metadata: Metadata = { title: "Cycle exceeding" };

export default async function CycleExceedingDetailPage({
  params,
}: {
  params: Promise<{ cycle: string }>;
}) {
  const { cycle: cycleKey } = await params;
  const user = await requireUser();
  const timeZone = user.timezone;

  const summary = await getCycleSummaryByStartKey({
    userId: user.id,
    timeZone,
    startKey: cycleKey,
  });
  if (!summary) notFound();

  const currentCycle = getCycleWindowForDate(
    new Date(),
    timeZone,
    user.personalSettings?.cycleStartDay ?? 1,
  );
  const isCurrent = currentCycle.startKey === summary.cycle.startKey;
  const rangeLabel = formatCycleRange(summary.cycle, timeZone);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={isCurrent ? "Current cycle" : "Break cycle"}
        title="Cycle exceeding"
        description={rangeLabel}
        actions={
          <Link
            href="/breaks/exceeding"
            className={buttonVariants({ variant: "ghost", size: "sm" })}
          >
            <ArrowLeft aria-hidden="true" />
            All cycles
          </Link>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2">
        <Card padding="md">
          <p className="label-overline text-on-surface-variant">
            Total exceeded
          </p>
          <p className="mt-1 font-mono text-4xl font-bold tabular-nums text-on-surface">
            {formatHoursMinutes(summary.totalExceededMinutes)}
          </p>
          <p className="mt-1 text-xs text-on-surface-variant">
            Only time above the daily allowance is counted.
          </p>
        </Card>
        <Card padding="md">
          <p className="label-overline text-on-surface-variant">
            Days over allowance
          </p>
          <p className="mt-1 font-display text-4xl font-bold text-on-surface">
            {summary.days.length}
          </p>
          <p className="mt-1 text-xs text-on-surface-variant">
            {summary.sessionCount}{" "}
            {summary.sessionCount === 1 ? "break" : "breaks"} recorded in this
            cycle.
          </p>
        </Card>
      </div>

      <section className="space-y-3" aria-label="Days over allowance">
        <SectionHeading
          title="Days exceeded"
          action={
            <Badge
              variant={summary.totalExceededMinutes > 0 ? "warning" : "neutral"}
              size="md"
            >
              {formatHoursMinutes(summary.totalExceededMinutes)}
            </Badge>
          }
        />

        {summary.days.length === 0 ? (
          <EmptyState
            icon={<TrendingUp />}
            title="No exceeding in this cycle"
            description="Every recorded day stayed within its daily break allowance."
          />
        ) : (
          <ul className="space-y-2">
            {summary.days.map((day) => (
              <li key={day.dayKey}>
                <Card
                  padding="md"
                  className="flex-row items-center justify-between gap-4"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex size-12 shrink-0 items-center justify-center rounded-lg bg-surface-container-high font-mono text-xs font-bold text-on-surface">
                      {formatDayMonthKey(day.dayKey)}
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-on-surface">
                        Exceeded {day.exceededMinutes}{" "}
                        {day.exceededMinutes === 1 ? "min" : "mins"}
                      </p>
                      <p className="mt-0.5 text-xs text-on-surface-variant">
                        {day.usedMinutes} mins used vs {day.allowanceMinutes}{" "}
                        mins allowance · {day.sessionCount}{" "}
                        {day.sessionCount === 1 ? "break" : "breaks"}
                      </p>
                    </div>
                  </div>

                  <Badge variant="warning" size="md">
                    {formatHoursMinutes(day.exceededMinutes)}
                  </Badge>
                </Card>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
