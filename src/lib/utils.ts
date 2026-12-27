import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatMinutes(totalMinutes: number): string {
  const safe = Math.max(0, Math.round(totalMinutes));
  const hours = Math.floor(safe / 60);
  const minutes = safe % 60;
  if (hours === 0) return `${minutes}m`;
  if (minutes === 0) return `${hours}h`;
  return `${hours}h ${minutes}m`;
}

export function formatClock(
  date: Date | string,
  timeZone = "UTC",
  options: Intl.DateTimeFormatOptions = {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  },
): string {
  return new Intl.DateTimeFormat("en-US", {
    ...options,
    hour12: options.hour12 ?? true,
    timeZone,
  }).format(new Date(date));
}

export function formatTimeLabel(time: string): string {
  const [rawHours, rawMinutes] = time.split(":").map(Number);
  if (!Number.isFinite(rawHours) || !Number.isFinite(rawMinutes)) return time;
  const hours = ((rawHours % 24) + 24) % 24;
  const minutes = Math.min(Math.max(rawMinutes, 0), 59);
  const hour12 = hours % 12 || 12;
  const period = hours < 12 ? "AM" : "PM";
  return `${hour12}:${String(minutes).padStart(2, "0")} ${period}`;
}

export function formatDayLabel(date: Date | string, timeZone = "UTC"): string {
  return new Intl.DateTimeFormat("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone,
  }).format(new Date(date));
}

export function formatRelativeTime(date: Date | string): string {
  const target = new Date(date).getTime();
  const diffSeconds = Math.round((target - Date.now()) / 1000);
  const formatter = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
  const divisions: { amount: number; unit: Intl.RelativeTimeFormatUnit }[] = [
    { amount: 60, unit: "second" },
    { amount: 60, unit: "minute" },
    { amount: 24, unit: "hour" },
    { amount: 7, unit: "day" },
    { amount: 4.34524, unit: "week" },
    { amount: 12, unit: "month" },
    { amount: Number.POSITIVE_INFINITY, unit: "year" },
  ];

  let duration = diffSeconds;
  for (const division of divisions) {
    if (Math.abs(duration) < division.amount) {
      return formatter.format(Math.round(duration), division.unit);
    }
    duration /= division.amount;
  }
  return formatter.format(Math.round(duration), "year");
}

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export function formatTimeRange(
  start: Date | string,
  durationMinutes: number,
  timeZone = "UTC",
): string {
  const startDate = new Date(start);
  const endDate = new Date(startDate.getTime() + durationMinutes * 60_000);
  return `${formatClock(startDate, timeZone)} – ${formatClock(endDate, timeZone)}`;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

export function startOfUtcDay(date: Date = new Date()): Date {
  const copy = new Date(date);
  copy.setUTCHours(0, 0, 0, 0);
  return copy;
}

function getZonedParts(date: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const values: Record<string, number> = {};
  for (const part of parts) {
    if (part.type !== "literal") {
      values[part.type] = Number(part.value);
    }
  }
  return {
    year: values.year,
    month: values.month,
    day: values.day,
    hour: values.hour,
    minute: values.minute,
    second: values.second,
  };
}

export function zonedWallTimeToUtc(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  second: number,
  timeZone: string,
): Date {
  const targetWall = Date.UTC(year, month - 1, day, hour, minute, second);
  let utc = targetWall;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const parts = getZonedParts(new Date(utc), timeZone);
    const zonedWall = Date.UTC(
      parts.year,
      parts.month - 1,
      parts.day,
      parts.hour,
      parts.minute,
      parts.second,
    );
    utc += targetWall - zonedWall;
  }
  return new Date(utc);
}

export function zonedDateTimeToUtc(
  referenceDate: Date | string,
  time: string,
  timeZone: string,
): Date {
  const [hours, minutes] = time.split(":").map(Number);
  const parts = getZonedParts(new Date(referenceDate), timeZone);
  return zonedWallTimeToUtc(
    parts.year,
    parts.month,
    parts.day,
    hours ?? 0,
    minutes ?? 0,
    0,
    timeZone,
  );
}

