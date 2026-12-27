"use client";

import { BookmarkPlus, Check, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  applySavedPlanAction,
  deleteSavedPlanAction,
  setSavedPlanAlwaysKeepAction,
} from "@/lib/actions/saved-plans";
import { formatMinutes, formatTimeLabel } from "@/lib/utils";

export type SavedPlanListItem = {
  id: string;
  name: string;
  alwaysKeep: boolean;
  slots: {
    time: string;
    duration: number;
    note: string | null;
  }[];
};

export function SavedPlansList({ plans }: { plans: SavedPlanListItem[] }) {
  if (plans.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-outline-variant px-4 py-5 text-center">
        <BookmarkPlus
          className="mx-auto size-5 text-on-surface-variant"
          aria-hidden="true"
        />
        <p className="mt-2 text-sm font-semibold text-on-surface">
          No saved plans yet
        </p>
        <p className="mt-1 text-xs leading-5 text-on-surface-variant">
          Save today&apos;s plan or a plan shared in a circle to reuse it later.
        </p>
      </div>
    );
  }

  return (
    <ul className="space-y-3">
      {plans.map((plan) => {
        const totalMinutes = plan.slots.reduce(
          (total, slot) => total + slot.duration,
          0,
        );

        return (
          <li
            key={plan.id}
            className="space-y-3 rounded-xl border border-outline-variant bg-surface-container-lowest p-3"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-on-surface">
                  {plan.name}
                </p>
                <p className="text-xs text-on-surface-variant">
                  {plan.slots.length}{" "}
                  {plan.slots.length === 1 ? "slot" : "slots"} ·{" "}
                  {formatMinutes(totalMinutes)}
                </p>
              </div>
              {plan.alwaysKeep ? (
                <Badge variant="secondary" size="sm">
                  Always on
                </Badge>
              ) : null}
            </div>

            <ul className="space-y-1">
              {plan.slots.map((slot, index) => (
                <li
                  key={`${slot.time}-${slot.duration}-${index}`}
                  className="flex items-center justify-between gap-2 rounded-lg bg-surface-container px-2.5 py-1.5 text-xs"
                >
                  <span className="font-mono font-semibold text-on-surface">
                    {formatTimeLabel(slot.time)} · {formatMinutes(slot.duration)}
                  </span>
                  {slot.note ? (
                    <span className="truncate text-on-surface-variant">
                      {slot.note}
                    </span>
                  ) : null}
                </li>
              ))}
            </ul>

            <form action={setSavedPlanAlwaysKeepAction}>
              <input type="hidden" name="planId" value={plan.id} />
              <label className="flex cursor-pointer items-start gap-2">
                <input
                  type="checkbox"
                  name="alwaysKeep"
                  defaultChecked={plan.alwaysKeep}
                  onChange={(event) => event.currentTarget.form?.requestSubmit()}
                  className="mt-0.5 size-4 shrink-0 accent-[var(--primary)]"
                />
                <span className="text-xs leading-4 text-on-surface-variant">
                  <span className="font-semibold text-on-surface">
                    Always keep this plan
                  </span>{" "}
                  · auto-apply every day
                </span>
              </label>
            </form>

            <div className="flex items-center gap-2">
              <form action={applySavedPlanAction} className="min-w-0 flex-1">
                <input type="hidden" name="planId" value={plan.id} />
                <Button
                  type="submit"
                  variant="primary-container"
                  size="sm"
                  className="w-full"
                >
                  <Check aria-hidden="true" />
                  Apply plan
                </Button>
              </form>
              <form action={deleteSavedPlanAction}>
                <input type="hidden" name="planId" value={plan.id} />
                <Button
                  type="submit"
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Delete ${plan.name}`}
                >
                  <Trash2 aria-hidden="true" />
                </Button>
              </form>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
