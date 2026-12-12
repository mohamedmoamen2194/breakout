import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  Check,
  MessageSquare,
  Mail,
  ShoppingBag,
  Sparkles,
  Utensils,
  Users,
} from "lucide-react";
import { requireUser } from "@/lib/auth/current-user";
import { db } from "@/lib/db";
import {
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
import { MessageComposer } from "@/components/circles/message-composer";
import {
  cn,
  formatClock,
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

export default async function CircleDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const user = await requireUser();
  const timeZone = user.timezone;

  const circle = await db.circle.findFirst({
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
      messages: {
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
      },
      polls: {
        orderBy: { createdAt: "desc" },
        take: 3,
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
      },
      foodSuggestions: {
        orderBy: { createdAt: "desc" },
        take: 6,
        include: { suggestedBy: { select: { displayName: true } } },
      },
      orderSummaries: {
        orderBy: { createdAt: "desc" },
        take: 1,
        include: {
          items: {
            include: {
              user: {
                select: { id: true, displayName: true, avatarColor: true },
              },
            },
          },
          createdBy: { select: { displayName: true } },
        },
      },
    },
  });

  if (!circle) {
    notFound();
  }

  const isOwner = circle.ownerId === user.id;

  const orgMembers = isOwner && circle.organizationId
    ? await db.user.findMany({
        where: {
          memberships: {
            some: { organizationId: circle.organizationId, status: "ACTIVE" },
          },
          circleMemberships: { none: { circleId: circle.id } },
        },
        select: {
          id: true,
          displayName: true,
          avatarColor: true,
          avatarUrl: true,
        },
        orderBy: { displayName: "asc" },
      })
    : [];

  const pendingRequests = isOwner
    ? await db.circleMembership.findMany({
        where: { circleId: circle.id, status: "REQUESTED" },
        include: {
          user: { select: { id: true, displayName: true, avatarColor: true, avatarUrl: true } },
        },
        orderBy: { joinedAt: "asc" },
      })
    : [];

  const messages = [...circle.messages].reverse();
  const memberIds = circle.memberships.map((membership) => membership.userId);

  const availability =
    memberIds.length > 0
      ? await db.availability.findMany({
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
                  ...(circle.organizationId
                    ? [
                        {
                          audience: "ORGANIZATION" as const,
                          user: {
                            memberships: {
                              some: {
                                organizationId: circle.organizationId,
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
      : [];

  const availabilityByUser = new Map<string, (typeof availability)[number]>();
  for (const item of availability) {
    if (!availabilityByUser.has(item.userId)) {
      availabilityByUser.set(item.userId, item);
    }
  }

  const latestSummary = circle.orderSummaries[0] ?? null;
  const summaryTotal = latestSummary
    ? latestSummary.estimatedTotalCents ??
      latestSummary.items.reduce(
        (total, item) =>
          total + (item.unitPriceCents ?? 0) * item.quantity,
        0,
      )
    : null;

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
            {messages.length === 0 ? (
              <p className="py-10 text-center text-sm text-on-surface-variant">
                No messages yet. Say hello to the circle.
              </p>
            ) : (
              messages.map((message) => {
                const mine = message.senderId === user.id;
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

          <MessageComposer circleId={circle.id} />
        </Card>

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
          <Card padding="lg" className="order-2 space-y-3">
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

          {circle.polls.map((poll) => {
            const totalVotes = poll.options.reduce(
              (total, option) => total + option.votes.length,
              0,
            );
            const myVote = poll.options.find((option) =>
              option.votes.some((vote) => vote.userId === user.id),
            );
            const isOpen = poll.status === "OPEN";

            return (
              <Card
                key={poll.id}
                id={`poll-${poll.id}`}
                padding="lg"
                className="order-3 space-y-4 scroll-mt-24"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="label-overline text-primary">Food poll</p>
                    <h2 className="mt-1 font-display text-base font-semibold text-on-surface">
                      {poll.question}
                    </h2>
                    <p className="text-xs text-on-surface-variant">
                      By {poll.createdBy.displayName} · {totalVotes} votes
                    </p>
                  </div>
                  <Badge variant={isOpen ? "secondary" : "neutral"} size="md">
                    {isOpen ? "Open" : poll.status.toLowerCase()}
                  </Badge>
                </div>

                <ul className="space-y-2">
                  {poll.options.map((option) => {
                    const count = option.votes.length;
                    const percentage =
                      totalVotes > 0 ? (count / totalVotes) * 100 : 0;
                    const selected = myVote?.id === option.id;
                    const voters = option.votes
                      .map((vote) => vote.user.displayName.split(" ")[0])
                      .join(", ");

                    return (
                      <li key={option.id}>
                        <form action={votePollAction}>
                          <input
                            type="hidden"
                            name="circleId"
                            value={circle.id}
                          />
                          <input type="hidden" name="pollId" value={poll.id} />
                          <input
                            type="hidden"
                            name="optionId"
                            value={option.id}
                          />
                          <button
                            type="submit"
                            disabled={!isOpen}
                            className={cn(
                              "relative w-full overflow-hidden rounded-xl border px-3 py-2.5 text-left transition-colors",
                              selected
                                ? "border-primary bg-primary-container/10"
                                : "border-outline-variant hover:bg-surface-container-low",
                              !isOpen && "cursor-default",
                            )}
                          >
                            <span
                              aria-hidden="true"
                              className="absolute inset-y-0 left-0 bg-primary/10"
                              style={{ width: `${percentage}%` }}
                            />
                            <span className="relative flex items-center justify-between gap-3">
                              <span className="flex min-w-0 items-center gap-2">
                                {selected ? (
                                  <Check
                                    className="size-4 shrink-0 text-primary"
                                    aria-hidden="true"
                                  />
                                ) : (
                                  <span className="size-4 shrink-0 rounded-[2px] border border-outline" />
                                )}
                                <span className="min-w-0">
                                  <span className="block truncate text-sm font-medium text-on-surface">
                                    {option.label}
                                  </span>
                                  {voters ? (
                                    <span className="block truncate text-[11px] text-on-surface-variant">
                                      {voters}
                                    </span>
                                  ) : null}
                                </span>
                              </span>
                              <span className="text-xs font-semibold text-on-surface-variant">
                                {count} · {Math.round(percentage)}%
                              </span>
                            </span>
                          </button>
                        </form>
                      </li>
                    );
                  })}
                </ul>

                <p className="text-[11px] text-on-surface-variant">
                  {isOpen
                    ? "Tap an option to vote. Choosing another option changes your vote."
                    : "Voting is closed. Results reflect persisted votes."}
                </p>
              </Card>
            );
          })}

          {latestSummary ? (
            <Card padding="lg" className="order-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ShoppingBag className="size-4 text-primary" aria-hidden="true" />
                  <h2 className="font-display text-base font-semibold text-on-surface">
                    Group order summary
                  </h2>
                </div>
                <Badge
                  variant={latestSummary.status === "CONFIRMED" ? "success" : "neutral"}
                  size="md"
                >
                  {latestSummary.status === "CONFIRMED" ? "Confirmed by group" : "Draft"}
                </Badge>
              </div>

              <ul className="space-y-2">
                {latestSummary.items.map((item) => (
                  <li
                    key={item.id}
                    className="flex items-center justify-between gap-2"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <Avatar
                        name={item.user.displayName}
                        color={item.user.avatarColor}
                        size="xs"
                      />
                      <span className="truncate text-sm text-on-surface">
                        {item.user.displayName.split(" ")[0]} · {item.label}
                      </span>
                    </div>
                    <span className="text-xs font-semibold text-on-surface-variant">
                      ×{item.quantity}
                    </span>
                  </li>
                ))}
              </ul>

              {summaryTotal ? (
                <div className="flex items-center justify-between border-t border-outline-variant pt-3 text-sm">
                  <span className="text-on-surface-variant">Estimated total</span>
                  <span className="font-display text-lg font-semibold text-on-surface">
                    {formatMoney(summaryTotal, latestSummary.currency)}
                  </span>
                </div>
              ) : null}

              <p className="flex items-start gap-1.5 rounded-lg bg-surface-container-low px-3 py-2 text-[11px] leading-4 text-on-surface-variant">
                <Sparkles className="mt-0.5 size-3 shrink-0" aria-hidden="true" />
                Coordination only. No payment has been collected and no
                restaurant order has been placed.
              </p>
            </Card>
          ) : null}
        </div>
      </div>
    </div>
  );
}
