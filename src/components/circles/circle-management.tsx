"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { LogOut, Pencil, Save, UserMinus } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  leaveCircleAction,
  removeCircleMemberAction,
  renameCircleAction,
} from "@/lib/actions/circles";

export function EditableCircleName({
  circleId,
  name,
}: {
  circleId: string;
  name: string;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(name);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!editing) setDraft(name);
  }, [name, editing]);

  useEffect(() => {
    if (editing) {
      inputRef.current?.focus();
      inputRef.current?.select();
    }
  }, [editing]);

  function beginEditing() {
    setDraft(name);
    setError(null);
    setEditing(true);
  }

  function cancelEditing() {
    setEditing(false);
    setDraft(name);
    setError(null);
  }

  function saveName() {
    const trimmed = draft.trim();
    if (trimmed.length < 2) {
      setError("Enter a circle name.");
      return;
    }
    if (trimmed.length > 60) {
      setError("Keep the circle name under 60 characters.");
      return;
    }
    if (trimmed === name) {
      setEditing(false);
      return;
    }

    setError(null);
    const formData = new FormData();
    formData.set("circleId", circleId);
    formData.set("name", trimmed);

    startTransition(async () => {
      const result = await renameCircleAction(
        { error: null, message: null, renamedAt: null },
        formData,
      );
      if (result.error) {
        setError(result.error);
        return;
      }
      setDraft(trimmed);
      setEditing(false);
    });
  }

  if (!editing) {
    return (
      <span className="inline-flex max-w-full items-center gap-2 align-middle">
        <span className="min-w-0 break-words">{name}</span>
        <Button
          type="button"
          size="icon-sm"
          variant="ghost"
          onClick={beginEditing}
          aria-label="Edit circle name"
          title="Edit circle name"
          className="shrink-0 text-on-surface-variant hover:text-primary"
        >
          <Pencil aria-hidden="true" />
        </Button>
      </span>
    );
  }

  return (
    <span className="inline-flex max-w-full flex-wrap items-center gap-2 align-middle">
      <input
        ref={inputRef}
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            saveName();
          } else if (event.key === "Escape") {
            event.preventDefault();
            cancelEditing();
          }
        }}
        maxLength={60}
        disabled={isPending}
        aria-label="Circle name"
        aria-invalid={error ? true : undefined}
        className="h-[46px] w-[min(22rem,65vw)] min-w-0 rounded-md border border-outline-variant bg-surface-container-lowest px-3 font-display text-[34px] font-bold leading-[38px] tracking-[-0.035em] text-on-background focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 disabled:opacity-60 sm:h-[56px] sm:w-[28rem] sm:text-[42px] sm:leading-[46px]"
      />
      <Button
        type="button"
        size="icon-sm"
        variant="primary"
        onClick={saveName}
        disabled={isPending || draft.trim().length < 2}
        aria-label="Save circle name"
        title="Save circle name"
        className="shrink-0"
      >
        <Save aria-hidden="true" />
      </Button>
      {error ? (
        <span
          role="alert"
          className="basis-full font-sans text-xs font-medium tracking-normal text-error"
        >
          {error}
        </span>
      ) : null}
    </span>
  );
}

export function KickMemberButton({
  membershipId,
  memberName,
  circleName,
}: {
  membershipId: string;
  memberName: string;
  circleName: string;
}) {
  return (
    <form
      action={removeCircleMemberAction}
      onSubmit={(event) => {
        if (
          !window.confirm(`Remove ${memberName} from ${circleName}?`)
        ) {
          event.preventDefault();
        }
      }}
    >
      <input type="hidden" name="membershipId" value={membershipId} />
      <Button
        type="submit"
        size="icon-sm"
        variant="ghost"
        className="text-on-surface-variant hover:text-error"
        aria-label={`Remove ${memberName} from ${circleName}`}
        title={`Remove ${memberName}`}
      >
        <UserMinus aria-hidden="true" />
      </Button>
    </form>
  );
}

export function LeaveCircleButton({
  circleId,
  circleName,
  isOwner,
  memberCount,
}: {
  circleId: string;
  circleName: string;
  isOwner: boolean;
  memberCount: number;
}) {
  const confirmMessage =
    isOwner && memberCount > 1
      ? `Leave ${circleName}? Ownership will pass to the earliest-joined remaining member.`
      : isOwner
        ? `Leave ${circleName}? You are the only member, so the circle will be deleted.`
        : `Leave ${circleName}?`;

  return (
    <form
      action={leaveCircleAction}
      onSubmit={(event) => {
        if (!window.confirm(confirmMessage)) {
          event.preventDefault();
        }
      }}
    >
      <input type="hidden" name="circleId" value={circleId} />
      <Button
        type="submit"
        size="sm"
        variant="outline"
        className="text-error hover:text-error"
      >
        <LogOut aria-hidden="true" />
        Leave circle
      </Button>
    </form>
  );
}
