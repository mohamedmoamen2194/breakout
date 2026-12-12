import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const cardVariants = cva("min-w-0 rounded-lg overflow-hidden border border-outline-variant bg-surface-container-lowest transition-colors duration-150 ease-out", {
  variants: {
    variant: {
      elevated: "shadow-soft",
      outline: "",
      filled: "bg-surface-container",
      "filled-high": "bg-surface-container-high",
      primary: "bg-primary text-on-primary",
      secondary: "bg-secondary-container text-on-secondary-container",
      inverse: "bg-inverse-surface text-inverse-on-surface",
      ghost: "bg-transparent border-transparent",
    },
    padding: {
      none: "", sm: "p-4", md: "p-5", lg: "p-6",
    },
  },
  defaultVariants: { variant: "outline", padding: "md" },
});

export type CardProps = React.HTMLAttributes<HTMLDivElement> & VariantProps<typeof cardVariants>;

export function Card({ className, variant, padding, ...props }: CardProps) {
  return (
    <div
      className={cn(
        "flex flex-col h-full",
        cardVariants({ variant, padding }),
        className,
      )}
      {...props}
    />
  );
}

export function CardHeader({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("space-y-1", className)} {...props} />;
}

export function CardTitle({ className, ...props }: React.HTMLAttributes<HTMLHeadingElement>) {
  return (
    <h3 className={cn("font-display text-lg font-semibold text-on-surface", className)} {...props} />
  );
}

export function CardDescription({ className, ...props }: React.HTMLAttributes<HTMLParagraphElement>) {
  return (
    <p className={cn("text-sm leading-5 text-on-surface-variant", className)} {...props} />
  );
}

export function CardBody({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("flex-1 space-y-2", className)} {...props} />;
}

export function CardFooter({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("mt-auto pt-3 space-y-1", className)} {...props} />;
}
