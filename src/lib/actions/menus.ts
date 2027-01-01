"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth/current-user";
import { isValidCurrency, type MenuDraftInput } from "@/lib/menu-types";
import { getOrderPhase, isOrderEditable } from "@/lib/order-lifecycle";

export type SaveMenuResult = {
  error: string | null;
  menuId: string | null;
};

export type SelectOrderMenuResult = {
  error: string | null;
  summaryId: string | null;
};

export type DeleteMenuResult = {
  error: string | null;
  menuId: string | null;
};

const nullableText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullable()
    .optional()
    .transform((value) => (value && value.length > 0 ? value : null));

const menuItemSchema = z.object({
  name: z.string().trim().min(1, "Every item needs a name.").max(120),
  description: nullableText(400),
  priceCents: z.number().int().min(0).max(100_000_000).nullable(),
});

const menuSectionSchema = z.object({
  title: z.string().trim().min(1, "Every section needs a title.").max(80),
  items: z.array(menuItemSchema).min(1, "Every section needs an item.").max(150),
});

const menuDraftSchema = z
  .object({
    name: z.string().trim().min(1, "Enter a menu name.").max(100),
    restaurantName: nullableText(100),
    currency: z
      .string()
      .trim()
      .toUpperCase()
      .refine(isValidCurrency, "Enter a valid 3-letter currency code."),
    sections: z
      .array(menuSectionSchema)
      .min(1, "Add at least one section.")
      .max(30),
  })
  .refine(
    (value) =>
      value.sections.reduce((total, section) => total + section.items.length, 0) <=
      500,
    { message: "This menu has too many items." },
  );

const selectMenuSchema = z.object({
  circleId: z.string().min(1),
  menuId: z.string().min(1),
});

const updateMenuSchema = z.object({
  menuId: z.string().min(1),
  circleId: z.string().min(1).optional(),
  menu: menuDraftSchema,
});

const deleteMenuSchema = z.object({
  menuId: z.string().min(1),
  circleId: z.string().min(1).optional(),
});

function revalidateMenuPaths(circleId?: string) {
  revalidatePath("/circles");
  revalidatePath("/home");
  if (circleId) revalidatePath(`/circles/${circleId}`);
}

async function requireMembership(userId: string, circleId: string) {
  const membership = await db.circleMembership.findUnique({
    where: { circleId_userId: { circleId, userId } },
  });
  return membership && membership.status === "ACTIVE" ? membership : null;
}

export async function saveMenuAction(
  input: MenuDraftInput,
): Promise<SaveMenuResult> {
  const user = await requireUser();
  const parsed = menuDraftSchema.safeParse(input);

  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Check the menu details.",
      menuId: null,
    };
  }

  const data = parsed.data;
  const menu = await db.menu.create({
    data: {
      name: data.name,
      restaurantName: data.restaurantName,
      currency: data.currency,
      createdById: user.id,
      sections: {
        create: data.sections.map((section, sectionIndex) => ({
          title: section.title,
          sortOrder: sectionIndex,
          items: {
            create: section.items.map((item, itemIndex) => ({
              name: item.name,
              description: item.description,
              priceCents: item.priceCents,
              sortOrder: itemIndex,
            })),
          },
        })),
      },
    },
    select: { id: true },
  });

  revalidatePath("/circles");
  return { error: null, menuId: menu.id };
}

