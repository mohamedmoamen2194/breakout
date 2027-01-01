export const ORDER_COMPLETION_GRACE_MS = 5 * 60 * 1000;

export type OrderStatus = "DRAFT" | "CONFIRMED";
export type OrderPhase = "draft" | "grace" | "awaiting" | "ordered" | "done";

export type OrderPhaseTimestamps = {
  status: OrderStatus;
  completedAt?: Date | string | null;
  orderedAt?: Date | string | null;
  arrivedAt?: Date | string | null;
};

export function getOrderPhase(
  order: OrderPhaseTimestamps,
  now: number = Date.now(),
): OrderPhase {
  if (order.status === "DRAFT") return "draft";
  if (order.arrivedAt) return "done";
  if (order.orderedAt) return "ordered";
  if (!order.completedAt) return "done";
  const completedMs = new Date(order.completedAt).getTime();
  if (!Number.isFinite(completedMs)) return "done";
  return completedMs + ORDER_COMPLETION_GRACE_MS > now ? "grace" : "awaiting";
}

export function isOrderEditable(phase: OrderPhase): boolean {
  return phase === "draft" || phase === "grace";
}

export function getOrderGraceEndsAt(
  completedAt: Date | string | null | undefined,
): string | null {
  if (!completedAt) return null;
  const completedMs = new Date(completedAt).getTime();
  if (!Number.isFinite(completedMs)) return null;
  return new Date(completedMs + ORDER_COMPLETION_GRACE_MS).toISOString();
}
