"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { AlertCircle, BarChart3, Plus, Share2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  createPollAction,
  shareDayPlanAction,
  type PollActionState,
  type SharePlanActionState,
} from "@/lib/actions/circles";

const pollInitial: PollActionState = { error: null, createdPollId: null };
const shareInitial: SharePlanActionState = { error: null, sharedAt: null };

export function ChatTools({ circleId }: { circleId: string }) {
  const [open, setOpen] = useState(false);
  const [pollState, pollAction, pollPending] = useActionState(
    createPollAction,
    pollInitial,
  );
  const [shareState, shareAction, sharePending] = useActionState(
    shareDayPlanAction,
    shareInitial,
  );
  const pollFormRef = useRef<HTMLFormElement>(null);
  const [sharedFlash, setSharedFlash] = useState(false);

  useEffect(() => {
    if (pollState.createdPollId) {
      setOpen(false);
      pollFormRef.current?.reset();
    }
  }, [pollState.createdPollId]);

  useEffect(() => {
    if (!shareState.sharedAt) return;
    setSharedFlash(true);
    const timer = window.setTimeout(() => setSharedFlash(false), 2500);
    return () => window.clearTimeout(timer);
  }, [shareState.sharedAt]);

  return (
    <div className="border-t border-outline-variant bg-surface-container-lowest px-3 py-2.5">
      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          variant="soft"
          size="sm"
          onClick={() => setOpen((value) => !value)}
          aria-expanded={open}
        >
          {open ? <X aria-hidden="true" /> : <BarChart3 aria-hidden="true" />}
          {open ? "Cancel poll" : "New poll"}
        </Button>

        <form action={shareAction}>
          <input type="hidden" name="circleId" value={circleId} />
          <Button type="submit" variant="soft" size="sm" disabled={sharePending}>
            <Share2 aria-hidden="true" />
            {sharePending ? "Sharing…" : "Share my plan"}
          </Button>
        </form>

        {sharedFlash ? (
          <span className="text-xs font-semibold text-success">
            Plan shared to the chat.
          </span>
        ) : null}
        {shareState.error ? (
          <span className="flex items-center gap-1 text-xs text-error">
            <AlertCircle className="size-3.5" aria-hidden="true" />
            {shareState.error}
          </span>
        ) : null}
      </div>

      {open ? (
        <form
          ref={pollFormRef}
          action={pollAction}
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
          {pollState.error ? (
            <p className="flex items-center gap-1.5 text-xs text-error">
              <AlertCircle className="size-3.5" aria-hidden="true" />
              {pollState.error}
            </p>
          ) : null}
          <Button type="submit" size="sm" disabled={pollPending}>
            <Plus aria-hidden="true" />
            {pollPending ? "Creating…" : "Create poll"}
          </Button>
        </form>
      ) : null}
    </div>
  );
}
