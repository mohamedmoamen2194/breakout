import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  CalendarClock,
  Check,
  Coffee,
  ShieldCheck,
  Timer,
  Users,
} from "lucide-react";
import { getSession } from "@/lib/auth/session";
import { Logo } from "@/components/brand/logo";
import { ThemeToggle } from "@/components/theme-toggle";
import { buttonVariants } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "BreakOut — Breaks, together.",
  description:
    "Plan flexible breaks, keep an honest timer, and make room for lunch with the people around you. Employee-first, never surveillance.",
};

const features = [
  {
    number: "01",
    icon: CalendarClock,
    title: "Plan the day you actually have",
    body: "Split your allowance into realistic slots, move them when a meeting lands, and see what is left before you commit. Your plan follows the policy that applies to you.",
  },
  {
    number: "02",
    icon: Timer,
    title: "Take the break. Keep the time.",
    body: "One clear start, one honest timer. It is anchored to the server, so closing the tab does not erase the minutes. Warnings arrive before the break runs long, not after.",
  },
  {
    number: "03",
    icon: Users,
    title: "Find the people, not a feed",
    body: "Share availability with your circles, vote on lunch, and coordinate a walk without another group chat. Social when you want it, quiet when you do not.",
  },
  {
    number: "04",
    icon: ShieldCheck,
    title: "Private by default",
    body: "No rankings, no activity scores, no manager dashboard of your every move. Availability is opt-in, time-boxed, and addressed to the audience you choose.",
  },
];

const principles = [
  { value: "60", label: "minutes a day, split your way" },
  { value: "0", label: "surveillance scoreboards" },
  { value: "100%", label: "opt-in sharing" },
];

