import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  ChevronDown,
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
import {
  EditableCircleName,
  KickMemberButton,
  LeaveCircleButton,
} from "@/components/circles/circle-management";
import { OrderPanel } from "@/components/circles/order-panel";
import { CircleMenuCard } from "@/components/menus/circle-menu-card";
import type { ChatEntry } from "@/lib/chat-types";
import type { MenuView } from "@/lib/menu-types";
import {
  getOrderGraceEndsAt,
  getOrderPhase,
} from "@/lib/order-lifecycle";
import { formatMoney } from "@/lib/utils";

export const metadata: Metadata = { title: "Circle" };

type MenuRecord = {
  id: string;
  name: string;
  restaurantName: string | null;
  currency: string;
  updatedAt: Date;
  createdBy: { id: string; displayName: string };
  sections: Array<{
    id: string;
    title: string;
    sortOrder: number;
    items: Array<{
      id: string;
      name: string;
      description: string | null;
      priceCents: number | null;
      sortOrder: number;
    }>;
  }>;
};

function toMenuView(menu: MenuRecord): MenuView {
  return {
    id: menu.id,
    name: menu.name,
    restaurantName: menu.restaurantName,
    currency: menu.currency,
    updatedAt: menu.updatedAt.toISOString(),
    createdBy: menu.createdBy,
    sections: menu.sections.map((section) => ({
      id: section.id,
      title: section.title,
      sortOrder: section.sortOrder,
      items: section.items.map((item) => ({
        id: item.id,
        name: item.name,
        description: item.description,
        priceCents: item.priceCents,
        sortOrder: item.sortOrder,
      })),
    })),
  };
}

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
    orderHistoryRaw,
    menusRaw,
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
      where: { circleId: circleBase.id },
      orderBy: { createdAt: "desc" },
      take: 1,
      include: {
        menu: {
          include: {
            createdBy: { select: { id: true, displayName: true } },
            sections: {
              orderBy: { sortOrder: "asc" },
              include: {
                items: { orderBy: { sortOrder: "asc" } },
              },
            },
          },
        },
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
    db.groupOrderSummary.findMany({
      where: { circleId: circleBase.id, status: "CONFIRMED" },
      orderBy: { createdAt: "desc" },
      take: 30,
      include: {
        menu: {
          select: { name: true, restaurantName: true },
        },
        createdBy: { select: { displayName: true } },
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
      },
    }),
    db.menu.findMany({
      orderBy: { updatedAt: "desc" },
      take: 100,
      include: {
        createdBy: { select: { id: true, displayName: true } },
        sections: {
          orderBy: { sortOrder: "asc" },
          include: {
            items: { orderBy: { sortOrder: "asc" } },
          },
        },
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

  const order = circle.orderSummaries[0] ?? null;
  const orderPhase = order
    ? getOrderPhase(order.status, order.completedAt)
    : "draft";
  const orderGraceEndsAt = order
    ? getOrderGraceEndsAt(order.completedAt)
    : null;
  const orderContributions = (order?.items ?? []).map((item) => ({
    id: item.id,
    userId: item.userId,
    label: item.label,
    quantity: item.quantity,
    unitPriceCents: item.unitPriceCents,
    addedBy: item.user,
  }));
  const historyOrders = orderHistoryRaw
    .filter(
      (historyOrder) =>
        getOrderPhase(historyOrder.status, historyOrder.completedAt) ===
        "done",
    )
    .slice(0, 20)
    .map((historyOrder) => ({
      id: historyOrder.id,
      currency: historyOrder.currency,
      deliveryFeeCents: historyOrder.deliveryFeeCents,
      completedAt: historyOrder.completedAt?.toISOString() ?? null,
      createdAt: historyOrder.createdAt.toISOString(),
      menuName: historyOrder.menu?.name ?? null,
      restaurantName: historyOrder.menu?.restaurantName ?? null,
      createdBy: historyOrder.createdBy.displayName,
      items: historyOrder.items.map((item) => ({
        id: item.id,
        userId: item.userId,
        label: item.label,
        quantity: item.quantity,
        unitPriceCents: item.unitPriceCents,
        addedBy: item.user,
      })),
    }));
  let menus = menusRaw.map(toMenuView);
  const selectedMenu = order?.menu ? toMenuView(order.menu) : null;
  if (selectedMenu && !menus.some((menu) => menu.id === selectedMenu.id)) {
    menus = [selectedMenu, ...menus];
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={circle.type === "COMPANY" ? "Company circle" : "Community"}
        title={
          isOwner ? (
            <EditableCircleName circleId={circle.id} name={circle.name} />
          ) : (
            circle.name
          )
        }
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
        <Card padding="none">
          <details className="group">
            <summary className="flex cursor-pointer list-none items-center gap-3 p-5 [&::-webkit-details-marker]:hidden">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-surface-container-high text-primary">
                <Mail className="size-4" aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-display text-base font-semibold text-on-surface">
                  Invite members
                </p>
                <p className="text-xs text-on-surface-variant">
                  Select people from your organization to invite to this circle.
                </p>
              </div>
              <Badge variant="neutral" size="md">
                {orgMembers.length}
              </Badge>
              <ChevronDown
                className="size-4 shrink-0 text-on-surface-variant transition-transform group-open:rotate-180"
                aria-hidden="true"
              />
            </summary>
            <form
              action={inviteCircleMembersAction}
              className="space-y-3 border-t border-outline-variant p-5"
            >
              <input type="hidden" name="circleId" value={circle.id} />
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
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
          </details>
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
        <div className="contents lg:col-start-1 lg:flex lg:flex-col lg:gap-5">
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

          <Card padding="lg" className="order-4 space-y-3">
            <SectionHeading
              title="Members"
              action={
                <span className="text-xs text-on-surface-variant">
                  Availability is opt-in
                </span>
              }
            />
            <ul className="grid grid-cols-2 gap-3 sm:flex sm:flex-wrap">
              {circle.memberships.map((membership) => {
                const shared = availabilityByUser.get(membership.userId);
                return (
                  <li
                    key={membership.id}
                    className="flex min-w-0 flex-col gap-2 rounded-lg border border-outline-variant/60 px-3 py-2 sm:flex-row sm:flex-1 sm:items-center sm:gap-3 sm:basis-[220px]"
                  >
                    <div className="flex min-w-0 items-center gap-2 sm:gap-3">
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
                    </div>
                    <div className="flex items-center justify-between gap-2 sm:ml-auto">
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
                      {isOwner && membership.userId !== user.id ? (
                        <KickMemberButton
                          membershipId={membership.id}
                          memberName={membership.user.displayName}
                          circleName={circle.name}
                        />
                      ) : null}
                    </div>
                  </li>
                );
              })}
            </ul>
            <div className="flex flex-wrap items-center gap-3 border-t border-outline-variant/60 pt-3">
              {isOwner ? (
                <p className="min-w-0 flex-1 text-xs leading-5 text-on-surface-variant">
                  {circle.memberships.length > 1
                    ? "If you leave, ownership passes to the earliest-joined remaining member."
                    : "You are the only member. Leaving will delete this circle."}
                </p>
              ) : null}
              <div className="ml-auto">
                <LeaveCircleButton
                  circleId={circle.id}
                  circleName={circle.name}
                  isOwner={isOwner}
                  memberCount={circle.memberships.length}
                />
              </div>
            </div>
          </Card>

          {circle.foodSuggestions.length > 0 ? (
            <Card padding="lg" className="order-5 space-y-3">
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

        <div className="contents lg:relative lg:col-start-2 lg:row-start-1 lg:block lg:self-stretch">
          <div className="contents lg:absolute lg:inset-0 lg:flex lg:min-h-0 lg:flex-col lg:gap-5">
            <OrderPanel
              circleId={circle.id}
              order={{
                id: order?.id ?? null,
                status: order?.status ?? "DRAFT",
                phase: orderPhase,
                graceEndsAt: orderGraceEndsAt,
                deliveryFeeCents: order?.deliveryFeeCents ?? null,
                currency: order?.currency ?? "USD",
                contributions: orderContributions,
              }}
              historyOrders={historyOrders}
              currentUser={{
                id: user.id,
                displayName: user.displayName,
                avatarColor: user.avatarColor,
                avatarUrl: user.avatarUrl,
              }}
              className="order-2 min-h-0"
            />
            <CircleMenuCard
              circleId={circle.id}
              currentUserId={user.id}
              orderPhase={orderPhase}
              selectedMenu={selectedMenu}
              menus={menus}
              defaultCurrency={order?.currency ?? "USD"}
              className="order-3"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
