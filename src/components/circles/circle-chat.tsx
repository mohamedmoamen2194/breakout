"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  AlertCircle,
  BarChart3,
  CalendarClock,
  Check,
  MessageSquare,
  Plus,
  SendHorizontal,
  Share2,
  X,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Avatar } from "@/components/ui/avatar";
import { DoubleTabCard } from "@/components/ui/double-tab-card";
import { SaveSharedPlanButton } from "@/components/break/save-plan-button";
import {
  cn,
  formatCircleMessagePreview,
  formatClock,
  formatMinutes,
  formatRelativeTime,
  formatTimeLabel,
} from "@/lib/utils";
import {
  applySharedPlanAction,
  createPollAction,
  sendMessageAction,
  shareDayPlanAction,
  votePollAction,
  type MessageActionState,
  type PollActionState,
  type SharePlanActionState,
} from "@/lib/actions/circles";
import type { ChatEntry, ChatPoll, ChatUser } from "@/lib/chat-types";

type SharedPlan = {
  kind: string;
  slots: { time: string; duration: number; note: string | null }[];
  totalMinutes?: number;
};

const messageInitial: MessageActionState = {
  error: null,
  sentAt: null,
  message: null,
};
const pollInitial: PollActionState = {
  error: null,
  createdPollId: null,
  poll: null,
};
const shareInitial: SharePlanActionState = {
  error: null,
  sharedAt: null,
  message: null,
};

function parseSharedPlan(body: string): SharedPlan | null {
  try {
    const data = JSON.parse(body) as Partial<SharedPlan>;
    if (data?.kind === "break-plan" && Array.isArray(data.slots)) {
      return data as SharedPlan;
    }
    return null;
  } catch {
    return null;
  }
}

function newId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function applyVote(poll: ChatPoll, optionId: string, me: ChatUser): ChatPoll {
  return {
    ...poll,
    options: poll.options.map((option) => {
      const others = option.votes.filter((vote) => vote.userId !== me.id);
      if (option.id === optionId) {
        return {
          ...option,
          votes: [...others, { userId: me.id, user: me }],
        };
      }
      return { ...option, votes: others };
    }),
  };
}

