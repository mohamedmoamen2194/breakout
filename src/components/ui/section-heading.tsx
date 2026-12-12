import * as React from "react";
import { cn } from "@/lib/utils";

export function SectionHeading({
  title,
  action,
  className,
}: {
  title: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex items-end justify-between gap-3 border-b border-outline-variant pb-2",
        className,
      )}
    >
      <h2 className="font-display text-xl font-semibold tracking-[-0.02em] text-on-surface">
        {title}
      </h2>
      {action}
    </div>
  );
}
