"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  Minus,
  PackageCheck,
  PhoneCall,
  Plus,
  ShoppingBag,
  Trash2,
} from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DoubleTabCard } from "@/components/ui/double-tab-card";
import { cn, formatMoney } from "@/lib/utils";
import type { OrderPhase } from "@/lib/order-lifecycle";
import {
  addOrderItemAction,
  completeOrderAction,
  markOrderArrivedAction,
  markOrderOrderedAction,
  startNewOrderAction,
  updateOrderDeliveryFeeAction,
  type CompleteOrderActionState,
  type OrderActionState,
  type OrderMilestoneActionState,
} from "@/lib/actions/orders";

import {
  buildUserReceipts,
  currencySymbol,
  groupContributions,
  labelKey,
  type OrderContributionView,
  type OrderItemView,
  type OrderPerson,
} from "@/lib/order-utils";

const addInitialState: OrderActionState = {
  error: null,
  addedAt: null,
  item: null,
  summaryId: null,
};

const completeInitialState: CompleteOrderActionState = {
  error: null,
  completedAt: null,
  graceEndsAt: null,
};

const milestoneInitialState: OrderMilestoneActionState = {
  error: null,
  phase: null,
  at: null,
};

function centsToInput(cents: number | null): string {
  return cents == null ? "" : (cents / 100).toFixed(2);
}

function inputToCents(raw: string): number | null | "invalid" {
  const text = raw.trim();
  if (!text) return null;
  const amount = Number(text);
  if (!Number.isFinite(amount) || amount < 0) return "invalid";
  const cents = Math.round(amount * 100);
  return cents > 100_000_000 ? "invalid" : cents;
}

