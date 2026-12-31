"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth/current-user";
import { notifyCircleMembers } from "@/lib/notification-service";
import {
  getOrderGraceEndsAt,
  getOrderPhase,
} from "@/lib/order-lifecycle";

export type OrderItemDto = {
  id: string;
  userId: string;
  label: string;
  quantity: number;
  unitPriceCents: number | null;
  addedBy: {
    id: string;
    displayName: string;
    avatarColor: string | null;
    avatarUrl: string | null;
  };
};

export type OrderActionState = {
  error: string | null;
  addedAt: number | null;
  item: OrderItemDto | null;
  summaryId: string | null;
};

export type CompleteOrderActionState = {
  error: string | null;
  orderedAt: number | null;
  graceEndsAt: string | null;
};

export type ReorderOrderResult = {
  error: string | null;
  summaryId: string | null;
};

const itemUserSelect = {
  id: true,
  displayName: true,
  avatarColor: true,
  avatarUrl: true,
} as const;

async function requireMembership(userId: string, circleId: string) {
  const membership = await db.circleMembership.findUnique({
    where: { circleId_userId: { circleId, userId } },
  });
  return membership && membership.status === "ACTIVE" ? membership : null;
}

function parsePriceCents(raw: string): {
  cents: number | null;
  error: string | null;
} {
  const text = raw.trim();
  if (!text) return { cents: null, error: null };
  const amount = Number(text.replace(",", "."));
  if (!Number.isFinite(amount) || amount < 0) {
    return { cents: null, error: "Enter a valid price." };
  }
  const cents = Math.round(amount * 100);
  if (cents > 100_000_000) {
    return { cents: null, error: "Price is too large." };
  }
  return { cents, error: null };
}

function orderTotalCents(
  items: Array<{ quantity: number; unitPriceCents: number | null }>,
  deliveryFeeCents: number | null,
) {
  const subtotal = items.reduce(
    (total, item) => total + (item.unitPriceCents ?? 0) * item.quantity,
    0,
  );
  return subtotal + (deliveryFeeCents ?? 0);
}

const addItemSchema = z.object({
  circleId: z.string().min(1),
  label: z
    .string()
    .trim()
    .min(1, "Type an item to add.")
    .max(80, "Keep items under 80 characters."),
  price: z.string().max(20, "Price is too long."),
});

export async function addOrderItemAction(
  _previous: OrderActionState,
  formData: FormData,
): Promise<OrderActionState> {
  const user = await requireUser();
  const rawPrice = formData.get("price");
  const parsed = addItemSchema.safeParse({
    circleId: formData.get("circleId"),
    label: formData.get("label"),
    price: typeof rawPrice === "string" ? rawPrice : "",
  });

  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Check the item.",
      addedAt: null,
      item: null,
      summaryId: null,
    };
  }

  const price = parsePriceCents(parsed.data.price);
  if (price.error) {
    return {
      error: price.error,
      addedAt: null,
      item: null,
      summaryId: null,
    };
  }

  const [membership, currentSummary] = await Promise.all([
    requireMembership(user.id, parsed.data.circleId),
    db.groupOrderSummary.findFirst({
      where: { circleId: parsed.data.circleId },
      orderBy: { createdAt: "desc" },
      select: { id: true, status: true, completedAt: true },
    }),
  ]);

  if (!membership) {
    return {
      error: "You are not a member of this circle.",
      addedAt: null,
      item: null,
      summaryId: null,
    };
  }

  if (
    currentSummary &&
    getOrderPhase(currentSummary.status, currentSummary.completedAt) === "done"
  ) {
    return {
      error: "This order is done. Click New order to start another one.",
      addedAt: null,
      item: null,
      summaryId: null,
    };
  }

  const summary =
    currentSummary ??
    (await db.groupOrderSummary.create({
      data: {
        circleId: parsed.data.circleId,
        createdById: user.id,
        status: "DRAFT",
      },
      select: { id: true },
    }));

  const existingLabel = await db.groupOrderItem.findFirst({
    where: {
      summaryId: summary.id,
      label: { equals: parsed.data.label, mode: "insensitive" },
    },
    orderBy: { id: "asc" },
  });
  const canonicalLabel = existingLabel?.label ?? parsed.data.label;
  const unitPriceCents = price.cents ?? existingLabel?.unitPriceCents ?? null;

  const existingForUser = await db.groupOrderItem.findFirst({
    where: {
      summaryId: summary.id,
      userId: user.id,
      label: { equals: canonicalLabel, mode: "insensitive" },
    },
    orderBy: { id: "asc" },
  });

  const saved = existingForUser
    ? await db.groupOrderItem.update({
        where: { id: existingForUser.id },
        data: {
          quantity: { increment: 1 },
          ...(price.cents !== null ? { unitPriceCents: price.cents } : {}),
        },
        include: { user: { select: itemUserSelect } },
      })
    : await db.groupOrderItem.create({
        data: {
          summaryId: summary.id,
          userId: user.id,
          label: canonicalLabel,
          quantity: 1,
          unitPriceCents,
        },
        include: { user: { select: itemUserSelect } },
      });

  if (price.cents !== null) {
    await db.groupOrderItem.updateMany({
      where: {
        summaryId: summary.id,
        label: { equals: canonicalLabel, mode: "insensitive" },
        id: { not: saved.id },
      },
      data: { unitPriceCents: price.cents },
    });
  }

  await notifyCircleMembers({
    circleId: parsed.data.circleId,
    actorId: user.id,
    type: "GROUP_ORDER_SUMMARY",
    eventKey: `order:${summary.id}:${saved.id}:${Date.now()}`,
    build: (circleName) => ({
      title: `Order updated in ${circleName}`,
      body: `${user.displayName} added ${saved.label}${saved.quantity > 1 ? ` ×${saved.quantity}` : ""}`,
      href: `/circles/${parsed.data.circleId}`,
    }),
  });

  revalidatePath(`/circles/${parsed.data.circleId}`);
  revalidatePath("/activity");

  return {
    error: null,
    addedAt: Date.now(),
    item: {
      id: saved.id,
      userId: saved.userId,
      label: saved.label,
      quantity: saved.quantity,
      unitPriceCents: saved.unitPriceCents,
      addedBy: saved.user,
    },
    summaryId: summary.id,
  };
}

