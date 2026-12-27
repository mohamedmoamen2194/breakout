"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth/current-user";
import { destroySession } from "@/lib/auth/session";
import {
  getEffectiveBreakConfig,
  getTodaySnapshot,
} from "@/lib/break-service";
import { resolveTimeInShiftWindow } from "@/lib/shifts";
import { formatMinutes, getZonedDayStart } from "@/lib/utils";
import { notifyCircleMembers } from "@/lib/notification-service";
import type { ChatMessage, ChatPoll, ChatUser } from "@/lib/chat-types";

export type MessageActionState = {
  error: string | null;
  sentAt: number | null;
  message: ChatMessage | null;
};

const chatUserSelect = {
  id: true,
  displayName: true,
  avatarColor: true,
  avatarUrl: true,
} as const;

function summarizeMessage(body: string, maxLength = 140): string {
  const singleLine = body.replace(/\s+/g, " ").trim();
  if (singleLine.length <= maxLength) return singleLine;
  return `${singleLine.slice(0, maxLength - 1)}…`;
}

function toChatUser(user: {
  id: string;
  displayName: string;
  avatarColor: string | null;
  avatarUrl?: string | null;
}): ChatUser {
  return {
    id: user.id,
    displayName: user.displayName,
    avatarColor: user.avatarColor,
    avatarUrl: user.avatarUrl ?? null,
  };
}

function toChatMessage(message: {
  id: string;
  senderId: string;
  type: string;
  body: string;
  createdAt: Date;
  sender: {
    id: string;
    displayName: string;
    avatarColor: string | null;
    avatarUrl?: string | null;
  };
  reactions: { reaction: string }[];
}): ChatMessage {
  return {
    id: message.id,
    senderId: message.senderId,
    type: message.type,
    body: message.body,
    createdAt: message.createdAt.toISOString(),
    sender: toChatUser(message.sender),
    reactions: message.reactions.map((reaction) => ({
      reaction: reaction.reaction,
    })),
  };
}

function toChatPoll(poll: {
  id: string;
  question: string;
  status: string;
  createdAt: Date;
  createdBy: { displayName: string };
  options: {
    id: string;
    label: string;
    votes: {
      userId: string;
      user: {
        id: string;
        displayName: string;
        avatarColor: string | null;
        avatarUrl?: string | null;
      };
    }[];
  }[];
}): ChatPoll {
  return {
    id: poll.id,
    question: poll.question,
    status: poll.status,
    createdAt: poll.createdAt.toISOString(),
    createdBy: { displayName: poll.createdBy.displayName },
    options: poll.options.map((option) => ({
      id: option.id,
      label: option.label,
      votes: option.votes.map((vote) => ({
        userId: vote.userId,
        user: toChatUser(vote.user),
      })),
    })),
  };
}

async function loadChatPoll(pollId: string): Promise<ChatPoll | null> {
  const poll = await db.poll.findUnique({
    where: { id: pollId },
    include: {
      createdBy: { select: { displayName: true } },
      options: {
        include: {
          votes: {
            include: { user: { select: chatUserSelect } },
          },
        },
      },
    },
  });
  return poll ? toChatPoll(poll) : null;
}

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
      message: null,
    };
  }

  const membership = await requireMembership(
    user.id,
    parsed.data.circleId,
  );
  if (!membership) {
    return {
      error: "You are not a member of this circle.",
      sentAt: null,
      message: null,
    };
  }

  const message = await db.message.create({
    data: {
      circleId: parsed.data.circleId,
      senderId: user.id,
      type: "TEXT",
      body: parsed.data.body,
    },
    include: {
      sender: { select: chatUserSelect },
      reactions: true,
    },
  });

  await notifyCircleMembers({
    circleId: parsed.data.circleId,
    actorId: user.id,
    type: "CIRCLE_MESSAGE",
    eventKey: `message:${message.id}`,
    build: (circleName) => ({
      title: `New message in ${circleName}`,
      body: `${user.displayName}: ${summarizeMessage(parsed.data.body)}`,
      href: `/circles/${parsed.data.circleId}`,
    }),
  });

  revalidatePath("/circles");
  revalidatePath("/home");
  revalidatePath("/activity");

  return { error: null, sentAt: Date.now(), message: toChatMessage(message) };
}

