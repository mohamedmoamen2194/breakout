"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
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

  return (
    <nav
      key={pageKey}
      aria-label="Primary"
      className="fixed bottom-4 inset-x-4 z-50 w-auto max-w-[1200px] rounded-xl border border-outline-variant bg-background/90 backdrop-blur-md shadow-lg p-1 lg:hidden transition-all duration-300 animate-in fade-in slide-in-from-bottom-2 duration-300"
      data-page={pageKey}
    >
      <ul className="safe-bottom flex w-full items-stretch justify-between mx-auto px-3 relative">
        {ITEMS.map((item, index) => {
          const active = activeIndex === index;
          const Icon = item.icon;
          return (
            <li key={item.href} className="min-w-0 flex-1 relative">
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative flex min-h-10 flex-col items-center justify-center gap-1 px-2 py-1 text-[9px] font-semibold transition-all duration-200 ease-out",
                  active
                    ? "bg-primary/10 text-primary rounded-xl"
                    : "text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface hover:rounded-xl hover:-translate-y-0.5",
                )}
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    "absolute inset-x-2 top-0 h-[3px] rounded-t-xl",
                    active ? "bg-primary" : "bg-transparent",
                    "transition-colors duration-200",
                  )}
                />
                <Icon className="size-[17px]" aria-hidden="true" />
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
          className="absolute left-0 top-0 bottom-0 h-[calc(100%-2px)] w-full z-[-1] rounded-xl bg-primary/10 pointer-events-none transition-all duration-300 ease-out"
          style={{
            transform: `translateX(${(activeIndex / ITEMS.length) * 100}%)`,
            width: `${100 / ITEMS.length}%`,
          }}
        />
      </ul>
    </nav>
  );
}
