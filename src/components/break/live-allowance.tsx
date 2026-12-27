"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { formatMinutes } from "@/lib/utils";

export function useLiveUsedMinutes({
  completedUsedMinutes,
  activeStartedAt,
  serverNow,
}: {
  completedUsedMinutes: number;
  activeStartedAt: string | null;
  serverNow: string;
}) {
  const serverNowMs = useMemo(() => new Date(serverNow).getTime(), [serverNow]);
  const offsetRef = useRef(0);
  const [clientNowMs, setClientNowMs] = useState<number | null>(null);

  useEffect(() => {
    if (!activeStartedAt) return;
    offsetRef.current = Date.now() - serverNowMs;
    const tick = () => setClientNowMs(Date.now());
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [serverNowMs, activeStartedAt]);

  if (!activeStartedAt) return completedUsedMinutes;

  const nowMs =
    clientNowMs === null ? serverNowMs : clientNowMs - offsetRef.current;
  const elapsedSeconds = Math.max(
    0,
    Math.floor((nowMs - new Date(activeStartedAt).getTime()) / 1000),
  );

  return completedUsedMinutes + elapsedSeconds / 60;
}

export function LiveAllowanceDescription({
  allowanceMinutes,
  completedUsedMinutes,
  plannedMinutes,
  activeStartedAt,
  serverNow,
}: {
  allowanceMinutes: number;
  completedUsedMinutes: number;
  plannedMinutes: number;
  activeStartedAt: string | null;
  serverNow: string;
}) {
  const liveUsedMinutes = useLiveUsedMinutes({
    completedUsedMinutes,
    activeStartedAt,
    serverNow,
  });
  const displayedRemaining = Math.ceil(
    Math.max(0, allowanceMinutes - liveUsedMinutes),
  );
  const unallocatedMinutes = Math.max(0, displayedRemaining - plannedMinutes);

  if (displayedRemaining <= 0) {
    return (
      <>
        You have reached today&apos;s full break allowance. You can still take
        a break — extra time counts toward cycle exceeding.
      </>
    );
  }

  return (
    <>
      You have {formatMinutes(displayedRemaining)} of break time left today,
      with {formatMinutes(unallocatedMinutes)} still unplanned.
    </>
  );
}

export function LiveAllowanceLeft({
  allowanceMinutes,
  completedUsedMinutes,
  activeStartedAt,
  serverNow,
}: {
  allowanceMinutes: number;
  completedUsedMinutes: number;
  activeStartedAt: string | null;
  serverNow: string;
}) {
  const liveUsedMinutes = useLiveUsedMinutes({
    completedUsedMinutes,
    activeStartedAt,
    serverNow,
  });
  const displayedRemaining = Math.ceil(
    Math.max(0, allowanceMinutes - liveUsedMinutes),
  );

  return <>{formatMinutes(displayedRemaining)}</>;
}

export function LiveAllowanceCard({
  allowanceMinutes,
  completedUsedMinutes,
  plannedMinutes,
  slotCount,
  warningThresholdMinutes,
  activeStartedAt,
  serverNow,
  configSource,
  policyName,
  organizationName,
}: {
  allowanceMinutes: number;
  completedUsedMinutes: number;
  plannedMinutes: number;
  slotCount: number;
  warningThresholdMinutes: number;
  activeStartedAt: string | null;
  serverNow: string;
  configSource: "organization" | "personal";
  policyName: string | null;
  organizationName: string | null;
}) {
  const liveUsedMinutes = useLiveUsedMinutes({
    completedUsedMinutes,
    activeStartedAt,
    serverNow,
  });
  const remainingMinutes = Math.max(0, allowanceMinutes - liveUsedMinutes);
  const displayedRemaining = Math.ceil(remainingMinutes);
  const unallocatedMinutes = Math.max(
    0,
    displayedRemaining - plannedMinutes,
  );
  const usedPercentage =
    (liveUsedMinutes / Math.max(1, allowanceMinutes)) * 100;

  return (
    <Card
      padding="none"
      className="overflow-hidden border-2 border-on-background shadow-[6px_6px_0_0_var(--on-background)]"
    >
      <div className="grid sm:grid-cols-[1.35fr_0.65fr]">
        <div className="p-6 sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <p className="label-overline font-mono text-primary">
              Today&apos;s allowance
            </p>
            <Badge variant="outline" size="md" className="shrink-0">
              {configSource === "organization" ? "Company policy" : "Personal"}
            </Badge>
          </div>

          <p className="mt-4 flex flex-wrap items-baseline gap-x-3 gap-y-1 font-mono text-[64px] font-bold leading-none tracking-[-0.05em] font-tabular text-on-surface sm:text-[76px]">
            {displayedRemaining}
            <span className="text-sm font-semibold uppercase tracking-[0.12em] text-on-surface-variant">
              min left
            </span>
          </p>

          <div className="mt-6 h-3 w-full overflow-hidden bg-surface-container-high">
            <div
              className="h-full bg-primary transition-[width] duration-500"
              style={{ width: `${Math.min(100, usedPercentage)}%` }}
            />
          </div>
          <div className="mt-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-on-surface-variant">
            <span>
              {formatMinutes(Math.floor(liveUsedMinutes))} used of{" "}
              {formatMinutes(allowanceMinutes)}
            </span>
            <span>{formatMinutes(plannedMinutes)} planned</span>
          </div>
        </div>

        <div className="flex flex-col justify-between gap-5 border-t border-outline-variant bg-surface-container-low p-6 sm:border-l sm:border-t-0">
          <dl className="space-y-3">
            <div className="flex items-baseline justify-between gap-3 border-b border-outline-variant pb-2">
              <dt className="text-xs text-on-surface-variant">Unplanned</dt>
              <dd className="font-mono text-sm font-semibold text-on-surface">
                {formatMinutes(unallocatedMinutes)}
              </dd>
            </div>
            <div className="flex items-baseline justify-between gap-3 border-b border-outline-variant pb-2">
              <dt className="text-xs text-on-surface-variant">Break slots</dt>
              <dd className="font-mono text-sm font-semibold text-on-surface">
                {slotCount}
              </dd>
            </div>
            <div className="flex items-baseline justify-between gap-3">
              <dt className="text-xs text-on-surface-variant">Warning at</dt>
              <dd className="font-mono text-sm font-semibold text-on-surface">
                {warningThresholdMinutes} min
              </dd>
            </div>
          </dl>

          <div className="space-y-1 border-t border-outline-variant pt-3">
            <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-on-surface-variant">
              {configSource === "organization" ? "Policy" : "Workspace"}
            </p>
            <p className="text-sm font-semibold text-on-surface">
              {policyName ?? organizationName ?? "Personal tracking"}
            </p>
            {organizationName && policyName ? (
              <p className="text-xs text-on-surface-variant">
                {organizationName}
              </p>
            ) : null}
          </div>
        </div>
      </div>
    </Card>
  );
}
