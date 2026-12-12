import { Logo } from "@/components/brand/logo";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1.05fr_1fr]">
      <section className="relative hidden overflow-hidden border-r-2 border-on-background bg-primary-container p-10 text-white lg:flex lg:flex-col lg:justify-between xl:p-14">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-[22%] w-px bg-white/15"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-[38%] h-px bg-white/15"
        />

        <div className="relative">
          <Logo tone="inverse" height={34} />
        </div>

        <div className="relative max-w-lg">
          <p className="label-overline flex items-center gap-2 font-mono text-white">
            Breaks, together
          </p>
          <h1 className="mt-4 text-balance font-display text-[56px] font-bold leading-[0.98] tracking-[-0.045em]">
            Time off feels better when it is shared.
          </h1>
          <p className="mt-5 max-w-md text-base leading-7 text-white">
            A clear allowance, an honest timer, and a light way to find the
            people who are free when you are.
          </p>

          <dl className="mt-10 divide-y divide-white/20 border-y border-white/20">
            {[
              ["Plan", "Split the allowance into breaks that fit the day."],
              ["Start", "One timer, anchored to the server. No lost minutes."],
              ["Share", "Opt in when you want company. Stay private when you do not."],
            ].map(([term, description]) => (
              <div key={term} className="grid grid-cols-[72px_1fr] gap-4 py-3.5">
                <dt className="font-mono text-xs font-bold uppercase tracking-[0.12em] text-white">
                  {term}
                </dt>
                <dd className="text-sm leading-6 text-white">{description}</dd>
              </div>
            ))}
          </dl>
        </div>

        <p className="relative text-xs text-white">
          An employee-first break companion. Never a surveillance tool.
        </p>
      </section>

      <section className="flex items-center justify-center px-5 py-10 sm:px-8">
        <div className="w-full max-w-md">
          <div className="mb-10 flex items-center justify-between border-b border-outline-variant pb-4 lg:hidden">
            <Logo height={26} />
            <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-on-surface-variant">
              Breaks, together
            </span>
          </div>
          {children}
        </div>
      </section>
    </div>
  );
}
