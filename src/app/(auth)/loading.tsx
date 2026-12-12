export default function Loading() {
  return (
    <div className="min-h-dvh flex flex-col items-center justify-center px-6 bg-background">
      <div className="relative w-24 h-24">
        <svg
          viewBox="0 0 100 100"
          className="w-20 h-20 text-primary"
          fill="none"
          stroke="currentColor"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <rect x="30" y="45" width="16" height="38" rx="4" />
          <path d="M26 45 L46 45" />
          <path d="M38 45 L68 30" />
          <path d="M38 83 L68 68" />
        </svg>

        <div className="absolute -top-8 left-1/2 -translate-x-1/2 flex flex-col items-center gap-1.5">
          <div className="w-5 h-[1px] bg-primary rounded-full animate-steam-up" />
          <div className="w-4 h-[1px] bg-primary/50 rounded-full animate-steam-up-delay" />
        </div>
      </div>
      <p className="mt-4 text-sm text-on-surface-variant">Loading…</p>
    </div>
  );
}
