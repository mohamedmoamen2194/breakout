"use client";

import * as React from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

interface SelectContextValue {
  open: boolean;
  setOpen: (open: boolean) => void;
  value: string;
  setValue: (value: string) => void;
  disabled?: boolean;
  required?: boolean;
  name?: string;
  onValueChange?: (value: string) => void;
  anchor: { x: number; y: number; width: number } | null;
  setAnchor: (rect: { x: number; y: number; width: number } | null) => void;
}

const SelectContext = React.createContext<SelectContextValue | null>(null);

function useSelectContext() {
  const context = React.useContext(SelectContext);
  if (!context) {
    throw new Error("Select components must be rendered within <Select>");
  }
  return context;
}

interface SelectProps {
  children: React.ReactNode;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  disabled?: boolean;
  required?: boolean;
  name?: string;
  className?: string;
}

const Select = React.forwardRef<HTMLDivElement, SelectProps>(
  (
    {
      children,
      defaultValue = "",
      onValueChange,
      disabled,
      required,
      name,
      className,
    },
    ref,
  ) => {
    const [open, setOpen] = React.useState(false);
    const [value, setValue] = React.useState(defaultValue);
    const [anchor, setAnchor] = React.useState<{
      x: number;
      y: number;
      width: number;
    } | null>(null);

    const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
      if (event.key === "Escape") {
        setOpen(false);
      } else if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        setOpen((prev) => !prev);
      }
    };

    const handleClickOutside = React.useCallback(
      (event: MouseEvent) => {
        const refObject = ref as React.RefObject<HTMLDivElement> | null;
        if (
          refObject?.current &&
          !refObject.current.contains(event.target as Node)
        ) {
          setOpen(false);
        }
      },
      [ref],
    );

    React.useEffect(() => {
      document.addEventListener("mousedown", handleClickOutside);
      const handleScroll = () => setOpen(false);
      window.addEventListener("scroll", handleScroll, true);
      return () => {
        document.removeEventListener("mousedown", handleClickOutside);
        window.removeEventListener("scroll", handleScroll, true);
      };
    }, [handleClickOutside]);

    return (
      <SelectContext.Provider
        value={{
          open,
          setOpen,
          value,
          setValue,
          disabled,
          required,
          name,
          onValueChange,
          anchor,
          setAnchor,
        }}
      >
        <div
          ref={ref}
          className={cn("relative w-full", className)}
          onKeyDown={handleKeyDown}
        >
          {children}
        </div>
      </SelectContext.Provider>
    );
  },
);

Select.displayName = "Select";

interface SelectTriggerProps
  extends React.ComponentPropsWithRef<"button"> {
  className?: string;
}

const SelectTrigger = React.forwardRef<HTMLButtonElement, SelectTriggerProps>(
  ({ className, ...props }, ref) => {
    const {
      open,
      setOpen,
      value,
      disabled,
      required,
      name,
      setAnchor,
    } = useSelectContext();
    const triggerRef = React.useRef<HTMLButtonElement>(null);
    React.useImperativeHandle(ref, () => triggerRef.current!);

    const handleTriggerClick = () => {
      if (disabled) return;
      setOpen(!open);
    };

    React.useEffect(() => {
      if (open && triggerRef.current) {
        const rect = triggerRef.current.getBoundingClientRect();
        setAnchor({
          x: rect.left,
          y: rect.bottom,
          width: rect.width,
        });
      } else {
        setAnchor(null);
      }
    }, [open, setAnchor]);

    return (
      <div className="relative inline-block w-full">
        <button
          ref={triggerRef}
          type="button"
          disabled={disabled}
          onClick={handleTriggerClick}
          aria-expanded={open}
          aria-haspopup="listbox"
          className={cn(
            "flex w-full items-center justify-between rounded-md border border-outline-variant bg-surface-container-lowest px-3.5 py-2.5 text-sm text-on-surface transition-colors",
            open && "border-primary",
            disabled && "cursor-not-allowed opacity-60",
            className,
          )}
          {...props}
        >
          <span className="truncate">
            {value || "Select an option"}
          </span>
          <ChevronDown
            className={cn(
              "size-4 shrink-0 text-on-surface-variant transition-transform duration-200",
              open && "rotate-180",
            )}
            aria-hidden="true"
          />
        </button>
        {name && (
          <input
            type="hidden"
            name={name}
            value={value}
            required={required}
            disabled={disabled}
          />
        )}
      </div>
    );
  },
);

SelectTrigger.displayName = "SelectTrigger";

interface SelectContentProps
  extends React.ComponentPropsWithRef<"div"> {
  className?: string;
}

const SelectContent = React.forwardRef<HTMLDivElement, SelectContentProps>(
  ({ className, ...props }, ref) => {
    const { open, anchor } = useSelectContext();
    if (!open || !anchor) return null;
    return (
      <div
        ref={ref}
        role="listbox"
        className={cn(
          "fixed z-[60] rounded-lg border border-outline-variant bg-surface-container-lowest shadow-lg py-1 text-sm text-on-surface outline-none focus-visible:outline-none min-w-[160px]",
          className,
        )}
        style={{
          left: anchor.x,
          top: anchor.y,
          minWidth: anchor.width,
          maxWidth: 320,
        }}
        {...props}
      />
    );
  },
);

SelectContent.displayName = "SelectContent";

interface SelectItemProps
  extends React.ComponentPropsWithRef<"button"> {
  value: string;
  className?: string;
}

const SelectItem = React.forwardRef<HTMLButtonElement, SelectItemProps>(
  ({ value, className, children, ...props }, ref) => {
    const { setValue, setOpen, disabled, onValueChange } = useSelectContext();
    return (
      <button
        ref={ref}
        type="button"
        role="option"
        aria-selected={false}
        disabled={disabled}
        onClick={() => {
          setValue(value);
          setOpen(false);
          onValueChange?.(value);
        }}
        className={cn(
          "flex w-full cursor-pointer items-center justify-between px-3 py-2 text-sm transition-colors",
          "hover:bg-surface-container-high hover:text-on-surface",
          "focus-visible:bg-surface-container-high focus-visible:text-on-surface focus-visible:outline-none",
          disabled && "cursor-not-allowed opacity-50",
          className,
        )}
        {...props}
      >
        <span>{children}</span>
      </button>
    );
  },
);

SelectItem.displayName = "SelectItem";

interface SelectItemTextProps extends React.ComponentPropsWithRef<"span"> {
  className?: string;
}

const SelectItemText = React.forwardRef<HTMLSpanElement, SelectItemTextProps>(
  ({ className, ...props }, ref) => {
    return (
      <span ref={ref} className={cn(className)} {...props} />
    );
  },
);

SelectItemText.displayName = "SelectItemText";

export {
  Select,
  SelectTrigger,
  SelectContent,
  SelectItem,
  SelectItemText,
};