export function OrderCard({
  circleId,
  summaryId: initialSummaryId = null,
  phase,
  graceSecondsLeft = 0,
  deliveryFeeCents: initialDeliveryFeeCents = null,
  currency = "USD",
  contributions: initialContributions,
  currentUser,
  onProgress,
  className,
}: {
  circleId: string;
  summaryId?: string | null;
  phase: OrderPhase;
  graceSecondsLeft?: number;
  deliveryFeeCents?: number | null;
  currency?: string;
  contributions: OrderContributionView[];
  currentUser: OrderPerson;
  onProgress?: (update: {
    phase: OrderPhase;
    graceEndsAt?: string | null;
  }) => void;
  className?: string;
}) {
  const [state, action, pending] = useActionState(
    addOrderItemAction,
    addInitialState,
  );
  const [completeState, completeAction, completePending] = useActionState(
    completeOrderAction,
    completeInitialState,
  );
  const [orderedState, orderedAction, orderedPending] = useActionState(
    markOrderOrderedAction,
    milestoneInitialState,
  );
  const [arrivedState, arrivedAction, arrivedPending] = useActionState(
    markOrderArrivedAction,
    milestoneInitialState,
  );
  const [contributions, setContributions] = useState(initialContributions);
  const [summaryId, setSummaryId] = useState(initialSummaryId);
  const [deliveryFeeInput, setDeliveryFeeInput] = useState(
    centsToInput(initialDeliveryFeeCents),
  );
  const formRef = useRef<HTMLFormElement>(null);
  const router = useRouter();
  const onProgressRef = useRef(onProgress);
  const handledCompleteRef = useRef<number | null>(null);
  const handledOrderedRef = useRef<number | null>(null);
  const handledArrivedRef = useRef<number | null>(null);
  const canEdit = phase === "draft" || phase === "grace";
  const inGrace = phase === "grace";

  useEffect(() => {
    onProgressRef.current = onProgress;
  }, [onProgress]);

  useEffect(() => {
    setContributions(initialContributions);
  }, [initialContributions]);

  useEffect(() => {
    setSummaryId(initialSummaryId);
  }, [initialSummaryId]);

  useEffect(() => {
    setDeliveryFeeInput(centsToInput(initialDeliveryFeeCents));
  }, [initialDeliveryFeeCents]);

  useEffect(() => {
    if (
      !completeState.completedAt ||
      handledCompleteRef.current === completeState.completedAt
    ) {
      return;
    }
    handledCompleteRef.current = completeState.completedAt;
    onProgressRef.current?.({
      phase: "grace",
      graceEndsAt: completeState.graceEndsAt,
    });
  }, [completeState.completedAt, completeState.graceEndsAt]);

  useEffect(() => {
    if (
      !orderedState.at ||
      !orderedState.phase ||
      handledOrderedRef.current === orderedState.at
    ) {
      return;
    }
    handledOrderedRef.current = orderedState.at;
    onProgressRef.current?.({ phase: orderedState.phase });
  }, [orderedState.at, orderedState.phase]);

  useEffect(() => {
    if (
      !arrivedState.at ||
      !arrivedState.phase ||
      handledArrivedRef.current === arrivedState.at
    ) {
      return;
    }
    handledArrivedRef.current = arrivedState.at;
    onProgressRef.current?.({ phase: arrivedState.phase });
  }, [arrivedState.at, arrivedState.phase]);

  useEffect(() => {
    if (!state.item) return;
    const item = state.item;
    if (state.summaryId) setSummaryId(state.summaryId);
    setContributions((current) => {
      const key = labelKey(item.label);
      const byId = current.findIndex((entry) => entry.id === item.id);
      if (byId >= 0) {
        return current.map((entry) => {
          if (entry.id === item.id) return item;
          if (
            labelKey(entry.label) === key &&
            item.unitPriceCents !== null
          ) {
            return { ...entry, unitPriceCents: item.unitPriceCents };
          }
          return entry;
        });
      }

      const byOwner = current.findIndex(
        (entry) =>
          entry.userId === item.userId &&
          labelKey(entry.label) === key,
      );
      if (byOwner >= 0) {
        return current.map((entry, index) => {
          if (index === byOwner) return item;
          if (
            labelKey(entry.label) === key &&
            item.unitPriceCents !== null
          ) {
            return { ...entry, unitPriceCents: item.unitPriceCents };
          }
          return entry;
        });
      }

      return [
        ...current.map((entry) =>
          labelKey(entry.label) === key && item.unitPriceCents !== null
            ? { ...entry, unitPriceCents: item.unitPriceCents }
            : entry,
        ),
        item,
      ];
    });
    formRef.current?.reset();
  }, [state.item, state.summaryId]);

  function persist(method: "PATCH" | "DELETE", body: Record<string, unknown>) {
    if (!summaryId) {
      router.refresh();
      return;
    }
    void fetch("/api/order-items", {
      method,
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ summaryId, ...body }),
    })
      .then((response) => {
        if (!response.ok) throw new Error("order update failed");
      })
      .catch(() => {
        router.refresh();
      });
  }

  function changeQuantity(item: OrderItemView, delta: 1 | -1) {
    if (!canEdit) return;
    const mine = item.contributions.find(
      (entry) => entry.userId === currentUser.id,
    );
    if (delta < 0 && (!mine || mine.quantity <= 0)) return;
    if (delta > 0 && mine && mine.quantity >= 99) return;

    setContributions((current) => {
      if (delta > 0) {
        const existing = current.find(
          (entry) =>
            entry.userId === currentUser.id &&
            labelKey(entry.label) === item.key,
        );
        if (existing) {
          return current.map((entry) =>
            entry.id === existing.id
              ? { ...entry, quantity: entry.quantity + 1 }
              : entry,
          );
        }
        return [
          ...current,
          {
            id: `temp-${Date.now()}-${Math.random().toString(36).slice(2)}`,
            userId: currentUser.id,
            label: item.label,
            quantity: 1,
            unitPriceCents: item.unitPriceCents,
            addedBy: currentUser,
          },
        ];
      }

      const existing = current.find(
        (entry) =>
          entry.userId === currentUser.id &&
          labelKey(entry.label) === item.key,
      );
      if (!existing) return current;
      if (existing.quantity <= 1) {
        return current.filter((entry) => entry.id !== existing.id);
      }
      return current.map((entry) =>
        entry.id === existing.id
          ? { ...entry, quantity: entry.quantity - 1 }
          : entry,
      );
    });

    persist("PATCH", { label: item.label, delta });
  }

  function removeMyContribution(item: OrderItemView) {
    if (!canEdit) return;
    const hasMine = item.contributions.some(
      (entry) => entry.userId === currentUser.id,
    );
    if (!hasMine) return;

    setContributions((current) =>
      current.filter(
        (entry) =>
          !(
            entry.userId === currentUser.id &&
            labelKey(entry.label) === item.key
          ),
      ),
    );
    persist("DELETE", { label: item.label });
  }

  function updateItemPrice(item: OrderItemView, input: HTMLInputElement) {
    if (!canEdit) return;
    const priceCents = inputToCents(input.value);
    if (priceCents === "invalid") {
      input.value = centsToInput(item.unitPriceCents);
      return;
    }
    if (priceCents === item.unitPriceCents) return;

    const key = item.key;
    setContributions((current) =>
      current.map((entry) =>
        labelKey(entry.label) === key
          ? { ...entry, unitPriceCents: priceCents }
          : entry,
      ),
    );
    persist("PATCH", { label: item.label, unitPriceCents: priceCents });
  }

  const groupedItems = groupContributions(contributions);
  const totalQuantity = groupedItems.reduce(
    (total, item) => total + item.quantity,
    0,
  );
  const subtotalCents = groupedItems.reduce(
    (total, item) => total + (item.unitPriceCents ?? 0) * item.quantity,
    0,
  );
  const parsedDeliveryFee = inputToCents(deliveryFeeInput);
  const deliveryFeeCents =
    typeof parsedDeliveryFee === "number" ? parsedDeliveryFee : 0;
  const totalCents = subtotalCents + deliveryFeeCents;
  const hasMissingPrices = groupedItems.some(
    (item) => item.unitPriceCents === null,
  );
  const receipts = buildUserReceipts(groupedItems, deliveryFeeCents);
  const symbol = currencySymbol(currency);
  const graceCountdown = `${Math.floor(graceSecondsLeft / 60)}:${String(
    graceSecondsLeft % 60,
  ).padStart(2, "0")}`;

  return (
    <DoubleTabCard
      className={cn("flex min-h-0 flex-col", className)}
      bodyClassName="min-h-0 lg:flex-1 lg:overflow-y-auto"
      tone="accent"
      primaryTab={
        <>
          <ShoppingBag className="size-3" aria-hidden="true" />
          Circle order
        </>
      }
      secondaryTab={
        phase === "done"
          ? "Done"
          : phase === "ordered"
            ? "Ordered"
            : phase === "awaiting"
              ? "Call to order"
              : inGrace
                ? `Editing · ${graceCountdown}`
                : `${groupedItems.length} ${groupedItems.length === 1 ? "item" : "items"} · ${totalQuantity} total`
      }
    >
      <div className="flex items-start justify-between gap-2">
        <p className="text-[11px] leading-4 text-on-surface-variant">
          {phase === "done"
            ? "This order has arrived."
            : phase === "ordered"
              ? "Order placed. Mark it as here when it arrives."
              : phase === "awaiting"
                ? "Editing window closed. Call the restaurant to place the order."
                : inGrace
                  ? `Order completed. You can still edit for ${graceCountdown}.`
                  : "Anyone can add items. Only you can remove what you added."}
        </p>
        {phase === "done" ? (
          <Badge variant="success" size="sm" className="shrink-0">
            Arrived
          </Badge>
        ) : phase === "ordered" ? (
          <Badge variant="success" size="sm" className="shrink-0">
            Ordered
          </Badge>
        ) : phase === "awaiting" ? (
          <Badge variant="warning" size="sm" className="shrink-0">
            Call to order
          </Badge>
        ) : inGrace ? (
          <Badge variant="warning" size="sm" className="shrink-0">
            Editing · {graceCountdown}
          </Badge>
        ) : null}
      </div>

      {groupedItems.length === 0 ? (
        <p className="py-4 text-center text-xs text-on-surface-variant">
          Nothing on the order yet. Add the first item below.
        </p>
      ) : (
        <ul className="mt-2 space-y-1.5">
          {groupedItems.map((item) => {
            const mine = item.contributions.find(
              (entry) => entry.userId === currentUser.id,
            );
            const myQuantity = mine?.quantity ?? 0;
            const contributors = item.contributions
              .map(
                (entry) =>
                  `${entry.addedBy.displayName} ×${entry.quantity}`,
              )
              .join(" · ");

            return (
              <li
                key={item.key}
                className="rounded-lg bg-surface-container-low px-2.5 py-2"
              >
                <div className="flex items-start gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-semibold text-on-surface">
                      {item.label}
                    </p>
                    <p className="truncate text-[10px] text-on-surface-variant">
                      Added by {contributors}
                    </p>
                  </div>
                  {canEdit && myQuantity > 0 ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      className="size-6 shrink-0 text-on-surface-variant hover:text-error"
                      aria-label={`Remove your ${myQuantity} ${item.label}`}
                      title={`Remove your ${myQuantity} ${item.label}`}
                      onClick={() => removeMyContribution(item)}
                    >
                      <Trash2 aria-hidden="true" />
                    </Button>
                  ) : null}
                </div>

                <div className="mt-1.5 flex items-center justify-end gap-3">
                  <div className="flex min-w-0 items-center gap-1">
                    {!canEdit ? (
                      <span className="text-[11px] font-semibold tabular-nums text-on-surface">
                        {item.unitPriceCents != null
                          ? formatMoney(item.unitPriceCents, currency)
                          : "No price"}
                      </span>
                    ) : (
                      <>
                        <span className="text-[10px] font-semibold uppercase tracking-[0.06em] text-on-surface-variant">
                          Price
                        </span>
                        <span className="relative">
                          <span
                            className="pointer-events-none absolute left-1.5 top-1/2 -translate-y-1/2 text-[10px] font-semibold text-on-surface-variant"
                            aria-hidden="true"
                          >
                            {symbol}
                          </span>
                          <input
                            key={`${item.key}:${item.unitPriceCents ?? "none"}`}
                            type="number"
                            min="0"
                            step="0.01"
                            inputMode="decimal"
                            aria-label={`Price for ${item.label}`}
                            placeholder="0.00"
                            defaultValue={centsToInput(item.unitPriceCents)}
                            onBlur={(event) =>
                              updateItemPrice(item, event.currentTarget)
                            }
                            onKeyDown={(event) => {
                              if (event.key === "Enter") {
                                event.preventDefault();
                                event.currentTarget.blur();
                              }
                            }}
                            className="h-7 w-[4.75rem] rounded-md border border-outline-variant bg-surface-container-lowest pl-4 pr-1.5 text-right text-[11px] font-semibold tabular-nums text-on-surface placeholder:text-on-surface-variant focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30"
                          />
                        </span>
                      </>
                    )}
                  </div>

                  <div className="flex shrink-0 items-center gap-0.5">
                    {canEdit ? (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        className="size-7"
                        disabled={myQuantity === 0}
                        aria-label={`Remove one of your ${item.label}`}
                        onClick={() => changeQuantity(item, -1)}
                      >
                        <Minus aria-hidden="true" />
                      </Button>
                    ) : null}
                    <span className="w-6 text-center text-xs font-bold tabular-nums text-on-surface">
                      {item.quantity}
                    </span>
                    {canEdit ? (
                      <Button
                        type="button"
                        variant="soft"
                        size="icon-sm"
                        className="size-7"
                        aria-label={`Add one ${item.label} for yourself`}
                        onClick={() => changeQuantity(item, 1)}
                      >
                        <Plus aria-hidden="true" />
                      </Button>
                    ) : null}
                    {!canEdit && item.unitPriceCents != null ? (
                      <span className="ml-1 text-[11px] font-semibold tabular-nums text-on-surface-variant">
                        {formatMoney(
                          item.unitPriceCents * item.quantity,
                          currency,
                        )}
                      </span>
                    ) : null}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {canEdit ? (
        <form ref={formRef} action={action} className="mt-2.5 space-y-1.5">
          <input type="hidden" name="circleId" value={circleId} />
          <div className="flex items-center gap-1.5">
            <input
              name="label"
              required
              maxLength={80}
              placeholder="Add an item..."
              className="h-9 min-w-0 flex-1 rounded-lg border border-outline-variant bg-surface-container-lowest px-3 text-sm text-on-surface placeholder:text-on-surface-variant focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30"
            />
            <div className="relative w-24 shrink-0">
              <span
                className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 text-[11px] font-semibold text-on-surface-variant"
                aria-hidden="true"
              >
                {symbol}
              </span>
              <input
                name="price"
                type="number"
                min="0"
                step="0.01"
                inputMode="decimal"
                aria-label="Price per item"
                placeholder="Price"
                className="h-9 w-full rounded-lg border border-outline-variant bg-surface-container-lowest pl-5 pr-2 text-sm tabular-nums text-on-surface placeholder:text-on-surface-variant focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30"
              />
            </div>
            <Button
              type="submit"
              size="sm"
              disabled={pending}
              className="h-9 shrink-0"
            >
              {pending ? (
                "Adding..."
              ) : (
                <>
                  <Plus aria-hidden="true" />
                  Add
                </>
              )}
            </Button>
          </div>
          {state.error ? (
            <p className="flex items-center gap-1 text-[11px] text-error">
              <AlertCircle className="size-3.5" aria-hidden="true" />
              {state.error}
            </p>
          ) : null}
        </form>
      ) : null}

      {summaryId ? (
        <form
          action={updateOrderDeliveryFeeAction}
          className="mt-2.5 flex items-center justify-between gap-2 rounded-lg border border-outline-variant/70 bg-surface-container-low px-2.5 py-2"
        >
          <input type="hidden" name="circleId" value={circleId} />
          <input type="hidden" name="summaryId" value={summaryId} />
          <label
            htmlFor="order-delivery-fee"
            className="text-xs font-semibold text-on-surface"
          >
            Delivery fee
          </label>
          <div className="flex shrink-0 items-center gap-1.5">
            <div className="relative w-24">
              <span
                className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 text-[11px] font-semibold text-on-surface-variant"
                aria-hidden="true"
              >
                {symbol}
              </span>
              <input
                id="order-delivery-fee"
                name="deliveryFee"
                type="number"
                min="0"
                step="0.01"
                inputMode="decimal"
                aria-label="Delivery fee"
                placeholder="0.00"
                value={deliveryFeeInput}
                onChange={(event) => setDeliveryFeeInput(event.target.value)}
                disabled={!canEdit}
                className="h-8 w-full rounded-md border border-outline-variant bg-surface-container-lowest pl-5 pr-2 text-right text-xs font-semibold tabular-nums text-on-surface placeholder:text-on-surface-variant focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 disabled:cursor-default disabled:opacity-60"
              />
            </div>
            {canEdit ? (
              <Button
                type="submit"
                size="sm"
                variant="outline"
                className="h-8"
              >
                Save
              </Button>
            ) : null}
          </div>
        </form>
      ) : null}

      {groupedItems.length > 0 || summaryId ? (
        <div className="mt-2.5 space-y-1 rounded-lg bg-surface-container-low px-2.5 py-2 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-on-surface-variant">Items subtotal</span>
            <span className="font-semibold tabular-nums text-on-surface">
              {formatMoney(subtotalCents, currency)}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-on-surface-variant">Delivery fee</span>
            <span className="font-semibold tabular-nums text-on-surface">
              {formatMoney(deliveryFeeCents, currency)}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2 border-t border-outline-variant/60 pt-1.5">
            <span className="font-semibold text-on-surface">Total</span>
            <span className="font-bold tabular-nums text-on-surface">
              {formatMoney(totalCents, currency)}
            </span>
          </div>
          {hasMissingPrices ? (
            <p className="pt-0.5 text-[10px] text-on-surface-variant">
              Some items do not have a price yet.
            </p>
          ) : null}
        </div>
      ) : null}

      {receipts.length > 0 ? (
        <div className="mt-2.5 space-y-2 rounded-lg border border-outline-variant/70 bg-surface-container-lowest px-2.5 py-2">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] font-semibold text-on-surface">
              Receipt per person
            </p>
            <span className="text-[10px] text-on-surface-variant">
              {receipts.length}{" "}
              {receipts.length === 1 ? "person" : "people"} · delivery split
              equally
            </span>
          </div>
          <ul className="space-y-1.5">
            {receipts.map((receipt) => (
              <li
                key={receipt.userId}
                className="rounded-md bg-surface-container-low px-2 py-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-1.5">
                    <Avatar
                      name={receipt.person.displayName}
                      src={receipt.person.avatarUrl}
                      color={receipt.person.avatarColor}
                      size="xs"
                    />
                    <span className="truncate text-[11px] font-semibold text-on-surface">
                      {receipt.person.displayName}
                      {receipt.userId === currentUser.id ? " (you)" : ""}
                    </span>
                  </div>
                  <span className="shrink-0 text-[11px] font-bold tabular-nums text-on-surface">
                    {formatMoney(receipt.totalDueCents, currency)}
                  </span>
                </div>
                <div className="mt-1 space-y-0.5">
                  {receipt.items.map((line) => (
                    <div
                      key={line.key}
                      className="flex items-center justify-between gap-2 text-[10px] text-on-surface-variant"
                    >
                      <span className="min-w-0 truncate">
                        {line.label} ×{line.quantity}
                      </span>
                      <span className="shrink-0 tabular-nums">
                        {line.unitPriceCents != null
                          ? formatMoney(
                              line.unitPriceCents * line.quantity,
                              currency,
                            )
                          : "No price"}
                      </span>
                    </div>
                  ))}
                  {receipts.length > 1 ? (
                    <div className="flex items-center justify-between gap-2 text-[10px] text-on-surface-variant">
                      <span>Delivery share</span>
                      <span className="shrink-0 tabular-nums">
                        {formatMoney(receipt.deliveryShareCents, currency)}
                      </span>
                    </div>
                  ) : null}
                  <div className="flex items-center justify-between gap-2 border-t border-outline-variant/60 pt-0.5 text-[10px] font-semibold text-on-surface">
                    <span>To pay</span>
                    <span className="shrink-0 tabular-nums">
                      {formatMoney(receipt.totalDueCents, currency)}
                    </span>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {phase === "draft" ? (
        <form action={completeAction} className="mt-2.5 space-y-1.5">
          <input type="hidden" name="circleId" value={circleId} />
          <input type="hidden" name="summaryId" value={summaryId ?? ""} />
          <input type="hidden" name="deliveryFee" value={deliveryFeeInput} />
          <Button
            type="submit"
            size="sm"
            variant="primary"
            className="w-full"
            disabled={
              completePending || !summaryId || groupedItems.length === 0
            }
          >
            <CheckCircle2 aria-hidden="true" />
            {completePending ? "Completing..." : "Complete order"}
          </Button>
          {completeState.error ? (
            <p className="flex items-center gap-1 text-[11px] text-error">
              <AlertCircle className="size-3.5" aria-hidden="true" />
              {completeState.error}
            </p>
          ) : null}
        </form>
      ) : phase === "grace" ? (
        <div className="mt-2.5 flex items-center justify-between gap-2 rounded-lg border border-warning-container bg-warning-container/40 px-2.5 py-2">
          <span className="flex items-center gap-1.5 text-xs font-semibold text-on-warning-container">
            <CheckCircle2 className="size-4" aria-hidden="true" />
            Editing window
          </span>
          <span className="text-sm font-bold tabular-nums text-on-warning-container">
            {graceCountdown}
          </span>
        </div>
      ) : phase === "awaiting" ? (
        <form action={orderedAction} className="mt-2.5 space-y-1.5">
          <input type="hidden" name="circleId" value={circleId} />
          <input type="hidden" name="summaryId" value={summaryId ?? ""} />
          <p className="text-[10px] leading-4 text-on-surface-variant">
            Call the restaurant and place the order, then mark it here.
          </p>
          <Button
            type="submit"
            size="sm"
            variant="primary"
            className="w-full"
            disabled={orderedPending || !summaryId}
          >
            <PhoneCall aria-hidden="true" />
            {orderedPending ? "Saving..." : "Order placed"}
          </Button>
          {orderedState.error ? (
            <p className="flex items-center gap-1 text-[11px] text-error">
              <AlertCircle className="size-3.5" aria-hidden="true" />
              {orderedState.error}
            </p>
          ) : null}
        </form>
      ) : phase === "ordered" ? (
        <div className="mt-2.5 space-y-2">
          <div className="flex items-center justify-between gap-2 rounded-lg border border-success-container bg-success-container/40 px-2.5 py-2">
            <span className="flex items-center gap-1.5 text-xs font-semibold text-on-success-container">
              <PhoneCall className="size-4" aria-hidden="true" />
              Order placed
            </span>
            <span className="text-[10px] text-on-surface-variant">
              Waiting for it to arrive
            </span>
          </div>
          <form action={arrivedAction} className="space-y-1.5">
            <input type="hidden" name="circleId" value={circleId} />
            <input type="hidden" name="summaryId" value={summaryId ?? ""} />
            <Button
              type="submit"
              size="sm"
              variant="primary"
              className="w-full"
              disabled={arrivedPending || !summaryId}
            >
              <PackageCheck aria-hidden="true" />
              {arrivedPending ? "Saving..." : "Order is here"}
            </Button>
            {arrivedState.error ? (
              <p className="flex items-center gap-1 text-[11px] text-error">
                <AlertCircle className="size-3.5" aria-hidden="true" />
                {arrivedState.error}
              </p>
            ) : null}
          </form>
        </div>
      ) : (
        <div className="mt-2.5 space-y-2">
          <div className="flex items-center justify-between gap-2 rounded-lg border border-success-container bg-success-container/40 px-2.5 py-2">
            <span className="flex items-center gap-1.5 text-xs font-semibold text-on-success-container">
              <PackageCheck className="size-4" aria-hidden="true" />
              Order is here
            </span>
            <span className="text-[10px] text-on-surface-variant">
              Order is locked
            </span>
          </div>
          <form action={startNewOrderAction}>
            <input type="hidden" name="circleId" value={circleId} />
            <Button
              type="submit"
              size="sm"
              variant="primary"
              className="w-full"
            >
              <Plus aria-hidden="true" />
              New order
            </Button>
          </form>
        </div>
      )}
    </DoubleTabCard>
  );
}
