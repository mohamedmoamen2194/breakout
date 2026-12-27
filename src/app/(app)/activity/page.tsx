import type { Metadata } from "next";
import Link from "next/link";
import {
  Bell,
  CheckCheck,
  MessageSquare,
  Timer,
  Users,
} from "lucide-react";
import { requireUser } from "@/lib/auth/current-user";
import { db } from "@/lib/db";
import {
  markAllNotificationsReadAction,
  openNotificationAction,
} from "@/lib/actions/notifications";
import { PageHeader } from "@/components/ui/page-header";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { SectionHeading } from "@/components/ui/section-heading";
import {
  cn,
  formatDayLabel,
  formatMinutes,
  formatRelativeTime,
} from "@/lib/utils";

export const metadata: Metadata = { title: "Activity" };

function notificationIcon(type: string) {
  if (
    type.startsWith("BREAK") ||
    type === "ALLOWANCE_EXCEEDED" ||
    type === "GROUP_BREAK"
  ) {
    return <Timer className="size-4" aria-hidden="true" />;
  }
  if (type === "CIRCLE_MESSAGE") {
    return <MessageSquare className="size-4" aria-hidden="true" />;
  }
  if (type.includes("INVITATION") || type.includes("REQUEST")) {
    return <Users className="size-4" aria-hidden="true" />;
  }
  return <Bell className="size-4" aria-hidden="true" />;
}

export default async function ActivityPage() {
  const user = await requireUser();

  const [notifications, unreadCount, sessions, messages] = await Promise.all([
    db.notification.findMany({
      where: { recipientId: user.id },
      orderBy: { createdAt: "desc" },
      take: 60,
    }),
    db.notification.count({ where: { recipientId: user.id, readAt: null } }),
    db.breakSession.findMany({
      where: { userId: user.id, status: "COMPLETED" },
      orderBy: { startedAt: "desc" },
      take: 5,
    }),
    db.message.findMany({
      where: { senderId: user.id },
      orderBy: { createdAt: "desc" },
      take: 5,
      include: { circle: { select: { id: true, name: true } } },
    }),
  ]);

  const selfActivity = [
    ...sessions.map((session) => ({
      id: `session-${session.id}`,
      at: session.startedAt,
      title: `Break recorded · ${formatMinutes(session.actualDurationMinutes ?? 0)}`,
      href: "/breaks/history",
      kind: "break" as const,
    })),
    ...messages.map((message) => ({
      id: `message-${message.id}`,
      at: message.createdAt,
      title: `You messaged ${message.circle.name}`,
      href: `/circles/${message.circle.id}`,
      kind: "message" as const,
    })),
  ]
    .sort((a, b) => b.at.getTime() - a.at.getTime())
    .slice(0, 6);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={unreadCount > 0 ? `${unreadCount} unread` : "All caught up"}
        title="Activity"
        description="Break reminders, circle conversations, invitations, and poll updates in one place."
        actions={
          unreadCount > 0 ? (
            <form action={markAllNotificationsReadAction}>
              <Button type="submit" variant="outline" size="sm">
                <CheckCheck aria-hidden="true" />
                Mark all read
              </Button>
            </form>
          ) : null
        }
      />

      <div className="grid gap-5 lg:grid-cols-[1.4fr_1fr]">
        <section className="space-y-3" aria-label="Notifications">
          <SectionHeading
            title="Notifications"
            action={
              <Badge variant={unreadCount > 0 ? "primary" : "neutral"} size="md">
                {unreadCount > 0 ? `${unreadCount} new` : "No unread"}
              </Badge>
            }
          />

          {notifications.length === 0 ? (
            <EmptyState
              icon={<Bell />}
              title="Nothing here yet"
              description="When something happens in your circles or with your breaks, it will appear here."
            />
          ) : (
            <ul className="space-y-2">
              {notifications.map((notification) => {
                const content = (
                  <div className="flex items-start gap-3">
                    <span
                      className={cn(
                        "mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-[3px]",
                        notification.readAt
                          ? "bg-surface-container-high text-on-surface-variant"
                          : "bg-primary-container/15 text-primary",
                      )}
                    >
                      {notificationIcon(notification.type)}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <p
                          className={cn(
                            "text-sm text-on-surface",
                            notification.readAt ? "font-medium" : "font-semibold",
                          )}
                        >
                          {notification.title}
                        </p>
                        {!notification.readAt ? (
                          <span
                            className="mt-1.5 size-2 shrink-0 bg-primary"
                            aria-label="Unread"
                          />
                        ) : null}
                      </div>
                      {notification.body ? (
                        <p className="mt-0.5 line-clamp-2 text-xs leading-5 text-on-surface-variant">
                          {notification.body}
                        </p>
                      ) : null}
                      <p className="mt-1 text-[11px] text-on-surface-variant">
                        {formatDayLabel(notification.createdAt, user.timezone)} ·{" "}
                        {formatRelativeTime(notification.createdAt)}
                      </p>
                    </div>
                  </div>
                );

                return (
                  <li key={notification.id}>
                    {notification.readAt ? (
                      <Link
                        href={notification.href ?? "/activity"}
                        className="block rounded-lg border border-outline-variant bg-surface-container-lowest px-4 py-3 transition-colors hover:bg-surface-container-low"
                      >
                        {content}
                      </Link>
                    ) : (
                      <form action={openNotificationAction}>
                        <input type="hidden" name="id" value={notification.id} />
                        <input
                          type="hidden"
                          name="href"
                          value={notification.href ?? "/activity"}
                        />
                        <button
                          type="submit"
                          className="block w-full rounded-lg border border-outline-variant bg-surface-container-lowest px-4 py-3 text-left transition-colors hover:bg-surface-container-low"
                        >
                          {content}
                        </button>
                      </form>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="space-y-3" aria-label="Your recent activity">
          <SectionHeading title="Your recent activity" />
          {selfActivity.length === 0 ? (
            <Card padding="lg">
              <p className="text-sm text-on-surface-variant">
                Your break records and messages will show up here.
              </p>
            </Card>
          ) : (
            <Card padding="lg">
              <ol className="relative space-y-4 border-l border-outline-variant pl-4">
                {selfActivity.map((item) => (
                  <li key={item.id} className="relative">
                    <span
                      className={cn(
                        "absolute -left-[22px] top-1 flex size-3 items-center justify-center rounded-[2px] ring-4 ring-surface-container-lowest",
                        item.kind === "break" ? "bg-primary" : "bg-secondary-container",
                      )}
                      aria-hidden="true"
                    />
                    <p className="text-sm font-medium text-on-surface">
                      {item.title}
                    </p>
                    <p className="text-xs text-on-surface-variant">
                      {formatRelativeTime(item.at)}
                    </p>
                    <Link
                      href={item.href}
                      className="mt-0.5 inline-block text-xs font-semibold text-primary hover:underline"
                    >
                      Open
                    </Link>
                  </li>
                ))}
              </ol>
            </Card>
          )}

          <Card variant="filled" padding="md">
            <p className="text-sm font-semibold text-on-surface">
              Notification preferences
            </p>
            <p className="mt-1 text-xs leading-5 text-on-surface-variant">
              Choose which categories reach your notification center.
            </p>
            <Link
              href="/profile"
              className="mt-2 inline-block text-xs font-semibold text-primary hover:underline"
            >
              Manage preferences
            </Link>
          </Card>
        </section>
      </div>
    </div>
  );
}