export function getZonedDayStart(
  date: Date | string,
  timeZone: string,
): Date {
  const parts = getZonedParts(new Date(date), timeZone);
  return zonedWallTimeToUtc(
    parts.year,
    parts.month,
    parts.day,
    0,
    0,
    0,
    timeZone,
  );
}

export function getZonedDayBounds(
  date: Date | string,
  timeZone: string,
): { start: Date; end: Date } {
  const parts = getZonedParts(new Date(date), timeZone);
  const start = zonedWallTimeToUtc(
    parts.year,
    parts.month,
    parts.day,
    0,
    0,
    0,
    timeZone,
  );
  const nextDay = new Date(Date.UTC(parts.year, parts.month - 1, parts.day + 1));
  const end = zonedWallTimeToUtc(
    nextDay.getUTCFullYear(),
    nextDay.getUTCMonth() + 1,
    nextDay.getUTCDate(),
    0,
    0,
    0,
    timeZone,
  );
  return { start, end };
}

export function getZonedDateKey(
  date: Date | string,
  timeZone: string,
): string {
  const parts = getZonedParts(new Date(date), timeZone);
  return `${parts.year}-${String(parts.month).padStart(2, "0")}-${String(
    parts.day,
  ).padStart(2, "0")}`;
}

export function addMinutes(date: Date, minutes: number): Date {
  return new Date(date.getTime() + minutes * 60_000);
}

export function formatMoney(cents: number | null | undefined, currency = "USD") {
  if (cents == null) return null;
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
  }).format(cents / 100);
}

type CirclePreviewPayload = Record<string, unknown>;

function isJsonLike(body: string): boolean {
  const trimmed = body.trim();
  return trimmed.startsWith("{") || trimmed.startsWith("[");
}

function parseCirclePreviewPayload(body: string): CirclePreviewPayload | null {
  const trimmed = body.trim();
  if (!isJsonLike(trimmed)) return null;

  try {
    const parsed: unknown = JSON.parse(trimmed);
    if (Array.isArray(parsed)) return { items: parsed };
    if (parsed && typeof parsed === "object") {
      return parsed as CirclePreviewPayload;
    }
  } catch {
    return null;
  }

  return null;
}

function previewText(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const text = value.replace(/\s+/g, " ").trim();
  return text.length > 0 ? text : null;
}

function previewNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function formatSharedPlanPreview(
  payload: CirclePreviewPayload | null,
  senderName?: string | null,
): string {
  const slots = Array.isArray(payload?.slots) ? payload.slots : [];
  const base = senderName ? `${senderName} shared` : "Shared";

  if (slots.length === 0) {
    return `${base} a break plan`;
  }

  const totalMinutes =
    previewNumber(payload?.totalMinutes) ??
    slots.reduce((sum, slot) => {
      if (!slot || typeof slot !== "object") return sum;
      return sum + (previewNumber((slot as { duration?: unknown }).duration) ?? 0);
    }, 0);
  const slotLabel = slots.length === 1 ? "slot" : "slots";
  return `${base} a break plan · ${slots.length} ${slotLabel} · ${formatMinutes(totalMinutes)}`;
}

function formatPollPreview(
  payload: CirclePreviewPayload | null,
  body: string,
  senderName?: string | null,
): string {
  const base = senderName ? `${senderName} started a poll` : "Poll started";
  const question =
    previewText(payload?.question) ??
    previewText(payload?.title) ??
    (!isJsonLike(body) ? previewText(body) : null);
  return question ? `${base} · ${question}` : base;
}

function formatOrderPreview(
  payload: CirclePreviewPayload | null,
  body: string,
  senderName?: string | null,
): string {
  const singleItem =
    payload?.item && typeof payload.item === "object"
      ? (payload.item as CirclePreviewPayload)
      : null;
  const label = previewText(payload?.label) ?? previewText(singleItem?.label);
  const singleQuantity =
    previewNumber(payload?.quantity) ?? previewNumber(singleItem?.quantity) ?? 1;

  if (label) {
    const quantity = Math.max(1, Math.round(singleQuantity));
    return `${senderName ? `${senderName} added` : "Added"} ${label}${quantity > 1 ? ` ×${quantity}` : ""} to the group order`;
  }

  const items = Array.isArray(payload?.items) ? payload.items : [];
  if (items.length > 0) {
    const totalQuantity = items.reduce((sum, item) => {
      if (!item || typeof item !== "object") return sum + 1;
      return sum + Math.max(1, previewNumber((item as { quantity?: unknown }).quantity) ?? 1);
    }, 0);
    const itemLabel = items.length === 1 ? "item" : "items";
    return `${senderName ? `${senderName} updated` : "Updated"} the group order · ${items.length} ${itemLabel} · ${totalQuantity} total`;
  }

  const plainBody = !isJsonLike(body) ? previewText(body) : null;
  if (plainBody) return `${senderName ? `${senderName} updated` : "Updated"} the circle order · ${plainBody}`;
  return senderName ? `${senderName} updated the circle order` : "Circle order updated";
}

