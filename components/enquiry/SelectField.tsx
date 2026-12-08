"use client";

import * as React from "react";
import { Check, ChevronDown } from "lucide-react";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

export interface SelectOption<T extends string = string> {
  value: T;
  label: string;
}

export interface SelectFieldProps<T extends string = string> {
  id: string;
  label: string;
  placeholder: string;
  value: T | "";
  options: ReadonlyArray<SelectOption<T>>;
  onChange: (value: T | "") => void;
  onBlur?: () => void;
  required?: boolean;
  disabled?: boolean;
  helperText?: string;
  error?: string;
  className?: string;
}

export function SelectField<T extends string = string>({
  id,
  label,
  placeholder,
  value,
  options,
  onChange,
  onBlur,
  required = false,
  disabled = false,
  helperText,
  error,
  className,
}: SelectFieldProps<T>) {
  const [open, setOpen] = React.useState(false);
  const [openUpward, setOpenUpward] = React.useState(false);
  const [highlightedIndex, setHighlightedIndex] = React.useState(-1);

  const containerRef = React.useRef<HTMLDivElement | null>(null);
  const triggerRef = React.useRef<HTMLButtonElement | null>(null);
  const listRef = React.useRef<HTMLDivElement | null>(null);

  const listboxId = `${id}-listbox`;
  const errorId = error ? `${id}-error` : undefined;
  const helperId = helperText ? `${id}-helper` : undefined;
  const describedBy =
    [errorId, helperId].filter(Boolean).join(" ") || undefined;

  const selectedOption = React.useMemo(
    () => options.find((opt) => opt.value === value) ?? null,
    [options, value]
  );

  const computePlacement = React.useCallback(() => {
    if (typeof window === "undefined" || !triggerRef.current) return false;
    const rect = triggerRef.current.getBoundingClientRect();
    const vv = window.visualViewport;
    const viewportTop = vv ? vv.offsetTop : 0;
    const viewportBottom = vv ? vv.offsetTop + vv.height : window.innerHeight;
    const spaceBelow = viewportBottom - rect.bottom;
    const spaceAbove = rect.top - viewportTop;
    return spaceBelow < 220 && spaceAbove > spaceBelow;
  }, []);

  const openMenu = React.useCallback(() => {
    if (disabled || options.length === 0) return;
    setOpenUpward(computePlacement());
    const currentIndex = options.findIndex((opt) => opt.value === value);
    setHighlightedIndex(currentIndex >= 0 ? currentIndex : 0);
    setOpen(true);
  }, [computePlacement, disabled, options, value]);

  const closeMenu = React.useCallback(
    (triggerBlur: boolean) => {
      setOpen(false);
      setHighlightedIndex(-1);
      if (triggerBlur) {
        onBlur?.();
      }
    },
    [onBlur]
  );

  React.useEffect(() => {
    if (!open) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        closeMenu(true);
      }
    };

    document.addEventListener("pointerdown", handlePointerDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
    };
  }, [open, closeMenu]);

  React.useEffect(() => {
    if (!open || highlightedIndex < 0 || !listRef.current) return;
    const optionEl = listRef.current.querySelector<HTMLElement>(
      `[data-option-index="${highlightedIndex}"]`
    );
    optionEl?.scrollIntoView({ block: "nearest" });
  }, [open, highlightedIndex]);

  const handleSelectOption = (optionValue: T) => {
    onChange(optionValue);
    closeMenu(false);
    window.requestAnimationFrame(() => {
      triggerRef.current?.focus({ preventScroll: true });
    });
  };

  const handleTriggerKeyDown = (
    event: React.KeyboardEvent<HTMLButtonElement>
  ) => {
    if (disabled || options.length === 0) return;

    switch (event.key) {
      case "ArrowDown": {
        event.preventDefault();
        if (!open) {
          openMenu();
        } else {
          setHighlightedIndex((prev) =>
            prev + 1 < options.length ? prev + 1 : 0
          );
        }
        break;
      }
      case "ArrowUp": {
        event.preventDefault();
        if (!open) {
          openMenu();
        } else {
          setHighlightedIndex((prev) =>
            prev - 1 >= 0 ? prev - 1 : options.length - 1
          );
        }
        break;
      }
      case "Home": {
        if (!open) return;
        event.preventDefault();
        setHighlightedIndex(0);
        break;
      }
      case "End": {
        if (!open) return;
        event.preventDefault();
        setHighlightedIndex(options.length - 1);
        break;
      }
      case "Enter":
      case " ": {
        event.preventDefault();
        if (!open) {
          openMenu();
        } else if (highlightedIndex >= 0 && options[highlightedIndex]) {
          handleSelectOption(options[highlightedIndex].value);
        } else {
          closeMenu(true);
        }
        break;
      }
      case "Escape": {
        if (!open) return;
        event.preventDefault();
        event.stopPropagation();
        closeMenu(false);
        triggerRef.current?.focus({ preventScroll: true });
        break;
      }
      case "Tab": {
        if (open) {
          closeMenu(true);
        }
        break;
      }
    }
  };

  const activeDescendantId =
    open && highlightedIndex >= 0
      ? `${id}-option-${highlightedIndex}`
      : undefined;

  return (
    <div ref={containerRef} className={cn("relative min-w-0 w-full space-y-1.5", className)}>
      <Label htmlFor={id} className="text-sm font-medium text-foreground">
        <span>{label}</span>
        {required && (
          <span className="text-destructive" aria-hidden="true">
            *
          </span>
        )}
      </Label>

      <button
        ref={triggerRef}
        id={id}
        type="button"
        role="combobox"
        disabled={disabled}
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-controls={open ? listboxId : undefined}
        aria-activedescendant={activeDescendantId}
        aria-invalid={Boolean(error)}
        aria-describedby={describedBy}
        onClick={() => {
          if (open) {
            closeMenu(true);
          } else {
            openMenu();
          }
        }}
        onKeyDown={handleTriggerKeyDown}
        onBlur={(event) => {
          if (open) return;
          const nextTarget = event.relatedTarget as Node | null;
          if (nextTarget && containerRef.current?.contains(nextTarget)) return;
          onBlur?.();
        }}
        className={cn(
          "flex h-11 min-h-11 w-full min-w-0 items-center justify-between gap-2 rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 text-left text-base transition-colors outline-none md:text-sm",
          "hover:border-slate-300 focus-visible:bg-white focus-visible:border-[#004aad] focus-visible:ring-2 focus-visible:ring-[#004aad]/15",
          selectedOption ? "text-slate-900" : "text-slate-400",
          open && "border-[#004aad] bg-white ring-2 ring-[#004aad]/15",
          disabled && "cursor-not-allowed bg-slate-100/80 text-slate-400",
          error &&
            "border-destructive bg-white focus-visible:border-destructive focus-visible:ring-destructive/15"
        )}
      >
        <span className="min-w-0 flex-1 truncate">
          {selectedOption ? selectedOption.label : placeholder}
        </span>
        <ChevronDown
          className={cn(
            "size-4 shrink-0 text-slate-500 transition-transform duration-150",
            open && "rotate-180 text-[#004aad]"
          )}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div
          ref={listRef}
          id={listboxId}
          role="listbox"
          aria-label={label}
          data-combobox-panel="true"
          className={cn(
            "absolute left-0 right-0 z-30 w-full max-w-full max-h-52 overflow-y-auto overscroll-contain rounded-xl border border-slate-200 bg-white p-1 shadow-lg sm:max-h-60",
            openUpward ? "bottom-full mb-1.5" : "top-full mt-1.5"
          )}
        >
          {options.map((opt, index) => {
            const isSelected = opt.value === value;
            const isHighlighted = index === highlightedIndex;
            return (
              <button
                key={opt.value}
                id={`${id}-option-${index}`}
                data-option-index={index}
                type="button"
                role="option"
                aria-selected={isSelected}
                onMouseEnter={() => setHighlightedIndex(index)}
                onClick={() => handleSelectOption(opt.value)}
                className={cn(
                  "flex min-h-10 w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm transition-colors",
                  isSelected
                    ? "bg-[#EFF6FF] font-semibold text-[#004aad]"
                    : isHighlighted
                    ? "bg-slate-100 text-slate-900"
                    : "text-slate-700 hover:bg-slate-50 hover:text-slate-900"
                )}
              >
                <span className="truncate">{opt.label}</span>
                {isSelected && (
                  <Check
                    className="size-4 shrink-0 text-[#004aad]"
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}
        </div>
      )}

      {helperText && !error && (
        <p id={helperId} className="text-xs text-muted-foreground">
          {helperText}
        </p>
      )}

      {error && (
        <p
          id={errorId}
          role="alert"
          className="text-xs font-medium text-destructive"
        >
          {error}
        </p>
      )}
    </div>
  );
}
