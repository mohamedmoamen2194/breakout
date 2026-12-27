import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, History } from "lucide-react";
import { requireUser } from "@/lib/auth/current-user";
import { db } from "@/lib/db";
import {
  dayKeyToZonedDate,
  getShiftScheduleForUser,
  resolveShiftDayKey,
} from "@/lib/shift-day";
import {
  formatClock,
  formatDayLabel,
  formatMinutes,
  formatTimeRange,
} from "@/lib/utils";
import { PageHeader } from "@/components/ui/page-header";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";

export const metadata: Metadata = { title: "Break history" };

export default async function BreakHistoryPage() {
  const user = await requireUser();
  const timeZone = user.timezone;

  const [sessions, shiftSchedule] = await Promise.all([
    db.breakSession.findMany({
      where: { userId: user.id, status: "COMPLETED" },
      orderBy: { startedAt: "desc" },
      take: 60,
    }),
    getShiftScheduleForUser(user.id, user.personalSettings),
  ]);

  const totalMinutes = sessions.reduce(
    (total, session) => total + (session.actualDurationMinutes ?? 0),
    0,
  );

  const groups = new Map<string, typeof sessions>();
  for (const session of sessions) {
    const key = resolveShiftDayKey(
      session.startedAt,
      timeZone,
      shiftSchedule,
    );
    const list = groups.get(key) ?? [];
    list.push(session);
    groups.set(key, list);
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Your records"
        title="Break history"
        description="Every completed break, with actual times and durations recorded by the server."
        actions={
          <Link
            href="/breaks"
            className={buttonVariants({ variant: "ghost", size: "sm" })}
          >
            <ArrowLeft aria-hidden="true" />
            Back to breaks
          </Link>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2">
        <Card padding="md">
          <p className="label-overline text-on-surface-variant">
            Sessions shown
          </p>
          <p className="font-display text-3xl font-bold text-on-surface">
            {sessions.length}
          </p>
        </Card>
        <Card padding="md">
          <p className="label-overline text-on-surface-variant">
            Total recorded time
          </p>
          <p className="font-display text-3xl font-bold text-on-surface">
            {formatMinutes(totalMinutes)}
          </p>
        </Card>
      </div>

      {sessions.length === 0 ? (
        <EmptyState
          icon={<History />}
          title="No break history yet"
          description="Completed breaks will appear here with their server-recorded start and end times."
          action={
            <Link
              href="/breaks"
              className={buttonVariants({ variant: "primary", size: "sm" })}
            >
              Go to breaks
            </Link>
          }
        />
      ) : (
        <div className="space-y-6">
          {Array.from(groups.entries()).map(([dayKey, daySessions]) => {
            const dayTotal = daySessions.reduce(
              (total, session) => total + (session.actualDurationMinutes ?? 0),
              0,
            );

            return (
              <section key={dayKey} className="space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="font-display text-base font-semibold text-on-surface">
                    {formatDayLabel(
                      dayKeyToZonedDate(dayKey, timeZone),
                      timeZone,
                    )}
                  </h2>
                  <Badge variant="neutral" size="md">
                    {formatMinutes(dayTotal)}
                  </Badge>
                </div>

                <ul className="space-y-2">
                  {daySessions.map((session) => {
                    const exceededPlan =
                      session.plannedDurationMinutes != null &&
                      (session.actualDurationMinutes ?? 0) >
                        session.plannedDurationMinutes;

                    return (
                      <li key={session.id}>
                        <Card
                          padding="md"
                          className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div className="flex items-center gap-3">
                            <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-surface-container-high font-mono text-xs font-semibold text-on-surface">
                              {formatMinutes(session.actualDurationMinutes ?? 0)}
                            </span>
                            <div>
                              <p className="text-sm font-semibold text-on-surface">
                                {formatClock(session.startedAt, timeZone)} –{" "}
                                {session.endedAt
                                  ? formatClock(session.endedAt, timeZone)
                                  : "—"}
                              </p>
                              <p className="text-xs text-on-surface-variant">
                                {session.plannedDurationMinutes
                                  ? `Planned ${formatMinutes(session.plannedDurationMinutes)} · actual ${formatMinutes(session.actualDurationMinutes ?? 0)}`
                                  : "Unscheduled break"}
                              </p>
                            </div>
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            <Badge variant="success" size="md">
                              Completed
                            </Badge>
                            {session.plannedDurationMinutes ? (
                              <Badge
                                variant={exceededPlan ? "warning" : "outline"}
                                size="md"
                              >
                                {exceededPlan ? "Over plan" : "Within plan"}
                              </Badge>
                            ) : null}
                            <span className="text-xs text-on-surface-variant">
                              {formatTimeRange(
                                session.startedAt,
                                session.actualDurationMinutes ??
                                  session.plannedDurationMinutes ??
                                  0,
                                timeZone,
                              )}
                            </span>
                          </div>
                        </Card>
                      </li>
                    );
                  })}
                </ul>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
