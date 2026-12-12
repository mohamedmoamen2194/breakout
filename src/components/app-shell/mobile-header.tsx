"use client";

import Link from "next/link";
import { Bell } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { Logo } from "@/components/brand/logo";
import { ThemeToggle } from "@/components/theme-toggle";

export function MobileHeader({
  user,
  unreadCount,
}: {
  user: {
    displayName: string;
    avatarUrl: string | null;
    avatarColor: string;
  };
  unreadCount: number;
}) {
  return (
    <header className="safe-top sticky top-0 z-30 border-b border-outline-variant bg-background/95 backdrop-blur-sm lg:hidden">
      <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4">
        <Link href="/home" aria-label="BreakOut home">
          <Logo height={24} />
        </Link>

        <div className="flex items-center gap-1">
          <ThemeToggle />
          <Link
            href="/activity"
            aria-label={
              unreadCount > 0
                ? `Activity, ${unreadCount} unread`
                : "Activity"
            }
            className="relative flex size-10 items-center justify-center text-on-surface-variant transition-colors hover:bg-surface-container-high hover:text-on-surface"
          >
            <Bell className="size-[18px]" aria-hidden="true" />
            {unreadCount > 0 ? (
              <span className="absolute right-2 top-2 size-2 bg-primary ring-2 ring-background" />
            ) : null}
          </Link>
          <Link href="/profile" aria-label="Your profile">
            <Avatar
              name={user.displayName}
              src={user.avatarUrl}
              color={user.avatarColor}
              size="sm"
            />
          </Link>
        </div>
      </div>
    </header>
  );
}
