"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Bell,
  House,
  type LucideIcon,
  Timer,
  UserRound,
  Users,
} from "lucide-react";
import { cn } from "@/lib/utils";

const ITEMS: {
  href: string;
  label: string;
  icon: LucideIcon;
  badge?: boolean;
}[] = [
  { href: "/home", label: "Home", icon: House },
  { href: "/breaks", label: "Breaks", icon: Timer },
  { href: "/circles", label: "Circles", icon: Users },
  { href: "/activity", label: "Activity", icon: Bell, badge: true },
  { href: "/profile", label: "Profile", icon: UserRound },
];

export function BottomNav({ unreadCount }: { unreadCount: number }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [pageKey, setPageKey] = useState(
    `${pathname}?${searchParams.toString()}`,
  );
  const [activeIndex, setActiveIndex] = useState(0);
  const [pillX, setPillX] = useState(0);
  const [pillW, setPillW] = useState(0);
  const containerRef = useRef<HTMLUListElement>(null);
  const itemRefs = useRef<Array<HTMLLIElement | null>>([]);

  useEffect(() => {
    setPageKey(`${pathname}?${searchParams.toString()}`);
  }, [pathname, searchParams]);

  useEffect(() => {
    const index = ITEMS.findIndex(
      (item) =>
        pathname === item.href || pathname.startsWith(`${item.href}/`),
    );
    if (index !== -1) {
      setActiveIndex(index);
    }
  }, [pathname]);

  // Measure active item position and slide pill to it
  useEffect(() => {
    const el = itemRefs.current[activeIndex];
    const container = containerRef.current;
    if (!el || !container) return;
    const rect = el.getBoundingClientRect();
    const containerRect = container.getBoundingClientRect();
    setPillX(rect.left - containerRect.left);
    setPillW(rect.width);
  }, [activeIndex]);

  const updatePill = useCallback(() => {
    const el = itemRefs.current[activeIndex];
    const container = containerRef.current;
    if (!el || !container) return;
    const rect = el.getBoundingClientRect();
    const containerRect = container.getBoundingClientRect();
    setPillX(rect.left - containerRect.left);
    setPillW(rect.width);
  }, [activeIndex]);

  useEffect(() => {
    updatePill();
    const ro = new ResizeObserver(updatePill);
    ro.observe(containerRef.current!);
    return () => ro.disconnect();
  }, [activeIndex, updatePill]);

  return (
    <nav
      key={pageKey}
      aria-label="Primary"
      className="fixed bottom-3 inset-x-4 z-50 w-auto max-w-[1200px] rounded-xl border border-outline-variant bg-background/90 p-0.5 shadow-lg backdrop-blur-md transition-all duration-300 animate-in fade-in slide-in-from-bottom-2 duration-300 lg:hidden"
      data-page={pageKey}
    >
      <ul
        ref={containerRef}
        className="safe-bottom relative mx-auto flex w-full items-stretch justify-between px-1"
      >
        {ITEMS.map((item, index) => {
          const active = activeIndex === index;
          const Icon = item.icon;
          return (
            <li
              key={item.href}
              ref={(el) => {
                itemRefs.current[index] = el;
              }}
              className="min-w-0 flex-1 relative"
            >
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative flex min-h-8 flex-col items-center justify-center gap-0.5 px-1.5 py-0.5 text-[9px] font-semibold leading-3 transition-all duration-200 ease-out",
                  active ? "text-primary" : "text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface hover:rounded-xl hover:-translate-y-0.5",
                )}
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    "absolute inset-x-3 top-0 h-[2px] rounded-t-xl",
                    active ? "bg-primary" : "bg-transparent",
                    "transition-colors duration-200",
                  )}
                />
                <Icon className="size-4" aria-hidden="true" />
                <span>{item.label}</span>
                {item.badge && unreadCount > 0 ? (
                  <span className="absolute right-1 top-1 flex min-w-[16px] items-center justify-center rounded-[2px] bg-primary px-1 font-mono text-[9px] font-bold leading-4 text-on-primary">
                    {unreadCount > 9 ? "9+" : unreadCount}
                  </span>
                ) : null}
              </Link>
            </li>
          );
        })}

        {/* Sliding active indicator pill */}
        <div
          className="absolute top-0 bottom-0 h-[calc(100%-2px)] z-[-1] rounded-xl bg-primary/10 pointer-events-none transition-all duration-300 ease-out"
          style={{
            left: `${pillX}px`,
            width: `${pillW}px`,
          }}
        />
      </ul>
    </nav>
  );
}
