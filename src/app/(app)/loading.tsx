export default function Loading() {
  return (
    <div className="min-h-dvh flex flex-col items-center justify-center px-6 bg-background">
      <div className="flex items-center justify-center w-12 h-12 rounded-full bg-primary-container">
        <span className="size-6 text-primary animate-spin">↻</span>
      </div>
      <p className="mt-4 text-sm text-on-surface-variant">Loading…</p>
    </div>
  );
}
