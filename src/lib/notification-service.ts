import "server-only";
import type { NotificationType } from "@prisma/client";
import { db } from "@/lib/db";

type CircleNotificationInput = {
  circleId: string;
  actorId: string;
  type: NotificationType;
  eventKey: string;
  build: (circleName: string) => {
    title: string;
    body: string;
    href: string;
  };
};

export async function notifyCircleMembers(
  input: CircleNotificationInput,
): Promise<void> {
  const [circle, memberships] = await Promise.all([
    db.circle.findUnique({
      where: { id: input.circleId },
      select: { name: true },
    }),
    db.circleMembership.findMany({
      where: {
        circleId: input.circleId,
        status: "ACTIVE",
        userId: { not: input.actorId },
      },
      select: { userId: true },
    }),
  ]);

  if (!circle || memberships.length === 0) return;

  const recipientIds = memberships.map((membership) => membership.userId);
  const preferences = await db.notificationPreference.findMany({
    where: { category: "circles", userId: { in: recipientIds } },
    select: { userId: true, inAppEnabled: true },
  });
  const disabled = new Set(
    preferences
      .filter((preference) => !preference.inAppEnabled)
      .map((preference) => preference.userId),
  );
  const enabledRecipients = recipientIds.filter(
    (recipientId) => !disabled.has(recipientId),
  );
  if (enabledRecipients.length === 0) return;

  const content = input.build(circle.name);

  await db.notification.createMany({
    data: enabledRecipients.map((recipientId) => ({
      recipientId,
      type: input.type,
      title: content.title,
      body: content.body,
      href: content.href,
      dedupeKey: `circle:${input.circleId}:${input.eventKey}:${recipientId}`,
    })),
    skipDuplicates: true,
  });
}
