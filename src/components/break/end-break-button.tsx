"use client";

import { useActionState, useState } from "react";
import { AlertCircle, Check, Square } from "lucide-react";
import { Button } from "@/components/ui/button";
import { endBreakAction, type BreakActionState } from "@/lib/actions/break";

const initialState: BreakActionState = { error: null };

export function EndBreakButton({ sessionId }: { sessionId: string }) {
  const [state, formAction, isPending] = useActionState(
    endBreakAction,
    initialState,
  );
  const [confirming, setConfirming] = useState(false);

  return (
    <div className="space-y-3">
      {!confirming ? (
        <Button
          size="lg"
          variant="primary"
          className="w-full"
          onClick={() => setConfirming(true)}
        >
          <Square className="fill-current" aria-hidden="true" />
          End break
        </Button>
      ) : (
        <form action={formAction} className="space-y-3">
          <input type="hidden" name="sessionId" value={sessionId} />
          <div className="rounded-xl bg-surface-container-high px-4 py-3 text-center text-sm font-medium text-on-surface">
            Record this break now? The end time is set by the server.
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Button
              type="button"
              variant="outline"
              size="lg"
              onClick={() => setConfirming(false)}
              disabled={isPending}
            >
              Keep going
            </Button>
            <Button type="submit" size="lg" disabled={isPending}>
              <Check aria-hidden="true" />
              {isPending ? "Saving…" : "End break"}
            </Button>
          </div>
        </form>
      )}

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