export type VotePollResult = {
  error: string | null;
  poll: ChatPoll | null;
};

export async function votePollAction(
  formData: FormData,
): Promise<VotePollResult> {
  const user = await requireUser();
  const circleId = formData.get("circleId");
  const pollId = formData.get("pollId");
  const optionId = formData.get("optionId");

  if (
    typeof circleId !== "string" ||
    typeof pollId !== "string" ||
    typeof optionId !== "string"
  ) {
    return { error: "Invalid vote.", poll: null };
  }

  const membership = await requireMembership(user.id, circleId);
  if (!membership) {
    return { error: "You are not a member of this circle.", poll: null };
  }

  const poll = await db.poll.findFirst({
    where: { id: pollId, circleId, status: "OPEN" },
    include: { options: true },
  });

  if (!poll) {
    return { error: "This poll is closed.", poll: null };
  }

  const option = poll.options.find((candidate) => candidate.id === optionId);
  if (!option) {
    return { error: "That option no longer exists.", poll: null };
  }

  await db.pollVote.upsert({
    where: { pollId_userId: { pollId, userId: user.id } },
    update: { optionId },
    create: { pollId, optionId, userId: user.id },
  });

  return { error: null, poll: await loadChatPoll(pollId) };
}

export type PollActionState = {
  error: string | null;
  createdPollId: string | null;
  poll: ChatPoll | null;
};

const pollSchema = z.object({
  circleId: z.string().min(1),
  question: z
    .string()
    .trim()
    .min(3, "Write a poll question.")
    .max(140, "Keep the question under 140 characters."),
  options: z
    .array(z.string().trim().min(1).max(60, "Keep options under 60 characters."))
    .min(2, "Add at least two options.")
    .max(6, "Keep it to six options or fewer."),
});

