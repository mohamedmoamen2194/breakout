import { requireUser } from "@/lib/auth/current-user";
import { db } from "@/lib/db";
import { getActiveSession, getEffectiveBreakConfig } from "@/lib/break-service";
import { Sidebar } from "@/components/app-shell/sidebar";
import { BottomNav } from "@/components/app-shell/bottom-nav";
import { MobileHeader } from "@/components/app-shell/mobile-header";
import { ActiveBreakBanner } from "@/components/break/active-break-banner";
import { LiveSync } from "@/components/app-shell/live-sync";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireUser();
  const [activeSession, config, unreadCount] = await Promise.all([
    getActiveSession(user.id),
    getEffectiveBreakConfig(user.id),
    db.notification.count({
      where: { recipientId: user.id, readAt: null },
    }),
  ]);

  const orgName = user.memberships[0]?.organization.name ?? null;
  const serverNow = new Date().toISOString();

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-[1600px]">
      <LiveSync />
      <Sidebar
        user={{
          id: user.id,
          displayName: user.displayName,
          email: user.email,
          avatarUrl: user.avatarUrl,
          avatarColor: user.avatarColor,
        }}
        orgName={orgName}
        unreadCount={unreadCount}
      />

        <div className="flex min-h-dvh min-w-0 flex-1 flex-col lg:pl-[268px]">
        <MobileHeader
          user={{
            displayName: user.displayName,
            avatarUrl: user.avatarUrl,
            avatarColor: user.avatarColor,
          }}
          unreadCount={unreadCount}
        />

        <main
          className={
            activeSession
              ? "mx-auto w-full max-w-6xl flex-1 px-4 pb-40 pt-4 sm:px-6 lg:px-10 lg:pb-10 lg:pt-8"
              : "mx-auto w-full max-w-6xl flex-1 px-4 pb-28 pt-4 sm:px-6 lg:px-10 lg:pb-10 lg:pt-8"
          }
        >
          <ActiveBreakBanner
            session={
              activeSession
                ? {
                    id: activeSession.id,
                    startedAt: activeSession.startedAt.toISOString(),
                    plannedDurationMinutes:
                      activeSession.plannedDurationMinutes,
                  }
                : null
            }
            warningThresholdMinutes={config.warningThresholdMinutes}
            serverNow={serverNow}
          />
          {children}
        </main>

        <BottomNav unreadCount={unreadCount} />
      </div>
    </div>
  );
}
