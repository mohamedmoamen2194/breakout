import "server-only";
import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { getSession } from "@/lib/auth/session";

const bodySchema = z
  .object({
    itemId: z.string().min(1),
    delta: z
      .number()
      .int()
      .refine((value) => value === 1 || value === -1, {
        message: "delta must be 1 or -1",
      })
      .optional(),
    unitPriceCents: z
      .number()
      .int()
      .min(0)
      .max(100_000_000)
      .nullable()
      .optional(),
  })
  .refine(
    (value) => value.delta !== undefined || value.unitPriceCents !== undefined,
    { message: "delta or unitPriceCents is required" },
  );

async function loadMemberItem(itemId: string, userId: string) {
  const item = await db.groupOrderItem.findUnique({
    where: { id: itemId },
    select: {
      id: true,
      summary: {
        select: {
          status: true,
          circle: {
            select: {
              memberships: {
                where: { userId, status: "ACTIVE" },
                select: { id: true },
              },
            },
          },
        },
      },
    },
  });

  if (
    !item ||
    item.summary.circle.memberships.length === 0 ||
    item.summary.status !== "DRAFT"
  ) {
    return null;
  }
  return item;
}

export async function PATCH(request: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "bad request" }, { status: 400 });
  }

  const item = await loadMemberItem(parsed.data.itemId, session.userId);
  if (!item) {
    return NextResponse.json({ error: "not found" }, { status: 404 });
  }

  if (parsed.data.unitPriceCents !== undefined) {
    await db.groupOrderItem.update({
      where: { id: item.id },
      data: { unitPriceCents: parsed.data.unitPriceCents },
    });
  }

  if (parsed.data.delta === undefined) {
    return NextResponse.json({ ok: true });
  }

  if (parsed.data.delta > 0) {
    await db.groupOrderItem.updateMany({
      where: { id: item.id, quantity: { lt: 99 } },
      data: { quantity: { increment: 1 } },
    });
    return NextResponse.json({ ok: true });
  }

  const decremented = await db.groupOrderItem.updateMany({
    where: { id: item.id, quantity: { gt: 1 } },
    data: { quantity: { decrement: 1 } },
  });
  if (decremented.count === 0) {
    await db.groupOrderItem.deleteMany({ where: { id: item.id, quantity: 1 } });
  }
  return NextResponse.json({ ok: true });
}

export async function DELETE(request: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const parsed = z
    .object({ itemId: z.string().min(1) })
    .safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "bad request" }, { status: 400 });
  }

  const item = await loadMemberItem(parsed.data.itemId, session.userId);
  if (!item) {
    return NextResponse.json({ error: "not found" }, { status: 404 });
  }

  await db.groupOrderItem.deleteMany({ where: { id: item.id } });
  return NextResponse.json({ ok: true });
}
