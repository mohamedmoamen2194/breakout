"use server";

import { z } from "zod";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth/current-user";

export type OrderItemDto = {
  id: string;
  label: string;
  quantity: number;
  addedBy: {
    displayName: string;
    avatarColor: string | null;
    avatarUrl: string | null;
  };
};

export type OrderActionState = {
  error: string | null;
  addedAt: number | null;
  item: OrderItemDto | null;
};

const itemUserSelect = {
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

const addItemSchema = z.object({
  circleId: z.string().min(1),
  label: z
    .string()
    .trim()
    .min(1, "Type an item to add.")
    .max(80, "Keep items under 80 characters."),
});

export async function addOrderItemAction(
  _previous: OrderActionState,
  formData: FormData,
): Promise<OrderActionState> {
  const user = await requireUser();
  const parsed = addItemSchema.safeParse({
    circleId: formData.get("circleId"),
    label: formData.get("label"),
  });

  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Check the item.",
      addedAt: null,
      item: null,
    };
  }

  const [membership, existingSummary] = await Promise.all([
    requireMembership(user.id, parsed.data.circleId),
    db.groupOrderSummary.findFirst({
      where: { circleId: parsed.data.circleId, status: "DRAFT" },
      orderBy: { updatedAt: "desc" },
    }),
  ]);

  if (!membership) {
    return {
      error: "You are not a member of this circle.",
      addedAt: null,
      item: null,
    };
  }

  const summary =
    existingSummary ??
    (await db.groupOrderSummary.create({
      data: {
        circleId: parsed.data.circleId,
        createdById: user.id,
        status: "DRAFT",
      },
    }));

  const existing = await db.groupOrderItem.findFirst({
    where: {
      summaryId: summary.id,
      label: { equals: parsed.data.label, mode: "insensitive" },
    },
  });

  const saved = existing
    ? await db.groupOrderItem.update({
        where: { id: existing.id },
        data: { quantity: { increment: 1 } },
        include: { user: { select: itemUserSelect } },
      })
    : await db.groupOrderItem.create({
        data: {
          summaryId: summary.id,
          userId: user.id,
          label: parsed.data.label,
          quantity: 1,
        },
        include: { user: { select: itemUserSelect } },
      });

  return {
    error: null,
    addedAt: Date.now(),
    item: {
      id: saved.id,
      label: saved.label,
      quantity: saved.quantity,
      addedBy: saved.user,
    },
  };
}