export async function createPollAction(
  _previous: PollActionState,
  formData: FormData,
): Promise<PollActionState> {
  const user = await requireUser();
  const rawOptions = formData
    .getAll("options")
    .map((value) => String(value).trim())
    .filter((value) => value.length > 0);

  const parsed = pollSchema.safeParse({
    circleId: formData.get("circleId"),
    question: formData.get("question"),
    options: rawOptions,
  });

  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Check the poll details.",
      createdPollId: null,
      poll: null,
    };
  }

  const membership = await requireMembership(
    user.id,
    parsed.data.circleId,
  );
  if (!membership) {
    return {
      error: "You are not a member of this circle.",
      createdPollId: null,
      poll: null,
    };
  }

  const seen = new Set<string>();
  const options = parsed.data.options.filter((label) => {
    const key = label.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  if (options.length < 2) {
    return {
      error: "Add at least two distinct options.",
      createdPollId: null,
      poll: null,
    };
  }

  const poll = await db.poll.create({
    data: {
      circleId: parsed.data.circleId,
      createdById: user.id,
      question: parsed.data.question,
      options: { create: options.map((label) => ({ label })) },
    },
  });

  await notifyCircleMembers({
    circleId: parsed.data.circleId,
    actorId: user.id,
    type: "CIRCLE_MESSAGE",
    eventKey: `poll:${poll.id}`,
    build: (circleName) => ({
      title: `Poll: "${parsed.data.question}"`,
      body: `${user.displayName} started a poll in ${circleName}.`,
      href: `/circles/${parsed.data.circleId}#poll-${poll.id}`,
    }),
  });

  revalidatePath("/home");
  revalidatePath("/circles");
  revalidatePath(`/circles/${parsed.data.circleId}`);
  revalidatePath("/activity");

  return {
    error: null,
    createdPollId: poll.id,
    poll: await loadChatPoll(poll.id),
  };
}

export type SharePlanActionState = {
  error: string | null;
  sharedAt: number | null;
  message: ChatMessage | null;
};

export async function shareDayPlanAction(
  _previous: SharePlanActionState,
  formData: FormData,
): Promise<SharePlanActionState> {
  const user = await requireUser();
  const circleId = formData.get("circleId");

  if (typeof circleId !== "string" || !circleId) {
    return { error: "Missing circle.", sharedAt: null, message: null };
  }

  const membership = await requireMembership(user.id, circleId);
  if (!membership) {
    return {
      error: "You are not a member of this circle.",
      sharedAt: null,
      message: null,
    };
  }

  const timeZone = user.timezone;
  const snapshot = await getTodaySnapshot(user.id, timeZone);
  if (snapshot.slots.length === 0) {
    return {
      error: "Add a break slot before sharing your plan.",
      sharedAt: null,
      message: null,
    };
  }

  const slots = snapshot.slots.map((slot) => ({
    time: new Intl.DateTimeFormat("en-GB", {
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
      timeZone,
    }).format(new Date(slot.plannedStart)),
    duration: slot.plannedDurationMinutes,
    note: slot.note,
  }));

  const body = JSON.stringify({
    kind: "break-plan",
    slots,
    totalMinutes: snapshot.plannedMinutes,
  });

  const message = await db.message.create({
    data: {
      circleId,
      senderId: user.id,
      type: "GROUP_BREAK",
      body,
    },
    include: {
      sender: { select: chatUserSelect },
      reactions: true,
    },
  });

  await notifyCircleMembers({
    circleId,
    actorId: user.id,
    type: "GROUP_BREAK",
    eventKey: `plan:${message.id}`,
    build: (circleName) => ({
      title: `Break plan shared in ${circleName}`,
      body: `${user.displayName} shared ${slots.length} ${slots.length === 1 ? "slot" : "slots"} · ${formatMinutes(snapshot.plannedMinutes)}`,
      href: `/circles/${circleId}`,
    }),
  });

  revalidatePath("/circles");
  revalidatePath(`/circles/${circleId}`);
  revalidatePath("/home");
  revalidatePath("/activity");

  return {
    error: null,
    sharedAt: Date.now(),
    message: toChatMessage(message),
  };
}

export async function applySharedPlanAction(formData: FormData): Promise<void> {
  const user = await requireUser();
  const circleId = formData.get("circleId");
  const messageId = formData.get("messageId");

  if (typeof circleId !== "string" || typeof messageId !== "string") return;

  const membership = await requireMembership(user.id, circleId);
  if (!membership) return;

  const message = await db.message.findFirst({
    where: { id: messageId, circleId, type: "GROUP_BREAK" },
  });
  if (!message) return;

  let parsed: unknown;
  try {
    parsed = JSON.parse(message.body);
  } catch {
    return;
  }

  const plan = parsed as {
    kind?: unknown;
    slots?: Array<{ time?: unknown; duration?: unknown; note?: unknown }>;
  };
  if (plan.kind !== "break-plan" || !Array.isArray(plan.slots)) return;

  const timeZone = user.timezone;
  const [config, snapshot] = await Promise.all([
    getEffectiveBreakConfig(user.id),
    getTodaySnapshot(user.id, timeZone),
  ]);

  if (!snapshot.shift) {
    redirect(`/breaks?applied=0`);
  }

  const shift = snapshot.shift;
  const dayStart = getZonedDayStart(shift.windowStart, timeZone);

  const intervals = snapshot.slots.map((slot) => {
    const start = new Date(slot.plannedStart).getTime();
    return { start, end: start + slot.plannedDurationMinutes * 60_000 };
  });

  const toCreate: {
    plannedStart: Date;
    duration: number;
    note: string | null;
  }[] = [];

  for (const candidate of plan.slots) {
    if (typeof candidate?.time !== "string") continue;
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(candidate.time)) continue;

    const duration = Number(candidate.duration);
    if (!Number.isInteger(duration) || duration < 1) continue;

    const plannedStart = resolveTimeInShiftWindow(
      shift.dayKey,
      shift.startTime,
      shift.endTime,
      candidate.time,
      timeZone,
    );
    const start = plannedStart.getTime();
    const end = start + duration * 60_000;

    if (
      start < shift.windowStart.getTime() ||
      end > shift.windowEnd.getTime()
    ) {
      continue;
    }

    if (!config.allowOverlappingSlots) {
      const clash = [...intervals, ...toCreate.map((slot) => {
        const slotStart = new Date(slot.plannedStart).getTime();
        return { start: slotStart, end: slotStart + slot.duration * 60_000 };
      })].some((interval) => start < interval.end && interval.start < end);
      if (clash) continue;
    }

    toCreate.push({
      plannedStart,
      duration,
      note:
        typeof candidate.note === "string"
          ? candidate.note.slice(0, 80)
          : null,
    });
  }

  if (toCreate.length > 0) {
    await db.breakSlot.createMany({
      data: toCreate.map((slot) => ({
        userId: user.id,
        breakPolicyId: config.policyId,
        day: dayStart,
        plannedStart: slot.plannedStart,
        plannedDurationMinutes: slot.duration,
        note: slot.note,
        status: "PLANNED" as const,
      })),
    });
  }

  revalidatePath("/breaks");
  revalidatePath("/home");
  revalidatePath(`/circles/${circleId}`);
  redirect(`/breaks?applied=${toCreate.length}`);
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

export type RenameCircleActionState = {
  error: string | null;
  message: string | null;
  renamedAt: number | null;
};

const renameCircleSchema = z.object({
  circleId: z.string().min(1),
  name: z
    .string()
    .trim()
    .min(2, "Enter a circle name.")
    .max(60, "Keep the circle name under 60 characters."),
});

export async function renameCircleAction(
  _previous: RenameCircleActionState,
  formData: FormData,
): Promise<RenameCircleActionState> {
  const user = await requireUser();
  const parsed = renameCircleSchema.safeParse({
    circleId: formData.get("circleId"),
    name: formData.get("name"),
  });

  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Check the circle name.",
      message: null,
      renamedAt: null,
    };
  }

  const owner = await requireOwner(user.id, parsed.data.circleId);
  if (!owner) {
    return {
      error: "Only the circle owner can rename this circle.",
      message: null,
      renamedAt: null,
    };
  }

  await db.circle.update({
    where: { id: parsed.data.circleId },
    data: { name: parsed.data.name },
  });

  revalidatePath("/circles");
  revalidatePath(`/circles/${parsed.data.circleId}`);
  revalidatePath("/home");
  revalidatePath("/activity");

  return {
    error: null,
    message: "Circle renamed.",
    renamedAt: Date.now(),
  };
}

