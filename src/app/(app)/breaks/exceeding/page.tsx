import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  CalendarClock,
} from "lucide-react";
import { requireUser } from "@/lib/auth/current-user";
import { getCycleSummariesForUser } from "@/lib/break-cycle-service";
import { formatCycleRange, formatHoursMinutes } from "@/lib/break-cycles";
import { PageHeader } from "@/components/ui/page-header";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { SectionHeading } from "@/components/ui/section-heading";

export const metadata: Metadata = { title: "Cycle exceeding" };

export default async function CycleExceedingPage() {
  const user = await requireUser();
  const timeZone = user.timezone;
  const { current, cycles } = await getCycleSummariesForUser({
    userId: user.id,
    timeZone,
  });
  const currentRange = formatCycleRange(current.cycle, timeZone);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Break cycles"
        title="Cycle exceeding"
        description={`Only time above each day's allowance counts. Your cycles start on day ${current.cycle.startDay} of each month.`}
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

      <Card padding="lg" className="border-2 border-on-background">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <p className="label-overline font-mono text-primary">
                Current cycle
              </p>
              <Badge variant="secondary" size="sm">
                {currentRange}
              </Badge>
            </div>
            <p className="font-mono text-[56px] font-bold leading-none tracking-[-0.05em] text-on-surface sm:text-[72px]">
              {formatHoursMinutes(current.totalExceededMinutes)}
            </p>
            <p className="text-sm text-on-surface-variant">
              {current.totalExceededMinutes > 0
                ? `${current.days.length} ${current.days.length === 1 ? "day" : "days"} over allowance this cycle.`
                : "No allowance exceeded in this cycle."}
            </p>
          </div>

          <Link
            href={`/breaks/exceeding/${current.cycle.startKey}`}
            className={buttonVariants({ variant: "primary", size: "lg" })}
          >
            <CalendarClock aria-hidden="true" />
            Open current cycle
            <ArrowRight aria-hidden="true" />
          </Link>
        </div>
      </Card>

      <section className="space-y-3" aria-label="All break cycles">
        <SectionHeading
          title="All cycles"
          action={
            <Badge variant="neutral" size="md">
              {cycles.length} {cycles.length === 1 ? "cycle" : "cycles"}
            </Badge>
          }
        />

        <ul className="space-y-2">
          {cycles.map((summary) => {
            const isCurrent = summary.cycle.startKey === current.cycle.startKey;
            return (
              <li key={summary.cycle.startKey}>
                <Link
                  href={`/breaks/exceeding/${summary.cycle.startKey}`}
                  className="block"
                >
                  <Card
                    padding="md"
                    className="flex-row items-center justify-between gap-4 transition-colors hover:bg-surface-container-low"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-surface-container-high text-primary">
                        <CalendarClock className="size-4" aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="truncate text-sm font-semibold text-on-surface">
                            {formatCycleRange(summary.cycle, timeZone)}
                          </p>
                          {isCurrent ? (
                            <Badge variant="secondary" size="sm">
                              Current
                            </Badge>
                          ) : null}
                        </div>
                        <p className="mt-0.5 text-xs text-on-surface-variant">
                          {summary.totalExceededMinutes > 0
                            ? `${summary.days.length} ${summary.days.length === 1 ? "day" : "days"} over allowance`
                            : "No exceeding"}
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-3">
                      <div className="text-right">
                        <p className="font-mono text-sm font-semibold tabular-nums text-on-surface">
                          {formatHoursMinutes(summary.totalExceededMinutes)}
                        </p>
                        <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-on-surface-variant">
                          Exceeded
                        </p>
                      </div>
                      <ArrowRight
                        className="size-4 text-on-surface-variant"
                        aria-hidden="true"
                      />
                    </div>
                  </Card>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
