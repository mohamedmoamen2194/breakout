"use client";

import Link from "next/link";
import { ArrowRight, TimerReset } from "lucide-react";
import { formatClockDuration, formatCountdown } from "@/lib/break-timing";
import { useBreakTimer } from "@/components/break/use-break-timer";
import { cn } from "@/lib/utils";

export type ActiveSessionSummary = {
  id: string;
  startedAt: string;
  plannedDurationMinutes: number | null;
};

export function ActiveBreakBanner({
  session,
  warningThresholdMinutes,
  serverNow,
}: {
  session: ActiveSessionSummary | null;
  warningThresholdMinutes: number;
  serverNow: string;
}) {
  if (!session) return null;

  return (
    <ActiveBreakBannerInner
      session={session}
      warningThresholdMinutes={warningThresholdMinutes}
      serverNow={serverNow}
    />
  );
}

function ActiveBreakBannerInner({
  session,
  warningThresholdMinutes,
  serverNow,
}: {
  session: ActiveSessionSummary;
  warningThresholdMinutes: number;
  serverNow: string;
}) {
  const timing = useBreakTimer(
    session.startedAt,
    session.plannedDurationMinutes,
    warningThresholdMinutes,
    serverNow,
  );

  const stateLabel = timing.isOpenEnded
    ? "On break"
    : timing.state === "overtime"
      ? "Overtime"
      : timing.state === "warning"
        ? "Ending soon"
        : "On break";

  return (
    <Link
      href="/breaks/active"
      className={cn(
        "group fixed inset-x-3 bottom-[calc(5.25rem+env(safe-area-inset-bottom))] z-40 flex items-center gap-3 rounded-md border border-outline-variant bg-inverse-surface px-4 py-3 text-inverse-on-surface shadow-lift transition-transform hover:-translate-y-0.5 lg:static lg:inset-auto lg:mb-6 lg:w-full lg:translate-y-0",
        timing.state === "overtime" && "ring-2 ring-error",
        timing.state === "warning" && "ring-2 ring-warning",
      )}
      aria-label={`${stateLabel}. Open active break.`}
    >
      <span
        className={cn(
          "flex size-10 shrink-0 items-center justify-center rounded-[3px]",
          timing.state === "running" && "bg-secondary-container text-on-secondary-container",
          timing.state === "warning" && "bg-warning-container text-on-warning-container",
          timing.state === "overtime" && "bg-error-container text-on-error-container",
        )}
      >
        <TimerReset className="size-5" aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2 font-mono text-[10px] font-semibold uppercase tracking-[0.12em]">
          {stateLabel}
          <span className="rounded-[2px] bg-white/15 px-1.5 py-0.5 text-[10px] tracking-normal">
            Live
          </span>
        </span>
        <span className="font-mono text-xl font-semibold font-tabular leading-tight">
          {timing.isOpenEnded
            ? formatClockDuration(timing.elapsedSeconds)
            : formatCountdown(timing.remainingSeconds)}
        </span>
        <span className="ml-2 text-xs opacity-90">
          {timing.isOpenEnded
            ? "elapsed"
            : timing.state === "overtime"
              ? "over plan"
              : "left"}
        </span>
      </span>
      <span className="flex items-center gap-1 text-xs font-semibold transition-opacity">
        View
        <ArrowRight className="size-4" aria-hidden="true" />
      </span>
    </Link>
  );
}