export function CircleChat({
  circleId,
  me,
  timeZone,
  initialEntries,
  className,
}: {
  circleId: string;
  me: ChatUser;
  timeZone: string;
  initialEntries: ChatEntry[];
  className?: string;
}) {
  const [entries, setEntries] = useState<ChatEntry[]>(initialEntries);
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [pollPending, setPollPending] = useState(false);
  const [sharePending, setSharePending] = useState(false);
  const [showPoll, setShowPoll] = useState(false);
  const [sharedFlash, setSharedFlash] = useState(false);
  const [votingOptionId, setVotingOptionId] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const pollFormRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    setEntries(initialEntries);
  }, [initialEntries]);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [entries.length]);

  async function handleSend(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const body = String(new FormData(form).get("body") ?? "").trim();
    if (!body || sending) return;

    setError(null);
    setSending(true);

    const tempId = `temp-${newId()}`;
    const now = new Date().toISOString();
    const temp: ChatEntry = {
      kind: "message",
      id: tempId,
      createdAt: now,
      message: {
        id: tempId,
        senderId: me.id,
        type: "TEXT",
        body,
        createdAt: now,
        sender: me,
        reactions: [],
      },
    };
    setEntries((current) => [...current, temp]);
    form.reset();

    const data = new FormData();
    data.set("circleId", circleId);
    data.set("body", body);

    const result = await sendMessageAction(messageInitial, data);
    setSending(false);

    if (result.error || !result.message) {
      setError(result.error ?? "Could not send your message.");
      setEntries((current) => current.filter((entry) => entry.id !== tempId));
      return;
    }

    const message = result.message;
    setEntries((current) =>
      current.map((entry) =>
        entry.id === tempId
          ? { kind: "message", id: message.id, createdAt: message.createdAt, message }
          : entry,
      ),
    );
  }

  async function handleVote(pollId: string, optionId: string) {
    if (votingOptionId) return;
    setError(null);
    setVotingOptionId(optionId);

    const previous = entries;
    setEntries((current) =>
      current.map((entry) =>
        entry.kind === "poll" && entry.poll.id === pollId
          ? { ...entry, poll: applyVote(entry.poll, optionId, me) }
          : entry,
      ),
    );

    const data = new FormData();
    data.set("circleId", circleId);
    data.set("pollId", pollId);
    data.set("optionId", optionId);

    const result = await votePollAction(data);
    setVotingOptionId(null);

    if (result.error || !result.poll) {
      setError(result.error ?? "Could not record your vote.");
      setEntries(previous);
      return;
    }

    const poll = result.poll;
    setEntries((current) =>
      current.map((entry) =>
        entry.kind === "poll" && entry.poll.id === pollId
          ? { ...entry, poll }
          : entry,
      ),
    );
  }

  async function handleShare() {
    if (sharePending) return;
    setError(null);
    setSharePending(true);

    const data = new FormData();
    data.set("circleId", circleId);

    const result = await shareDayPlanAction(shareInitial, data);
    setSharePending(false);

    if (result.error || !result.message) {
      setError(result.error ?? "Could not share your plan.");
      return;
    }

    const message = result.message;
    setEntries((current) => [
      ...current,
      { kind: "message", id: message.id, createdAt: message.createdAt, message },
    ]);
    setSharedFlash(true);
    window.setTimeout(() => setSharedFlash(false), 2500);
  }

  async function handleCreatePoll(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pollPending) return;
    const form = event.currentTarget;
    setError(null);
    setPollPending(true);

    const result = await createPollAction(pollInitial, new FormData(form));
    setPollPending(false);

    if (result.error || !result.poll) {
      setError(result.error ?? "Could not create the poll.");
      return;
    }

    const poll = result.poll;
    setEntries((current) => [
      ...current,
      { kind: "poll", id: poll.id, createdAt: poll.createdAt, poll },
    ]);
    setShowPoll(false);
    pollFormRef.current?.reset();
  }

  return (
    <Card
      padding="none"
      className={cn(
        "flex h-[min(64svh,560px)] flex-col overflow-hidden sm:h-[600px] lg:h-[680px]",
        className,
      )}
    >
      <div className="flex items-center justify-between gap-3 border-b border-outline-variant px-4 py-3">
        <div className="flex items-center gap-2">
          <MessageSquare className="size-4 text-primary" aria-hidden="true" />
          <h2 className="font-display text-base font-semibold text-on-surface">
            Chat
          </h2>
        </div>
        <span className="text-xs text-on-surface-variant">
          Last 50 messages
        </span>
      </div>

      <div
        ref={scrollRef}
        className="flex-1 space-y-4 overflow-y-auto bg-surface-container-lowest px-4 py-4"
      >
        {entries.length === 0 ? (
          <p className="py-10 text-center text-sm text-on-surface-variant">
            No messages yet. Say hello to the circle.
          </p>
        ) : (
          entries.map((entry) => {
            if (entry.kind === "poll") {
              const poll = entry.poll;
              const totalVotes = poll.options.reduce(
                (total, option) => total + option.votes.length,
                0,
              );
              const myVote = poll.options.find((option) =>
                option.votes.some((vote) => vote.userId === me.id),
              );
              const isOpen = poll.status === "OPEN";

              return (
                <DoubleTabCard
                  key={`poll-${poll.id}`}
                  id={`poll-${poll.id}`}
                  className="scroll-mt-24"
                  primaryTab={
                    <>
                      <BarChart3 className="size-3" aria-hidden="true" />
                      Poll
                    </>
                  }
                  secondaryTab={`${totalVotes} ${totalVotes === 1 ? "vote" : "votes"}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-on-surface">
                        {poll.question}
                      </p>
                      <p className="text-[11px] text-on-surface-variant">
                        By {poll.createdBy.displayName}
                      </p>
                    </div>
                    <Badge variant={isOpen ? "secondary" : "neutral"} size="sm">
                      {isOpen ? "Open" : poll.status.toLowerCase()}
                    </Badge>
                  </div>

                  <ul className="mt-2 space-y-1.5">
                    {poll.options.map((option) => {
                      const count = option.votes.length;
                      const percentage =
                        totalVotes > 0 ? (count / totalVotes) * 100 : 0;
                      const selected = myVote?.id === option.id;
                      const busy = votingOptionId === option.id;
                      return (
                        <li key={option.id}>
                          <button
                            type="button"
                            disabled={!isOpen || busy}
                            onClick={() => handleVote(poll.id, option.id)}
                            className={cn(
                              "relative w-full overflow-hidden rounded-lg border px-2.5 py-2 text-left transition-colors",
                              selected
                                ? "border-primary bg-primary-container/10"
                                : "border-outline-variant hover:bg-surface-container-high",
                              !isOpen && "cursor-default",
                            )}
                          >
                            <span
                              aria-hidden="true"
                              className="absolute inset-y-0 left-0 bg-primary/10"
                              style={{ width: `${percentage}%` }}
                            />
                            <span className="relative flex items-center justify-between gap-2">
                              <span className="flex min-w-0 items-center gap-1.5">
                                {selected ? (
                                  <Check
                                    className="size-3.5 shrink-0 text-primary"
                                    aria-hidden="true"
                                  />
                                ) : (
                                  <span className="size-3.5 shrink-0 rounded-[2px] border border-outline" />
                                )}
                                <span className="truncate text-xs font-medium text-on-surface">
                                  {option.label}
                                </span>
                              </span>
                              <span className="shrink-0 text-[11px] font-semibold text-on-surface-variant">
                                {count} · {Math.round(percentage)}%
                              </span>
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                  <p className="mt-2 text-[10px] text-on-surface-variant">
                    {isOpen ? "Tap an option to vote." : "Voting is closed."}
                  </p>
                </DoubleTabCard>
              );
            }

            const message = entry.message;
            const mine = message.senderId === me.id;
            const sharedPlan =
              message.type === "GROUP_BREAK"
                ? parseSharedPlan(message.body)
                : null;

            if (sharedPlan) {
              const totalMinutes =
                sharedPlan.totalMinutes ??
                sharedPlan.slots.reduce(
                  (sum, slot) => sum + (slot.duration ?? 0),
                  0,
                );

              return (
                <DoubleTabCard
                  key={message.id}
                  primaryTab={
                    <>
                      <CalendarClock className="size-3" aria-hidden="true" />
                      Break plan
                    </>
                  }
                  secondaryTab={formatMinutes(totalMinutes)}
                  bodyClassName="bg-primary-container/5"
                >
                  <div className="flex items-center gap-2">
                    <Avatar
                      name={message.sender.displayName}
                      color={message.sender.avatarColor}
                      src={message.sender.avatarUrl}
                      size="xs"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-semibold text-on-surface">
                        {mine ? "You" : message.sender.displayName} shared a
                        break plan
                      </p>
                      <p className="text-[10px] text-on-surface-variant">
                        {formatClock(message.createdAt, timeZone)} ·{" "}
                        {sharedPlan.slots.length}{" "}
                        {sharedPlan.slots.length === 1 ? "slot" : "slots"}
                      </p>
                    </div>
                  </div>

                  <ul className="mt-2 space-y-1">
                    {sharedPlan.slots.map((slot, index) => (
                      <li
                        key={`${slot.time}-${index}`}
                        className="flex items-center justify-between gap-2 rounded-lg bg-surface-container px-2.5 py-1.5 text-xs"
                      >
                        <span className="font-mono font-semibold text-on-surface">
                          {formatTimeLabel(slot.time)} ·{" "}
                          {formatMinutes(slot.duration)}
                        </span>
                        {slot.note ? (
                          <span className="truncate text-on-surface-variant">
                            {slot.note}
                          </span>
                        ) : null}
                      </li>
                    ))}
                  </ul>

                  <div className="mt-2.5 space-y-2">
                    {!mine ? (
                      <form action={applySharedPlanAction}>
                        <input
                          type="hidden"
                          name="circleId"
                          value={circleId}
                        />
                        <input
                          type="hidden"
                          name="messageId"
                          value={message.id}
                        />
                        <Button
                          type="submit"
                          size="sm"
                          variant="primary-container"
                          className="w-full"
                        >
                          <Check aria-hidden="true" />
                          Apply this plan
                        </Button>
                      </form>
                    ) : (
                      <p className="text-[11px] text-on-surface-variant">
                        Shared with the circle. Others can apply it with one
                        tap.
                      </p>
                    )}
                    <SaveSharedPlanButton
                      circleId={circleId}
                      messageId={message.id}
                    />
                  </div>
                </DoubleTabCard>
              );
            }

            const displayBody =
              message.type === "TEXT"
                ? message.body
                : formatCircleMessagePreview({
                    type: message.type,
                    body: message.body,
                  });

            const reactionCounts = message.reactions.reduce<
              Record<string, number>
            >((counts, reaction) => {
              counts[reaction.reaction] = (counts[reaction.reaction] ?? 0) + 1;
              return counts;
            }, {});

            return (
              <article
                key={message.id}
                className={cn("flex gap-2", mine && "flex-row-reverse")}
              >
                <Avatar
                  name={mine ? me.displayName : message.sender.displayName}
                  color={mine ? me.avatarColor : message.sender.avatarColor}
                  src={mine ? me.avatarUrl : message.sender.avatarUrl}
                  size="xs"
                  className="mt-auto"
                />
                <div
                  className={cn(
                    "max-w-[80%] space-y-1",
                    mine && "items-end text-right",
                  )}
                >
                  <div
                    className={cn(
                      "rounded-lg px-3.5 py-2.5 text-sm leading-6",
                      mine
                        ? "rounded-br-md bg-primary text-on-primary"
                        : "rounded-bl-md bg-surface-container text-on-surface",
                    )}
                  >
                    {!mine ? (
                      <p className="mb-0.5 text-[11px] font-semibold text-on-surface-variant">
                        {message.sender.displayName}
                      </p>
                    ) : null}
                    {message.type !== "TEXT" ? (
                      <Badge variant="outline" size="sm" className="mb-1">
                        {message.type.replace("_", " ").toLowerCase()}
                      </Badge>
                    ) : null}
                    <p className="whitespace-pre-wrap break-words">
                      {displayBody}
                    </p>
                    {Object.keys(reactionCounts).length > 0 ? (
                      <div
                        className={cn(
                          "mt-1.5 flex gap-1",
                          mine && "justify-end",
                        )}
                      >
                        {Object.entries(reactionCounts).map(
                          ([reaction, count]) => (
                            <span
                              key={reaction}
                              className="rounded-[3px] bg-black/10 px-1.5 py-0.5 text-[11px] font-semibold"
                            >
                              {reaction} {count}
                            </span>
                          ),
                        )}
                      </div>
                    ) : null}
                  </div>
                  <p
                    className="text-[10px] text-on-surface-variant"
                    suppressHydrationWarning
                  >
                    {formatClock(message.createdAt, timeZone)} ·{" "}
                    {formatRelativeTime(message.createdAt)}
                  </p>
                </div>
              </article>
            );
          })
        )}
      </div>

      <div className="border-t border-outline-variant bg-surface-container-lowest px-3 py-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="soft"
            size="sm"
            onClick={() => setShowPoll((value) => !value)}
            aria-expanded={showPoll}
          >
            {showPoll ? <X aria-hidden="true" /> : <BarChart3 aria-hidden="true" />}
            {showPoll ? "Cancel poll" : "New poll"}
          </Button>

          <Button
            type="button"
            variant="soft"
            size="sm"
            disabled={sharePending}
            onClick={handleShare}
          >
            <Share2 aria-hidden="true" />
            {sharePending ? "Sharing…" : "Share my plan"}
          </Button>

          {sharedFlash ? (
            <span className="text-xs font-semibold text-success">
              Plan shared to the chat.
            </span>
          ) : null}
          {error ? (
            <span className="flex items-center gap-1 text-xs text-error">
              <AlertCircle className="size-3.5" aria-hidden="true" />
              {error}
            </span>
          ) : null}
        </div>

        {showPoll ? (
          <form
            ref={pollFormRef}
            onSubmit={handleCreatePoll}
            className="mt-3 space-y-2.5 rounded-xl border border-outline-variant bg-surface-container-low p-3"
          >
            <input type="hidden" name="circleId" value={circleId} />
            <div>
              <label
                htmlFor="poll-question"
                className="text-[11px] font-semibold uppercase tracking-wide text-on-surface-variant"
              >
                Question
              </label>
              <input
                id="poll-question"
                name="question"
                required
                maxLength={140}
                placeholder="Where should we grab lunch?"
                className="mt-1 w-full rounded-lg border border-outline-variant bg-surface-container-lowest px-3 py-2 text-sm text-on-surface placeholder:text-on-surface-variant focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30"
              />
            </div>
            <div className="space-y-1.5">
              <span className="text-[11px] font-semibold uppercase tracking-wide text-on-surface-variant">
                Options
              </span>
              {[0, 1, 2, 3].map((index) => (
                <input
                  key={index}
                  name="options"
                  required={index < 2}
                  maxLength={60}
                  placeholder={`Option ${index + 1}${index < 2 ? "" : " (optional)"}`}
                  className="w-full rounded-lg border border-outline-variant bg-surface-container-lowest px-3 py-2 text-sm text-on-surface placeholder:text-on-surface-variant focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30"
                />
              ))}
            </div>
            <Button type="submit" size="sm" disabled={pollPending}>
              <Plus aria-hidden="true" />
              {pollPending ? "Creating…" : "Create poll"}
            </Button>
          </form>
        ) : null}
      </div>

      <form
        ref={formRef}
        onSubmit={handleSend}
        className="space-y-2 border-t border-outline-variant bg-surface-container-lowest p-3"
      >
        <div className="flex items-end gap-2">
          <label htmlFor="message-body" className="sr-only">
            Message
          </label>
          <textarea
            id="message-body"
            name="body"
            rows={2}
            maxLength={1000}
            required
            placeholder="Write a message…"
            className="min-h-11 flex-1 resize-none rounded-xl border border-outline-variant bg-surface-container-low px-3.5 py-2.5 text-sm text-on-surface placeholder:text-on-surface-variant focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30"
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                event.currentTarget.form?.requestSubmit();
              }
            }}
          />
          <Button
            type="submit"
            size="icon"
            aria-label="Send message"
            disabled={sending}
          >
            <SendHorizontal aria-hidden="true" />
          </Button>
        </div>
        <div className="flex items-center justify-between gap-2">
          <p className="text-[11px] text-on-surface-variant">
            Enter to send · Shift+Enter for a new line
          </p>
        </div>
      </form>
    </Card>
  );
}
