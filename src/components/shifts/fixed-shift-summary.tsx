"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Card } from "@/components/ui/card";
import { formatMinutes, formatTimeLabel } from "@/lib/utils";
import { formatShiftTimeRange } from "@/lib/shifts";

export function FixedShiftSummary({
  shift,
  initialElapsedMinutes,
  action,
}: {
  shift: {
    name: string;
    startTime: string;
    endTime: string;
    durationMinutes: number;
    windowStart: string;
    windowEnd: string;
  };
  initialElapsedMinutes: number;
  action?: ReactNode;
}) {
  const [elapsedMinutes, setElapsedMinutes] = useState(
    Math.min(shift.durationMinutes, Math.max(0, initialElapsedMinutes)),
  );

  useEffect(() => {
    const update = () => {
      const start = new Date(shift.windowStart).getTime();
      const end = new Date(shift.windowEnd).getTime();
      const total = Math.max(1, end - start);
      const elapsed = Math.min(Math.max(Date.now() - start, 0), total);
      setElapsedMinutes(
        Math.min(shift.durationMinutes, Math.round(elapsed / 60_000)),
      );
    };

    update();
    const interval = window.setInterval(update, 30_000);
    return () => window.clearInterval(interval);
  }, [shift.windowStart, shift.windowEnd, shift.durationMinutes]);

  const remainingMinutes = Math.max(
    0,
    shift.durationMinutes - elapsedMinutes,
  );
  const percent =
    shift.durationMinutes > 0
      ? Math.min(100, Math.max(0, (elapsedMinutes / shift.durationMinutes) * 100))
      : 0;

  return (
    <Card
      padding="none"
      className="overflow-hidden border-2 border-success shadow-[6px_6px_0_0_var(--success)]"
    >
      <div className="space-y-4 p-6 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <p className="label-overline font-mono text-success">
              Today&apos;s shift
            </p>
            <p className="font-display text-xl font-semibold text-on-surface">
              {shift.name}
            </p>
            <p className="text-sm leading-6 text-on-surface-variant">
              {formatShiftTimeRange(shift.startTime, shift.endTime)} ·{" "}
              {formatMinutes(shift.durationMinutes)} shift. Breaks are counted
              inside these hours.
            </p>
          </div>
          <p className="font-mono text-2xl font-bold text-on-surface">
            {Math.round(percent)}%
          </p>
        </div>

        <div className="space-y-2">
          <div
            className="h-3 w-full overflow-hidden bg-surface-container-high"
            role="progressbar"
            aria-label="Shift time passed"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(percent)}
          >
            <div
              className="h-full bg-success transition-[width] duration-500"
              style={{ width: `${percent}%` }}
            />
          </div>
          <div className="flex items-center justify-between font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-on-surface-variant">
            <span>{formatTimeLabel(shift.startTime)}</span>
            <span>{Math.round(percent)}% passed</span>
            <span>{formatTimeLabel(shift.endTime)}</span>
          </div>
        </div>

        <div className="-mx-6 -mb-6 flex min-h-8 items-center justify-between gap-3 border-t border-outline-variant px-6 py-3 sm:-mx-8 sm:-mb-8 sm:px-8">
          <p className="flex flex-1 items-center text-sm font-semibold leading-none text-on-surface">
            {formatMinutes(elapsedMinutes)} passed
          </p>
          {action ? (
            <div className="flex shrink-0 items-center justify-center">
              {action}
            </div>
          ) : (
            <span className="flex-1" aria-hidden="true" />
          )}
          <p className="flex flex-1 items-center justify-end text-right text-xs leading-none text-on-surface-variant">
            {formatMinutes(remainingMinutes)} left of{" "}
            {formatMinutes(shift.durationMinutes)}
          </p>
        </div>
      </div>
    </Card>
  );
}
