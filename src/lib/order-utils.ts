export type OrderPerson = {
  id: string;
  displayName: string;
  avatarColor: string | null;
  avatarUrl: string | null;
};

export type OrderContributionView = {
  id: string;
  userId: string;
  label: string;
  quantity: number;
  unitPriceCents: number | null;
  addedBy: OrderPerson;
};

export type OrderItemView = {
  key: string;
  label: string;
  quantity: number;
  unitPriceCents: number | null;
  contributions: OrderContributionView[];
};

export type ReceiptLine = {
  key: string;
  label: string;
  quantity: number;
  unitPriceCents: number | null;
};

export type UserReceipt = {
  userId: string;
  person: OrderPerson;
  items: ReceiptLine[];
  itemsTotalCents: number;
  deliveryShareCents: number;
  totalDueCents: number;
};

export type OrderHistoryOrder = {
  id: string;
  currency: string;
  deliveryFeeCents: number | null;
  completedAt: string | null;
  arrivedAt: string | null;
  createdAt: string;
  menuName: string | null;
  restaurantName: string | null;
  createdBy: string;
  items: OrderContributionView[];
};

export function currencySymbol(currency: string): string {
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

export function labelKey(label: string): string {
  return label.trim().toLowerCase();
}

export function groupContributions(
  contributions: OrderContributionView[],
): OrderItemView[] {
  const groups = new Map<string, OrderItemView>();

  for (const contribution of contributions) {
    const key = labelKey(contribution.label);
    const existing = groups.get(key);
    if (existing) {
      existing.quantity += contribution.quantity;
      existing.contributions.push(contribution);
      if (existing.unitPriceCents == null) {
        existing.unitPriceCents = contribution.unitPriceCents;
      }
    } else {
      groups.set(key, {
        key,
        label: contribution.label,
        quantity: contribution.quantity,
        unitPriceCents: contribution.unitPriceCents,
        contributions: [contribution],
      });
    }
  }

  const items = Array.from(groups.values());
  for (const item of items) {
    item.contributions.sort(
      (a, b) =>
        a.addedBy.displayName.localeCompare(b.addedBy.displayName) ||
        a.userId.localeCompare(b.userId),
    );
  }
  return items.sort((a, b) => a.label.localeCompare(b.label));
}

export function buildUserReceipts(
  items: OrderItemView[],
  deliveryFeeCents: number,
): UserReceipt[] {
  const users = new Map<
    string,
    { person: OrderPerson; lines: Map<string, ReceiptLine> }
  >();

  for (const item of items) {
    for (const contribution of item.contributions) {
      let entry = users.get(contribution.userId);
      if (!entry) {
        entry = {
          person: contribution.addedBy,
          lines: new Map(),
        };
        users.set(contribution.userId, entry);
      }

      const price =
        contribution.unitPriceCents ?? item.unitPriceCents ?? null;
      const existing = entry.lines.get(item.key);
      if (existing) {
        existing.quantity += contribution.quantity;
        if (existing.unitPriceCents == null) existing.unitPriceCents = price;
      } else {
        entry.lines.set(item.key, {
          key: item.key,
          label: item.label,
          quantity: contribution.quantity,
          unitPriceCents: price,
        });
      }
    }
  }

  const receipts: UserReceipt[] = Array.from(users.values()).map(
    ({ person, lines }) => {
      const receiptItems = Array.from(lines.values()).sort((a, b) =>
        a.label.localeCompare(b.label),
      );
      const itemsTotalCents = receiptItems.reduce(
        (total, item) =>
          total + (item.unitPriceCents ?? 0) * item.quantity,
        0,
      );
      return {
        userId: person.id,
        person,
        items: receiptItems,
        itemsTotalCents,
        deliveryShareCents: 0,
        totalDueCents: itemsTotalCents,
      };
    },
  );

  receipts.sort(
    (a, b) =>
      a.person.displayName.localeCompare(b.person.displayName) ||
      a.userId.localeCompare(b.userId),
  );

  if (receipts.length > 0 && deliveryFeeCents > 0) {
    const baseShare = Math.floor(deliveryFeeCents / receipts.length);
    const remainder = deliveryFeeCents % receipts.length;
    receipts.forEach((receipt, index) => {
      const share = baseShare + (index < remainder ? 1 : 0);
      receipt.deliveryShareCents = share;
      receipt.totalDueCents = receipt.itemsTotalCents + share;
    });
  }

  return receipts;
}

export function orderSubtotalCents(items: OrderItemView[]): number {
  return items.reduce(
    (total, item) => total + (item.unitPriceCents ?? 0) * item.quantity,
    0,
  );
}

export function orderTotalCents(
  items: OrderItemView[],
  deliveryFeeCents: number,
): number {
  return orderSubtotalCents(items) + deliveryFeeCents;
}
