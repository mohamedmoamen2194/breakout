"use client";

import { useActionState, useEffect, useRef } from "react";
import { AlertCircle, Plus, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input, Label } from "@/components/ui/input";
import { TimePicker } from "@/components/ui/time-picker";
import {
  saveSlotAction,
  type SlotActionState,
} from "@/lib/actions/slots";

const initialState: SlotActionState = { error: null, savedAt: null };

export function SlotForm({
  slot,
  compact = false,
  defaultTime = "12:30",
  defaultDuration = 30,
}: {
  slot?: {
    id: string;
    defaultTime: string;
    duration: number;
    note: string | null;
  };
  compact?: boolean;
  defaultTime?: string;
  defaultDuration?: number;
}) {
  const [state, formAction, isPending] = useActionState(
    saveSlotAction,
    initialState,
  );
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.savedAt) formRef.current?.reset();
  }, [state.savedAt]);

  return (
    <form ref={formRef} action={formAction} className="space-y-3">
      {slot ? <input type="hidden" name="id" value={slot.id} /> : null}

      <div className={compact ? "grid items-start gap-3 sm:grid-cols-2" : "grid items-start gap-3 sm:grid-cols-[1fr_1fr] lg:grid-cols-[1fr_1fr_1.4fr_auto]"}>
        <Field>
          <Label htmlFor={`time-${slot?.id ?? "new"}`}>Start time</Label>
          <TimePicker
            id={`time-${slot?.id ?? "new"}`}
            name="time"
            defaultValue={slot?.defaultTime ?? defaultTime}
            required
          />
        </Field>
        <Field>
          <Label htmlFor={`duration-${slot?.id ?? "new"}`}>Minutes</Label>
          <div className={compact ? undefined : "sm:flex sm:h-[84px] sm:items-center"}>
            <Input
              id={`duration-${slot?.id ?? "new"}`}
              name="duration"
              type="number"
              min={5}
              max={240}
              step={5}
              defaultValue={slot?.duration ?? defaultDuration}
              required
            />
          </div>
        </Field>
        <Field className={compact ? "sm:col-span-2" : undefined}>
          <Label htmlFor={`note-${slot?.id ?? "new"}`}>Note (optional)</Label>
          <div className={compact ? undefined : "sm:flex sm:h-[84px] sm:items-center"}>
            <Input
              id={`note-${slot?.id ?? "new"}`}
              name="note"
              placeholder="Lunch crew, coffee walk…"
              defaultValue={slot?.note ?? ""}
              maxLength={80}
            />
          </div>
        </Field>
        <div className={compact ? "sm:col-span-2" : "sm:mt-6 sm:flex sm:h-[84px] sm:items-center"}>
          <Button
            type="submit"
            variant={compact ? "soft" : "primary"}
            className="w-full lg:w-auto"
            disabled={isPending}
          >
            {slot ? (
              <Save aria-hidden="true" />
            ) : (
              <Plus aria-hidden="true" />
            )}
            {isPending ? "Saving…" : slot ? "Save changes" : "Add slot"}
          </Button>
        </div>
      </div>

      {state.error ? (
        <p
          role="alert"
          className="flex items-start gap-1.5 rounded-lg bg-error-container px-3 py-2 text-xs leading-5 text-on-error-container"
        >
          <AlertCircle className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
          {state.error}
        </p>
      ) : null}
    </form>
  );
}
