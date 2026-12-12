"use client";

import { useActionState } from "react";
import { AlertCircle, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  startBreakAction,
  type BreakActionState,
} from "@/lib/actions/break";

const initialState: BreakActionState = { error: null };

export function StartBreakButton({
  disabled,
  label = "Start break",
  size = "lg",
  className,
}: {
  disabled?: boolean;
  label?: string;
  size?: "md" | "lg";
  className?: string;
}) {
  const [state, formAction, isPending] = useActionState(
    startBreakAction,
    initialState,
  );

  return (
    <div className={className}>
      <form action={formAction}>
        <Button
          type="submit"
          size={size}
          disabled={disabled || isPending}
          className="w-full"
        >
          <Play className="fill-current" aria-hidden="true" />
          {isPending ? "Starting…" : label}
        </Button>
      </form>
      {state.error ? (
        <p
          role="alert"
          className="mt-2 flex items-start gap-1.5 text-xs leading-5 text-error"
        >
          <AlertCircle className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
          {state.error}
        </p>
      ) : null}
    </div>
  );
}
