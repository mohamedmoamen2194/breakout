import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Compass, Plus, Users } from "lucide-react";
import { requireUser } from "@/lib/auth/current-user";
import { db } from "@/lib/db";
import {
  createCircleAction,
  joinCircleAction,
  manageJoinRequestAction,
  respondToInvitationAction,
} from "@/lib/actions/circles";
import { PageHeader } from "@/components/ui/page-header";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Avatar, AvatarGroup } from "@/components/ui/avatar";
import { EmptyState } from "@/components/ui/empty-state";
import { SectionHeading } from "@/components/ui/section-heading";
import { Field, Input, Label } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger } from "@/components/ui/select";
import { formatRelativeTime, getCircleCardPreview } from "@/lib/utils";

export const metadata: Metadata = { title: "Circles" };

export default async function CirclesPage() {
  const user = await requireUser();
  const orgId = user.memberships[0]?.organizationId ?? "__none__";

  const [circles, discoverable, invitations, pendingRequests] = await Promise.all([
    db.circle.findMany({
      where: { memberships: { some: { userId: user.id, status: "ACTIVE" } } },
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
              },
            },
          },
        },
        messages: {
          orderBy: { createdAt: "desc" },
          take: 1,
          include: { sender: { select: { displayName: true } } },
        },
        polls: {
          orderBy: { createdAt: "desc" },
          take: 1,
          include: { createdBy: { select: { displayName: true } } },
        },
        orderSummaries: {
          orderBy: { updatedAt: "desc" },
          take: 1,
          select: {
            updatedAt: true,
            items: { select: { quantity: true } },
          },
        },
      },
      orderBy: { updatedAt: "desc" },
    }),
    db.circle.findMany({
      where: {
        memberships: { none: { userId: user.id } },
        OR: [
          { visibility: "PUBLIC" },
          { visibility: "ORGANIZATION", organizationId: orgId },
        ],
      },
      include: {
        memberships: {
          where: { status: "ACTIVE" },
          include: {
            user: {
              select: {
                displayName: true,
                avatarColor: true,
                avatarUrl: true,
              },
            },
          },
        },
        messages: { orderBy: { createdAt: "desc" }, take: 1 },
      },
      orderBy: { createdAt: "desc" },
      take: 6,
    }),
    db.circleMembership.findMany({
      where: { userId: user.id, status: "INVITED" },
      include: { circle: true },
    }),
    db.circleMembership.findMany({
      where: {
        status: "REQUESTED",
        circle: {
          memberships: {
            some: { userId: user.id, role: "OWNER", status: "ACTIVE" },
          },
        },
      },
      include: {
        circle: { include: { memberships: { where: { status: "ACTIVE", role: "OWNER" } } } },
        user: { select: { id: true, displayName: true, avatarColor: true, avatarUrl: true } },
      },
      orderBy: { joinedAt: "desc" },
    }),
  ]);

  const isOwnerOfAny = circles.some((c) =>
    c.memberships.some((m) => m.userId === user.id && m.role === "OWNER"),
  );

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Social coordination"
        title="Circles"
        description="Company circles for colleagues and communities across companies. Break together, talk food, keep it light."
        actions={
          <Button size="sm" variant="outline">
            <Plus className="mr-2 size-4" aria-hidden="true" />
            Create circle
          </Button>
        }
      />

      <Card padding="lg" className="space-y-4">
        <form action={createCircleAction} className="space-y-4">
            <Field>
              <Label htmlFor="circleName">Circle name</Label>
              <Input
                id="circleName"
                name="name"
                placeholder="Design Lunch Crew"
                required
              />
            </Field>
            <Field>
              <Label htmlFor="circleDescription">Description (optional)</Label>
              <Input
                id="circleDescription"
                name="description"
                placeholder="Daily lunch plans, food polls, and more"
              />
            </Field>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field>
                <Label htmlFor="circleType">Type</Label>
                <Select name="type" defaultValue="COMMUNITY" required>
                  <SelectTrigger />
                  <SelectContent>
                    <SelectItem value="COMPANY">Company</SelectItem>
                    <SelectItem value="COMMUNITY">Community</SelectItem>
                  </SelectContent>
                </Select>
              </Field>
              <Field>
                <Label htmlFor="circleVisibility">Visibility</Label>
                <Select name="visibility" defaultValue="PRIVATE" required>
                  <SelectTrigger />
                  <SelectContent>
                    <SelectItem value="PRIVATE">Private (invite only)</SelectItem>
                    {orgId !== "__none__" && (
                      <SelectItem value="ORGANIZATION">Organization only</SelectItem>
                    )}
                    <SelectItem value="PUBLIC">Public (discoverable)</SelectItem>
                  </SelectContent>
                </Select>
              </Field>
            </div>
            <Button type="submit">Create circle</Button>
          </form>
        </Card>

      {invitations.length > 0 ? (
        <section className="space-y-3" aria-label="Invitations">
          <SectionHeading title="Invitations" />
          <ul className="space-y-2">
            {invitations.map((invitation) => (
              <li key={invitation.id}>
                <Card
                  padding="md"
                  className="flex flex-col gap-3 border-primary/30 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex items-center gap-3">
                    <span
                      className="flex size-11 items-center justify-center rounded-xl font-display font-bold text-white"
                      style={{ backgroundColor: invitation.circle.avatarColor }}
                      aria-hidden="true"
                    >
                      {invitation.circle.name.slice(0, 1)}
                    </span>
                    <div>
                      <p className="text-sm font-semibold text-on-surface">
                        {invitation.circle.name}
                      </p>
                      <p className="text-xs text-on-surface-variant">
                        You have been invited to join this circle.
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <form action={respondToInvitationAction}>
                      <input
                        type="hidden"
                        name="membershipId"
                        value={invitation.id}
                      />
                      <input type="hidden" name="accept" value="true" />
                      <Button type="submit" size="sm" variant="soft">
                        Accept
                      </Button>
                    </form>
                    <form action={respondToInvitationAction}>
                      <input
                        type="hidden"
                        name="membershipId"
                        value={invitation.id}
                      />
                      <input type="hidden" name="accept" value="false" />
                      <Button type="submit" size="sm" variant="outline">
                        Reject
                      </Button>
                    </form>
                  </div>
                </Card>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {pendingRequests.length > 0 && isOwnerOfAny ? (
        <section className="space-y-3" aria-label="Join requests">
          <SectionHeading title="Join requests" />
          <ul className="space-y-2">
            {pendingRequests.map((request) => (
              <li key={request.id}>
                <Card
                  padding="md"
                  className="flex flex-col gap-3 border-warning-container/20 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex items-center gap-3">
                    <span
                      className="flex size-11 items-center justify-center rounded-xl font-display font-bold text-white"
                      style={{ backgroundColor: request.circle.avatarColor }}
                      aria-hidden="true"
                    >
                      {request.circle.name.slice(0, 1)}
                    </span>
                    <div>
                      <p className="text-sm font-semibold text-on-surface">
                        {request.user.displayName}
                      </p>
                      <p className="text-xs text-on-surface-variant">
                        Wants to join {request.circle.name}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <form action={manageJoinRequestAction}>
                      <input
                        type="hidden"
                        name="membershipId"
                        value={request.id}
                      />
                      <input type="hidden" name="accept" value="true" />
                      <Button type="submit" size="sm" variant="soft">
                        Accept
                      </Button>
                    </form>
                    <form action={manageJoinRequestAction}>
                      <input
                        type="hidden"
                        name="membershipId"
                        value={request.id}
                      />
                      <input type="hidden" name="accept" value="false" />
                      <Button type="submit" size="sm" variant="outline">
                        Reject
                      </Button>
                    </form>
                  </div>
                </Card>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="space-y-3" aria-label="Your circles">
        <SectionHeading
          title="Your circles"
          action={
            <Badge variant="neutral" size="md">
              {circles.length} joined
            </Badge>
          }
        />

        {circles.length === 0 ? (
          <EmptyState
            icon={<Users />}
            title="You are not in a circle yet"
            description="Create a circle below, join a community, or ask a teammate for an invitation. Circles make shared breaks and lunch plans easy."
          />
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2">
            {circles.map((circle) => {
              const preview = getCircleCardPreview(circle);
              return (
                <li key={circle.id} className="min-w-0">
                  <Link
                    href={`/circles/${circle.id}`}
                    className="group flex h-full min-w-0 flex-col gap-4 rounded-lg border border-outline-variant bg-surface-container-lowest p-5 shadow-soft transition-all hover:-translate-y-0.5 hover:shadow-lift"
                  >
                    <div className="flex min-w-0 items-start gap-3">
                      <span
                        className="flex size-12 shrink-0 items-center justify-center rounded-md font-display text-lg font-bold text-white"
                        style={{ backgroundColor: circle.avatarColor }}
                        aria-hidden="true"
                      >
                        {circle.name.slice(0, 1)}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-display text-base font-semibold text-on-surface">
                          {circle.name}
                        </p>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5">
                          <Badge variant="outline" size="sm">
                            {circle.type === "COMPANY" ? "Company" : "Community"}
                          </Badge>
                          <Badge variant="neutral" size="sm">
                            {circle.memberships.length}{" "}
                            {circle.memberships.length === 1 ? "member" : "members"}
                          </Badge>
                        </div>
                      </div>
                      <ArrowRight
                        className="size-4 text-on-surface-variant transition-transform group-hover:translate-x-0.5"
                        aria-hidden="true"
                      />
                    </div>

                    <p className="line-clamp-2 text-sm leading-6 text-on-surface-variant">
                      {circle.description ?? "A circle for shared breaks."}
                    </p>

                    <div className="mt-auto flex min-w-0 items-center justify-between gap-3 border-t border-outline-variant/60 pt-3">
                      <AvatarGroup
                        names={circle.memberships.map((membership) => ({
                          name: membership.user.displayName,
                          color: membership.user.avatarColor,
                          src: membership.user.avatarUrl,
                        }))}
                        max={4}
                        size="xs"
                        className="shrink-0"
                      />
                      <p className="min-w-0 flex-1 truncate text-right text-xs text-on-surface-variant">
                        {preview ?? "No messages yet"}
                      </p>
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="space-y-3" aria-label="Discover circles">
        <SectionHeading
          title="Discover"
          action={
            <span className="flex items-center gap-1 text-xs text-on-surface-variant">
              <Compass className="size-3.5" aria-hidden="true" />
              Public & org-visible
            </span>
          }
        />

        {discoverable.length === 0 ? (
          <EmptyState
            icon={<Compass />}
            title="No new circles to discover"
            description="Public communities and company-visibility circles you have not joined will appear here."
          />
        ) : (
          <ul className="grid gap-3">
            {discoverable.map((circle) => (
              <li key={circle.id}>
                <Card
                  padding="md"
                  className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex items-center gap-3">
                    <span
                      className="flex size-11 shrink-0 items-center justify-center rounded-xl font-display font-bold text-white"
                      style={{ backgroundColor: circle.avatarColor }}
                      aria-hidden="true"
                    >
                      {circle.name.slice(0, 1)}
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="truncate text-sm font-semibold text-on-surface">
                          {circle.name}
                        </p>
                        <Badge variant="outline" size="sm">
                          {circle.type === "COMPANY" ? "Company" : "Community"}
                        </Badge>
                      </div>
                      <p className="truncate text-xs text-on-surface-variant">
                        {circle.description ?? "A circle for shared breaks."}
                      </p>
                      <p className="mt-0.5 text-[11px] text-on-surface-variant">
                        {circle.messages[0]
                          ? `Active ${formatRelativeTime(circle.messages[0].createdAt)}`
                          : "New circle"}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <Avatar
                      name={circle.memberships[0]?.user.displayName ?? circle.name}
                      color={
                        circle.memberships[0]?.user.avatarColor ?? circle.avatarColor
                      }
                      src={circle.memberships[0]?.user.avatarUrl}
                      size="xs"
                    />
                    <form action={joinCircleAction}>
                      <input type="hidden" name="circleId" value={circle.id} />
                      <Button type="submit" size="sm">
                        {circle.visibility === "PUBLIC"
                          ? "Join circle"
                          : "Request to join"}
                      </Button>
                    </form>
                  </div>
                </Card>
              </li>
            ))}
          </ul>
        )}
      </section>

      <Card variant="filled" padding="lg" className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="font-display text-base font-semibold text-on-surface">
            Your availability, your choice
          </p>
          <p className="text-sm leading-6 text-on-surface-variant">
            Availability is opt-in and only shown to the audience you pick.
          </p>
        </div>
        <Link
          href="/profile"
          className={buttonVariants({ variant: "outline", size: "sm" })}
        >
          Privacy settings
        </Link>
      </Card>
    </div>
  );
}
