"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  Minus,
  Plus,
  ShoppingBag,
  Trash2,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DoubleTabCard } from "@/components/ui/double-tab-card";
import { formatMoney } from "@/lib/utils";
import {
  addOrderItemAction,
  completeOrderAction,
  updateOrderDeliveryFeeAction,
  type CompleteOrderActionState,
  type OrderActionState,
} from "@/lib/actions/orders";

type OrderItemView = {
  id: string;
  label: string;
  quantity: number;
  unitPriceCents: number | null;
  addedBy: {
    displayName: string;
    avatarColor: string | null;
    avatarUrl: string | null;
  };
};

const addInitialState: OrderActionState = {
  error: null,
  addedAt: null,
  item: null,
  summaryId: null,
};

const completeInitialState: CompleteOrderActionState = {
  error: null,
  orderedAt: null,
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

function currencySymbol(currency: string): string {
  try {
    const symbol = new Intl.NumberFormat("en-US", {
      style: "currency",
      currency,
      currencyDisplay: "narrowSymbol",
    })
      .formatToParts(0)
      .find((part) => part.type === "currency")?.value;
    return symbol ?? currency;
  } catch {
    return currency;
  }
}

export function OrderCard({
  circleId,
  summaryId: initialSummaryId = null,
  status: initialStatus = "DRAFT",
  deliveryFeeCents: initialDeliveryFeeCents = null,
  currency = "USD",
  items: initialItems,
  className,
}: {
  circleId: string;
  summaryId?: string | null;
  status?: "DRAFT" | "CONFIRMED";
  deliveryFeeCents?: number | null;
  currency?: string;
  items: OrderItemView[];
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
  const [items, setItems] = useState(initialItems);
  const [summaryId, setSummaryId] = useState(initialSummaryId);
  const [deliveryFeeInput, setDeliveryFeeInput] = useState(
    centsToInput(initialDeliveryFeeCents),
  );
  const formRef = useRef<HTMLFormElement>(null);
  const router = useRouter();

  const isOrdered =
    initialStatus === "CONFIRMED" || completeState.orderedAt !== null;

  useEffect(() => {
    setItems(initialItems);
  }, [initialItems]);

  useEffect(() => {
    setSummaryId(initialSummaryId);
  }, [initialSummaryId]);

  useEffect(() => {
    setDeliveryFeeInput(centsToInput(initialDeliveryFeeCents));
  }, [initialDeliveryFeeCents]);

  useEffect(() => {
    if (!state.item) return;
    const item = state.item;
    if (state.summaryId) setSummaryId(state.summaryId);
    setItems((current) => {
      const exists = current.some((entry) => entry.id === item.id);
      if (exists) {
        return current.map((entry) => (entry.id === item.id ? item : entry));
      }
      return [...current, item];
    });
    formRef.current?.reset();
  }, [state.item, state.summaryId]);

  function persist(itemId: string, method: "PATCH" | "DELETE", body: object) {
    void fetch("/api/order-items", {
      method,
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    })
      .then((response) => {
        if (!response.ok) throw new Error("order update failed");
      })
      .catch(() => {
        router.refresh();
      });
  }

  function changeQuantity(item: OrderItemView, delta: 1 | -1) {
    if (isOrdered) return;
    setItems((current) =>
      current.flatMap((entry) => {
        if (entry.id !== item.id) return [entry];
        const quantity = Math.min(entry.quantity + delta, 99);
        return quantity <= 0 ? [] : [{ ...entry, quantity }];
      }),
    );
    persist(item.id, "PATCH", { itemId: item.id, delta });
  }

  function removeItem(item: OrderItemView) {
    if (isOrdered) return;
    setItems((current) => current.filter((entry) => entry.id !== item.id));
    persist(item.id, "DELETE", { itemId: item.id });
  }

  function updateItemPrice(item: OrderItemView, input: HTMLInputElement) {
    if (isOrdered) return;
    const priceCents = inputToCents(input.value);
    if (priceCents === "invalid") {
      input.value = centsToInput(item.unitPriceCents);
      return;
    }
    if (priceCents === item.unitPriceCents) return;
    setItems((current) =>
      current.map((entry) =>
        entry.id === item.id
          ? { ...entry, unitPriceCents: priceCents }
          : entry,
      ),
    );
    persist(item.id, "PATCH", {
      itemId: item.id,
      unitPriceCents: priceCents,
    });
  }

  const totalQuantity = items.reduce((total, item) => total + item.quantity, 0);
  const subtotalCents = items.reduce(
    (total, item) => total + (item.unitPriceCents ?? 0) * item.quantity,
    0,
  );
  const parsedDeliveryFee = inputToCents(deliveryFeeInput);
  const deliveryFeeCents =
    typeof parsedDeliveryFee === "number" ? parsedDeliveryFee : 0;
  const totalCents = subtotalCents + deliveryFeeCents;
  const hasMissingPrices = items.some((item) => item.unitPriceCents === null);
  const symbol = currencySymbol(currency);

  return (
    <DoubleTabCard
      className={className}
      tone="accent"
      primaryTab={
        <>
          <ShoppingBag className="size-3" aria-hidden="true" />
          Circle order
        </>
      }
      secondaryTab={
        isOrdered
          ? "Ordered"
          : `${items.length} ${items.length === 1 ? "item" : "items"} · ${totalQuantity} total`
      }
    >
      <div className="flex items-start justify-between gap-2">
        <p className="text-[11px] leading-4 text-on-surface-variant">
          {isOrdered
            ? "This order has been marked as ordered."
            : "Anyone in the circle can add items. Use + to order more of the same."}
        </p>
        {isOrdered ? (
          <Badge variant="success" size="sm" className="shrink-0">
            Ordered
          </Badge>
        ) : null}
      </div>

      {items.length === 0 ? (
        <p className="py-4 text-center text-xs text-on-surface-variant">
          Nothing on the order yet. Add the first item below.
        </p>
      ) : (
        <ul className="mt-2 space-y-1.5">
          {items.map((item) => (
            <li
              key={item.id}
              className="rounded-lg bg-surface-container-low px-2.5 py-2"
            >
              <div className="flex items-start gap-2">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-semibold text-on-surface">
                    {item.label}
                  </p>
                  <p className="truncate text-[10px] text-on-surface-variant">
                    Added by {item.addedBy.displayName.split(" ")[0]}
                  </p>
                </div>
                {!isOrdered ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    className="size-6 shrink-0 text-on-surface-variant hover:text-error"
                    aria-label={`Remove ${item.label}`}
                    onClick={() => removeItem(item)}
                  >
                    <Trash2 aria-hidden="true" />
                  </Button>
                ) : null}
              </div>

              <div className="mt-1.5 flex items-center justify-end gap-3">
                <div className="flex min-w-0 items-center gap-1">
                  {isOrdered ? (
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
                          key={`${item.id}:${item.unitPriceCents ?? "none"}`}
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
                  {!isOrdered ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      className="size-7"
                      aria-label={`Remove one ${item.label}`}
                      onClick={() => changeQuantity(item, -1)}
                    >
                      <Minus aria-hidden="true" />
                    </Button>
                  ) : null}
                  <span className="w-6 text-center text-xs font-bold tabular-nums text-on-surface">
                    {item.quantity}
                  </span>
                  {!isOrdered ? (
                    <Button
                      type="button"
                      variant="soft"
                      size="icon-sm"
                      className="size-7"
                      aria-label={`Order one more ${item.label}`}
                      onClick={() => changeQuantity(item, 1)}
                    >
                      <Plus aria-hidden="true" />
                    </Button>
                  ) : null}
                  {isOrdered && item.unitPriceCents != null ? (
                    <span className="ml-1 text-[11px] font-semibold tabular-nums text-on-surface-variant">
                      {formatMoney(item.unitPriceCents * item.quantity, currency)}
                    </span>
                  ) : null}
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      {!isOrdered ? (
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
                disabled={isOrdered}
                className="h-8 w-full rounded-md border border-outline-variant bg-surface-container-lowest pl-5 pr-2 text-right text-xs font-semibold tabular-nums text-on-surface placeholder:text-on-surface-variant focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 disabled:cursor-default disabled:opacity-60"
              />
            </div>
            {!isOrdered ? (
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

      {items.length > 0 || summaryId ? (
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

      {!isOrdered ? (
        <form action={completeAction} className="mt-2.5 space-y-1.5">
          <input type="hidden" name="circleId" value={circleId} />
          <input type="hidden" name="summaryId" value={summaryId ?? ""} />
          <input type="hidden" name="deliveryFee" value={deliveryFeeInput} />
          <Button
            type="submit"
            size="sm"
            variant="primary"
            className="w-full"
            disabled={completePending || !summaryId || items.length === 0}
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
      ) : (
        <div className="mt-2.5 flex items-center justify-between gap-2 rounded-lg border border-success-container bg-success-container/40 px-2.5 py-2">
          <span className="flex items-center gap-1.5 text-xs font-semibold text-on-success-container">
            <CheckCircle2 className="size-4" aria-hidden="true" />
            Ordered
          </span>
          <span className="text-[10px] text-on-surface-variant">
            Marked by a circle member
          </span>
        </div>
      )}
    </DoubleTabCard>
  );
}
