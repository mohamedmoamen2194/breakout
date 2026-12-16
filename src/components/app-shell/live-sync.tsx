"use client";

import { useCallback, useEffect, useRef, useTransition } from "react";
import { useRouter } from "next/navigation";

const SYNC_INTERVAL_MS = 15_000;
const MIN_SYNC_GAP_MS = 3_000;

export function LiveSync() {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const pendingRef = useRef(false);
  const lastSyncRef = useRef(0);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    pendingRef.current = isPending;
  }, [isPending]);

  const sync = useCallback(
    (force = false) => {
      if (document.visibilityState !== "visible" || pendingRef.current) {
        return;
      }

      const now = Date.now();
      if (!force && now - lastSyncRef.current < MIN_SYNC_GAP_MS) {
        return;
      }

      lastSyncRef.current = now;
      startTransition(() => {
        router.refresh();
      });
    },
    [router],
  );

  useEffect(() => {
    const stopTimer = () => {
      if (timerRef.current !== null) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };

    const startTimer = () => {
      if (timerRef.current !== null) return;
      timerRef.current = window.setInterval(
        () => sync(),
        SYNC_INTERVAL_MS,
      );
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        sync(true);
        startTimer();
      } else {
        stopTimer();
      }
    };

    const handleFocus = () => {
      if (document.visibilityState === "visible") {
        sync();
        startTimer();
      }
    };

    const handleOnline = () => sync(true);

    const handlePageShow = (event: PageTransitionEvent) => {
      if (event.persisted) {
        sync(true);
        startTimer();
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("focus", handleFocus);
    window.addEventListener("online", handleOnline);
    window.addEventListener("pageshow", handlePageShow);

    if (document.visibilityState === "visible") {
      startTimer();
    }

    return () => {
      stopTimer();
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("focus", handleFocus);
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("pageshow", handlePageShow);
    };
  }, [sync]);

  return null;
}
