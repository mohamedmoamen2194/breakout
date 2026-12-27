"use client";

import { useActionState } from "react";
import { AlertCircle, CheckCircle2, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input, Label } from "@/components/ui/input";
import {
  updateBreakCycleStartDayAction,
  type ProfileActionState,
} from "@/lib/actions/profile";

const initialState: ProfileActionState = { error: null, message: null };

export function CycleSettingsForm({
  cycleStartDay,
}: {
  cycleStartDay: number;
}) {
  const [state, formAction, isPending] = useActionState(
    updateBreakCycleStartDayAction,
    initialState,
  );

  return (
    <form action={formAction} className="space-y-3">
      <Field>
        <Label htmlFor="cycleStartDay">Cycle start day (day of month)</Label>
        <Input
          id="cycleStartDay"
          name="cycleStartDay"
          type="number"
          min={1}
          max={31}
          step={1}
          defaultValue={cycleStartDay}
          required
        />
      </Field>
      <p className="text-xs leading-5 text-on-surface-variant">
        Your break exceeding metric groups days into monthly cycles starting on
        this day. If a month is shorter, the cycle starts on its last day.
      </p>

      {state.error ? (
        <p className="flex items-start gap-1.5 text-xs text-error" role="alert">
          <AlertCircle className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
          {state.error}
        </p>
      ) : null}
      {state.message ? (
        <p
          className="flex items-start gap-1.5 text-xs text-success"
          role="status"
        >
          <CheckCircle2
            className="mt-0.5 size-3.5 shrink-0"
            aria-hidden="true"
          />
          {state.message}
        </p>
      ) : null}

      <Button type="submit" variant="soft" size="sm" disabled={isPending}>
        <Save aria-hidden="true" />
        {isPending ? "Saving…" : "Save cycle"}
      </Button>
    </form>
  );
}