export function formatCirclePollPreview(poll: {
  question: string;
  createdBy?: { displayName?: string | null } | null;
}): string {
  const senderName = poll.createdBy?.displayName;
  return formatPollPreview(
    { kind: "poll", question: poll.question },
    poll.question,
    senderName,
  );
}

export function formatCircleOrderPreview(order: {
  items?: Array<{ quantity?: number | null }> | null;
}): string {
  return formatOrderPreview(
    { kind: "group-order", items: order.items ?? [] },
    "",
  );
}

export function formatCircleMessagePreview(message: {
  type?: string | null;
  body: string;
  sender?: { displayName: string } | null;
}): string {
  const senderName = message.sender?.displayName;
  const type = (message.type ?? "").toUpperCase();
  const payload = parseCirclePreviewPayload(message.body);
  const kind =
    previewText(payload?.kind)?.toLowerCase().replace(/[_\s]+/g, "-") ?? "";

  if (
    type === "GROUP_BREAK" ||
    kind === "break-plan" ||
    kind === "shared-plan"
  ) {
    return formatSharedPlanPreview(payload, senderName);
  }

  if (
    type === "GROUP_ORDER_SUMMARY" ||
    type === "GROUP_ORDER" ||
    kind === "order" ||
    kind === "group-order" ||
    kind === "order-summary"
  ) {
    return formatOrderPreview(payload, message.body, senderName);
  }

  if (type === "POLL" || kind === "poll") {
    return formatPollPreview(payload, message.body, senderName);
  }

  if (payload && typeof payload.question === "string") {
    return formatPollPreview(payload, message.body, senderName);
  }

  if (payload && Array.isArray(payload.items)) {
    return formatOrderPreview(payload, message.body, senderName);
  }

  if (type === "FOOD_SUGGESTION") {
    return senderName ? `${senderName} shared a food idea` : "Food idea shared";
  }

  if (type === "SYSTEM") {
    return message.body;
  }

  if (payload && (isJsonLike(message.body) || type !== "TEXT")) {
    return senderName
      ? `${senderName} shared an update`
      : "Shared an update";
  }

  return senderName ? `${senderName}: ${message.body}` : message.body;
}

export function getCircleCardPreview(circle: {
  messages?: Array<{
    type?: string | null;
    body: string;
    createdAt?: Date | string | null;
    sender?: { displayName: string } | null;
  }>;
  polls?: Array<{
    question: string;
    createdAt?: Date | string | null;
    createdBy?: { displayName?: string | null } | null;
  }>;
  orderSummaries?: Array<{
    updatedAt?: Date | string | null;
    items?: Array<{ quantity?: number | null }> | null;
  }>;
}): string | null {
  const candidates: { at: number; text: string }[] = [];

  const message = circle.messages?.[0];
  if (message) {
    candidates.push({
      at: message.createdAt ? new Date(message.createdAt).getTime() : 0,
      text: formatCircleMessagePreview(message),
    });
  }

  const poll = circle.polls?.[0];
  if (poll) {
    candidates.push({
      at: poll.createdAt ? new Date(poll.createdAt).getTime() : 0,
      text: formatCirclePollPreview(poll),
    });
  }

  const order = circle.orderSummaries?.[0];
  if (order) {
    candidates.push({
      at: order.updatedAt ? new Date(order.updatedAt).getTime() : 0,
      text: formatCircleOrderPreview(order),
    });
  }

  candidates.sort((a, b) => b.at - a.at);
  return candidates[0]?.text ?? null;
}