export async function updateMenuAction(input: {
  menuId: string;
  circleId?: string;
  menu: MenuDraftInput;
}): Promise<SaveMenuResult> {
  const user = await requireUser();
  const parsed = updateMenuSchema.safeParse(input);

  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Check the menu details.",
      menuId: null,
    };
  }

  const [menu, membership] = await Promise.all([
    db.menu.findUnique({
      where: { id: parsed.data.menuId },
      select: { id: true, createdById: true },
    }),
    parsed.data.circleId
      ? requireMembership(user.id, parsed.data.circleId)
      : Promise.resolve(true),
  ]);

  if (parsed.data.circleId && !membership) {
    return {
      error: "You are not a member of this circle.",
      menuId: null,
    };
  }

  if (!menu) {
    return { error: "That menu is no longer available.", menuId: null };
  }

  if (menu.createdById !== user.id) {
    return {
      error: "Only the person who uploaded this menu can edit it.",
      menuId: null,
    };
  }

  const data = parsed.data.menu;
  const sections = data.sections.map((section, sectionIndex) => ({
    id: randomUUID(),
    menuId: menu.id,
    title: section.title,
    sortOrder: sectionIndex,
    items: section.items.map((item, itemIndex) => ({
      id: randomUUID(),
      name: item.name,
      description: item.description,
      priceCents: item.priceCents,
      sortOrder: itemIndex,
    })),
  }));
  const items = sections.flatMap((section) =>
    section.items.map((item) => ({
      ...item,
      sectionId: section.id,
    })),
  );

  try {
    await db.$transaction(
      async (tx) => {
        await tx.menu.update({
          where: { id: menu.id },
          data: {
            name: data.name,
            restaurantName: data.restaurantName,
            currency: data.currency,
          },
        });
        await tx.menuSection.deleteMany({ where: { menuId: menu.id } });
        await tx.menuSection.createMany({
          data: sections.map((section) => ({
            id: section.id,
            menuId: section.menuId,
            title: section.title,
            sortOrder: section.sortOrder,
          })),
        });
        if (items.length > 0) {
          await tx.menuItem.createMany({ data: items });
        }
        await tx.groupOrderSummary.updateMany({
          where: { menuId: menu.id, status: "DRAFT" },
          data: { currency: data.currency },
        });
      },
      { timeout: 20_000, maxWait: 5_000 },
    );
  } catch {
    return { error: "Could not update the menu. Try again.", menuId: null };
  }

  revalidateMenuPaths(parsed.data.circleId);
  return { error: null, menuId: menu.id };
}

export async function deleteMenuAction(input: {
  menuId: string;
  circleId?: string;
}): Promise<DeleteMenuResult> {
  const user = await requireUser();
  const parsed = deleteMenuSchema.safeParse(input);

  if (!parsed.success) {
    return { error: "Choose a valid menu.", menuId: null };
  }

  const [menu, membership] = await Promise.all([
    db.menu.findUnique({
      where: { id: parsed.data.menuId },
      select: { id: true, createdById: true },
    }),
    parsed.data.circleId
      ? requireMembership(user.id, parsed.data.circleId)
      : Promise.resolve(true),
  ]);

  if (parsed.data.circleId && !membership) {
    return { error: "You are not a member of this circle.", menuId: null };
  }

  if (!menu) {
    return { error: "That menu is no longer available.", menuId: null };
  }

  if (menu.createdById !== user.id) {
    return {
      error: "Only the person who uploaded this menu can delete it.",
      menuId: null,
    };
  }

  await db.menu.delete({ where: { id: menu.id } });
  revalidateMenuPaths(parsed.data.circleId);
  return { error: null, menuId: menu.id };
}

export async function selectOrderMenuAction(
  input: { circleId: string; menuId: string },
): Promise<SelectOrderMenuResult> {
  const user = await requireUser();
  const parsed = selectMenuSchema.safeParse(input);

  if (!parsed.success) {
    return { error: "Choose a valid menu.", summaryId: null };
  }

  const [membership, menu, currentOrder] = await Promise.all([
    requireMembership(user.id, parsed.data.circleId),
    db.menu.findUnique({
      where: { id: parsed.data.menuId },
      select: { id: true, currency: true },
    }),
    db.groupOrderSummary.findFirst({
      where: { circleId: parsed.data.circleId },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        status: true,
        completedAt: true,
        orderedAt: true,
        arrivedAt: true,
      },
    }),
  ]);

  if (!membership) {
    return {
      error: "You are not a member of this circle.",
      summaryId: null,
    };
  }

  if (!menu) {
    return { error: "That menu is no longer available.", summaryId: null };
  }

  if (currentOrder) {
    const currentPhase = getOrderPhase(currentOrder);
    if (!isOrderEditable(currentPhase)) {
      return {
        error:
          currentPhase === "done"
            ? "This order is done. Click New order to start another one."
            : "This order is locked. Wait for it to arrive, then start a new order.",
        summaryId: null,
      };
    }
  }

  const summary = currentOrder
    ? await db.groupOrderSummary.update({
        where: { id: currentOrder.id },
        data: { menuId: menu.id, currency: menu.currency },
        select: { id: true },
      })
    : await db.groupOrderSummary.create({
        data: {
          circleId: parsed.data.circleId,
          createdById: user.id,
          status: "DRAFT",
          menuId: menu.id,
          currency: menu.currency,
        },
        select: { id: true },
      });

  revalidatePath(`/circles/${parsed.data.circleId}`);
  revalidatePath("/circles");
  revalidatePath("/home");

  return { error: null, summaryId: summary.id };
}
