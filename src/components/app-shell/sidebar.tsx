"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bell,
  House,
  type LucideIcon,
  LogOut,
  Timer,
  UserRound,
  Users,
} from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { Logo } from "@/components/brand/logo";
import { ThemeToggle } from "@/components/theme-toggle";
import { logoutAction } from "@/lib/actions/auth";
import { cn } from "@/lib/utils";

const NAV_ITEMS: {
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

export function Sidebar({
  user,
  orgName,
  unreadCount,
}: {
  user: {
    id: string;
    displayName: string;
    email: string;
    avatarUrl: string | null;
    avatarColor: string;
  };
  orgName: string | null;
  unreadCount: number;
}) {
  const pathname = usePathname();

  return (
    <aside className="sticky top-0 hidden h-dvh w-[268px] shrink-0 flex-col border-r border-outline-variant bg-background px-5 py-6 lg:flex">
      <Link href="/home" className="px-1" aria-label="BreakOut home">
        <Logo height={30} />
      </Link>

      <div className="mt-8 border-y border-outline-variant py-3">
        <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-on-surface-variant">
          Workspace
        </p>
        <p className="mt-1 truncate font-display text-[15px] font-semibold text-on-surface">
          {orgName ?? "Personal breaks"}
        </p>
      </div>

      <nav className="mt-6 flex flex-1 flex-col" aria-label="Primary">
        {NAV_ITEMS.map((item) => {
          const active =
            pathname === item.href || pathname.startsWith(`${item.href}/`);
          const Icon = item.icon;

          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "group relative flex h-11 items-center gap-3 border-l-2 px-3 text-sm font-semibold transition-colors",
                active
                  ? "border-primary bg-surface-container-low text-on-surface"
                  : "border-transparent text-on-surface-variant hover:border-outline hover:bg-surface-container-low hover:text-on-surface",
              )}
            >
              <Icon
                className={cn(
                  "size-[18px]",
                  active ? "text-primary" : "text-on-surface-variant",
                )}
                aria-hidden="true"
              />
              <span className="flex-1">{item.label}</span>
              {item.badge && unreadCount > 0 ? (
                <span className="flex min-w-5 items-center justify-center rounded-[3px] bg-primary px-1.5 py-0.5 font-mono text-[10px] font-bold text-on-primary">
                  {unreadCount > 9 ? "9+" : unreadCount}
                </span>
              ) : null}
            </Link>
          );
        })}
      </nav>

      <div className="space-y-3 border-t border-outline-variant pt-4">
        <div className="flex items-center justify-between px-1">
          <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-on-surface-variant">
            Theme
          </span>
          <ThemeToggle />
        </div>

        <div className="flex items-center gap-3 border border-outline-variant bg-surface-container-lowest p-3">
          <Avatar
            name={user.displayName}
            src={user.avatarUrl}
            color={user.avatarColor}
            size="sm"
          />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-on-surface">
              {user.displayName}
            </p>
            <p className="truncate text-xs text-on-surface-variant">
              {user.email}
            </p>
          </div>
          <form action={logoutAction}>
            <button
              type="submit"
              className="flex size-8 items-center justify-center border border-transparent text-on-surface-variant transition-colors hover:border-outline hover:bg-surface-container-high hover:text-on-surface"
              aria-label="Sign out"
            >
              <LogOut className="size-4" aria-hidden="true" />
            </button>
          </form>
        </div>
      </div>
    </aside>
  );
}
