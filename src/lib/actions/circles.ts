"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth/current-user";
import { destroySession } from "@/lib/auth/session";

export type MessageActionState = {
  error: string | null;
  sentAt: number | null;
};

async function requireMembership(userId: string, circleId: string) {
  const membership = await db.circleMembership.findUnique({
    where: { circleId_userId: { circleId, userId } },
  });
  return membership && membership.status === "ACTIVE" ? membership : null;
}

const messageSchema = z.object({
  circleId: z.string().min(1),
  body: z
    .string()
    .trim()
    .min(1, "Write a message first.")
    .max(1000, "Keep messages under 1000 characters."),
});

export async function sendMessageAction(
  _previous: MessageActionState,
  formData: FormData,
): Promise<MessageActionState> {
  const user = await requireUser();
  const parsed = messageSchema.safeParse({
    circleId: formData.get("circleId"),
    body: formData.get("body"),
  });

  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Check your message.",
      sentAt: null,
    };
  }

  const membership = await requireMembership(
    user.id,
    parsed.data.circleId,
  );
  if (!membership) {
    return { error: "You are not a member of this circle.", sentAt: null };
  }

  await db.message.create({
    data: {
      circleId: parsed.data.circleId,
      senderId: user.id,
      type: "TEXT",
      body: parsed.data.body,
    },
  });

  revalidatePath(`/circles/${parsed.data.circleId}`);
  revalidatePath("/circles");
  revalidatePath("/home");

  return { error: null, sentAt: Date.now() };
}

export async function votePollAction(formData: FormData): Promise<void> {
  const user = await requireUser();
  const circleId = formData.get("circleId");
  const pollId = formData.get("pollId");
  const optionId = formData.get("optionId");

  if (
    typeof circleId !== "string" ||
    typeof pollId !== "string" ||
    typeof optionId !== "string"
  ) {
    return;
  }

  const membership = await requireMembership(user.id, circleId);
  if (!membership) return;

  const poll = await db.poll.findFirst({
    where: { id: pollId, circleId, status: "OPEN" },
    include: { options: true },
  });

  if (!poll) return;

  const option = poll.options.find((candidate) => candidate.id === optionId);
  if (!option) return;

  await db.pollVote.upsert({
    where: { pollId_userId: { pollId, userId: user.id } },
    update: { optionId },
    create: { pollId, optionId, userId: user.id },
  });

  revalidatePath(`/circles/${circleId}`);
  redirect(`/circles/${circleId}#poll-${pollId}`);
}

export async function joinCircleAction(formData: FormData): Promise<void> {
  const user = await requireUser();
  const circleId = formData.get("circleId");

  if (typeof circleId !== "string" || !circleId) return;

  const circle = await db.circle.findUnique({ where: { id: circleId } });
  if (!circle) return;

  const existing = await db.circleMembership.findUnique({
    where: { circleId_userId: { circleId, userId: user.id } },
  });

  if (existing) {
    redirect(
      existing.status === "ACTIVE" ? `/circles/${circleId}` : "/circles",
    );
  }

  const membership = user.memberships[0];
  const canJoinDirectly =
    circle.visibility === "PUBLIC" ||
    (circle.visibility === "ORGANIZATION" &&
      circle.organizationId !== null &&
      circle.organizationId === membership?.organizationId);

  await db.circleMembership.create({
    data: {
      circleId,
      userId: user.id,
      role: "MEMBER",
      status: canJoinDirectly ? "ACTIVE" : "REQUESTED",
    },
  });

  revalidatePath("/circles");
  revalidatePath("/home");
  redirect(canJoinDirectly ? `/circles/${circleId}` : "/circles");
}

export async function acceptCircleInvitationAction(
  formData: FormData,
): Promise<void> {
  const user = await requireUser();
  const membershipId = formData.get("membershipId");

  if (typeof membershipId !== "string" || !membershipId) return;

  const membership = await db.circleMembership.findFirst({
    where: { id: membershipId, userId: user.id, status: "INVITED" },
  });

  if (!membership) return;

  await db.circleMembership.update({
    where: { id: membership.id },
    data: { status: "ACTIVE", joinedAt: new Date() },
  });

  revalidatePath("/circles");
  revalidatePath("/home");
  redirect(`/circles/${membership.circleId}`);
}

const circleSchema = z.object({
  name: z.string().trim().min(2, "Enter a circle name.").max(60, "Too long."),
  description: z.string().trim().max(280, "Keep the description under 280 characters.").optional(),
  type: z.enum(["COMPANY", "COMMUNITY"]),
  visibility: z.enum(["PRIVATE", "ORGANIZATION", "PUBLIC"]),
});

