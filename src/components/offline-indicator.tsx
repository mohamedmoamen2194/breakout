"use client";

import { useEffect, useState } from "react";
import { WifiOff } from "lucide-react";

export function OfflineIndicator() {
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    const update = () => setOffline(!navigator.onLine);
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);

  if (!offline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-x-0 top-0 z-[100] flex justify-center p-3"
    >
      <div className="flex items-center gap-2 rounded-md border border-outline-variant bg-inverse-surface px-4 py-2 text-xs font-semibold text-inverse-on-surface shadow-lift">
        <WifiOff className="size-4" aria-hidden="true" />
        You are offline. Break start and end need a connection.
      </div>
    </div>
  );
}
