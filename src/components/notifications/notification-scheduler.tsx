"use client";

import { useEffect, useRef } from "react";
import {
  getNotificationPermission,
  showBrowserNotification,
} from "@/lib/client-notifications";

export type SchedulerPlannedSlot = {
  id: string;
  plannedStart: string;
  plannedDurationMinutes: number;
  note: string | null;
};

export type SchedulerActiveSession = {
  id: string;
  startedAt: string;
  plannedDurationMinutes: number | null;
  warningThresholdMinutes: number;
} | null;

export type SchedulerRecentNotification = {
  id: string;
  title: string;
  body: string | null;
  href: string | null;
  createdAt: string;
};

type NotificationSchedulerProps = {
  planSlots: SchedulerPlannedSlot[];
  activeSession: SchedulerActiveSession;
  recentNotifications: SchedulerRecentNotification[];
  serverNow: string;
};

const STORAGE_PREFIX = "breakout:notified:";

function wasNotified(key: string): boolean {
  try {
    return window.localStorage.getItem(`${STORAGE_PREFIX}${key}`) === "1";
  } catch {
    return false;
  }
}

function markNotified(key: string): void {
  try {
    window.localStorage.setItem(`${STORAGE_PREFIX}${key}`, "1");
  } catch {
    return;
  }
}

export function NotificationScheduler({
  planSlots,
  activeSession,
  recentNotifications,
  serverNow,
}: NotificationSchedulerProps) {
  const propsRef = useRef({
    planSlots,
    activeSession,
    recentNotifications,
  });
  const offsetRef = useRef(0);
  const seenActivityRef = useRef<Set<string> | null>(null);

  useEffect(() => {
    propsRef.current = {
      planSlots,
      activeSession,
      recentNotifications,
    };
  }, [planSlots, activeSession, recentNotifications]);

  useEffect(() => {
    const serverTime = Date.parse(serverNow);
    if (Number.isFinite(serverTime)) {
      offsetRef.current = serverTime - Date.now();
    }
  }, [serverNow]);

  useEffect(() => {
    const check = () => {
      const current = propsRef.current;
      const permission = getNotificationPermission();

      if (seenActivityRef.current === null) {
        seenActivityRef.current = new Set(
          current.recentNotifications.map((item) => item.id),
        );
      } else {
        for (const item of current.recentNotifications) {
          if (seenActivityRef.current.has(item.id)) continue;
          seenActivityRef.current.add(item.id);

          const key = `activity:${item.id}`;
          if (permission === "granted" && !wasNotified(key)) {
            markNotified(key);
            void showBrowserNotification({
              title: item.title,
              body: item.body ?? undefined,
              href: item.href ?? "/activity",
              tag: `activity-${item.id}`,
            });
          }
        }
      }

      if (permission !== "granted") return;

      const now = Date.now() + offsetRef.current;

      for (const slot of current.planSlots) {
        const start = Date.parse(slot.plannedStart);
        if (!Number.isFinite(start)) continue;
        const end = start + slot.plannedDurationMinutes * 60_000;
        if (now < start || now >= end) continue;

        const key = `break-start:${slot.id}`;
        if (wasNotified(key)) continue;
        markNotified(key);

        const note = slot.note ? ` · ${slot.note}` : "";
        void showBrowserNotification({
          title: "Break time",
          body: `Your planned ${slot.plannedDurationMinutes}-minute break is due now${note}.`,
          href: "/home",
          tag: `break-start-${slot.id}`,
        });
      }

      const active = current.activeSession;
      if (
        active &&
        active.plannedDurationMinutes !== null &&
        active.warningThresholdMinutes > 0
      ) {
        const start = Date.parse(active.startedAt);
        if (!Number.isFinite(start)) return;

        const end = start + active.plannedDurationMinutes * 60_000;
        const remaining = end - now;
        const threshold = active.warningThresholdMinutes * 60_000;

        if (remaining > 0 && remaining <= threshold) {
          const key = `break-warning:${active.id}`;
          if (!wasNotified(key)) {
            markNotified(key);
            const minutesLeft = Math.max(
              1,
              Math.ceil(remaining / 60_000),
            );
            void showBrowserNotification({
              title: "Break ending soon",
              body: `${minutesLeft} ${minutesLeft === 1 ? "minute" : "minutes"} left on your planned break. Wrap up and end it from the timer.`,
              href: "/breaks/active",
              tag: `break-warning-${active.id}`,
            });
          }
        }
      }
    };

    check();
    const intervalId = window.setInterval(check, 1000);

    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") check();
    };

    window.addEventListener("focus", check);
    window.addEventListener("pageshow", check);
    window.addEventListener("breakout:notifications-changed", check);
    document.addEventListener("visibilitychange", onVisibilityChange);

    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener("focus", check);
      window.removeEventListener("pageshow", check);
      window.removeEventListener("breakout:notifications-changed", check);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, []);

  return null;
}