export async function updateOrderDeliveryFeeAction(
  formData: FormData,
): Promise<void> {
  const user = await requireUser();
  const circleId = formData.get("circleId");
  const summaryId = formData.get("summaryId");
  const rawFee = formData.get("deliveryFee");

  if (typeof circleId !== "string" || typeof summaryId !== "string") return;

  const membership = await requireMembership(user.id, circleId);
  if (!membership) return;

  const summary = await db.groupOrderSummary.findFirst({
    where: { id: summaryId, circleId },
    select: { id: true, status: true, completedAt: true },
  });
  if (
    !summary ||
    getOrderPhase(summary.status, summary.completedAt) === "done"
  ) {
    return;
  }

  const fee = parsePriceCents(typeof rawFee === "string" ? rawFee : "");
  if (fee.error) return;

  await db.groupOrderSummary.update({
    where: { id: summary.id },
    data: { deliveryFeeCents: fee.cents },
  });

  revalidatePath(`/circles/${circleId}`);
}

export async function completeOrderAction(
  _previous: CompleteOrderActionState,
  formData: FormData,
): Promise<CompleteOrderActionState> {
  const user = await requireUser();
  const circleId = formData.get("circleId");
  const summaryId = formData.get("summaryId");
  const rawDeliveryFee = formData.get("deliveryFee");

  if (typeof circleId !== "string" || typeof summaryId !== "string") {
    return { error: "Invalid order.", orderedAt: null, graceEndsAt: null };
  }

  const deliveryFee =
    typeof rawDeliveryFee === "string"
      ? parsePriceCents(rawDeliveryFee)
      : null;
  if (deliveryFee?.error) {
    return { error: deliveryFee.error, orderedAt: null, graceEndsAt: null };
  }

  const membership = await requireMembership(user.id, circleId);
  if (!membership) {
    return {
      error: "You are not a member of this circle.",
      orderedAt: null,
      graceEndsAt: null,
    };
  }

  const summary = await db.groupOrderSummary.findFirst({
    where: { id: summaryId, circleId },
    include: {
      items: { select: { quantity: true, unitPriceCents: true } },
    },
  });

  if (!summary) {
    return { error: "Order not found.", orderedAt: null, graceEndsAt: null };
  }

  if (summary.status === "CONFIRMED") {
    return {
      error: null,
      orderedAt: Date.now(),
      graceEndsAt: getOrderGraceEndsAt(summary.completedAt),
    };
  }

  if (summary.items.length === 0) {
    return {
      error: "Add at least one item before completing the order.",
      orderedAt: null,
      graceEndsAt: null,
    };
  }

  const deliveryFeeCents =
    deliveryFee !== null ? deliveryFee.cents : summary.deliveryFeeCents;
  const completedAt = new Date();

  await db.groupOrderSummary.update({
    where: { id: summary.id },
    data: {
      status: "CONFIRMED",
      completedAt,
      deliveryFeeCents,
      estimatedTotalCents: orderTotalCents(summary.items, deliveryFeeCents),
    },
  });

  await notifyCircleMembers({
    circleId,
    actorId: user.id,
    type: "GROUP_ORDER_SUMMARY",
    eventKey: `order-complete:${summary.id}`,
    build: (circleName) => ({
      title: `Order completed in ${circleName}`,
      body: `${user.displayName} completed the order. Anyone can still edit it for 5 minutes.`,
      href: `/circles/${circleId}`,
    }),
  });

  revalidatePath(`/circles/${circleId}`);
  revalidatePath("/circles");
  revalidatePath("/home");
  revalidatePath("/activity");

  return {
    error: null,
    orderedAt: Date.now(),
    graceEndsAt: getOrderGraceEndsAt(completedAt),
  };
}

