"use client";

import { useRef, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input, Label } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
} from "@/components/ui/select";
import { TimePicker } from "@/components/ui/time-picker";
import { formatMinutes } from "@/lib/utils";
import {
  formatShiftTimeRange,
  isOvernightShift,
  MAX_FLEXIBLE_SHIFTS,
  shiftDurationMinutes,
  type ShiftTypeValue,
} from "@/lib/shifts";

type EditableShift = {
  key: string;
  name: string;
  startTime: string;
  endTime: string;
};

export function ShiftEditor({
  shiftType: initialShiftType,
  fixedStartTime,
  fixedEndTime,
  flexibleShifts,
  idPrefix = "shift",
}: {
  shiftType: ShiftTypeValue;
  fixedStartTime?: string | null;
  fixedEndTime?: string | null;
  flexibleShifts?: { name: string; startTime: string; endTime: string }[];
  idPrefix?: string;
}) {
  const [shiftType, setShiftType] = useState<ShiftTypeValue>(initialShiftType);
  const [fixedStart, setFixedStart] = useState(fixedStartTime || "09:00");
  const [fixedEnd, setFixedEnd] = useState(fixedEndTime || "17:00");
  const nextKey = useRef(0);

  const makeKey = () => {
    const key = `${idPrefix}-shift-${nextKey.current}`;
    nextKey.current += 1;
    return key;
  };

  const [shifts, setShifts] = useState<EditableShift[]>(() => {
    if (flexibleShifts && flexibleShifts.length > 0) {
      return flexibleShifts.map((shift) => ({
        key: makeKey(),
        name: shift.name,
        startTime: shift.startTime,
        endTime: shift.endTime,
      }));
    }
    return [
      {
        key: makeKey(),
        name: "Shift 1",
        startTime: "09:00",
        endTime: "17:00",
      },
    ];
  });

  const updateShift = (
    key: string,
    field: "name" | "startTime" | "endTime",
    value: string,
  ) => {
    setShifts((previous) =>
      previous.map((shift) =>
        shift.key === key ? { ...shift, [field]: value } : shift,
      ),
    );
  };

  const addShift = () => {
    setShifts((previous) => {
      if (previous.length >= MAX_FLEXIBLE_SHIFTS) return previous;
      return [
        ...previous,
        {
          key: makeKey(),
          name: `Shift ${previous.length + 1}`,
          startTime: "09:00",
          endTime: "17:00",
        },
      ];
    });
  };

  const removeShift = (key: string) => {
    setShifts((previous) => previous.filter((shift) => shift.key !== key));
  };

  const fixedDuration = shiftDurationMinutes(fixedStart, fixedEnd);
  const serializedShifts = JSON.stringify(
    shifts.map((shift) => ({
      name: shift.name,
      startTime: shift.startTime,
      endTime: shift.endTime,
    })),
  );

  return (
    <div className="space-y-4">
      <Field>
        <Label htmlFor={`${idPrefix}-type`}>Shift type</Label>
        <Select
          name="shiftType"
          defaultValue={shiftType}
          onValueChange={(value) =>
            setShiftType(value === "FIXED" ? "FIXED" : "FLEXIBLE")
          }
          required
        >
          <SelectTrigger id={`${idPrefix}-type`} className="w-full" />
          <SelectContent>
            <SelectItem value="FIXED">Fixed shift</SelectItem>
            <SelectItem value="FLEXIBLE">Flexible shifts</SelectItem>
          </SelectContent>
        </Select>
      </Field>

      {shiftType === "FIXED" ? (
        <div className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field>
              <Label htmlFor={`${idPrefix}-fixed-start`}>From</Label>
              <TimePicker
                id={`${idPrefix}-fixed-start`}
                name="fixedStartTime"
                value={fixedStart}
                onValueChange={setFixedStart}
                required
              />
            </Field>
            <Field>
              <Label htmlFor={`${idPrefix}-fixed-end`}>To</Label>
              <TimePicker
                id={`${idPrefix}-fixed-end`}
                name="fixedEndTime"
                value={fixedEnd}
                onValueChange={setFixedEnd}
                required
              />
            </Field>
          </div>
          <p className="text-xs leading-5 text-on-surface-variant">
            {fixedDuration > 0
              ? `${formatShiftTimeRange(fixedStart, fixedEnd)} · ${formatMinutes(fixedDuration)} shift${
                  isOvernightShift(fixedStart, fixedEnd)
                    ? " · ends the next day"
                    : ""
                }`
              : "From and to times cannot be the same."}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          <input type="hidden" name="flexibleShifts" value={serializedShifts} />

          {shifts.length === 0 ? (
            <p className="rounded-xl bg-surface-container p-3 text-xs text-on-surface-variant">
              Add at least one shift so you can pick it each day.
            </p>
          ) : (
            <div className="space-y-3">
              {shifts.map((shift, index) => {
                const duration = shiftDurationMinutes(
                  shift.startTime,
                  shift.endTime,
                );
                return (
                  <div
                    key={shift.key}
                    className="space-y-3 rounded-xl border border-outline-variant bg-surface-container-lowest p-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-semibold text-on-surface">
                        Shift {index + 1}
                      </p>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[11px] font-semibold text-on-surface-variant">
                          {duration > 0 ? formatMinutes(duration) : "—"}
                        </span>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          aria-label={`Remove shift ${index + 1}`}
                          onClick={() => removeShift(shift.key)}
                        >
                          <Trash2 aria-hidden="true" />
                        </Button>
                      </div>
                    </div>

                    <Field>
                      <Label htmlFor={`${shift.key}-name`}>Shift name</Label>
                      <Input
                        id={`${shift.key}-name`}
                        value={shift.name}
                        onChange={(event) =>
                          updateShift(shift.key, "name", event.target.value)
                        }
                        placeholder={index === 0 ? "Morning" : "Evening"}
                        maxLength={40}
                        required
                      />
                    </Field>

                    <div className="grid gap-3 sm:grid-cols-2">
                      <Field>
                        <Label htmlFor={`${shift.key}-start`}>From</Label>
                        <TimePicker
                          id={`${shift.key}-start`}
                          value={shift.startTime}
                          onValueChange={(value) =>
                            updateShift(shift.key, "startTime", value)
                          }
                        />
                      </Field>
                      <Field>
                        <Label htmlFor={`${shift.key}-end`}>To</Label>
                        <TimePicker
                          id={`${shift.key}-end`}
                          value={shift.endTime}
                          onValueChange={(value) =>
                            updateShift(shift.key, "endTime", value)
                          }
                        />
                      </Field>
                    </div>

                    {duration > 0 ? (
                      <p className="text-xs text-on-surface-variant">
                        {formatShiftTimeRange(shift.startTime, shift.endTime)}
                        {isOvernightShift(shift.startTime, shift.endTime)
                          ? " · ends the next day"
                          : ""}
                      </p>
                    ) : (
                      <p className="text-xs text-error">
                        From and to times cannot be the same.
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          <Button
            type="button"
            variant="soft"
            size="sm"
            onClick={addShift}
            disabled={shifts.length >= MAX_FLEXIBLE_SHIFTS}
          >
            <Plus aria-hidden="true" />
            Add shift
          </Button>
          <p className="text-xs leading-5 text-on-surface-variant">
            Name each shift (for example Morning or Evening). You choose one
            shift each day and breaks are counted inside its hours.
          </p>
        </div>
      )}
    </div>
  );
}
