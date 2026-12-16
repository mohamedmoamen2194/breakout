"use client";

import { useActionState } from "react";
import { AlertCircle, CheckCircle2, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input, Label } from "@/components/ui/input";
import { ShiftEditor } from "@/components/shifts/shift-editor";
import type { ShiftTypeValue } from "@/lib/shifts";
import {
  updatePersonalBreakSettingsAction,
  type ProfileActionState,
} from "@/lib/actions/profile";

const initialState: ProfileActionState = { error: null, message: null };

export function PersonalSettingsForm({
  dailyAllowanceMinutes,
  warningThresholdMinutes,
  allowUnscheduledBreaks,
  shiftType,
  fixedStartTime,
  fixedEndTime,
  flexibleShifts,
}: {
  dailyAllowanceMinutes: number;
  warningThresholdMinutes: number;
  allowUnscheduledBreaks: boolean;
  shiftType: ShiftTypeValue;
  fixedStartTime: string | null;
  fixedEndTime: string | null;
  flexibleShifts: { name: string; startTime: string; endTime: string }[];
}) {
  const [state, formAction, isPending] = useActionState(
    updatePersonalBreakSettingsAction,
    initialState,
  );

  return (
    <form action={formAction} className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field>
          <Label htmlFor="dailyAllowanceMinutes">
            Daily allowance (minutes)
          </Label>
            <Input
            id="dailyAllowanceMinutes"
            name="dailyAllowanceMinutes"
            type="number"
            min={15}
            max={480}
            step={1}
            defaultValue={dailyAllowanceMinutes}
            required
          />
        </Field>
        <Field>
          <Label htmlFor="warningThresholdMinutes">
            Warning threshold (minutes)
          </Label>
          <Input
            id="warningThresholdMinutes"
            name="warningThresholdMinutes"
            type="number"
            min={0}
            max={60}
            step={1}
            defaultValue={warningThresholdMinutes}
            required
          />
        </Field>
      </div>

      <ShiftEditor
        idPrefix="profile"
        shiftType={shiftType}
        fixedStartTime={fixedStartTime}
        fixedEndTime={fixedEndTime}
        flexibleShifts={flexibleShifts}
      />

      <label className="flex items-start gap-3 rounded-xl bg-surface-container p-3">
        <input
          name="allowUnscheduledBreaks"
          type="checkbox"
          defaultChecked={allowUnscheduledBreaks}
          className="mt-1 size-4 rounded border-outline accent-primary"
        />
        <span>
          <span className="block text-sm font-medium text-on-surface">
            Allow unscheduled breaks
          </span>
          <span className="block text-xs leading-5 text-on-surface-variant">
            Start a break without a planned slot.
          </span>
        </span>
      </label>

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
        {isPending ? "Saving…" : "Save break settings"}
      </Button>
    </form>
  );
}