async function requireOwner(userId: string, circleId: string) {
  const membership = await db.circleMembership.findUnique({
    where: { circleId_userId: { circleId, userId } },
  });
  return membership && membership.role === "OWNER" && membership.status === "ACTIVE"
    ? membership
    : null;
}

export async function createCircleAction(
  formData: FormData,
): Promise<void> {
  const user = await requireUser();
  const parsed = circleSchema.safeParse({
    name: formData.get("name"),
    description: formData.get("description") ?? "",
    type: formData.get("type"),
    visibility: formData.get("visibility"),
  });

  if (!parsed.success) {
    return;
  }

  const membership = user.memberships[0];
  const organizationId = membership?.organizationId ?? null;

  if (parsed.data.visibility === "ORGANIZATION" && !organizationId) {
    return;
  }

  const circle = await db.circle.create({
    data: {
      name: parsed.data.name,
      description: parsed.data.description || null,
      type: parsed.data.type,
      visibility: parsed.data.visibility,
      organizationId,
      ownerId: user.id,
      memberships: {
        create: {
          userId: user.id,
          role: "OWNER",
          status: "ACTIVE",
        },
      },
    },
  });

  revalidatePath("/circles");
  revalidatePath("/home");
  redirect(`/circles/${circle.id}`);
}

export async function inviteCircleMembersAction(
  formData: FormData,
): Promise<void> {
  const user = await requireUser();
  const circleId = formData.get("circleId");
  const userIds = formData.getAll("userIds") as string[];

  if (typeof circleId !== "string" || !circleId || userIds.length === 0) {
    return;
  }

  const owner = await requireOwner(user.id, circleId);
  if (!owner) {
    return;
  }

  const circle = await db.circle.findUnique({
    where: { id: circleId },
    include: { memberships: { where: { status: "ACTIVE" } } },
  });
  if (!circle) {
    return;
  }

  const existingMemberIds = new Set(circle.memberships.map((m) => m.userId));
  const orgId = circle.organizationId;

  const usersToInvite = await db.user.findMany({
    where: {
      id: { in: userIds },
      memberships: orgId
        ? { some: { organizationId: orgId, status: "ACTIVE" } }
        : undefined,
    },
  });

  const invites = usersToInvite.filter((u) => !existingMemberIds.has(u.id));

  await db.circleMembership.createMany({
    data: invites.map((u) => ({
      circleId,
      userId: u.id,
      role: "MEMBER",
      status: "INVITED",
    })),
    skipDuplicates: true,
  });

  revalidatePath(`/circles/${circleId}`);
  revalidatePath("/circles");
}

export async function respondToInvitationAction(
  formData: FormData,
): Promise<void> {
  const user = await requireUser();
  const membershipId = formData.get("membershipId");
  const accept = formData.get("accept") === "true";

  if (typeof membershipId !== "string" || !membershipId) return;

  const membership = await db.circleMembership.findFirst({
    where: { id: membershipId, userId: user.id, status: "INVITED" },
    include: { circle: true },
  });

  if (!membership) return;

  if (accept) {
    await db.circleMembership.update({
      where: { id: membership.id },
      data: { status: "ACTIVE", joinedAt: new Date() },
    });
    redirect(`/circles/${membership.circleId}`);
  } else {
    await db.circleMembership.delete({
      where: { id: membership.id },
    });
    redirect("/circles");
  }
}

export async function manageJoinRequestAction(
  formData: FormData,
): Promise<void> {
  const user = await requireUser();
  const membershipId = formData.get("membershipId");
  const accept = formData.get("accept") === "true";

  if (typeof membershipId !== "string" || !membershipId) return;

  const membership = await db.circleMembership.findFirst({
    where: { id: membershipId, status: "REQUESTED" },
    include: { circle: true },
  });

  if (!membership) return;

  const owner = await requireOwner(user.id, membership.circleId);
  if (!owner) return;

  if (accept) {
    await db.circleMembership.update({
      where: { id: membership.id },
      data: { status: "ACTIVE", joinedAt: new Date() },
    });
  } else {
    await db.circleMembership.delete({
      where: { id: membership.id },
    });
  }

  revalidatePath(`/circles/${membership.circleId}`);
  redirect(`/circles/${membership.circleId}`);
}

export async function logoutAction(): Promise<void> {
  await destroySession();
  redirect("/login");
}
