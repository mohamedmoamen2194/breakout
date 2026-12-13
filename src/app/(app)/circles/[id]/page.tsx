import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  BarChart3,
  CalendarClock,
  Check,
  MessageSquare,
  Mail,
  Utensils,
  Users,
} from "lucide-react";
import { requireUser } from "@/lib/auth/current-user";
import { db } from "@/lib/db";
import {
  applySharedPlanAction,
  inviteCircleMembersAction,
  manageJoinRequestAction,
  votePollAction,
} from "@/lib/actions/circles";
import { PageHeader } from "@/components/ui/page-header";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Avatar, AvatarGroup } from "@/components/ui/avatar";
import { SectionHeading } from "@/components/ui/section-heading";
import { DoubleTabCard } from "@/components/ui/double-tab-card";
import { MessageComposer } from "@/components/circles/message-composer";
import { ChatTools } from "@/components/circles/chat-tools";
import { OrderCard } from "@/components/circles/order-card";
import {
  cn,
  formatClock,
  formatMinutes,
  formatMoney,
  formatRelativeTime,
} from "@/lib/utils";

export const metadata: Metadata = { title: "Circle" };

const availabilityLabel = {
  AVAILABLE: "Available",
  ON_BREAK: "On break",
  BUSY: "Busy",
  AWAY: "Away",
} as const;

const availabilityTone = {
  AVAILABLE: "success",
  ON_BREAK: "warning",
  BUSY: "neutral",
  AWAY: "outline",
} as const;

type SharedPlan = {
  kind: string;
  slots: { time: string; duration: number; note: string | null }[];
  totalMinutes?: number;
};

function parseSharedPlan(body: string): SharedPlan | null {
  try {
    const data = JSON.parse(body) as Partial<SharedPlan>;
    if (data?.kind === "break-plan" && Array.isArray(data.slots)) {
      return data as SharedPlan;
    }
    return null;
  } catch {
    return null;
  }
}

