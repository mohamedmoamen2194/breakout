"use client";

import { useEffect, useState } from "react";
import { BellOff, BellRing } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  getNotificationPermission,
  requestBrowserNotificationPermission,
  type NotificationPermissionState,
} from "@/lib/client-notifications";

export function BrowserNotificationStatus() {
  const [permission, setPermission] =
    useState<NotificationPermissionState | null>(null);
  const [requesting, setRequesting] = useState(false);

  useEffect(() => {
    const sync = () => setPermission(getNotificationPermission());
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

  if (permission === null) {
    return (
      <p className="text-xs text-on-surface-variant">
        Checking browser notification support…
      </p>
    );
  }

  if (permission === "unsupported") {
    return (
      <p className="text-xs leading-5 text-on-surface-variant">
        This browser does not support notifications.
      </p>
    );
  }

  if (permission === "granted") {
    return (
      <p className="flex items-center gap-1.5 text-xs font-medium text-success">
        <BellRing className="size-3.5 shrink-0" aria-hidden="true" />
        Browser notifications are enabled on this device.
      </p>
    );
  }

  if (permission === "denied") {
    return (
      <div className="space-y-1">
        <p className="flex items-start gap-1.5 text-xs leading-5 text-on-surface-variant">
          <BellOff
            className="mt-0.5 size-3.5 shrink-0 text-warning"
            aria-hidden="true"
          />
          Notifications are blocked for BreakOut. Open your browser site
          settings (lock icon in the address bar, or browser settings on
          mobile), allow notifications, then refresh this page.
        </p>
      </div>
    );
  }

  async function enable() {
    setRequesting(true);
    const next = await requestBrowserNotificationPermission();
    setPermission(next);
    setRequesting(false);
    window.dispatchEvent(new Event("breakout:notifications-changed"));
  }

  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-xs leading-5 text-on-surface-variant">
        Get break reminders and circle alerts on this device.
      </p>
      <Button
        type="button"
        size="sm"
        variant="soft"
        disabled={requesting}
        onClick={enable}
      >
        <BellRing aria-hidden="true" />
        {requesting ? "Requesting…" : "Enable notifications"}
      </Button>
    </div>
  );
}
