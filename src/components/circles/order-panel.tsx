"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { History, ShoppingBag } from "lucide-react";
import { cn } from "@/lib/utils";
import type { OrderPhase } from "@/lib/order-lifecycle";
import type {
  OrderContributionView,
  OrderHistoryOrder,
  OrderPerson,
} from "@/lib/order-utils";
import { OrderCard } from "@/components/circles/order-card";
import { OrderHistory } from "@/components/circles/order-history";

export type OrderPanelOrder = {
  id: string | null;
  status: "DRAFT" | "CONFIRMED";
  phase: OrderPhase;
  graceEndsAt: string | null;
  deliveryFeeCents: number | null;
  currency: string;
  contributions: OrderContributionView[];
};

const tabClass =
  "flex min-w-0 flex-1 items-center justify-center gap-1 rounded-t-md border border-b-0 px-2 py-1.5 text-center text-[10px] font-bold uppercase leading-tight transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary [&_svg]:size-3 [&_svg]:shrink-0";

const phaseLabel: Record<OrderPhase, string> = {
  draft: "Open",
  grace: "Editing",
  awaiting: "To order",
  ordered: "Ordered",
  done: "Done",
};

export function OrderPanel({
  circleId,
  order,
  historyOrders,
  currentUser,
  className,
}: {
  circleId: string;
  order: OrderPanelOrder;
  historyOrders: OrderHistoryOrder[];
  currentUser: OrderPerson;
  className?: string;
}) {
  const router = useRouter();
  const [tab, setTab] = useState<"order" | "history">("order");
  const [phase, setPhase] = useState<OrderPhase>(order.phase);
  const [graceEndsAt, setGraceEndsAt] = useState<string | null>(
    order.graceEndsAt,
  );
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    setPhase(order.phase);
    setGraceEndsAt(order.graceEndsAt);
    setNow(Date.now());
  }, [order.id, order.phase, order.graceEndsAt]);

  const graceUntilMs = graceEndsAt ? new Date(graceEndsAt).getTime() : null;
  const graceSecondsLeft =
    phase === "grace" && graceUntilMs !== null && graceUntilMs > now
      ? Math.max(0, Math.ceil((graceUntilMs - now) / 1000))
      : 0;

  useEffect(() => {
    if (phase !== "grace" || graceUntilMs === null) return;
    if (!Number.isFinite(graceUntilMs)) return;
    let crossed = false;
    const tick = () => {
      const next = Date.now();
      setNow(next);
      if (next >= graceUntilMs && !crossed) {
        crossed = true;
        setPhase("awaiting");
        router.refresh();
      }
    };
    tick();
    const interval = window.setInterval(tick, 1000);
    return () => window.clearInterval(interval);
  }, [phase, graceUntilMs, router]);

  function handleProgress(update: {
    phase: OrderPhase;
    graceEndsAt?: string | null;
  }) {
    setPhase(update.phase);
    if (update.graceEndsAt !== undefined) {
      setGraceEndsAt(update.graceEndsAt);
    }
    setNow(Date.now());
    router.refresh();
  }

  const orderTabLabel = phaseLabel[phase];

  return (
    <div className={cn("flex min-h-0 flex-col", className)}>
      <div
        role="tablist"
        aria-label="Order views"
        className="flex items-stretch gap-1"
      >
        <button
          type="button"
          role="tab"
          aria-selected={tab === "order"}
          onClick={() => setTab("order")}
          className={cn(
            tabClass,
            tab === "order"
              ? "border-primary bg-primary text-on-primary"
              : "border-outline-variant bg-surface-container text-on-surface-variant hover:text-on-surface",
          )}
        >
          <ShoppingBag aria-hidden="true" />
          <span className="truncate">Current order</span>
          <span
            className={cn(
              "shrink-0 rounded-[3px] px-1 py-0.5 text-[9px] font-bold",
              tab === "order"
                ? "bg-on-primary/15 text-on-primary"
                : phase === "grace" || phase === "awaiting"
                  ? "bg-warning-container text-on-warning-container"
                  : phase === "ordered" || phase === "done"
                    ? "bg-success-container text-on-success-container"
                    : "bg-surface-container-highest text-on-surface-variant",
            )}
          >
            {orderTabLabel}
          </span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "history"}
          onClick={() => setTab("history")}
          className={cn(
            tabClass,
            tab === "history"
              ? "border-primary bg-primary text-on-primary"
              : "border-outline-variant bg-surface-container text-on-surface-variant hover:text-on-surface",
          )}
        >
          <History aria-hidden="true" />
          <span className="truncate">Order history</span>
          <span
            className={cn(
              "shrink-0 rounded-[3px] px-1 py-0.5 text-[9px] font-bold tabular-nums",
              tab === "history"
                ? "bg-on-primary/15 text-on-primary"
                : "bg-surface-container-highest text-on-surface-variant",
            )}
          >
            {historyOrders.length}
          </span>
        </button>
      </div>

      <div className="min-h-0 lg:flex-1">
        {tab === "order" ? (
          <OrderCard
            circleId={circleId}
            summaryId={order.id}
            phase={phase}
            graceSecondsLeft={graceSecondsLeft}
            deliveryFeeCents={order.deliveryFeeCents}
            currency={order.currency}
            contributions={order.contributions}
            currentUser={currentUser}
            onProgress={handleProgress}
            className="min-h-0 lg:h-full"
          />
        ) : (
          <OrderHistory
            circleId={circleId}
            orders={historyOrders}
            currentUser={currentUser}
            canReorder={phase === "done"}
            onReordered={() => setTab("order")}
            className="min-h-0 lg:h-full"
          />
        )}
      </div>
    </div>
  );
}
