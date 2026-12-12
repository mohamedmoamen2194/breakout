export default function Loading() {
  return (
    <div className="min-h-dvh flex flex-col items-center justify-center px-6 bg-background">
      <div className="relative w-32 h-32">
        <img
          src="/outline_logo_main.svg"
          alt="BreakOut"
          className="w-24 h-24 object-contain"
          draggable={false}
        />

        <div className="absolute -top-8 left-1/2 -translate-x-1/2 flex flex-col items-center gap-1.5">
          <div className="w-5 h-[1px] bg-primary rounded-full animate-steam-up" />
          <div className="w-4 h-[1px] bg-primary/50 rounded-full animate-steam-up-delay" />
        </div>
      </div>
      <p className="mt-4 text-sm text-on-surface-variant">Loading…</p>
    </div>
  );
}
