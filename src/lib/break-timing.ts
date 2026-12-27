export type BreakTiming = {
  elapsedSeconds: number;
  remainingSeconds: number;
  progress: number;
  state: "running" | "warning" | "overtime";
  isOpenEnded: boolean;
};

export function computeBreakTiming(
  startedAt: Date | string,
  plannedDurationMinutes: number | null,
  warningThresholdMinutes: number,
  now: Date = new Date(),
): BreakTiming {
  const elapsedSeconds = Math.max(
    0,
    Math.floor((now.getTime() - new Date(startedAt).getTime()) / 1000),
  );

  if (!plannedDurationMinutes || plannedDurationMinutes <= 0) {
    return {
      elapsedSeconds,
      remainingSeconds: 0,
      progress: 0,
      state: "running",
      isOpenEnded: true,
    };
  }

  const plannedSeconds = plannedDurationMinutes * 60;
  const remainingSeconds = plannedSeconds - elapsedSeconds;
  const progress = elapsedSeconds / plannedSeconds;

  let state: BreakTiming["state"] = "running";
  if (remainingSeconds <= 0) {
    state = "overtime";
  } else if (remainingSeconds <= warningThresholdMinutes * 60) {
    state = "warning";
  }

  return {
    elapsedSeconds,
    remainingSeconds,
    progress,
    state,
    isOpenEnded: false,
  };
}

export function formatClockDuration(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;

  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
  }
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

export function formatCountdown(remainingSeconds: number): string {
  if (remainingSeconds >= 0) return formatClockDuration(remainingSeconds);
  return `+${formatClockDuration(Math.abs(remainingSeconds))}`;
}

export function formatElapsed(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}