export async function startNewOrderAction(formData: FormData): Promise<void> {
  const user = await requireUser();
  const circleId = formData.get("circleId");

  if (typeof circleId !== "string" || !circleId) return;

  const membership = await requireMembership(user.id, circleId);
  if (!membership) return;

  const latestOrder = await db.groupOrderSummary.findFirst({
    where: { circleId },
    orderBy: { createdAt: "desc" },
    select: { id: true, status: true, currency: true },
  });

  if (latestOrder?.status === "DRAFT") {
    await db.groupOrderSummary.update({
      where: { id: latestOrder.id },
      data: { updatedAt: new Date() },
    });
  } else {
    await db.groupOrderSummary.create({
      data: {
        circleId,
        createdById: user.id,
        status: "DRAFT",
        currency: latestOrder?.currency ?? "USD",
      },
    });
  }

  revalidatePath(`/circles/${circleId}`);
  revalidatePath("/circles");
  revalidatePath("/home");
  revalidatePath("/activity");
}

export async function reorderOrderAction(input: {
  circleId: string;
  orderId: string;
}): Promise<ReorderOrderResult> {
  const user = await requireUser();
  const parsed = z
    .object({
      circleId: z.string().min(1),
      orderId: z.string().min(1),
    })
    .safeParse(input);

  if (!parsed.success) {
    return { error: "Choose a valid order.", summaryId: null };
  }

  const [membership, source, currentOrder] = await Promise.all([
    requireMembership(user.id, parsed.data.circleId),
    db.groupOrderSummary.findFirst({
      where: {
        id: parsed.data.orderId,
        circleId: parsed.data.circleId,
        status: "CONFIRMED",
      },
      include: { items: true },
    }),
    db.groupOrderSummary.findFirst({
      where: { circleId: parsed.data.circleId },
      orderBy: { createdAt: "desc" },
      select: { id: true, status: true, completedAt: true },
    }),
  ]);

  if (!membership) {
    return {
      error: "You are not a member of this circle.",
      summaryId: null,
    };
  }

  if (!source) {
    return { error: "That order is no longer available.", summaryId: null };
  }

  if (
    currentOrder &&
    getOrderPhase(currentOrder.status, currentOrder.completedAt) !== "done"
  ) {
    return {
      error:
        "Finish or complete the current order before reordering an earlier one.",
      summaryId: null,
    };
  }

  if (source.items.length === 0) {
    return { error: "That order has no items to reorder.", summaryId: null };
  }

  const created = await db.groupOrderSummary.create({
    data: {
      circleId: parsed.data.circleId,
      createdById: user.id,
      status: "DRAFT",
      menuId: source.menuId,
      currency: source.currency,
      deliveryFeeCents: source.deliveryFeeCents,
      items: {
        create: source.items.map((item) => ({
          userId: item.userId,
          label: item.label,
          quantity: item.quantity,
          unitPriceCents: item.unitPriceCents,
        })),
      },
    },
    select: { id: true },
  });

  revalidatePath(`/circles/${parsed.data.circleId}`);
  revalidatePath("/circles");
  revalidatePath("/home");
  revalidatePath("/activity");

  return { error: null, summaryId: created.id };
}