export default async function LandingPage() {
  const session = await getSession();
  const signedIn = Boolean(session);

  return (
    <div className="min-h-dvh bg-background text-on-background">
      <header className="sticky top-0 z-40 border-b border-outline-variant bg-background/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-6 px-5 sm:px-8">
          <Link href="/" aria-label="BreakOut home">
            <Logo height={26} />
          </Link>

          <nav
            aria-label="Landing"
            className="hidden items-center gap-7 text-sm font-medium text-on-surface-variant md:flex"
          >
            <a href="#product" className="transition-colors hover:text-on-surface">
              Product
            </a>
            <a href="#how" className="transition-colors hover:text-on-surface">
              How it works
            </a>
            <a href="#principles" className="transition-colors hover:text-on-surface">
              Principles
            </a>
          </nav>

          <div className="flex items-center gap-2">
            <ThemeToggle />
            {signedIn ? (
              <Link
                href="/home"
                className={buttonVariants({ variant: "primary", size: "sm" })}
              >
                Open app
                <ArrowRight aria-hidden="true" />
              </Link>
            ) : (
              <>
                <Link
                  href="/login"
                  className={buttonVariants({ variant: "ghost", size: "sm" })}
                >
                  Sign in
                </Link>
                <Link
                  href="/register"
                  className={buttonVariants({ variant: "primary", size: "sm" })}
                >
                  Get started
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main>
        <section className="mx-auto grid max-w-6xl gap-12 px-5 pb-16 pt-14 sm:px-8 lg:grid-cols-[1.08fr_0.92fr] lg:items-end lg:gap-14 lg:pb-24 lg:pt-20">
          <div>
            <p className="label-overline flex items-center gap-2 font-mono text-primary">
              <span className="inline-block h-px w-6 bg-primary" aria-hidden="true" />
              Break management, minus the surveillance
            </p>
            <h1 className="mt-5 text-balance font-display text-[clamp(3.1rem,7vw,5.6rem)] font-bold leading-[0.94] tracking-[-0.045em]">
              Breaks are better when they are{" "}
              <span className="relative inline-block text-primary">
                shared
                <span
                  aria-hidden="true"
                  className="absolute inset-x-0 -bottom-1 h-[7px] bg-secondary-container"
                />
              </span>
              .
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-8 text-on-surface-variant">
              Plan your allowance, start a timer that tells the truth, and make
              lunch plans without opening another app. BreakOut is for the
              humans between the meetings.
            </p>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link
                href={signedIn ? "/home" : "/register"}
                className={buttonVariants({ variant: "primary", size: "lg" })}
              >
                {signedIn ? "Go to your day" : "Start your first break"}
                <ArrowUpRight aria-hidden="true" />
              </Link>
              <Link
                href={signedIn ? "/breaks" : "/login"}
                className={buttonVariants({ variant: "outline", size: "lg" })}
              >
                {signedIn ? "Plan a break" : "I already have an account"}
              </Link>
            </div>

            <ul className="mt-7 flex flex-wrap gap-x-6 gap-y-2 text-xs font-medium text-on-surface-variant">
              {["Works on your phone", "Personal or company policy", "No card required"].map(
                (item) => (
                  <li key={item} className="flex items-center gap-1.5">
                    <Check className="size-3.5 text-primary" aria-hidden="true" />
                    {item}
                  </li>
                ),
              )}
            </ul>
          </div>

          <div className="relative">
            <div
              aria-hidden="true"
              className="absolute -left-3 -top-3 hidden h-16 w-16 border-l-2 border-t-2 border-on-background sm:block"
            />
            <div
              aria-hidden="true"
              className="absolute -bottom-3 -right-3 hidden h-16 w-16 border-b-2 border-r-2 border-on-background sm:block"
            />

            <div className="relative border-2 border-on-background bg-surface-container-lowest shadow-[8px_8px_0_0_var(--on-background)]">
              <div className="flex items-center justify-between border-b border-outline-variant px-5 py-3">
                <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-on-surface-variant">
                  Live break
                </span>
                <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.12em] text-primary">
                  <span className="size-1.5 bg-primary" aria-hidden="true" />
                  Running
                </span>
              </div>

              <div className="bg-primary px-6 py-7 text-on-primary">
                <p className="font-mono text-xs uppercase tracking-[0.16em] text-on-primary/80">
                  Coffee · planned 15 min
                </p>
                <p className="mt-2 font-mono text-[64px] font-bold leading-none tracking-[-0.04em] font-tabular">
                  12:48
                </p>
                <div className="mt-5 h-2 w-full bg-on-primary/25">
                  <div className="h-full w-[62%] bg-secondary-container" />
                </div>
                <div className="mt-2 flex items-center justify-between font-mono text-[11px] uppercase tracking-[0.1em] text-on-primary/85">
                  <span>Started 14:02</span>
                  <span>37 min left today</span>
                </div>
              </div>

              <div className="divide-y divide-outline-variant">
                <div className="flex items-center gap-3 px-5 py-4">
                  <span className="flex size-9 items-center justify-center border border-outline bg-surface-container-low">
                    <Coffee className="size-4 text-primary" aria-hidden="true" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold">Next: afternoon walk</p>
                    <p className="text-xs text-on-surface-variant">
                      15:30 · 20 minutes with Maya, Theo
                    </p>
                  </div>
                  <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.1em] text-on-surface-variant">
                    in 58m
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3 px-5 py-4">
                  <div className="flex -space-x-1.5">
                    {[
                      { name: "Maya", color: "#8D464A" },
                      { name: "Theo", color: "#006D3F" },
                      { name: "Priya", color: "#795900" },
                    ].map((person) => (
                      <span
                        key={person.name}
                        className="flex size-7 items-center justify-center rounded-[4px] text-[10px] font-bold text-white ring-2 ring-surface-container-lowest"
                        style={{ backgroundColor: person.color }}
                      >
                        {person.name.slice(0, 1)}
                      </span>
                    ))}
                  </div>
                  <p className="text-xs text-on-surface-variant">
                    3 people available in Design Lunch
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section
          id="principles"
          className="border-y border-on-background bg-secondary-container text-on-secondary-container"
        >
          <div className="mx-auto grid max-w-6xl divide-y divide-on-secondary-container/25 px-5 sm:grid-cols-3 sm:divide-x sm:divide-y-0 sm:px-8">
            {principles.map((principle) => (
              <div key={principle.label} className="px-0 py-6 sm:px-6 sm:py-7">
                <p className="font-mono text-3xl font-bold tracking-[-0.03em]">
                  {principle.value}
                </p>
                <p className="mt-1 text-sm font-medium">{principle.label}</p>
              </div>
            ))}
          </div>
        </section>

        <section id="product" className="mx-auto max-w-6xl px-5 py-16 sm:px-8 lg:py-24">
          <div className="grid gap-8 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16">
            <div>
              <p className="label-overline font-mono text-primary">The product</p>
              <h2 className="mt-3 text-balance font-display text-[clamp(2.2rem,4.4vw,3.4rem)] font-bold leading-[1.02] tracking-[-0.035em]">
                A break app that respects the break.
              </h2>
              <p className="mt-5 max-w-md text-base leading-7 text-on-surface-variant">
                Most tools count minutes at you. BreakOut gives you a plan you
                can change, a timer you can trust, and a light way to be social
                without turning lunch into another inbox.
              </p>
            </div>

            <div id="how" className="divide-y divide-outline-variant border-t border-on-background">
              {features.map((feature) => {
                const Icon = feature.icon;
                return (
                  <article
                    key={feature.number}
                    className="grid gap-4 py-6 sm:grid-cols-[auto_1fr] sm:gap-6"
                  >
                    <div className="flex items-center gap-3 sm:block">
                      <span className="font-mono text-xs font-bold text-primary">
                        {feature.number}
                      </span>
                      <span className="flex size-10 items-center justify-center border border-outline bg-surface-container-low text-on-surface sm:mt-3">
                        <Icon className="size-5" aria-hidden="true" />
                      </span>
                    </div>
                    <div>
                      <h3 className="font-display text-xl font-semibold tracking-[-0.02em]">
                        {feature.title}
                      </h3>
                      <p className="mt-1.5 max-w-xl text-sm leading-6 text-on-surface-variant">
                        {feature.body}
                      </p>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        <section className="border-y border-outline-variant bg-surface-container-low">
          <div className="mx-auto max-w-6xl px-5 py-16 sm:px-8 lg:py-20">
            <div className="grid gap-10 lg:grid-cols-2 lg:gap-16">
              <div>
                <p className="label-overline font-mono text-primary">Two kinds of day</p>
                <h2 className="mt-3 text-balance font-display text-[clamp(2rem,4vw,3rem)] font-bold leading-[1.03] tracking-[-0.035em]">
                  Yours to plan.
                  <br />
                  Clear when it is company policy.
                </h2>
              </div>
              <div className="space-y-6">
                <div className="border-l-2 border-primary pl-5">
                  <p className="font-display text-lg font-semibold">Personal tracking</p>
                  <p className="mt-1 text-sm leading-6 text-on-surface-variant">
                    No organization? Set your allowance, split it into slots, and
                    keep a private history. Nothing to administer, nothing to
                    report.
                  </p>
                </div>
                <div className="border-l-2 border-outline pl-5">
                  <p className="font-display text-lg font-semibold">Company policy</p>
                  <p className="mt-1 text-sm leading-6 text-on-surface-variant">
                    When your organization assigns a policy, BreakOut uses it and
                    says so plainly. Personal preferences never silently override
                    the policy that applies to you.
                  </p>
                </div>
                <div className="flex items-start gap-2 border-t border-outline-variant pt-5 text-xs leading-5 text-on-surface-variant">
                  <ShieldCheck className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
                  The employee view shows your allowance and your record. It is not
                  a manager performance feed.
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-5 py-16 sm:px-8 lg:py-24">
          <div className="relative overflow-hidden border-2 border-on-background bg-primary-container px-6 py-12 text-white shadow-[8px_8px_0_0_var(--on-background)] sm:px-10 lg:px-14 lg:py-16">
            <div
              aria-hidden="true"
              className="absolute -right-10 -top-10 h-40 w-40 border-[12px] border-white/15"
            />
            <div className="relative max-w-2xl">
              <Logo tone="inverse" height={30} />
              <h2 className="mt-7 text-balance font-display text-[clamp(2.3rem,5vw,4rem)] font-bold leading-[0.98] tracking-[-0.04em]">
                Take the break.
                <br />
                Bring someone.
              </h2>
              <p className="mt-4 max-w-lg text-base leading-7 text-white">
                Set up in a minute. Plan today, start a timer, and see who is
                free. Your first break is closer than your next meeting.
              </p>
              <div className="mt-7 flex flex-col gap-3 sm:flex-row">
                <Link
                  href={signedIn ? "/home" : "/register"}
                  className={buttonVariants({ variant: "secondary", size: "lg" })}
                >
                  {signedIn ? "Open BreakOut" : "Create your account"}
                  <ArrowRight aria-hidden="true" />
                </Link>
                <Link
                  href={signedIn ? "/breaks" : "/login"}
                  className="inline-flex h-12 items-center justify-center gap-2 border border-white/50 px-6 text-[15px] font-semibold text-white transition-colors hover:bg-white/10"
                >
                  {signedIn ? "Plan a break" : "Sign in"}
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-outline-variant bg-background">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-5 py-8 sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <div className="flex items-center gap-3">
            <Logo height={22} />
            <span className="text-xs text-on-surface-variant">
              Breaks, together.
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-on-surface-variant">
            <Link href="/login" className="hover:text-on-surface">
              Sign in
            </Link>
            <Link href="/register" className="hover:text-on-surface">
              Create account
            </Link>
            <span>Employee-first, never surveillance.</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
