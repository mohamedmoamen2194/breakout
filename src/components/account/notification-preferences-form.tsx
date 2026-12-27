"use client";

import { useActionState } from "react";
import { AlertCircle, CheckCircle2, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BrowserNotificationStatus } from "@/components/notifications/browser-notification-status";
import {
  updateNotificationPreferencesAction,
  type ProfileActionState,
} from "@/lib/actions/profile";

const initialState: ProfileActionState = { error: null, message: null };

const CATEGORIES = [
  {
    key: "break",
    title: "Break reminders",
    description: "Warnings, overtime, and completed break records.",
  },
  {
    key: "circles",
    title: "Circle activity",
    description: "New messages, food suggestions, and poll updates.",
  },
  {
    key: "invitations",
    title: "Invitations & requests",
    description: "Circle invitations and join request decisions.",
  },
] as const;

export function NotificationPreferencesForm({
  preferences,
}: {
  preferences: Record<string, boolean>;
}) {
  const [state, formAction, isPending] = useActionState(
    updateNotificationPreferencesAction,
    initialState,
  );

  return (
    <form action={formAction} className="space-y-4">
      <ul className="space-y-3">
        {CATEGORIES.map((category) => (
          <li key={category.key} className="flex items-start gap-3">
            <input
              id={`category-${category.key}`}
              name={`category-${category.key}`}
              type="checkbox"
              defaultChecked={preferences[category.key] ?? true}
              className="mt-1 size-4 rounded border-outline accent-primary"
            />
            <label htmlFor={`category-${category.key}`} className="min-w-0 flex-1">
              <span className="block text-sm font-medium text-on-surface">
                {category.title}
              </span>
              <span className="block text-xs leading-5 text-on-surface-variant">
                {category.description}
              </span>
            </label>
          </li>
        ))}
      </ul>

      <div className="space-y-2 rounded-lg border border-outline-variant bg-surface-container-low px-3 py-2.5">
        <p className="text-xs font-semibold text-on-surface">
          Browser notifications
        </p>
        <BrowserNotificationStatus />
      </div>

      <p className="text-xs leading-5 text-on-surface-variant">
        In-app notifications are always stored for enabled categories. Browser
        notifications need permission on each device you use.
      </p>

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
        {isPending ? "Saving…" : "Save preferences"}
      </Button>
    </form>
  );
}
