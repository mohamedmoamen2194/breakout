"use client";

import Link from "next/link";
import {
  useActionState,
  useEffect,
  useOptimistic,
  useState,
  useTransition,
} from "react";
import { AlertCircle, ArrowRight } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button, buttonVariants } from "@/components/ui/button";
import { FixedShiftSummary } from "@/components/shifts/fixed-shift-summary";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
} from "@/components/ui/select";
import {
  clearDailyShiftAction,
  setDailyShiftAction,
  type DailyShiftActionState,
} from "@/lib/actions/shifts";
import {
  formatShiftTimeRange,
  getShiftElapsedMinutes,
  getShiftWindow,
  type ShiftTypeValue,
} from "@/lib/shifts";
import { cn, getZonedDateKey } from "@/lib/utils";

const initialState: DailyShiftActionState = {
  error: null,
  message: null,
  savedAt: null,
};

type SelectedShift = {
  dayKey: string;
  shiftId: string | null;
  name: string;
  startTime: string;
  endTime: string;
  durationMinutes: number;
  windowStart: string;
  windowEnd: string;
  elapsedMinutes: number;
};

export function DailyShiftPicker({
  options,
  selected,
  shiftType,
  nowIso,
  timeZone,
}: {
  options: {
    value: string;
    name: string;
    startTime: string;
    endTime: string;
    durationMinutes: number;
  }[];
  selected: SelectedShift | null;
  shiftType: ShiftTypeValue;
  nowIso: string;
  timeZone: string;
}) {
  const [optimisticSelected, setOptimisticSelected] = useOptimistic<
    SelectedShift | null,
    SelectedShift | null
  >(selected, (_current, next) => next);

  const submitShift = async (
    previous: DailyShiftActionState,
    formData: FormData,
  ) => {
    const shiftId = formData.get("shiftId");
    if (typeof shiftId === "string" && shiftId) {
      const option = options.find((item) => item.value === shiftId);
      if (option) {
        const dayKey = getZonedDateKey(new Date(), timeZone);
        const window = getShiftWindow(
          dayKey,
          option.startTime,
          option.endTime,
          timeZone,
        );
        setOptimisticSelected({
          dayKey,
          shiftId: shiftId === "fixed" ? null : shiftId,
          name: option.name,
          startTime: option.startTime,
          endTime: option.endTime,
          durationMinutes: option.durationMinutes,
          windowStart: window.start.toISOString(),
          windowEnd: window.end.toISOString(),
          elapsedMinutes: getShiftElapsedMinutes({
            windowStart: window.start,
            windowEnd: window.end,
            durationMinutes: option.durationMinutes,
          }),
        });
      }
    }

    return setDailyShiftAction(previous, formData);
  };

  const [state, formAction, isPending] = useActionState(
    submitShift,
    initialState,
  );
  const [, startClearing] = useTransition();
  const [animateCard, setAnimateCard] = useState(false);
  const [changing, setChanging] = useState(false);
  const [nowMs, setNowMs] = useState(() => new Date(nowIso).getTime());

  useEffect(() => {
    if (state.savedAt) {
      setAnimateCard(true);
      setChanging(false);
    }
  }, [state.savedAt]);

  useEffect(() => {
    if (!optimisticSelected) {
      setChanging(false);
    }
  }, [optimisticSelected]);

  useEffect(() => {
    const interval = window.setInterval(() => {
      setNowMs(Date.now());
    }, 30_000);
    return () => window.clearInterval(interval);
  }, []);

  const matchingOption = optimisticSelected
    ? (optimisticSelected.shiftId
        ? options.find(
            (option) => option.value === optimisticSelected.shiftId,
          )
        : undefined) ??
      options.find(
        (option) =>
          option.name === optimisticSelected.name &&
          option.startTime === optimisticSelected.startTime &&
          option.endTime === optimisticSelected.endTime,
      )
    : undefined;
  const defaultValue = changing
    ? (options[0]?.value ?? "")
    : (matchingOption?.value ?? options[0]?.value ?? "");
  const selectKey = `${optimisticSelected?.dayKey ?? "none"}-${defaultValue}-${options.length}`;
  const showSummary = Boolean(optimisticSelected) && !changing;
  const insideSelectedShift =
    optimisticSelected !== null &&
    nowMs >= new Date(optimisticSelected.windowStart).getTime() &&
    nowMs < new Date(optimisticSelected.windowEnd).getTime();

  return (
    <div id="today-shift" style={{ perspective: "1200px" }}>
      {showSummary && optimisticSelected ? (
        <div
          key={`summary-${optimisticSelected.shiftId ?? optimisticSelected.name}-${optimisticSelected.dayKey}`}
          className={cn(animateCard && "animate-shift-card-roll")}
        >
          <FixedShiftSummary
            shift={{
              name: optimisticSelected.name,
              startTime: optimisticSelected.startTime,
              endTime: optimisticSelected.endTime,
              durationMinutes: optimisticSelected.durationMinutes,
              windowStart: optimisticSelected.windowStart,
              windowEnd: optimisticSelected.windowEnd,
            }}
            initialElapsedMinutes={optimisticSelected.elapsedMinutes}
            action={
              !insideSelectedShift ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isPending}
                  onClick={() => {
                    setAnimateCard(true);
                    setChanging(true);
                    startClearing(async () => {
                      try {
                        await clearDailyShiftAction();
                      } catch {
                        setChanging(false);
                      }
                    });
                  }}
                  className="h-7 px-3 text-xs border-success text-success hover:bg-success-container hover:text-on-success-container"
                >
                  Change shift
                </Button>
              ) : undefined
            }
          />
        </div>
      ) : (
        <div key="picker" className={cn(animateCard && "animate-shift-card-roll")}>
          <Card
            padding="lg"
            className="space-y-3 border-2 border-primary shadow-[4px_4px_0_0_var(--primary)]"
          >
            <form
              action={formAction}
              className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between"
            >
              <div className="min-w-0 space-y-1">
                <p className="label-overline text-primary">
                  Choose today&apos;s shift
                </p>
                <p className="font-display text-xl font-semibold text-on-surface">
                  Which shift are you working today?
                </p>
                <p className="text-sm leading-6 text-on-surface-variant">
                  {shiftType === "FIXED"
                    ? "Confirm your fixed shift so today's breaks are counted over its hours."
                    : "Pick one of your shifts so today's break allowance is counted over its hours."}
                </p>
              </div>

              {options.length > 0 ? (
                <div className="flex flex-col gap-2 sm:w-auto sm:flex-row sm:items-center">
                  <Select
                    key={selectKey}
                    name="shiftId"
                    defaultValue={defaultValue}
                    required
                  >
                    <SelectTrigger className="w-full sm:w-64" />
                    <SelectContent>
                      {options.map((option) => (
                        <SelectItem key={option.value} value={option.value}>
                          {option.name} ·{" "}
                          {formatShiftTimeRange(
                            option.startTime,
                            option.endTime,
                          )}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Button
                    type="submit"
                    variant="primary"
                    size="sm"
                    disabled={isPending}
                    className="w-full sm:w-auto"
                  >
                    {isPending ? "Saving…" : "Use this shift"}
                  </Button>
                </div>
              ) : (
                <Link
                  href="/profile"
                  className={buttonVariants({ variant: "outline", size: "sm" })}
                >
                  Set up shifts in profile
                  <ArrowRight aria-hidden="true" />
                </Link>
              )}
            </form>

            {state.error ? (
              <p
                role="alert"
                className="flex items-start gap-1.5 text-xs leading-5 text-error"
              >
                <AlertCircle
                  className="mt-0.5 size-3.5 shrink-0"
                  aria-hidden="true"
                />
                {state.error}
              </p>
            ) : null}

          </Card>
        </div>
      )}
    </div>
  );
}
