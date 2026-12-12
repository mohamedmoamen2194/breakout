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

export function TimePicker({
  value,
  defaultValue = "12:00",
  onValueChange,
  stepMinutes = 5,
  required = false,
  disabled = false,
  name,
  className,
  id,
}: TimePickerProps) {
  const [hour, setHour] = React.useState(
    value ? parseInt(value.split(":")[0], 10) : parseInt(defaultValue.split(":")[0], 10),
  );
  const [minute, setMinute] = React.useState(
    value ? parseInt(value.split(":")[1], 10) : parseInt(defaultValue.split(":")[1], 10),
  );

  const time = React.useMemo(() => `${pad(hour)}:${pad(minute)}`, [hour, minute]);

  React.useEffect(() => {
    if (value) {
      const [h, m] = value.split(":").map(Number);
      setHour(h);
      setMinute(m);
    }
  }, [value]);

  const setTime = (next: string) => {
    onValueChange?.(next);
  };

  const incrementHour = () => setHour((h) => clamp((h + 1) % 24, 0, 23));
  const decrementHour = () => setHour((h) => clamp((h - 1 + 24) % 24, 0, 23));
  const incrementMinute = () =>
    setMinute((m) => clamp((m + stepMinutes) % 60, 0, 59));
  const decrementMinute = () =>
    setMinute((m) => clamp((m - stepMinutes + 60) % 60, 0, 59));

  const onHourChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    let h = parseInt(e.target.value, 10);
    if (Number.isNaN(h)) h = 0;
    h = clamp(h, 0, 23);
    setHour(h);
    setTime(`${pad(h)}:${pad(minute)}`);
  };

  const onMinuteChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    let m = parseInt(e.target.value, 10);
    if (Number.isNaN(m)) m = 0;
    m = clamp(m, 0, 59);
    setMinute(m);
    setTime(`${pad(hour)}:${pad(m)}`);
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
        <div className="flex w-1/2 flex-col items-center">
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
            value={pad(hour)}
            onChange={onHourChange}
            readOnly={disabled}
            disabled={disabled}
            className={cn(
              "h-9 w-10 rounded-md border border-outline-variant bg-surface-container-lowest px-1 text-center text-sm font-mono text-on-surface focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30",
              disabled && "cursor-not-allowed opacity-60",
            )}
            inputMode="numeric"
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
        <div className="flex w-1/2 flex-col items-center">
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
            value={pad(minute)}
            onChange={onMinuteChange}
            readOnly={disabled}
            disabled={disabled}
            className={cn(
              "h-9 w-10 rounded-md border border-outline-variant bg-surface-container-lowest px-1 text-center text-sm font-mono text-on-surface focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30",
              disabled && "cursor-not-allowed opacity-60",
            )}
            inputMode="numeric"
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
      </div>
    </div>
  );
}
