"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useActionState } from "react";
import { AlertCircle, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input, Label } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
} from "@/components/ui/select";
import { ShiftEditor } from "@/components/shifts/shift-editor";
import { registerAction, type AuthState, getOrganizations } from "@/lib/actions/auth";

type Organization = { id: string; name: string };

const initialState: AuthState = { error: null };

export function RegisterForm() {
  const [state, formAction, isPending] = useActionState(
    registerAction,
    initialState,
  );
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [selectedOrgId, setSelectedOrgId] = useState<string>("none");
  const [newOrganizationName, setNewOrganizationName] = useState("");

  useEffect(() => {
    getOrganizations()
      .then((orgs) => setOrganizations(orgs))
      .catch(() => {});
  }, []);

  const showNewOrgInput = selectedOrgId === "create-new";

  return (
    <div className="space-y-7">
      <div className="space-y-2">
        <p className="label-overline text-primary">Start here</p>
        <h2 className="font-display text-[32px] font-bold leading-[38px] tracking-[-0.025em] text-on-background">
          Create your account
        </h2>
        <p className="text-sm leading-6 text-on-surface-variant">
          Track breaks on your own, or join a company workspace later. Social
          features are always optional.
        </p>
      </div>

      <form action={formAction} className="space-y-4">
        <Field>
          <Label htmlFor="displayName">Full name</Label>
          <Input
            id="displayName"
            name="displayName"
            autoComplete="name"
            placeholder="Alex Morgan"
            required
          />
        </Field>
        <Field>
          <Label htmlFor="email">Work or personal email</Label>
          <Input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            placeholder="you@company.com"
            required
          />
        </Field>

        <Field>
          <Label htmlFor="timezone">Timezone</Label>
          <p className="text-xs text-on-surface-variant">
            Used to show break times and timestamps in your local time.
          </p>
          <Select name="timezone" defaultValue="UTC" required>
            <SelectTrigger className="w-full" />
            <SelectContent>
              <SelectItem value="Africa/Cairo">Egypt (Cairo)</SelectItem>
              <SelectItem value="UTC">UTC</SelectItem>
              <SelectItem value="Europe/London">London (GMT)</SelectItem>
              <SelectItem value="Europe/Paris">Paris (CET)</SelectItem>
              <SelectItem value="America/New_York">New York (ET)</SelectItem>
              <SelectItem value="Asia/Dubai">Dubai (GST)</SelectItem>
              <SelectItem value="Asia/Kolkata">Kolkata (IST)</SelectItem>
              <SelectItem value="Australia/Sydney">Sydney (AEST)</SelectItem>
            </SelectContent>
          </Select>
        </Field>

        <Field>
          <Label htmlFor="organization">Organization</Label>
          <p className="text-xs text-on-surface-variant">
            Join an existing workspace or create a new one.
          </p>
          <Select
            name="organizationId"
            defaultValue="none"
            onValueChange={setSelectedOrgId}
            required
          >
            <SelectTrigger className="w-full" />
            <SelectContent>
              <SelectItem value="none" className="text-on-surface-variant">
                None — personal breaks only
              </SelectItem>
              {organizations.map((org) => (
                <SelectItem key={org.id} value={org.id}>
                  {org.name}
                </SelectItem>
              ))}
              <SelectItem
                value="create-new"
                className="flex items-center gap-2 text-primary"
              >
                <Plus className="size-4 shrink-0" aria-hidden="true" />
                Create a new organization…
              </SelectItem>
            </SelectContent>
          </Select>

          {showNewOrgInput && (
            <Field className="mt-3">
              <Label htmlFor="newOrganizationName">Organization name</Label>
              <Input
                id="newOrganizationName"
                name="newOrganizationName"
                autoComplete="organization"
                placeholder="Northwind Studio"
                defaultValue={newOrganizationName}
                onChange={(e) => setNewOrganizationName(e.target.value)}
                required
              />
            </Field>
          )}
        </Field>

        <div className="space-y-4 rounded-xl border border-outline-variant bg-surface-container-low p-4">
          <div className="space-y-1">
            <p className="text-sm font-semibold text-on-surface">Break setup</p>
            <p className="text-xs leading-5 text-on-surface-variant">
              Set your daily break allowance and how your shifts work.
            </p>
          </div>

          <Field>
            <Label htmlFor="dailyAllowanceMinutes">
              Daily break allowance (minutes)
            </Label>
            <Input
              id="dailyAllowanceMinutes"
              name="dailyAllowanceMinutes"
              type="number"
              min={15}
              max={480}
              step={1}
              defaultValue={60}
              required
            />
            <p className="text-xs text-on-surface-variant">
              Between 15 minutes and 8 hours per workday.
            </p>
          </Field>

          <ShiftEditor
            idPrefix="register"
            shiftType="FLEXIBLE"
            fixedStartTime="09:00"
            fixedEndTime="17:00"
            flexibleShifts={[
              { name: "Shift 1", startTime: "09:00", endTime: "17:00" },
            ]}
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field>
            <Label htmlFor="password">Password</Label>
            <Input
              id="password"
              name="password"
              type="password"
              autoComplete="new-password"
              placeholder="At least 8 characters"
              minLength={8}
              required
            />
          </Field>
          <Field>
            <Label htmlFor="confirmPassword">Confirm password</Label>
            <Input
              id="confirmPassword"
              name="confirmPassword"
              type="password"
              autoComplete="new-password"
              placeholder="Repeat password"
              minLength={8}
              required
            />
          </Field>
        </div>

        {state.error ? (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl bg-error-container px-3.5 py-3 text-sm text-on-error-container"
          >
            <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <span>{state.error}</span>
          </div>
        ) : null}

        <Button type="submit" size="lg" className="w-full" disabled={isPending}>
          {isPending ? "Creating your account…" : "Create account"}
        </Button>
      </form>

      <p className="text-xs leading-5 text-on-surface-variant">
        Email verification is not required in this development build. By
        creating an account you agree to keep break records honest for your own
        benefit.
      </p>

      <p className="text-sm text-on-surface-variant">
        Already have an account?{" "}
        <Link href="/login" className="font-semibold text-primary hover:underline">
          Sign in
        </Link>
      </p>
    </div>
  );
}
