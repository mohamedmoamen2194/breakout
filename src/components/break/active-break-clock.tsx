"use client";

import { useEffect, useRef, useState } from "react";
import { TimerReset } from "lucide-react";
import { ProgressRing } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import {
  formatClockDuration,
  formatCountdown,
  formatElapsed,
} from "@/lib/break-timing";
import { useBreakTimer } from "@/components/break/use-break-timer";
import { cn } from "@/lib/utils";

export function ActiveBreakClock({
  startedAt,
  plannedDurationMinutes,
  warningThresholdMinutes,
  serverNow,
  startedLabel,
  plannedEndLabel,
}: {
  startedAt: string;
  plannedDurationMinutes: number | null;
  warningThresholdMinutes: number;
  serverNow: string;
  startedLabel: string;
  plannedEndLabel: string;
}) {
  const timing = useBreakTimer(
    startedAt,
    plannedDurationMinutes,
    warningThresholdMinutes,
    serverNow,
  );
  const [announcement, setAnnouncement] = useState("");
  const previousState = useRef(timing.state);
  const isOpenEnded = timing.isOpenEnded;

  useEffect(() => {
    if (timing.state !== previousState.current) {
      previousState.current = timing.state;
      setAnnouncement(
        timing.state === "warning"
          ? "Your planned break is ending soon."
          : timing.state === "overtime"
            ? "You are over your planned break duration."
            : "Back within your planned break duration.",
      );
    }
  }, [timing.state]);

  const tone =
    timing.state === "overtime"
      ? "error"
      : timing.state === "warning"
        ? "warning"
        : "primary";

  const plannedSeconds = (plannedDurationMinutes ?? 0) * 60;

  return (
    <div className="w-full max-w-sm flex flex-col items-start gap-6">
      <div className="w-full flex flex-col items-center gap-3">
        <ProgressRing
          value={
            isOpenEnded
              ? timing.elapsedSeconds % 60
              : Math.min(timing.elapsedSeconds, plannedSeconds || timing.elapsedSeconds)
          }
          max={isOpenEnded ? 60 : plannedSeconds || 1}
          size={220}
          strokeWidth={14}
          tone={tone}
        >
          <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-on-surface-variant">
            {isOpenEnded
              ? "Elapsed"
              : timing.state === "overtime"
                ? "Over plan"
                : "Remaining"}
          </span>
          <span
            className={cn(
              "font-mono text-[38px] font-bold font-tabular leading-tight tracking-[-0.02em]",
              timing.state === "overtime"
                ? "text-error"
                : timing.state === "warning"
                  ? "text-warning"
                  : "text-on-surface",
            )}
            role="timer"
            aria-label={
              isOpenEnded
                ? `${formatClockDuration(timing.elapsedSeconds)} elapsed`
                : `${formatCountdown(timing.remainingSeconds)} ${
                    timing.state === "overtime" ? "over planned duration" : "remaining"
                  }`
            }
          >
            {isOpenEnded
              ? formatClockDuration(timing.elapsedSeconds)
              : formatCountdown(timing.remainingSeconds)}
          </span>
          <span className="mt-0.5 text-xs text-on-surface-variant">
            {isOpenEnded
              ? "No planned limit"
              : `${formatElapsed(timing.elapsedSeconds)} elapsed`}
          </span>
        </ProgressRing>
      </div>

      <div className="flex flex-wrap items-start justify-start gap-2">
        <Badge variant={tone} size="md">
          <TimerReset className="size-3.5" aria-hidden="true" />
          {isOpenEnded
            ? "On break"
            : timing.state === "overtime"
              ? "Overtime"
              : timing.state === "warning"
                ? "Ending soon"
                : "On track"}
        </Badge>
        <Badge variant="outline" size="md">
          Started {startedLabel}
        </Badge>
        {isOpenEnded ? (
          <Badge variant="outline" size="md">
            Open-ended
          </Badge>
        ) : (
          <Badge variant="outline" size="md">
            Plan ends {plannedEndLabel}
          </Badge>
        )}
      </div>

      <p className="max-w-sm text-left text-xs leading-5 text-on-surface-variant">
        {isOpenEnded
          ? "This break has no planned duration. The timer counts up from the server start time so you can see exactly how long you have been away."
          : timing.state === "overtime"
            ? "You are past this break's planned duration. This is separate from your daily allowance, which is shown below."
            : timing.state === "warning"
              ? "This planned break is almost over. Wrap up or end it when you are ready."
              : "The timer is synced to the server start time, so closing the app will not reset it."}
      </p>

      <span className="sr-only" aria-live="polite">
        {announcement}
      </span>
    </div>
  );
}
