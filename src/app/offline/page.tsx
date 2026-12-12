import { Logo } from "@/components/brand/logo";

export const metadata = { title: "Offline" };

export default function OfflinePage() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-7 px-6 text-center">
      <Logo height={34} />
      <div className="max-w-sm space-y-2">
        <h1 className="font-display text-2xl font-bold text-on-background">
          You are offline
        </h1>
        <p className="text-sm leading-6 text-on-surface-variant">
          BreakOut needs a connection to record break starts and ends. Your
          saved breaks will stay safe — reconnect to pick up where you left off.
        </p>
      </div>
    </main>
  );
}
