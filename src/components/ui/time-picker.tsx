"use client";

import * as React from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import { cn } from "@/lib/utils";

interface TimePickerProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "type"> {
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  stepMinutes?: number;
}

const pad = (n: number) => String(n).padStart(2, "0");

const clamp = (n: number, min: number, max: number) =>
  Math.min(Math.max(n, min), max);

function to24Hour(hour12: number, period: "AM" | "PM") {
  if (hour12 === 12) return period === "AM" ? 0 : 12;
  return period === "AM" ? hour12 : hour12 + 12;
}

export function TimePicker({
  value,
  defaultValue = "12:00",
  onValueChange,
  stepMinutes = 1,
  required = false,
  disabled = false,
  name,
  className,
  id,
}: TimePickerProps) {
  const initial = value ?? defaultValue;
  const [hour24, setHour24] = React.useState(
    clamp(parseInt(initial.split(":")[0], 10) || 0, 0, 23),
  );
  const [minute, setMinute] = React.useState(
    clamp(parseInt(initial.split(":")[1], 10) || 0, 0, 59),
  );
  const [hourText, setHourText] = React.useState(
    pad((parseInt(initial.split(":")[0], 10) || 0) % 12 || 12),
  );
  const [minuteText, setMinuteText] = React.useState(
    pad(clamp(parseInt(initial.split(":")[1], 10) || 0, 0, 59)),
  );

  const hour12 = hour24 % 12 || 12;
  const period = hour24 < 12 ? "AM" : "PM";
  const time = React.useMemo(
    () => `${pad(hour24)}:${pad(minute)}`,
    [hour24, minute],
  );

  React.useEffect(() => {
    if (value) {
      const [h, m] = value.split(":").map(Number);
      if (Number.isFinite(h)) {
        const nextHour24 = clamp(h, 0, 23);
        setHour24(nextHour24);
        setHourText(pad(nextHour24 % 12 || 12));
      }
      if (Number.isFinite(m)) {
        const nextMinute = clamp(m, 0, 59);
        setMinute(nextMinute);
        setMinuteText(pad(nextMinute));
      }
    }
  }, [value]);

  const updateTime = (nextHour24: number, nextMinute: number) => {
    setHour24(nextHour24);
    setMinute(nextMinute);
    setHourText(pad(nextHour24 % 12 || 12));
    setMinuteText(pad(nextMinute));
    onValueChange?.(`${pad(nextHour24)}:${pad(nextMinute)}`);
  };

  const incrementHour = () => updateTime((hour24 + 1) % 24, minute);
  const decrementHour = () => updateTime((hour24 - 1 + 24) % 24, minute);
  const incrementMinute = () =>
    updateTime(hour24, (minute + stepMinutes) % 60);
  const decrementMinute = () =>
    updateTime(hour24, (minute - stepMinutes + 60) % 60);

  const onHourChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value.replace(/\D/g, "").slice(0, 2);
    setHourText(raw);
    if (raw === "") return;
    const parsed = parseInt(raw, 10);
    if (Number.isNaN(parsed)) return;
    const nextHour12 = clamp(parsed, 1, 12);
    const nextHour24 = to24Hour(nextHour12, period);
    setHour24(nextHour24);
    onValueChange?.(`${pad(nextHour24)}:${pad(minute)}`);
  };

  const commitHourText = () => {
    const parsed = parseInt(hourText, 10);
    if (Number.isNaN(parsed)) {
      setHourText(pad(hour12));
      return;
    }
    const nextHour12 = clamp(parsed, 1, 12);
    const nextHour24 = to24Hour(nextHour12, period);
    setHour24(nextHour24);
    setHourText(pad(nextHour12));
    onValueChange?.(`${pad(nextHour24)}:${pad(minute)}`);
  };

  const onMinuteChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value.replace(/\D/g, "").slice(0, 2);
    setMinuteText(raw);
    if (raw === "") return;
    const parsed = parseInt(raw, 10);
    if (Number.isNaN(parsed)) return;
    const nextMinute = clamp(parsed, 0, 59);
    setMinute(nextMinute);
    onValueChange?.(`${pad(hour24)}:${pad(nextMinute)}`);
  };

  const commitMinuteText = () => {
    const parsed = parseInt(minuteText, 10);
    if (Number.isNaN(parsed)) {
      setMinuteText(pad(minute));
      return;
    }
    const nextMinute = clamp(parsed, 0, 59);
    setMinute(nextMinute);
    setMinuteText(pad(nextMinute));
    onValueChange?.(`${pad(hour24)}:${pad(nextMinute)}`);
  };

  const setPeriod = (nextPeriod: "AM" | "PM") => {
    if (nextPeriod === period) return;
    const base = hour24 % 12;
    updateTime(nextPeriod === "AM" ? base : base + 12, minute);
  };

  return (
    <div className={cn("relative inline-block w-full", className)}>
      <input
        type="hidden"
        name={name}
        value={time}
        required={required}
        disabled={disabled}
      />
      <div className="flex items-center gap-1">
        <div className="flex min-w-0 flex-1 flex-col items-center">
          <button
            type="button"
            disabled={disabled}
            onClick={incrementHour}
            className={cn(
              "size-6 flex items-center justify-center rounded-md border border-transparent text-on-surface-variant transition-colors",
              disabled && "opacity-50 cursor-not-allowed",
              "hover:bg-surface-container-high hover:text-on-surface",
            )}
            aria-label="Increase hour"
          >
            <ChevronUp className="size-3.5" aria-hidden="true" />
          </button>
          <input
            id={id}
            type="text"
            maxLength={2}
            value={hourText}
            onChange={onHourChange}
            onBlur={commitHourText}
            onFocus={(e) => e.currentTarget.select()}
            readOnly={disabled}
            disabled={disabled}
            className={cn(
              "h-9 w-10 rounded-md border border-outline-variant bg-surface-container-lowest px-1 text-center text-sm font-mono text-on-surface focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30",
              disabled && "cursor-not-allowed opacity-60",
            )}
            inputMode="numeric"
            aria-label="Hour"
          />
          <button
            type="button"
            disabled={disabled}
            onClick={decrementHour}
            className={cn(
              "size-6 flex items-center justify-center rounded-md border border-transparent text-on-surface-variant transition-colors",
              disabled && "opacity-50 cursor-not-allowed",
              "hover:bg-surface-container-high hover:text-on-surface",
            )}
            aria-label="Decrease hour"
          >
            <ChevronDown className="size-3.5" aria-hidden="true" />
          </button>
        </div>
        <span className="text-sm text-on-surface-variant">:</span>
        <div className="flex min-w-0 flex-1 flex-col items-center">
          <button
            type="button"
            disabled={disabled}
            onClick={incrementMinute}
            className={cn(
              "size-6 flex items-center justify-center rounded-md border border-transparent text-on-surface-variant transition-colors",
              disabled && "opacity-50 cursor-not-allowed",
              "hover:bg-surface-container-high hover:text-on-surface",
            )}
            aria-label="Increase minutes"
          >
            <ChevronUp className="size-3.5" aria-hidden="true" />
          </button>
          <input
            type="text"
            maxLength={2}
            value={minuteText}
            onChange={onMinuteChange}
            onBlur={commitMinuteText}
            onFocus={(e) => e.currentTarget.select()}
            readOnly={disabled}
            disabled={disabled}
            className={cn(
              "h-9 w-10 rounded-md border border-outline-variant bg-surface-container-lowest px-1 text-center text-sm font-mono text-on-surface focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30",
              disabled && "cursor-not-allowed opacity-60",
            )}
            inputMode="numeric"
            aria-label="Minute"
          />
          <button
            type="button"
            disabled={disabled}
            onClick={decrementMinute}
            className={cn(
              "size-6 flex items-center justify-center rounded-md border border-transparent text-on-surface-variant transition-colors",
              disabled && "opacity-50 cursor-not-allowed",
              "hover:bg-surface-container-high hover:text-on-surface",
            )}
            aria-label="Decrease minutes"
          >
            <ChevronDown className="size-3.5" aria-hidden="true" />
          </button>
        </div>
        <div className="ml-1 flex flex-col gap-1">
          {(["AM", "PM"] as const).map((option) => (
            <button
              key={option}
              type="button"
              disabled={disabled}
              aria-pressed={period === option}
              onClick={() => setPeriod(option)}
              className={cn(
                "h-9 rounded-md border px-2 text-[11px] font-semibold transition-colors",
                period === option
                  ? "border-primary bg-primary text-on-primary"
                  : "border-outline-variant bg-surface-container-lowest text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface",
                disabled && "cursor-not-allowed opacity-50",
              )}
            >
              {option}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
