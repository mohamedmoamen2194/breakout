"use client";

import { useState } from "react";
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
  const [tab, setTab] = useState<"order" | "history">("order");

  const orderTabLabel =
    order.phase === "done"
      ? "Done"
      : order.phase === "grace"
        ? "Editing"
        : "Open";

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
                : order.phase === "grace"
                  ? "bg-warning-container text-on-warning-container"
                  : order.phase === "done"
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
            status={order.status}
            graceEndsAt={order.graceEndsAt}
            deliveryFeeCents={order.deliveryFeeCents}
            currency={order.currency}
            contributions={order.contributions}
            currentUser={currentUser}
            className="min-h-0 lg:h-full"
          />
        ) : (
          <OrderHistory
            circleId={circleId}
            orders={historyOrders}
            currentUser={currentUser}
            canReorder={order.phase === "done"}
            onReordered={() => setTab("order")}
            className="min-h-0 lg:h-full"
          />
        )}
      </div>
    </div>
  );
}