export async function removeCircleMemberAction(
  formData: FormData,
): Promise<void> {
  const user = await requireUser();
  const membershipId = formData.get("membershipId");

  if (typeof membershipId !== "string" || !membershipId) return;

  const membership = await db.circleMembership.findFirst({
    where: { id: membershipId, status: "ACTIVE" },
  });
  if (!membership) return;

  const owner = await requireOwner(user.id, membership.circleId);
  if (
    !owner ||
    membership.userId === user.id ||
    membership.role === "OWNER"
  ) {
    return;
  }

  await db.circleMembership.delete({
    where: { id: membership.id },
  });

  revalidatePath("/circles");
  revalidatePath(`/circles/${membership.circleId}`);
  revalidatePath("/home");
  revalidatePath("/activity");
}

export async function leaveCircleAction(formData: FormData): Promise<void> {
  const user = await requireUser();
  const circleId = formData.get("circleId");

  if (typeof circleId !== "string" || !circleId) return;

  const membership = await requireMembership(user.id, circleId);
  if (!membership) {
    redirect("/circles");
  }

  const circle = await db.circle.findUnique({
    where: { id: circleId },
    select: { id: true, ownerId: true },
  });
  if (!circle) {
    redirect("/circles");
  }

  const isOwner =
    membership.role === "OWNER" || circle.ownerId === user.id;

  if (!isOwner) {
    await db.circleMembership.delete({
      where: { id: membership.id },
    });
  } else {
    const nextOwner = await db.circleMembership.findFirst({
      where: {
        circleId,
        status: "ACTIVE",
        userId: { not: user.id },
      },
      orderBy: [{ joinedAt: "asc" }, { id: "asc" }],
    });

    if (nextOwner) {
      await db.$transaction([
        db.circleMembership.delete({
          where: { id: membership.id },
        }),
        db.circleMembership.update({
          where: { id: nextOwner.id },
          data: { role: "OWNER" },
        }),
        db.circle.update({
          where: { id: circleId },
          data: { ownerId: nextOwner.userId },
        }),
      ]);
    } else {
      await db.circle.delete({
        where: { id: circleId },
      });
    }
  }

  revalidatePath("/circles");
  revalidatePath(`/circles/${circleId}`);
  revalidatePath("/home");
  revalidatePath("/activity");
  redirect("/circles");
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
