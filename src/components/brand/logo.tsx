"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";

type LogoTone = "brand" | "inverse";
type LogoVariant = "full" | "outline" | "reveal";

// Aspect ratio of the generated wordmark SVGs (viewBox width / height).
const FULL_ASPECT = 4280.74 / 1118.77;

const FULL_SRC: Record<LogoTone, string> = {
  brand: "/breakout-wordmark.svg",
  inverse: "/breakout-wordmark-inverse.svg",
};

const OUTLINE_SRC: Record<LogoTone, string> = {
  brand: "/outline_logo_main.svg",
  inverse: "/outline_logo_revers.svg",
};

export interface LogoProps {
  tone?: LogoTone;
  variant?: LogoVariant;
  height?: number;
  width?: number;
  className?: string;
  alt?: string;
  interactive?: boolean;
  draggable?: boolean;
}

export function Logo({
  tone = "brand",
  variant = "reveal",
  height = 32,
  width,
  className,
  alt = "BreakOut",
  interactive = false,
  draggable = false,
}: LogoProps) {
  const [revealed, setRevealed] = useState(false);
  const showFull =
    variant === "full" || (variant === "reveal" && (interactive ? revealed : true));

  const handlePointerEnter = () => {
    if (interactive && variant === "reveal") setRevealed(true);
  };
  const handlePointerLeave = () => {
    if (interactive && variant === "reveal") setRevealed(false);
  };

  const logoWidth = width ?? height * FULL_ASPECT;

  return (
    <span
      className={cn("relative inline-block select-none", className)}
      style={{ height, width: logoWidth }}
      onPointerEnter={handlePointerEnter}
      onPointerLeave={handlePointerLeave}
      aria-label={alt}
    >
      {variant !== "full" && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={OUTLINE_SRC[tone]}
          alt=""
          height={height}
          style={{ height }}
          draggable={false}
          className={cn(
            "absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2",
            "h-full w-auto block select-none",
            "transition-opacity duration-300 ease-out",
            showFull ? "opacity-0" : "opacity-100",
          )}
        />
      )}
      {variant !== "outline" && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={FULL_SRC[tone]}
          alt={alt}
          height={height}
          style={{ height }}
          draggable={draggable}
          className={cn(
            "absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2",
            "h-full w-auto block select-none",
            "transition-opacity transition-transform duration-300 ease-out",
            showFull ? "opacity-100 scale-[1.02]" : "opacity-0 scale-[1]",
          )}
        />
      )}
    </span>
  );
}

export function Wordmark({
  tone = "brand",
  height = 32,
  className,
  alt = "BreakOut",
}: {
  tone?: LogoTone;
  height?: number;
  className?: string;
  alt?: string;
}) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={FULL_SRC[tone]}
      alt={alt}
      height={height}
      className={cn("block w-auto select-none", className)}
      style={{ height }}
      draggable={false}
    />
  );
}

export type { LogoTone, LogoVariant };