export default async function CircleDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const user = await requireUser();
  const timeZone = user.timezone;

  const circleBase = await db.circle.findFirst({
    where: {
      id,
      memberships: { some: { userId: user.id, status: "ACTIVE" } },
    },
    include: {
      memberships: {
        where: { status: "ACTIVE" },
        include: {
          user: {
            select: {
              id: true,
              displayName: true,
              avatarColor: true,
              avatarUrl: true,
              jobTitle: true,
            },
          },
        },
        orderBy: { joinedAt: "asc" },
      },
    },
  });

  if (!circleBase) {
    notFound();
  }

  const isOwner = circleBase.ownerId === user.id;
  const memberIds = circleBase.memberships.map(
    (membership) => membership.userId,
  );

  const [
    messagesDesc,
    polls,
    foodSuggestions,
    orderSummaries,
    orgMembers,
    pendingRequests,
    availability,
  ] = await Promise.all([
    db.message.findMany({
      where: { circleId: circleBase.id },
      orderBy: { createdAt: "desc" },
      take: 50,
      include: {
        sender: {
          select: {
            id: true,
            displayName: true,
            avatarColor: true,
            avatarUrl: true,
          },
        },
        reactions: true,
      },
    }),
    db.poll.findMany({
      where: { circleId: circleBase.id },
      orderBy: { createdAt: "desc" },
      take: 12,
      include: {
        options: {
          include: {
            votes: {
              include: {
                user: {
                  select: {
                    id: true,
                    displayName: true,
                    avatarColor: true,
                  },
                },
              },
            },
            foodSuggestion: true,
          },
        },
        createdBy: { select: { displayName: true } },
      },
    }),
    db.foodSuggestion.findMany({
      where: { circleId: circleBase.id },
      orderBy: { createdAt: "desc" },
      take: 6,
      include: { suggestedBy: { select: { displayName: true } } },
    }),
    db.groupOrderSummary.findMany({
      where: { circleId: circleBase.id, status: "DRAFT" },
      orderBy: { updatedAt: "desc" },
      take: 1,
      include: {
        items: {
          orderBy: { label: "asc" },
          include: {
            user: {
              select: {
                id: true,
                displayName: true,
                avatarColor: true,
                avatarUrl: true,
              },
            },
          },
        },
        createdBy: { select: { displayName: true } },
      },
    }),
    isOwner && circleBase.organizationId
      ? db.user.findMany({
          where: {
            memberships: {
              some: {
                organizationId: circleBase.organizationId,
                status: "ACTIVE",
              },
            },
            circleMemberships: { none: { circleId: circleBase.id } },
          },
          select: {
            id: true,
            displayName: true,
            avatarColor: true,
            avatarUrl: true,
          },
          orderBy: { displayName: "asc" },
        })
      : [],
    isOwner
      ? db.circleMembership.findMany({
          where: { circleId: circleBase.id, status: "REQUESTED" },
          include: {
            user: {
              select: {
                id: true,
                displayName: true,
                avatarColor: true,
                avatarUrl: true,
              },
            },
          },
          orderBy: { joinedAt: "asc" },
        })
      : [],
    memberIds.length > 0
      ? db.availability.findMany({
          where: {
            userId: { in: memberIds },
            AND: [
              {
                OR: [
                  { expiresAt: null },
                  { expiresAt: { gt: new Date() } },
                ],
              },
              {
                OR: [
                  { audience: "CIRCLE" },
                  ...(circleBase.organizationId
                    ? [
                        {
                          audience: "ORGANIZATION" as const,
                          user: {
                            memberships: {
                              some: {
                                organizationId: circleBase.organizationId,
                              },
                            },
                          },
                        },
                      ]
                    : []),
                ],
              },
            ],
          },
          orderBy: { updatedAt: "desc" },
        })
      : [],
  ]);

  const circle = {
    ...circleBase,
    messages: messagesDesc,
    polls,
    foodSuggestions,
    orderSummaries,
  };

  const messages = [...circle.messages].reverse();

  const timeline = [
    ...messages.map((message) => ({
      kind: "message" as const,
      id: message.id,
      createdAt: new Date(message.createdAt).getTime(),
      message,
    })),
    ...circle.polls.map((poll) => ({
      kind: "poll" as const,
      id: poll.id,
      createdAt: new Date(poll.createdAt).getTime(),
      poll,
    })),
  ].sort((a, b) => a.createdAt - b.createdAt);

  const availabilityByUser = new Map<string, (typeof availability)[number]>();
  for (const item of availability) {
    if (!availabilityByUser.has(item.userId)) {
      availabilityByUser.set(item.userId, item);
    }
  }

  const orderDraft = circle.orderSummaries[0] ?? null;
  const orderItems = (orderDraft?.items ?? []).map((item) => ({
    id: item.id,
    label: item.label,
    quantity: item.quantity,
    addedBy: item.user,
  }));

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={circle.type === "COMPANY" ? "Company circle" : "Community"}
        title={circle.name}
        description={
          circle.description ??
          "A shared space for breaks, food ideas, and keeping in touch."
        }
        actions={
          <Link
            href="/circles"
            className={buttonVariants({ variant: "ghost", size: "sm" })}
          >
            <ArrowLeft aria-hidden="true" />
            All circles
          </Link>
        }
      />

      <div className="flex flex-wrap items-center gap-2">
        <Badge variant="outline" size="md">
          <Users className="size-3.5" aria-hidden="true" />
          {circle.memberships.length} members
        </Badge>
        <Badge variant="neutral" size="md">
          {circle.visibility === "PUBLIC"
            ? "Discoverable"
            : circle.visibility === "ORGANIZATION"
              ? "Organization only"
              : "Private"}
        </Badge>
        <AvatarGroup
          names={circle.memberships.map((membership) => ({
            name: membership.user.displayName,
            color: membership.user.avatarColor,
            src: membership.user.avatarUrl,
          }))}
          max={5}
          size="xs"
        />
      </div>

      {isOwner && orgMembers.length > 0 && (
        <Card padding="lg" className="space-y-4">
          <form action={inviteCircleMembersAction} className="space-y-3">
            <input type="hidden" name="circleId" value={circle.id} />
            <SectionHeading title="Invite members" />
            <p className="text-xs text-on-surface-variant">
              Select people from your organization to invite to this circle.
            </p>
            <div className="grid gap-2 sm:grid-cols-3 lg:grid-cols-4">
              {orgMembers.map((member) => (
                <label key={member.id} className="flex flex-col items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    name="userIds"
                    value={member.id}
                    className="rounded border-outline-variant bg-surface-container-lowest text-primary"
                  />
                  <Avatar
                    name={member.displayName}
                    src={member.avatarUrl}
                    color={member.avatarColor}
                    size="xs"
                    className="shrink-0"
                  />
                  <span className="text-xs truncate text-on-surface">{member.displayName}</span>
                </label>
              ))}
            </div>
            <Button type="submit">
              <Mail className="mr-2 size-4" aria-hidden="true" />
              Send invitations
            </Button>
          </form>
        </Card>
      )}

      {isOwner && pendingRequests.length > 0 && (
        <Card padding="lg" className="space-y-4">
          <SectionHeading title="Join requests" />
          <p className="text-xs text-on-surface-variant">
            People who have asked to join this circle. Accept or decline below.
          </p>
          <ul className="space-y-2">
            {pendingRequests.map((request) => (
              <li key={request.id} className="flex items-center justify-between gap-3 p-2 rounded-lg border border-outline-variant bg-surface-container-lowest">
                <div className="flex items-center gap-3">
                  <Avatar
                    name={request.user.displayName}
                    src={request.user.avatarUrl}
                    color={request.user.avatarColor}
                    size="sm"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-on-surface">
                      {request.user.displayName}
                    </p>
                    <p className="text-xs text-on-surface-variant">
                      Wants to join {circle.name}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <form action={manageJoinRequestAction}>
                    <input type="hidden" name="membershipId" value={request.id} />
                    <input type="hidden" name="accept" value="true" />
                    <Button type="submit" size="sm" variant="soft">
                      Accept
                    </Button>
                  </form>
                  <form action={manageJoinRequestAction}>
                    <input type="hidden" name="membershipId" value={request.id} />
                    <input type="hidden" name="accept" value="false" />
                    <Button type="submit" size="sm" variant="outline">
                      Reject
                    </Button>
                  </form>
                </div>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {!isOwner && pendingRequests.length > 0 && (
        <Card padding="lg" className="space-y-4 border-warning-container/20 bg-warning-container/5">
          <SectionHeading title="Your join request is pending" />
          <p className="text-sm text-on-surface-variant">
            The circle owner will review your request to join {circle.name}.
          </p>
        </Card>
      )}

      <div className="flex flex-col gap-5 lg:grid lg:grid-cols-[1.5fr_1fr] lg:items-start">
        <div className="contents lg:block lg:space-y-5">
        <Card
          padding="none"
          className="order-1 flex h-[min(64dvh,560px)] flex-col overflow-hidden sm:h-[600px] lg:h-[680px]"
        >
          <div className="flex items-center justify-between gap-3 border-b border-outline-variant px-4 py-3">
            <div className="flex items-center gap-2">
              <MessageSquare className="size-4 text-primary" aria-hidden="true" />
              <h2 className="font-display text-base font-semibold text-on-surface">
                Chat
              </h2>
            </div>
            <span className="text-xs text-on-surface-variant">
              Last 50 messages
            </span>
          </div>

          <div className="flex-1 space-y-4 overflow-y-auto bg-surface-container-lowest px-4 py-4">
            {timeline.length === 0 ? (
              <p className="py-10 text-center text-sm text-on-surface-variant">
                No messages yet. Say hello to the circle.
              </p>
            ) : (
              timeline.map((entry) => {
                if (entry.kind === "poll") {
                  const poll = entry.poll;
                  const totalVotes = poll.options.reduce(
                    (total, option) => total + option.votes.length,
                    0,
                  );
                  const myVote = poll.options.find((option) =>
                    option.votes.some((vote) => vote.userId === user.id),
                  );
                  const isOpen = poll.status === "OPEN";

                  return (
                    <DoubleTabCard
                      key={`poll-${poll.id}`}
                      id={`poll-${poll.id}`}
                      className="scroll-mt-24"
                      primaryTab={
                        <>
                          <BarChart3 className="size-3" aria-hidden="true" />
                          Poll
                        </>
                      }
                      secondaryTab={`${totalVotes} ${totalVotes === 1 ? "vote" : "votes"}`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-on-surface">
                            {poll.question}
                          </p>
                          <p className="text-[11px] text-on-surface-variant">
                            By {poll.createdBy.displayName}
                          </p>
                        </div>
                        <Badge variant={isOpen ? "secondary" : "neutral"} size="sm">
                          {isOpen ? "Open" : poll.status.toLowerCase()}
                        </Badge>
                      </div>

                      <ul className="mt-2 space-y-1.5">
                        {poll.options.map((option) => {
                          const count = option.votes.length;
                          const percentage =
                            totalVotes > 0 ? (count / totalVotes) * 100 : 0;
                          const selected = myVote?.id === option.id;
                          return (
                            <li key={option.id}>
                              <form action={votePollAction}>
                                <input
                                  type="hidden"
                                  name="circleId"
                                  value={circle.id}
                                />
                                <input
                                  type="hidden"
                                  name="pollId"
                                  value={poll.id}
                                />
                                <input
                                  type="hidden"
                                  name="optionId"
                                  value={option.id}
                                />
                                <button
                                  type="submit"
                                  disabled={!isOpen}
                                  className={cn(
                                    "relative w-full overflow-hidden rounded-lg border px-2.5 py-2 text-left transition-colors",
                                    selected
                                      ? "border-primary bg-primary-container/10"
                                      : "border-outline-variant hover:bg-surface-container-high",
                                    !isOpen && "cursor-default",
                                  )}
                                >
                                  <span
                                    aria-hidden="true"
                                    className="absolute inset-y-0 left-0 bg-primary/10"
                                    style={{ width: `${percentage}%` }}
                                  />
                                  <span className="relative flex items-center justify-between gap-2">
                                    <span className="flex min-w-0 items-center gap-1.5">
                                      {selected ? (
                                        <Check
                                          className="size-3.5 shrink-0 text-primary"
                                          aria-hidden="true"
                                        />
                                      ) : (
                                        <span className="size-3.5 shrink-0 rounded-[2px] border border-outline" />
                                      )}
                                      <span className="truncate text-xs font-medium text-on-surface">
                                        {option.label}
                                      </span>
                                    </span>
                                    <span className="shrink-0 text-[11px] font-semibold text-on-surface-variant">
                                      {count} · {Math.round(percentage)}%
                                    </span>
                                  </span>
                                </button>
                              </form>
                            </li>
                          );
                        })}
                      </ul>
                      <p className="mt-2 text-[10px] text-on-surface-variant">
                        {isOpen ? "Tap an option to vote." : "Voting is closed."}
                      </p>
                    </DoubleTabCard>
                  );
                }

                const message = entry.message;
                const mine = message.senderId === user.id;
                const sharedPlan =
                  message.type === "GROUP_BREAK"
                    ? parseSharedPlan(message.body)
                    : null;

                if (sharedPlan) {
                  const totalMinutes =
                    sharedPlan.totalMinutes ??
                    sharedPlan.slots.reduce(
                      (sum, slot) => sum + (slot.duration ?? 0),
                      0,
                    );

                  return (
                    <DoubleTabCard
                      key={message.id}
                      primaryTab={
                        <>
                          <CalendarClock className="size-3" aria-hidden="true" />
                          Break plan
                        </>
                      }
                      secondaryTab={formatMinutes(totalMinutes)}
                      bodyClassName="bg-primary-container/5"
                    >
                      <div className="flex items-center gap-2">
                        <Avatar
                          name={message.sender.displayName}
                          color={message.sender.avatarColor}
                          src={message.sender.avatarUrl}
                          size="xs"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-semibold text-on-surface">
                            {mine ? "You" : message.sender.displayName} shared a
                            break plan
                          </p>
                          <p className="text-[10px] text-on-surface-variant">
                            {formatClock(message.createdAt, timeZone)} ·{" "}
                            {sharedPlan.slots.length}{" "}
                            {sharedPlan.slots.length === 1 ? "slot" : "slots"}
                          </p>
                        </div>
                      </div>

                      <ul className="mt-2 space-y-1">
                        {sharedPlan.slots.map((slot, index) => (
                          <li
                            key={`${slot.time}-${index}`}
                            className="flex items-center justify-between gap-2 rounded-lg bg-surface-container px-2.5 py-1.5 text-xs"
                          >
                            <span className="font-mono font-semibold text-on-surface">
                              {slot.time} · {formatMinutes(slot.duration)}
                            </span>
                            {slot.note ? (
                              <span className="truncate text-on-surface-variant">
                                {slot.note}
                              </span>
                            ) : null}
                          </li>
                        ))}
                      </ul>

                      {!mine ? (
                        <form action={applySharedPlanAction} className="mt-2.5">
                          <input
                            type="hidden"
                            name="circleId"
                            value={circle.id}
                          />
                          <input
                            type="hidden"
                            name="messageId"
                            value={message.id}
                          />
                          <Button
                            type="submit"
                            size="sm"
                            variant="primary-container"
                            className="w-full"
                          >
                            <Check aria-hidden="true" />
                            Apply this plan
                          </Button>
                        </form>
                      ) : (
                        <p className="mt-2 text-[11px] text-on-surface-variant">
                          Shared with the circle. Others can apply it with one
                          tap.
                        </p>
                      )}
                    </DoubleTabCard>
                  );
                }

                const reactionCounts = message.reactions.reduce<
                  Record<string, number>
                >((counts, reaction) => {
                  counts[reaction.reaction] = (counts[reaction.reaction] ?? 0) + 1;
                  return counts;
                }, {});

                return (
                  <article
                    key={message.id}
                    className={cn("flex gap-2", mine && "flex-row-reverse")}
                  >
                    <Avatar
                      name={mine ? user.displayName : message.sender.displayName}
                      color={mine ? user.avatarColor : message.sender.avatarColor}
                      src={mine ? user.avatarUrl : message.sender.avatarUrl}
                      size="xs"
                      className="mt-auto"
                    />
                    <div
                      className={cn(
                        "max-w-[80%] space-y-1",
                        mine && "items-end text-right",
                      )}
                    >
                      <div
                        className={cn(
                          "rounded-lg px-3.5 py-2.5 text-sm leading-6",
                          mine
                            ? "rounded-br-md bg-primary text-on-primary"
                            : "rounded-bl-md bg-surface-container text-on-surface",
                        )}
                      >
                        {!mine ? (
                          <p className="mb-0.5 text-[11px] font-semibold text-on-surface-variant">
                            {message.sender.displayName}
                          </p>
                        ) : null}
                        {message.type !== "TEXT" ? (
                          <Badge variant="outline" size="sm" className="mb-1">
                            {message.type.replace("_", " ").toLowerCase()}
                          </Badge>
                        ) : null}
                        <p className="whitespace-pre-wrap break-words">
                          {message.body}
                        </p>
                        {Object.keys(reactionCounts).length > 0 ? (
                          <div
                            className={cn(
                              "mt-1.5 flex gap-1",
                              mine && "justify-end",
                            )}
                          >
                            {Object.entries(reactionCounts).map(
                              ([reaction, count]) => (
                                <span
                                  key={reaction}
                                  className="rounded-[3px] bg-black/10 px-1.5 py-0.5 text-[11px] font-semibold"
                                >
                                  {reaction} {count}
                                </span>
                              ),
                            )}
                          </div>
                        ) : null}
                      </div>
                      <p className="text-[10px] text-on-surface-variant">
                        {formatClock(message.createdAt, timeZone)} ·{" "}
                        {formatRelativeTime(message.createdAt)}
                      </p>
                    </div>
                  </article>
                );
              })
            )}
          </div>

          <ChatTools circleId={circle.id} />
          <MessageComposer circleId={circle.id} />
        </Card>

        <OrderCard
          circleId={circle.id}
          items={orderItems}
          className="order-2"
        />

        {circle.foodSuggestions.length > 0 ? (
          <Card padding="lg" className="order-4 space-y-3">
            <SectionHeading
              title="Food ideas"
              action={<Utensils className="size-4 text-on-surface-variant" />}
            />
            <ul className="space-y-2">
              {circle.foodSuggestions.map((suggestion) => (
                <li
                  key={suggestion.id}
                  className="flex items-center justify-between gap-3 rounded-lg bg-surface-container-low px-3 py-2"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-on-surface">
                      {suggestion.name}
                    </p>
                    <p className="truncate text-[11px] text-on-surface-variant">
                      Suggested by {suggestion.suggestedBy.displayName}
                    </p>
                  </div>
                  {suggestion.priceCents ? (
                    <span className="text-xs font-semibold text-on-surface-variant">
                      {formatMoney(suggestion.priceCents, suggestion.currency ?? "USD")}
                    </span>
                  ) : null}
                </li>
              ))}
            </ul>
          </Card>
        ) : null}
        </div>

        <div className="contents lg:block lg:space-y-5">
          <Card padding="lg" className="order-5 space-y-3">
            <SectionHeading
              title="Members"
              action={
                <span className="text-xs text-on-surface-variant">
                  Availability is opt-in
                </span>
              }
            />
            <ul className="space-y-3">
              {circle.memberships.map((membership) => {
                const shared = availabilityByUser.get(membership.userId);
                return (
                  <li
                    key={membership.id}
                    className="flex items-center gap-3"
                  >
                    <Avatar
                      name={membership.user.displayName}
                      color={membership.user.avatarColor}
                      src={membership.user.avatarUrl}
                      size="sm"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-on-surface">
                        {membership.user.displayName}
                        {membership.userId === user.id ? " (you)" : ""}
                      </p>
                      <p className="truncate text-xs text-on-surface-variant">
                        {shared?.note ??
                          membership.user.jobTitle ??
                          (membership.role === "OWNER"
                            ? "Circle owner"
                            : "Member")}
                      </p>
                    </div>
                    {shared ? (
                      <Badge
                        variant={availabilityTone[shared.status]}
                        size="sm"
                      >
                        {availabilityLabel[shared.status]}
                      </Badge>
                    ) : (
                      <Badge variant="outline" size="sm">
                        Private
                      </Badge>
                    )}
                  </li>
                );
              })}
            </ul>
          </Card>
        </div>
      </div>
    </div>
  );
}
