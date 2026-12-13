"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, Minus, Plus, ShoppingBag, Trash2 } from "lucide-react";
import { DoubleTabCard } from "@/components/ui/double-tab-card";
import { Button } from "@/components/ui/button";
import {
  addOrderItemAction,
  type OrderActionState,
} from "@/lib/actions/orders";

type OrderItemView = {
  id: string;
  label: string;
  quantity: number;
  addedBy: {
    displayName: string;
    avatarColor: string | null;
    avatarUrl: string | null;
  };
};

const initialState: OrderActionState = {
  error: null,
  addedAt: null,
  item: null,
};

export function OrderCard({
  circleId,
  items: initialItems,
  className,
}: {
  circleId: string;
  items: OrderItemView[];
  className?: string;
}) {
  const [state, action, pending] = useActionState(
    addOrderItemAction,
    initialState,
  );
  const [items, setItems] = useState(initialItems);
  const formRef = useRef<HTMLFormElement>(null);
  const router = useRouter();

  useEffect(() => {
    setItems(initialItems);
  }, [initialItems]);

  useEffect(() => {
    if (!state.item) return;
    const item = state.item;
    setItems((current) => {
      const exists = current.some((entry) => entry.id === item.id);
      if (exists) {
        return current.map((entry) => (entry.id === item.id ? item : entry));
      }
      return [...current, item];
    });
    formRef.current?.reset();
  }, [state.item]);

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
    setItems((current) => current.filter((entry) => entry.id !== item.id));
    persist(item.id, "DELETE", { itemId: item.id });
  }

  const totalQuantity = items.reduce((total, item) => total + item.quantity, 0);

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
      secondaryTab={`${items.length} ${items.length === 1 ? "item" : "items"} · ${totalQuantity} total`}
    >
      <p className="text-[11px] leading-4 text-on-surface-variant">
        Anyone in the circle can add items. Use + to order more of the same.
      </p>

      {items.length === 0 ? (
        <p className="py-4 text-center text-xs text-on-surface-variant">
          Nothing on the order yet. Add the first item below.
        </p>
      ) : (
        <ul className="mt-2 space-y-1.5">
          {items.map((item) => (
            <li
              key={item.id}
              className="flex items-center gap-2 rounded-lg bg-surface-container-low px-2 py-1.5"
            >
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-semibold text-on-surface">
                  {item.label}
                </p>
                <p className="truncate text-[10px] text-on-surface-variant">
                  Added by {item.addedBy.displayName.split(" ")[0]}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-0.5">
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
                <span className="w-6 text-center text-xs font-bold tabular-nums text-on-surface">
                  {item.quantity}
                </span>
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
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  className="size-7 text-on-surface-variant hover:text-error"
                  aria-label={`Remove ${item.label}`}
                  onClick={() => removeItem(item)}
                >
                  <Trash2 aria-hidden="true" />
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <form
        ref={formRef}
        action={action}
        className="mt-2.5 flex items-center gap-1.5"
      >
        <input type="hidden" name="circleId" value={circleId} />
        <input
          name="label"
          required
          maxLength={80}
          placeholder="Add an item…"
          className="h-9 min-w-0 flex-1 rounded-lg border border-outline-variant bg-surface-container-lowest px-3 text-sm text-on-surface placeholder:text-on-surface-variant focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30"
        />
        <Button type="submit" size="sm" disabled={pending}>
          {pending ? (
            "Adding…"
          ) : (
            <>
              <Plus aria-hidden="true" />
              Add
            </>
          )}
        </Button>
      </form>

      {state.error ? (
        <p className="mt-1.5 flex items-center gap-1 text-[11px] text-error">
          <AlertCircle className="size-3.5" aria-hidden="true" />
          {state.error}
        </p>
      ) : null}
    </DoubleTabCard>
  );
}
