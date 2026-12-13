import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

type TabTone = "primary" | "secondary" | "accent";

const toneClasses: Record<TabTone, string> = {
  primary: "border-primary bg-primary text-on-primary",
  secondary: "border-secondary bg-secondary-container text-on-secondary-container",
  accent: "border-primary bg-primary-container text-on-primary-container",
};

export function DoubleTabCard({
  id,
  primaryTab,
  secondaryTab,
  tone = "primary",
  className,
  bodyClassName,
  children,
}: {
  id?: string;
  primaryTab: ReactNode;
  secondaryTab: ReactNode;
  tone?: TabTone;
  className?: string;
  bodyClassName?: string;
  children: ReactNode;
}) {
  return (
    <div id={id} className={cn("relative", className)}>
      <div className="flex items-stretch gap-1">
        <span
          className={cn(
            "flex min-w-0 flex-1 items-center justify-center gap-1 break-words rounded-t-md border border-b-0 px-2 py-1 text-center text-[10px] font-bold uppercase leading-tight [&_svg]:shrink-0",
            toneClasses[tone],
          )}
        >
          {primaryTab}
        </span>
        <span className="flex min-w-0 flex-1 items-center justify-center gap-1 break-words rounded-t-md border border-b-0 border-outline-variant bg-surface-container px-2 py-1 text-center text-[10px] font-semibold leading-tight text-on-surface-variant [&_svg]:shrink-0">
          {secondaryTab}
        </span>
      </div>
      <div
        className={cn(
          "-mt-px rounded-xl rounded-tl-none border border-outline-variant bg-surface-container-lowest p-3",
          bodyClassName,
        )}
      >
        {children}
      </div>
    </div>
  );
}
