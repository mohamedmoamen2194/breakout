"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth/current-user";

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
