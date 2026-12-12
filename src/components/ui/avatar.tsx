import * as React from "react";
import { cn, initials } from "@/lib/utils";

const sizeMap = {
  xs: "size-7 text-[10px]",
  sm: "size-9 text-xs",
  md: "size-11 text-sm",
  lg: "size-14 text-base",
  xl: "size-20 text-xl",
} as const;

export type AvatarProps = {
  name: string;
  src?: string | null;
  color?: string | null;
  size?: keyof typeof sizeMap;
  className?: string;
  ring?: boolean;
};

export function Avatar({
  name,
  src,
  color,
  size = "md",
  className,
  ring,
}: AvatarProps) {
  return (
    <span
      className={cn(
        "relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-md font-display font-semibold text-white",
        sizeMap[size],
        ring && "ring-2 ring-surface-container-lowest",
        className,
      )}
      style={{ backgroundColor: color ?? "#B51D04" }}
      aria-hidden={src ? undefined : true}
    >
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={name} className="size-full object-cover" />
      ) : (
        <span>{initials(name)}</span>
      )}
    </span>
  );
}

export function AvatarGroup({
  names,
  max = 4,
  size = "sm",
  className,
}: {
  names: { name: string; color?: string | null; src?: string | null }[];
  max?: number;
  size?: keyof typeof sizeMap;
  className?: string;
}) {
  const visible = names.slice(0, max);
  const overflow = names.length - visible.length;

  return (
    <div className={cn("flex items-center", className)}>
      {visible.map((person, index) => (
        <Avatar
          key={`${person.name}-${index}`}
          name={person.name}
          color={person.color}
          src={person.src}
          size={size}
          ring
          className={index === 0 ? undefined : "-ml-1.5"}
        />
      ))}
      {overflow > 0 ? (
        <span
          className={cn(
            "-ml-1.5 inline-flex items-center justify-center rounded-md bg-surface-container-highest font-sans text-[10px] font-semibold text-on-surface-variant ring-2 ring-surface-container-lowest",
            sizeMap[size],
          )}
        >
          +{overflow}
        </span>
      ) : null}
    </div>
  );
}
