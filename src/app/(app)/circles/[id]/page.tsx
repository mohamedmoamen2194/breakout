import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  Mail,
  Utensils,
  Users,
} from "lucide-react";
import { requireUser } from "@/lib/auth/current-user";
import { db } from "@/lib/db";
import {
  inviteCircleMembersAction,
  manageJoinRequestAction,
} from "@/lib/actions/circles";
import { PageHeader } from "@/components/ui/page-header";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Avatar, AvatarGroup } from "@/components/ui/avatar";
import { SectionHeading } from "@/components/ui/section-heading";
import { CircleChat } from "@/components/circles/circle-chat";
import { OrderCard } from "@/components/circles/order-card";
import type { ChatEntry } from "@/lib/chat-types";
import { formatMoney } from "@/lib/utils";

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

  const initialEntries: ChatEntry[] = timeline.map((entry) =>
    entry.kind === "poll"
      ? {
          kind: "poll",
          id: entry.id,
          createdAt: entry.poll.createdAt.toISOString(),
          poll: {
            id: entry.poll.id,
            question: entry.poll.question,
            status: entry.poll.status,
            createdAt: entry.poll.createdAt.toISOString(),
            createdBy: entry.poll.createdBy,
            options: entry.poll.options.map((option) => ({
              id: option.id,
              label: option.label,
              votes: option.votes.map((vote) => ({
                userId: vote.userId,
                user: {
                  id: vote.user.id,
                  displayName: vote.user.displayName,
                  avatarColor: vote.user.avatarColor,
                  avatarUrl: null,
                },
              })),
            })),
          },
        }
      : {
          kind: "message",
          id: entry.id,
          createdAt: entry.message.createdAt.toISOString(),
          message: {
            id: entry.message.id,
            senderId: entry.message.senderId,
            type: entry.message.type,
            body: entry.message.body,
            createdAt: entry.message.createdAt.toISOString(),
            sender: entry.message.sender,
            reactions: entry.message.reactions.map((reaction) => ({
              reaction: reaction.reaction,
            })),
          },
        },
  );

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
        <CircleChat
          circleId={circle.id}
          me={{
            id: user.id,
            displayName: user.displayName,
            avatarColor: user.avatarColor,
            avatarUrl: user.avatarUrl,
          }}
          timeZone={timeZone}
          initialEntries={initialEntries}
          className="order-1"
        />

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
