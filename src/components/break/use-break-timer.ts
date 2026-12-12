"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { computeBreakTiming } from "@/lib/break-timing";

export function useBreakTimer(
  startedAt: string,
  plannedDurationMinutes: number | null,
  warningThresholdMinutes: number,
  serverNow: string,
) {
  const serverNowMs = useMemo(() => new Date(serverNow).getTime(), [serverNow]);
  const offsetRef = useRef(0);
  const [clientNow, setClientNow] = useState<number | null>(null);

  useEffect(() => {
    offsetRef.current = Date.now() - serverNowMs;
    const tick = () => setClientNow(Date.now());
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [serverNowMs]);

  const nowMs = clientNow === null ? serverNowMs : clientNow - offsetRef.current;

  const timing = computeBreakTiming(
    startedAt,
    plannedDurationMinutes,
    warningThresholdMinutes,
    new Date(nowMs),
  );

  return {
    ...timing,
    mounted: clientNow !== null,
  };
}
