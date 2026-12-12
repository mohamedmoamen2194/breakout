"use client";

import { useActionState, useEffect, useRef } from "react";
import { AlertCircle, SendHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  sendMessageAction,
  type MessageActionState,
} from "@/lib/actions/circles";

const initialState: MessageActionState = { error: null, sentAt: null };

export function MessageComposer({ circleId }: { circleId: string }) {
  const [state, formAction, isPending] = useActionState(
    sendMessageAction,
    initialState,
  );
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.sentAt) {
      formRef.current?.reset();
    }
  }, [state.sentAt]);

  return (
    <form
      ref={formRef}
      action={formAction}
      className="space-y-2 border-t border-outline-variant bg-surface-container-lowest p-3"
    >
      <input type="hidden" name="circleId" value={circleId} />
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
          disabled={isPending}
        >
          <SendHorizontal aria-hidden="true" />
        </Button>
      </div>
      <div className="flex items-center justify-between gap-2">
        <p className="text-[11px] text-on-surface-variant">
          Enter to send · Shift+Enter for a new line
        </p>
        {state.error ? (
          <p
            className="flex items-center gap-1 text-[11px] text-error"
            role="alert"
          >
            <AlertCircle className="size-3" aria-hidden="true" />
            {state.error}
          </p>
        ) : null}
      </div>
    </form>
  );
}
