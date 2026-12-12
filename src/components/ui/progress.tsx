import * as React from "react";
import { cn } from "@/lib/utils";

const toneMap = {
  primary: "bg-primary",
  secondary: "bg-secondary-container",
  success: "bg-success",
  warning: "bg-warning",
  error: "bg-error",
  inverse: "bg-inverse-surface",
} as const;

export function Progress({
  value,
  max = 100,
  tone = "primary",
  className,
  trackClassName,
  label,
}: {
  value: number;
  max?: number;
  tone?: keyof typeof toneMap;
  className?: string;
  trackClassName?: string;
  label?: string;
}) {
  const percentage = Math.max(0, Math.min(100, (value / Math.max(1, max)) * 100));
  return (
    <div
      className={cn(
        "h-2 w-full overflow-hidden rounded-[2px] bg-surface-container-highest",
        trackClassName,
        className,
      )}
      role="progressbar"
      aria-valuenow={Math.round(percentage)}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label}
    >
      <div
        className={cn("h-full rounded-[2px] transition-[width] duration-300 ease-out", toneMap[tone])}
        style={{ width: `${percentage}%` }}
      />
    </div>
  );
}

export function ProgressRing({
  value,
  max = 100,
  size = 168,
  strokeWidth = 12,
  tone = "primary",
  className,
  children,
}: {
  value: number;
  max?: number;
  size?: number;
  strokeWidth?: number;
  tone?: keyof typeof toneMap;
  className?: string;
  children?: React.ReactNode;
}) {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const percentage = Math.max(0, Math.min(1, value / Math.max(1, max)));
  const dash = circumference * percentage;

  const strokeColor: Record<keyof typeof toneMap, string> = {
    primary: "var(--primary)",
    secondary: "var(--secondary-container)",
    success: "var(--success)",
    warning: "var(--warning)",
    error: "var(--error)",
    inverse: "var(--inverse-surface)",
  };

  return (
    <div
      className={cn("relative inline-flex items-center justify-center", className)}
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--surface-container-highest)"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={strokeColor[tone]}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={`${dash} ${circumference}`}
          className="transition-[stroke-dasharray] duration-500 ease-out"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        {children}
      </div>
    </div>
  );
}
