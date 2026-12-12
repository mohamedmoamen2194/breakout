"use client";

import { useActionState } from "react";
import { AlertCircle, CheckCircle2, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input, Label, Textarea } from "@/components/ui/input";
import {
  updateProfileAction,
  type ProfileActionState,
} from "@/lib/actions/profile";

const initialState: ProfileActionState = { error: null, message: null };

export function ProfileForm({
  displayName,
  bio,
}: {
  displayName: string;
  bio: string;
}) {
  const [state, formAction, isPending] = useActionState(
    updateProfileAction,
    initialState,
  );

  return (
    <form action={formAction} className="space-y-3">
      <Field>
        <Label htmlFor="displayName">Display name</Label>
        <Input
          id="displayName"
          name="displayName"
          defaultValue={displayName}
          maxLength={60}
          required
        />
      </Field>
      <Field>
        <Label htmlFor="bio">Short bio</Label>
        <Textarea
          id="bio"
          name="bio"
          defaultValue={bio}
          maxLength={280}
          placeholder="A line about you — coffee order, favourite break spot…"
          className="min-h-20"
        />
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
        <Save aria-hidden="true" />
        {isPending ? "Saving…" : "Save profile"}
      </Button>
    </form>
  );
}
