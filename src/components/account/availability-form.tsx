"use client";

import { useActionState } from "react";
import { AlertCircle, CheckCircle2, EyeOff, Radio } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input, Label } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
} from "@/components/ui/select";
import {
  clearAvailabilityAction,
  updateAvailabilityAction,
  type ProfileActionState,
} from "@/lib/actions/profile";

const initialState: ProfileActionState = { error: null, message: null };

export function AvailabilityForm({
  current,
}: {
  current: {
    status: string;
    note: string | null;
    expiresAtLabel: string | null;
  } | null;
}) {
  const [state, formAction, isPending] = useActionState(
    updateAvailabilityAction,
    initialState,
  );

  return (
    <div className="space-y-4">
      {current ? (
        <div className="flex items-center justify-between gap-3 rounded-xl bg-surface-container p-3">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-on-surface">
              {current.status.replace("_", " ")}
            </p>
            <p className="truncate text-xs text-on-surface-variant">
              {current.note ?? "No note"} · until{" "}
              {current.expiresAtLabel ?? "further notice"}
            </p>
          </div>
          <form action={clearAvailabilityAction}>
            <Button type="submit" variant="ghost" size="sm">
              <EyeOff aria-hidden="true" />
              Stop sharing
            </Button>
          </form>
        </div>
      ) : (
        <p className="text-xs leading-5 text-on-surface-variant">
          You are not sharing availability right now.
        </p>
      )}

      <form action={formAction} className="space-y-3">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field>
            <Label htmlFor="status">Status</Label>
            <Select name="status" defaultValue="AVAILABLE">
              <SelectTrigger />
              <SelectContent>
                <SelectItem value="AVAILABLE">Available</SelectItem>
                <SelectItem value="ON_BREAK">On break</SelectItem>
                <SelectItem value="BUSY">Busy</SelectItem>
                <SelectItem value="AWAY">Away</SelectItem>
              </SelectContent>
            </Select>
          </Field>
          <Field>
            <Label htmlFor="duration">Visible for</Label>
            <Select name="duration" defaultValue="60">
              <SelectTrigger />
              <SelectContent>
                <SelectItem value="30">30 minutes</SelectItem>
                <SelectItem value="60">1 hour</SelectItem>
                <SelectItem value="120">2 hours</SelectItem>
                <SelectItem value="240">4 hours</SelectItem>
                <SelectItem value="480">Rest of day</SelectItem>
              </SelectContent>
            </Select>
          </Field>
        </div>

        <Field>
          <Label htmlFor="note">Note (optional)</Label>
          <Input
            id="note"
            name="note"
            placeholder="Free for a coffee walk"
            maxLength={120}
          />
        </Field>

          <Field>
            <Label htmlFor="audience">Who can see it</Label>
            <Select name="audience" defaultValue="CIRCLE">
              <SelectTrigger />
              <SelectContent>
                <SelectItem value="CIRCLE">People in my circles</SelectItem>
                <SelectItem value="ORGANIZATION">My organization</SelectItem>
              </SelectContent>
            </Select>
          </Field>

        {state.error ? (
          <p className="flex items-start gap-1.5 text-xs text-error" role="alert">
            <AlertCircle className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
            {state.error}
          </p>
        ) : null}
        {state.message ? (
          <p className="flex items-start gap-1.5 text-xs text-success" role="status">
            <CheckCircle2 className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
            {state.message}
          </p>
        ) : null}

        <Button type="submit" variant="soft" size="sm" disabled={isPending}>
          <Radio aria-hidden="true" />
          {isPending ? "Updating…" : "Share availability"}
        </Button>
      </form>
    </div>
  );
}
