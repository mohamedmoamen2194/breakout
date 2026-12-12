"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth/current-user";

export async function openNotificationAction(formData: FormData): Promise<void> {
  const user = await requireUser();
  const id = formData.get("id");
  const href = formData.get("href");

  if (typeof id === "string" && id) {
    await db.notification.updateMany({
      where: { id, recipientId: user.id, readAt: null },
      data: { readAt: new Date() },
    });
  }

  revalidatePath("/activity");
  revalidatePath("/home");

  const target =
    typeof href === "string" && href.startsWith("/") ? href : "/activity";
  redirect(target);
}

export async function markAllNotificationsReadAction(): Promise<void> {
  const user = await requireUser();

  await db.notification.updateMany({
    where: { recipientId: user.id, readAt: null },
    data: { readAt: new Date() },
  });

  revalidatePath("/activity");
  revalidatePath("/home");
  redirect("/activity");
}
