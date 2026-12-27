"use client";

import { useEffect, useRef, useState, useActionState } from "react";
import { AlertCircle, Square } from "lucide-react";
import { Button } from "@/components/ui/button";
import { endBreakAction, type BreakActionState } from "@/lib/actions/break";

const initialState: BreakActionState = { error: null };
const CANCEL_WINDOW_SECONDS = 3;

export function EndBreakButton({ sessionId }: { sessionId: string }) {
  const [state, formAction, isPending] = useActionState(
    endBreakAction,
    initialState,
  );
  const [countdown, setCountdown] = useState<number | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const submittedRef = useRef(false);

  useEffect(() => {
    if (countdown === null) {
      submittedRef.current = false;
      return;
    }

    if (countdown <= 0) {
      if (!submittedRef.current) {
        submittedRef.current = true;
        formRef.current?.requestSubmit();
      }
      return;
    }

    const timer = window.setTimeout(() => {
      setCountdown((current) => (current === null ? null : current - 1));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [countdown]);

  useEffect(() => {
    if (state.error) {
      submittedRef.current = false;
      setCountdown(null);
    }
  }, [state.error]);

  const counting = countdown !== null;

  return (
    <div className="space-y-3">
      <form ref={formRef} action={formAction} className="space-y-3">
        <input type="hidden" name="sessionId" value={sessionId} />
        {!counting ? (
          <Button
            type="button"
            size="lg"
            variant="primary"
            className="w-full"
            onClick={() => {
              submittedRef.current = false;
              setCountdown(CANCEL_WINDOW_SECONDS);
            }}
            disabled={isPending}
          >
            <Square className="fill-current" aria-hidden="true" />
            End break
          </Button>
        ) : (
          <>
            <div
              role="status"
              className="rounded-xl bg-surface-container-high px-4 py-3 text-center text-sm font-medium text-on-surface"
            >
              {isPending
                ? "Ending break…"
                : `Ending break in ${countdown}s — tap cancel to keep going.`}
            </div>
            <Button
              type="button"
              variant="outline"
              size="lg"
              className="w-full"
              onClick={() => {
                submittedRef.current = false;
                setCountdown(null);
              }}
              disabled={isPending}
            >
              Cancel
            </Button>
          </>
        )}
      </form>

      {state.error ? (
        <p
          role="alert"
          className="flex items-start gap-1.5 rounded-lg bg-error-container px-3 py-2 text-xs leading-5 text-on-error-container"
        >
          <AlertCircle className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
          {state.error}
        </p>
      ) : null}
    </div>
  );
}
