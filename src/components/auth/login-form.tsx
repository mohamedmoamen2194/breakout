"use client";

import Link from "next/link";
import { useActionState, useRef } from "react";
import { AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input, Label } from "@/components/ui/input";
import { loginAction, type AuthState } from "@/lib/actions/auth";

const initialState: AuthState = { error: null };

export function LoginForm({ nextPath }: { nextPath?: string }) {
  const [state, formAction, isPending] = useActionState(
    loginAction,
    initialState,
  );
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);

  return (
    <div className="space-y-7">
      <div className="space-y-2">
        <p className="label-overline text-primary">Welcome back</p>
        <h2 className="font-display text-[32px] font-bold leading-[38px] tracking-[-0.025em] text-on-background">
          Sign in to BreakOut
        </h2>
        <p className="text-sm leading-6 text-on-surface-variant">
          Pick up your break where you left off.
          {nextPath ? " You will be returned to the page you requested." : null}
        </p>
      </div>

      <form action={formAction} className="space-y-4">
        <Field>
          <Label htmlFor="email">Email</Label>
          <Input
            ref={emailRef}
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            placeholder="you@company.com"
            required
          />
        </Field>
        <Field>
          <Label htmlFor="password">Password</Label>
          <Input
            ref={passwordRef}
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            placeholder="Your password"
            required
          />
        </Field>

        {state.error ? (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-md bg-error-container px-3.5 py-3 text-sm text-on-error-container"
          >
            <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <span>{state.error}</span>
          </div>
        ) : null}

        <Button type="submit" size="lg" className="w-full" disabled={isPending}>
          {isPending ? "Signing in…" : "Sign in"}
        </Button>
      </form>

      <div className="rounded-lg border border-outline-variant bg-surface-container-low p-4">
        <p className="text-xs font-semibold uppercase tracking-[0.12em] text-on-surface-variant">
          Demo workspace
        </p>
        <p className="mt-1 text-sm leading-5 text-on-surface-variant">
          Use <span className="font-semibold text-on-surface">alex@breakroom.app</span>{" "}
          with password{" "}
          <span className="font-semibold text-on-surface">breakroom123</span> to
          explore a seeded team.
        </p>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="mt-3"
          onClick={() => {
            if (emailRef.current) emailRef.current.value = "alex@breakroom.app";
            if (passwordRef.current)
              passwordRef.current.value = "breakroom123";
          }}
        >
          Fill demo credentials
        </Button>
      </div>

      <p className="text-sm text-on-surface-variant">
        New to BreakOut?{" "}
        <Link href="/register" className="font-semibold text-primary hover:underline">
          Create an account
        </Link>
      </p>
    </div>
  );
}
