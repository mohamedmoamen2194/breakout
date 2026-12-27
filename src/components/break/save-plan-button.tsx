"use client";

import { useActionState, useId, useState } from "react";
import { AlertCircle, BookmarkPlus, CheckCircle2, Save, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input, Label } from "@/components/ui/input";
import {
  saveCurrentPlanAction,
  saveSharedPlanAction,
  type SavePlanActionState,
} from "@/lib/actions/saved-plans";

const initialState: SavePlanActionState = {
  error: null,
  message: null,
  savedAt: null,
};

function SavePlanControl({
  action,
  hiddenFields,
  disabled = false,
  disabledReason,
}: {
  action: (
    previous: SavePlanActionState,
    formData: FormData,
  ) => Promise<SavePlanActionState>;
  hiddenFields?: Record<string, string>;
  disabled?: boolean;
  disabledReason?: string;
}) {
  const [open, setOpen] = useState(false);
  const [state, formAction, isPending] = useActionState(action, initialState);
  const inputId = useId();

  return (
    <div className="space-y-2">
      <Button
        type="button"
        variant="soft"
        size="sm"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        disabled={disabled}
        title={disabled ? disabledReason : undefined}
      >
        {open ? <X aria-hidden="true" /> : <BookmarkPlus aria-hidden="true" />}
        {open ? "Close" : "Save plan"}
      </Button>

      {open ? (
        <form
          action={formAction}
          className="space-y-3 rounded-xl border border-outline-variant bg-surface-container-lowest p-3"
        >
          {hiddenFields
            ? Object.entries(hiddenFields).map(([name, value]) => (
                <input key={name} type="hidden" name={name} value={value} />
              ))
            : null}

          <Field>
            <Label htmlFor={inputId}>Plan name</Label>
            <Input
              id={inputId}
              name="name"
              placeholder="My usual break plan"
              maxLength={50}
              required
            />
          </Field>

          <label className="flex cursor-pointer items-start gap-2 rounded-lg bg-surface-container p-2.5">
            <input
              type="checkbox"
              name="alwaysKeep"
              className="mt-0.5 size-4 shrink-0 accent-[var(--primary)]"
            />
            <span className="space-y-0.5">
              <span className="block text-xs font-semibold text-on-surface">
                Always keep the plan
              </span>
              <span className="block text-[11px] leading-4 text-on-surface-variant">
                Auto-apply this plan every day once your shift is set.
              </span>
            </span>
          </label>

          {state.error ? (
            <p
              role="alert"
              className="flex items-start gap-1.5 rounded-lg bg-error-container px-3 py-2 text-xs leading-5 text-on-error-container"
            >
              <AlertCircle
                className="mt-0.5 size-3.5 shrink-0"
                aria-hidden="true"
              />
              {state.error}
            </p>
          ) : null}
          {state.message ? (
            <p
              role="status"
              className="flex items-start gap-1.5 rounded-lg bg-success-container px-3 py-2 text-xs leading-5 text-on-success-container"
            >
              <CheckCircle2
                className="mt-0.5 size-3.5 shrink-0"
                aria-hidden="true"
              />
              {state.message}
            </p>
          ) : null}

          <Button type="submit" size="sm" disabled={isPending}>
            <Save aria-hidden="true" />
            {isPending ? "Saving…" : "Save plan"}
          </Button>
        </form>
      ) : null}
    </div>
  );
}

export function SaveCurrentPlanButton({ slotCount }: { slotCount: number }) {
  return (
    <SavePlanControl
      action={saveCurrentPlanAction}
      disabled={slotCount === 0}
      disabledReason="Add a planned slot before saving this plan."
    />
  );
}

export function SaveSharedPlanButton({
  circleId,
  messageId,
}: {
  circleId: string;
  messageId: string;
}) {
  return (
    <SavePlanControl
      action={saveSharedPlanAction}
      hiddenFields={{ circleId, messageId }}
    />
  );
}
