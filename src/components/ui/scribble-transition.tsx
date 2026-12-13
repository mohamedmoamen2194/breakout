"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { usePathname, useRouter } from "next/navigation";

interface ScribbleTransitionProps {
  colorVar?: string;
  fallbackColor?: string;
  baseStroke?: number;
  drawMs?: number;
  outMs?: number;
  minHoldMs?: number;
}

const DEFAULTS = {
  colorVar: "--brand-mark",
  fallbackColor: "#ed6431",
  baseStroke: 260,
  drawMs: 550,
  outMs: 550,
  minHoldMs: 320,
};

const SAFETY_TIMEOUT = 6000;

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function resolveColor(colorVar: string, fallback: string): string {
  if (typeof window === "undefined") return fallback;
  const value = getComputedStyle(document.documentElement)
    .getPropertyValue(colorVar)
    .trim();
  return value || fallback;
}

export function ScribbleTransition({
  colorVar = DEFAULTS.colorVar,
  fallbackColor = DEFAULTS.fallbackColor,
  baseStroke = DEFAULTS.baseStroke,
  drawMs = DEFAULTS.drawMs,
  outMs = DEFAULTS.outMs,
  minHoldMs = DEFAULTS.minHoldMs,
}: ScribbleTransitionProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const pathRef = useRef<SVGPathElement | null>(null);
  const logoRef = useRef<HTMLImageElement | null>(null);
  const lengthRef = useRef(0);
  const rafRef = useRef(0);
  const holdTimerRef = useRef<number | null>(null);
  const safetyTimerRef = useRef<number | null>(null);
  const animatingRef = useRef(false);
  const coveredRef = useRef(false);
  const coveredAtRef = useRef(0);
  const pendingHrefRef = useRef<string | null>(null);
  const arrivedRef = useRef(false);

  const [mounted, setMounted] = useState(false);
  const router = useRouter();
  const pathname = usePathname();
  const prevPathnameRef = useRef(pathname);

  const setLogo = useCallback((visible: boolean) => {
    if (logoRef.current) {
      logoRef.current.style.opacity = visible ? "1" : "0";
    }
  }, []);

  const clearTimers = useCallback(() => {
    if (holdTimerRef.current) {
      window.clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    if (safetyTimerRef.current) {
      window.clearTimeout(safetyTimerRef.current);
      safetyTimerRef.current = null;
    }
  }, []);

  const generatePath = useCallback(() => {
    const svg = svgRef.current;
    const path = pathRef.current;
    if (!svg || !path) return;

    const width = window.innerWidth;
    const height = window.innerHeight;
    svg.setAttribute("viewBox", `0 0 ${width} ${height}`);

    const centerX = width * 0.5;
    const centerY = height * 0.5;
    const cornerDist = Math.hypot(centerX, centerY);
    const maxDim = Math.max(width, height);

    const effectiveStroke = Math.max(baseStroke, Math.ceil(maxDim * 0.25));
    const startRadius = cornerDist + effectiveStroke * 0.42;
    const maxRadialPitch = effectiveStroke * 0.62;
    const requiredTurns = Math.max(
      3.35,
      Math.ceil((startRadius / maxRadialPitch) * 4) / 4
    );

    const startAngle = Math.PI * 0.75;
    const endAngle = startAngle + requiredTurns * Math.PI * 2;
    const totalSteps = Math.max(180, Math.ceil(requiredTurns * 56));

    const points: { x: number; y: number }[] = [
      { x: -effectiveStroke * 0.75, y: -effectiveStroke * 0.75 },
    ];

    for (let i = 0; i <= totalSteps; i++) {
      const t = i / totalSteps;
      const radius = startRadius * (1 - t);
      const angle = startAngle + (endAngle - startAngle) * t;
      points.push({
        x: centerX + Math.cos(angle) * radius,
        y: centerY + Math.sin(angle) * radius,
      });
    }
    points[points.length - 1] = { x: centerX, y: centerY };

    let d = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
    for (let i = 1; i < points.length - 1; i++) {
      const xc = (points[i].x + points[i + 1].x) / 2;
      const yc = (points[i].y + points[i + 1].y) / 2;
      d += ` Q ${points[i].x.toFixed(1)} ${points[i].y.toFixed(1)}, ${xc.toFixed(1)} ${yc.toFixed(1)}`;
    }
    const last = points[points.length - 1];
    d += ` L ${last.x.toFixed(1)} ${last.y.toFixed(1)}`;

    path.setAttribute("d", d);
    path.setAttribute("stroke", resolveColor(colorVar, fallbackColor));
    path.setAttribute("stroke-width", `${effectiveStroke}`);

    const length = path.getTotalLength();
    lengthRef.current = length;
    path.style.strokeDasharray = `${length}`;
    path.style.strokeDashoffset = `${length}`;
  }, [baseStroke, colorVar, fallbackColor]);

  const animateOffset = useCallback(
    (from: number, to: number, duration: number, onDone?: () => void) => {
      cancelAnimationFrame(rafRef.current);
      const path = pathRef.current;
      if (!path) {
        onDone?.();
        return;
      }
      const start = performance.now();
      const step = (now: number) => {
        const t = Math.min((now - start) / duration, 1);
        const eased = easeInOutCubic(t);
        path.style.strokeDashoffset = `${from + (to - from) * eased}`;
        if (t < 1) {
          rafRef.current = requestAnimationFrame(step);
        } else {
          onDone?.();
        }
      };
      rafRef.current = requestAnimationFrame(step);
    },
    []
  );

  const startDrawOut = useCallback(() => {
    if (!coveredRef.current) return;
    coveredRef.current = false;
    clearTimers();
    setLogo(false);
    animateOffset(0, lengthRef.current, outMs, () => {
      animatingRef.current = false;
      pendingHrefRef.current = null;
    });
  }, [animateOffset, outMs, clearTimers, setLogo]);

  const requestDrawOut = useCallback(() => {
    if (!coveredRef.current) return;
    const remaining = minHoldMs - (performance.now() - coveredAtRef.current);
    if (remaining > 0) {
      if (holdTimerRef.current) window.clearTimeout(holdTimerRef.current);
      holdTimerRef.current = window.setTimeout(startDrawOut, remaining);
    } else {
      startDrawOut();
    }
  }, [minHoldMs, startDrawOut]);

  const navigateWithTransition = useCallback(
    (href: string) => {
      if (animatingRef.current) return;
      animatingRef.current = true;
      coveredRef.current = false;
      arrivedRef.current = false;
      pendingHrefRef.current = href;
      clearTimers();

      // Kick off navigation immediately so the server request overlaps the
      // draw-in animation instead of waiting for it to finish.
      router.push(href);

      generatePath();
      const length = lengthRef.current;
      if (pathRef.current) {
        pathRef.current.style.strokeDashoffset = `${length}`;
      }

      animateOffset(length, 0, drawMs, () => {
        coveredRef.current = true;
        coveredAtRef.current = performance.now();
        setLogo(true);
        safetyTimerRef.current = window.setTimeout(
          startDrawOut,
          SAFETY_TIMEOUT
        );
        if (arrivedRef.current) requestDrawOut();
      });
    },
    [
      animateOffset,
      clearTimers,
      drawMs,
      generatePath,
      requestDrawOut,
      router,
      setLogo,
      startDrawOut,
    ]
  );

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (mounted) generatePath();
  }, [mounted, generatePath]);

  useEffect(() => {
    const onResize = () => {
      if (!animatingRef.current) generatePath();
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [generatePath]);

  useEffect(() => {
    if (prevPathnameRef.current === pathname) return;
    prevPathnameRef.current = pathname;
    if (!pendingHrefRef.current) return;
    arrivedRef.current = true;
    if (coveredRef.current) requestDrawOut();
  }, [pathname, requestDrawOut]);

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
        return;
      }
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        return;
      }

      const target = event.target as Element | null;
      const anchor = target?.closest("a[href]") as HTMLAnchorElement | null;
      if (!anchor) return;
      if (anchor.target && anchor.target !== "_self") return;
      if (anchor.hasAttribute("download")) return;

      const rawHref = anchor.getAttribute("href");
      if (!rawHref) return;
      if (!rawHref.startsWith("/") || rawHref.startsWith("//")) return;

      const hrefPath = rawHref.split("#")[0].split("?")[0];
      if (hrefPath === window.location.pathname) return;

      event.preventDefault();
      event.stopPropagation();
      navigateWithTransition(rawHref);
    };

    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [navigateWithTransition]);

  useEffect(() => {
    return () => {
      cancelAnimationFrame(rafRef.current);
      clearTimers();
    };
  }, [clearTimers]);

  if (!mounted) return null;

  return createPortal(
    <div
      aria-hidden="true"
      style={{
        position: "fixed",
        inset: 0,
        pointerEvents: "none",
        zIndex: 100,
      }}
    >
      <svg
        ref={svgRef}
        preserveAspectRatio="none"
        style={{
          position: "absolute",
          inset: 0,
          width: "100%",
          height: "100%",
        }}
      >
        <path
          ref={pathRef}
          fill="none"
          stroke={fallbackColor}
          strokeWidth={1}
          strokeLinecap="round"
          strokeLinejoin="round"
          d=""
        />
      </svg>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        ref={logoRef}
        src="/outline_logo_revers.svg"
        alt=""
        draggable={false}
        style={{
          position: "absolute",
          top: "50%",
          left: "50%",
          transform: "translate(-50%, -50%)",
          width: "clamp(88px, 16vmin, 180px)",
          height: "auto",
          opacity: 0,
          transition: "opacity 220ms ease",
        }}
      />
    </div>,
    document.body
  );
}
