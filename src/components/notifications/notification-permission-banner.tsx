"use client";

import { useEffect, useState } from "react";
import { BellOff, BellRing } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  getNotificationPermission,
  requestBrowserNotificationPermission,
  type NotificationPermissionState,
} from "@/lib/client-notifications";

const DISMISS_KEY = "breakout:notification-banner-dismissed";

export function NotificationPermissionBanner() {
  const [permission, setPermission] =
    useState<NotificationPermissionState | null>(null);
  const [dismissedFor, setDismissedFor] = useState<string | null>(null);
  const [requesting, setRequesting] = useState(false);

  useEffect(() => {
    const sync = () => {
      const current = getNotificationPermission();
      setPermission(current);
      try {
        setDismissedFor(window.localStorage.getItem(DISMISS_KEY));
      } catch {
        setDismissedFor(null);
      }
    };

    sync();
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") sync();
    };
    window.addEventListener("focus", sync);
    window.addEventListener("pageshow", sync);
    window.addEventListener("breakout:notifications-changed", sync);
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      window.removeEventListener("focus", sync);
      window.removeEventListener("pageshow", sync);
      window.removeEventListener("breakout:notifications-changed", sync);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, []);

  if (
    permission === null ||
    permission === "unsupported" ||
    permission === "granted"
  ) {
    return null;
  }

  if (dismissedFor === permission) return null;

  async function requestPermission() {
    setRequesting(true);
    const next = await requestBrowserNotificationPermission();
    setRequesting(false);
    setPermission(next);
    setDismissedFor(null);
    try {
      window.localStorage.removeItem(DISMISS_KEY);
    } catch {
      return;
    } finally {
      window.dispatchEvent(new Event("breakout:notifications-changed"));
    }
  }

  function dismiss() {
    if (permission === null) return;
    setDismissedFor(permission);
    try {
      window.localStorage.setItem(DISMISS_KEY, permission);
    } catch {
      return;
    }
  }

  if (permission === "denied") {
    return (
      <div
        role="status"
        className="mb-5 flex flex-col gap-3 rounded-xl border border-warning-container/50 bg-warning-container/10 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
      >
        <div className="flex items-start gap-3">
          <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-lg bg-warning-container text-on-warning-container">
            <BellOff className="size-4" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-on-surface">
              Notifications are blocked on this device
            </p>
            <p className="mt-0.5 text-xs leading-5 text-on-surface-variant">
              Allow notifications for BreakOut in your browser site settings
              (lock icon in the address bar, or browser settings on mobile),
              then refresh this page to get break and circle alerts.
            </p>
          </div>
        </div>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          className="shrink-0 self-end sm:self-auto"
          onClick={dismiss}
        >
          Got it
        </Button>
      </div>
    );
  }

  return (
    <div
      role="status"
      className="mb-5 flex flex-col gap-3 rounded-xl border border-primary/30 bg-primary-container/10 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="flex items-start gap-3">
        <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary-container/20 text-primary">
          <BellRing className="size-4" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <p className="text-sm font-semibold text-on-surface">
            Turn on notifications
          </p>
          <p className="mt-0.5 text-xs leading-5 text-on-surface-variant">
            Get a reminder when a planned break starts, 5 minutes before it
            ends, and when someone shares a poll or break plan in your circles.
          </p>
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-2 self-end sm:self-auto">
        <Button type="button" size="sm" variant="ghost" onClick={dismiss}>
          Not now
        </Button>
        <Button
          type="button"
          size="sm"
          disabled={requesting}
          onClick={requestPermission}
        >
          <BellRing aria-hidden="true" />
          {requesting ? "Requesting…" : "Enable notifications"}
        </Button>
      </div>
    </div>
  );
}
