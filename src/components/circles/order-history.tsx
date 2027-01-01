"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  History,
  ReceiptText,
  RotateCcw,
  Users,
} from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DoubleTabCard } from "@/components/ui/double-tab-card";
import { Modal } from "@/components/ui/modal";
import { reorderOrderAction } from "@/lib/actions/orders";
import {
  buildUserReceipts,
  groupContributions,
  type OrderHistoryOrder,
  type OrderPerson,
  orderSubtotalCents,
  orderTotalCents,
} from "@/lib/order-utils";
import { cn, formatMoney } from "@/lib/utils";

function formatOrderDate(value: string): string {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "";
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

function orderItemCount(order: OrderHistoryOrder): number {
  return order.items.reduce((total, item) => total + item.quantity, 0);
}

export function OrderHistory({
  circleId,
  orders,
  currentUser,
  canReorder,
  onReordered,
  className,
}: {
  circleId: string;
  orders: OrderHistoryOrder[];
  currentUser: OrderPerson;
  canReorder: boolean;
  onReordered?: () => void;
  className?: string;
}) {
  const router = useRouter();
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [pendingOrderId, setPendingOrderId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const selectedOrder =
    orders.find((order) => order.id === selectedOrderId) ?? null;
  const selectedItems = selectedOrder
    ? groupContributions(selectedOrder.items)
    : [];
  const selectedDeliveryFee = selectedOrder?.deliveryFeeCents ?? 0;
  const selectedReceipts = selectedOrder
    ? buildUserReceipts(selectedItems, selectedDeliveryFee)
    : [];
  const selectedSubtotal = orderSubtotalCents(selectedItems);
  const selectedTotal = selectedOrder
    ? orderTotalCents(selectedItems, selectedDeliveryFee)
    : 0;

  async function handleReorder(orderId: string) {
    if (!canReorder || pendingOrderId) return;
    setError(null);
    setPendingOrderId(orderId);
    try {
      const result = await reorderOrderAction({ circleId, orderId });
      if (result.error) {
        setError(result.error);
        return;
      }
      setSelectedOrderId(null);
      onReordered?.();
      router.refresh();
    } catch {
      setError("Could not reorder this order. Please try again.");
    } finally {
      setPendingOrderId(null);
    }
  }

  return (
    <>
      <DoubleTabCard
        className={cn("flex min-h-0 flex-col", className)}
        bodyClassName="min-h-0 lg:flex-1 lg:overflow-y-auto"
        tone="secondary"
        primaryTab={
          <>
            <History className="size-3" aria-hidden="true" />
            Order history
          </>
        }
        secondaryTab={`${orders.length} ${orders.length === 1 ? "order" : "orders"}`}
      >
        {error ? (
          <p className="mb-2 flex items-center gap-1 text-[11px] text-error">
            <AlertCircle className="size-3.5" aria-hidden="true" />
            {error}
          </p>
        ) : null}

        {orders.length === 0 ? (
          <p className="py-4 text-center text-xs text-on-surface-variant">
            No arrived orders yet.
          </p>
        ) : (
          <ul className="space-y-2">
            {orders.map((order) => {
              const count = orderItemCount(order);
              const total = orderTotalCents(
                groupContributions(order.items),
                order.deliveryFeeCents ?? 0,
              );
              const reordering = pendingOrderId === order.id;
              return (
                <li
                  key={order.id}
                  className="rounded-lg border border-outline-variant bg-surface-container-lowest p-2.5"
                >
                  <div className="flex items-start gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setError(null);
                        setSelectedOrderId(order.id);
                      }}
                      className="min-w-0 flex-1 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                    >
                      <span className="flex items-center gap-1.5">
                        <span className="truncate text-xs font-semibold text-on-surface">
                          {order.menuName ?? order.restaurantName ?? "Order"}
                        </span>
                        <Badge
                          variant="success"
                          size="sm"
                          className="shrink-0"
                        >
                          Arrived
                        </Badge>
                      </span>
                      {order.menuName && order.restaurantName ? (
                        <span className="mt-0.5 block truncate text-[10px] text-on-surface-variant">
                          {order.restaurantName}
                        </span>
                      ) : null}
                      <span
                        suppressHydrationWarning
                        className="mt-0.5 block text-[10px] text-on-surface-variant"
                      >
                        {formatOrderDate(
                          order.arrivedAt ??
                            order.completedAt ??
                            order.createdAt,
                        )}
                      </span>
                      <span className="mt-1 block text-[11px] font-semibold text-on-surface">
                        {count} {count === 1 ? "item" : "items"} ·{" "}
                        {formatMoney(total, order.currency)}
                      </span>
                      <span className="mt-0.5 block truncate text-[10px] text-on-surface-variant">
                        Started by {order.createdBy}
                      </span>
                    </button>
                    <Button
                      type="button"
                      size="sm"
                      variant="soft"
                      disabled={!canReorder || pendingOrderId !== null}
                      title={
                        canReorder
                          ? "Start a new order with these items"
                          : "Finish or complete the current order first"
                      }
                      onClick={() => handleReorder(order.id)}
                      className="shrink-0"
                    >
                      <RotateCcw aria-hidden="true" />
                      {reordering ? "Reordering..." : "Reorder"}
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </DoubleTabCard>

      <Modal
        open={selectedOrder !== null}
        onClose={() => setSelectedOrderId(null)}
        labelledBy="order-history-detail-title"
        size="lg"
      >
        {selectedOrder ? (
          <div className="flex min-h-0 flex-col">
            <div className="border-b border-outline-variant px-4 py-3 pr-12">
              <div className="flex items-center gap-2">
                <ReceiptText
                  className="size-4 shrink-0 text-primary"
                  aria-hidden="true"
                />
                <h2
                  id="order-history-detail-title"
                  className="truncate text-sm font-bold text-on-surface"
                >
                  {selectedOrder.menuName ??
                    selectedOrder.restaurantName ??
                    "Order details"}
                </h2>
                <Badge variant="success" size="sm" className="shrink-0">
                  Arrived
                </Badge>
              </div>
              <p className="mt-1 text-[11px] text-on-surface-variant">
                {[
                  selectedOrder.restaurantName,
                  formatOrderDate(
                    selectedOrder.arrivedAt ??
                      selectedOrder.completedAt ??
                      selectedOrder.createdAt,
                  ),
                  `Started by ${selectedOrder.createdBy}`,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            </div>

            <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4">
              <section>
                <h3 className="mb-1.5 text-[10px] font-bold uppercase tracking-[0.08em] text-on-surface-variant">
                  Items
                </h3>
                {selectedItems.length === 0 ? (
                  <p className="text-xs text-on-surface-variant">
                    No items on this order.
                  </p>
                ) : (
                  <ul className="space-y-1.5">
                    {selectedItems.map((item) => (
                      <li
                        key={item.key}
                        className="rounded-lg bg-surface-container-low px-2.5 py-2"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="min-w-0 flex-1 text-xs font-semibold text-on-surface">
                            {item.label}
                          </span>
                          <span className="shrink-0 text-xs font-bold tabular-nums text-on-surface">
                            ×{item.quantity}
                          </span>
                        </div>
                        <div className="mt-0.5 flex items-center justify-between gap-2 text-[10px] text-on-surface-variant">
                          <span className="min-w-0 truncate">
                            {item.contributions
                              .map(
                                (entry) =>
                                  `${entry.addedBy.displayName} ×${entry.quantity}`,
                              )
                              .join(", ")}
                          </span>
                          {item.unitPriceCents != null ? (
                            <span className="shrink-0 tabular-nums">
                              {formatMoney(
                                item.unitPriceCents * item.quantity,
                                selectedOrder.currency,
                              )}
                            </span>
                          ) : null}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <section>
                <h3 className="mb-1.5 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.08em] text-on-surface-variant">
                  <Users className="size-3" aria-hidden="true" />
                  Receipts
                </h3>
                {selectedReceipts.length === 0 ? (
                  <p className="text-xs text-on-surface-variant">
                    No receipts to show.
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {selectedReceipts.map((receipt) => (
                      <li
                        key={receipt.userId}
                        className="rounded-lg border border-outline-variant p-2.5"
                      >
                        <div className="flex items-center gap-2">
                          <Avatar
                            name={receipt.person.displayName}
                            src={receipt.person.avatarUrl}
                            color={receipt.person.avatarColor}
                            size="sm"
                          />
                          <span className="min-w-0 flex-1 truncate text-xs font-semibold text-on-surface">
                            {receipt.person.displayName}
                            {receipt.userId === currentUser.id ? " (you)" : ""}
                          </span>
                          <span className="shrink-0 text-xs font-bold tabular-nums text-on-surface">
                            {formatMoney(
                              receipt.totalDueCents,
                              selectedOrder.currency,
                            )}
                          </span>
                        </div>
                        <ul className="mt-1.5 space-y-0.5">
                          {receipt.items.map((item) => (
                            <li
                              key={item.key}
                              className="flex items-center justify-between gap-2 text-[11px] text-on-surface-variant"
                            >
                              <span className="min-w-0 truncate">
                                {item.quantity}× {item.label}
                              </span>
                              {item.unitPriceCents != null ? (
                                <span className="shrink-0 tabular-nums">
                                  {formatMoney(
                                    item.unitPriceCents * item.quantity,
                                    selectedOrder.currency,
                                  )}
                                </span>
                              ) : null}
                            </li>
                          ))}
                        </ul>
                        <div className="mt-1.5 space-y-0.5 border-t border-outline-variant pt-1.5 text-[10px] text-on-surface-variant">
                          <div className="flex justify-between gap-2">
                            <span>Items</span>
                            <span className="tabular-nums">
                              {formatMoney(
                                receipt.itemsTotalCents,
                                selectedOrder.currency,
                              )}
                            </span>
                          </div>
                          {receipt.deliveryShareCents > 0 ? (
                            <div className="flex justify-between gap-2">
                              <span>Delivery share</span>
                              <span className="tabular-nums">
                                {formatMoney(
                                  receipt.deliveryShareCents,
                                  selectedOrder.currency,
                                )}
                              </span>
                            </div>
                          ) : null}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <section className="rounded-lg bg-surface-container-low p-2.5 text-xs">
                <div className="flex justify-between gap-2 text-on-surface-variant">
                  <span>Items subtotal</span>
                  <span className="tabular-nums">
                    {formatMoney(selectedSubtotal, selectedOrder.currency)}
                  </span>
                </div>
                <div className="mt-1 flex justify-between gap-2 text-on-surface-variant">
                  <span>Delivery</span>
                  <span className="tabular-nums">
                    {selectedDeliveryFee > 0
                      ? formatMoney(
                          selectedDeliveryFee,
                          selectedOrder.currency,
                        )
                      : "—"}
                  </span>
                </div>
                <div className="mt-1.5 flex justify-between gap-2 border-t border-outline-variant pt-1.5 font-semibold text-on-surface">
                  <span>Total</span>
                  <span className="tabular-nums">
                    {formatMoney(selectedTotal, selectedOrder.currency)}
                  </span>
                </div>
              </section>
            </div>

            <div className="space-y-2 border-t border-outline-variant p-3">
              {error ? (
                <p
                  role="alert"
                  className="flex items-center gap-1 text-[11px] text-error"
                >
                  <AlertCircle className="size-3.5 shrink-0" aria-hidden="true" />
                  {error}
                </p>
              ) : null}
              <Button
                type="button"
                size="sm"
                variant="primary"
                className="w-full"
                disabled={!canReorder || pendingOrderId !== null}
                title={
                  canReorder
                    ? "Start a new order with these items"
                    : "Finish or complete the current order first"
                }
                onClick={() => handleReorder(selectedOrder.id)}
              >
                <RotateCcw aria-hidden="true" />
                {pendingOrderId === selectedOrder.id
                  ? "Reordering..."
                  : "Reorder this order"}
              </Button>
            </div>
          </div>
        ) : null}
      </Modal>
    </>
  );
}
