export type PlanSlotStatus =
  | "current"
  | "ended"
  | "upcoming"
  | "due"
  | "overdue";

export function getPlanSlotStatus(
  slot: {
    id: string;
    status: "PLANNED" | "CONSUMED" | "CANCELLED";
    plannedStart: Date | string;
    plannedDurationMinutes: number;
  },
  activeSlotId: string | null,
  now: Date | string,
): PlanSlotStatus {
  if (activeSlotId && slot.id === activeSlotId) return "current";
  if (slot.status !== "PLANNED") return "ended";

  const start = new Date(slot.plannedStart).getTime();
  const end = start + slot.plannedDurationMinutes * 60_000;
  const nowMs = new Date(now).getTime();

  if (nowMs >= end) return "overdue";
  if (nowMs >= start) return "due";
  return "upcoming";
}

export const planSlotStatusLabel: Record<PlanSlotStatus, string> = {
  current: "On break",
  ended: "Ended",
  upcoming: "Upcoming",
  due: "Due",
  overdue: "Overdue",
};

export const planSlotStatusVariant: Record<
  PlanSlotStatus,
  "primary" | "success" | "outline" | "secondary" | "warning"
> = {
  current: "primary",
  ended: "success",
  upcoming: "outline",
  due: "secondary",
  overdue: "warning",
};
