"use client";

import { useEffect, useState } from "react";
import { ArrowLeft, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";

export function ErrorPage({
  error,
  reset,
}: {
  error: Error;
  reset: () => void;
}) {
  const [errorInfo, setErrorInfo] = useState<{ message: string; stack?: string } | null>(null);

  useEffect(() => {
    setErrorInfo({
      message: error.message ?? "Something went wrong.",
      ...(process.env.NODE_ENV === "development" && { stack: error.stack }),
    });
  }, [error]);

  return (
    <div className="min-h-dvh flex flex-col items-center justify-center px-6 bg-background">
      <div className="max-w-md space-y-6 text-center">
        <div className="flex items-center justify-center w-16 h-16 rounded-full bg-error-container">
          <RefreshCw className="size-8 text-error" />
        </div>
        <h2 className="font-display text-2xl font-bold text-on-background">Something went wrong</h2>
        <p className="text-sm leading-6 text-on-surface-variant">{errorInfo?.message}</p>

        <div className="flex flex-col gap-3 sm:flex-row sm:justify-center">
          <Button
            type="button"
            onClick={() => reset()}
            className="w-full sm:w-auto"
          >
            <ArrowLeft className="mr-2 size-4" aria-hidden="true" />
            Try again
          </Button>
          <a
            href="/home"
            className="w-full sm:w-auto inline-flex items-center justify-center rounded-md border border-outline-variant bg-surface-container-lowest px-3.5 py-2.5 text-sm font-semibold text-on-surface transition-colors hover:bg-surface-container-high hover:text-on-surface"
          >
            Go home
          </a>
        </div>

        {errorInfo?.stack && (
          <details className="text-left w-full text-xs text-on-surface-variant">
            <summary className="cursor-pointer underline">Show details</summary>
            <pre className="mt-2 p-3 rounded-lg bg-surface-container-low overflow-x-auto">{errorInfo.stack}</pre>
          </details>
        )}
      </div>
    </div>
  );
}
