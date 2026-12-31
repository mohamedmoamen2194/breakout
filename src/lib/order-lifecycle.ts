export const ORDER_COMPLETION_GRACE_MS = 5 * 60 * 1000;

export type OrderStatus = "DRAFT" | "CONFIRMED";
export type OrderPhase = "draft" | "grace" | "done";

export function getOrderPhase(
  status: OrderStatus,
  completedAt: Date | string | null | undefined,
  now: number = Date.now(),
): OrderPhase {
  if (status === "DRAFT") return "draft";
  if (!completedAt) return "done";
  const completedMs = new Date(completedAt).getTime();
  if (!Number.isFinite(completedMs)) return "done";
  return completedMs + ORDER_COMPLETION_GRACE_MS > now ? "grace" : "done";
}

export function getOrderGraceEndsAt(
  completedAt: Date | string | null | undefined,
): string | null {
  if (!completedAt) return null;
  const completedMs = new Date(completedAt).getTime();
  if (!Number.isFinite(completedMs)) return null;
  return new Date(completedMs + ORDER_COMPLETION_GRACE_MS).toISOString();
}
