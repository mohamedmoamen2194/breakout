import "server-only";
import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { getSession } from "@/lib/auth/session";
import { getOrderPhase, isOrderEditable } from "@/lib/order-lifecycle";

const bodySchema = z
  .object({
    summaryId: z.string().min(1),
    label: z.string().trim().min(1).max(80),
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

async function loadEditableSummary(summaryId: string, userId: string) {
  const summary = await db.groupOrderSummary.findFirst({
    where: {
      id: summaryId,
      circle: {
        memberships: {
          some: { userId, status: "ACTIVE" },
        },
      },
    },
    select: {
      id: true,
      status: true,
      completedAt: true,
      orderedAt: true,
      arrivedAt: true,
    },
  });
  if (!summary || !isOrderEditable(getOrderPhase(summary))) {
    return null;
  }
  return { id: summary.id };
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

  const summary = await loadEditableSummary(
    parsed.data.summaryId,
    session.userId,
  );
  if (!summary) {
    return NextResponse.json({ error: "not found" }, { status: 404 });
  }

  const labelFilter = {
    equals: parsed.data.label,
    mode: "insensitive" as const,
  };

  if (parsed.data.unitPriceCents !== undefined) {
    await db.groupOrderItem.updateMany({
      where: { summaryId: summary.id, label: labelFilter },
      data: { unitPriceCents: parsed.data.unitPriceCents },
    });
  }

  if (parsed.data.delta === undefined) {
    return NextResponse.json({ ok: true });
  }

  if (parsed.data.delta > 0) {
    const existing = await db.groupOrderItem.findFirst({
      where: {
        summaryId: summary.id,
        userId: session.userId,
        label: labelFilter,
      },
      orderBy: { id: "asc" },
      select: { id: true, quantity: true },
    });

    if (existing) {
      await db.groupOrderItem.updateMany({
        where: { id: existing.id, quantity: { lt: 99 } },
        data: { quantity: { increment: 1 } },
      });
    } else {
      const anyItem = await db.groupOrderItem.findFirst({
        where: { summaryId: summary.id, label: labelFilter },
        orderBy: { id: "asc" },
        select: { label: true, unitPriceCents: true },
      });

      await db.groupOrderItem.create({
        data: {
          summaryId: summary.id,
          userId: session.userId,
          label: anyItem?.label ?? parsed.data.label,
          quantity: 1,
          unitPriceCents: anyItem?.unitPriceCents ?? null,
        },
      });
    }

    return NextResponse.json({ ok: true });
  }

  const mine = await db.groupOrderItem.findFirst({
    where: {
      summaryId: summary.id,
      userId: session.userId,
      label: labelFilter,
    },
    orderBy: { id: "asc" },
    select: { id: true, quantity: true },
  });
  if (!mine) {
    return NextResponse.json({ error: "not found" }, { status: 404 });
  }

  if (mine.quantity > 1) {
    await db.groupOrderItem.update({
      where: { id: mine.id },
      data: { quantity: { decrement: 1 } },
    });
  } else {
    await db.groupOrderItem.delete({
      where: { id: mine.id },
    });
  }

  return NextResponse.json({ ok: true });
}

export async function DELETE(request: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const parsed = z
    .object({
      summaryId: z.string().min(1),
      label: z.string().trim().min(1).max(80),
    })
    .safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "bad request" }, { status: 400 });
  }

  const summary = await loadEditableSummary(
    parsed.data.summaryId,
    session.userId,
  );
  if (!summary) {
    return NextResponse.json({ error: "not found" }, { status: 404 });
  }

  await db.groupOrderItem.deleteMany({
    where: {
      summaryId: summary.id,
      userId: session.userId,
      label: {
        equals: parsed.data.label,
        mode: "insensitive",
      },
    },
  });

  return NextResponse.json({ ok: true });
}
