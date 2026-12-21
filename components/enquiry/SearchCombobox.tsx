"use client";

import * as React from "react";
import { Check, ChevronsUpDown, Loader2, AlertCircle, RotateCcw } from "lucide-react";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

export interface SearchComboboxProps<T> {
  id: string;
  label: string;
  required?: boolean;
  placeholder: string;
  searchPlaceholder?: string;
  selectedLabel: string;
  helperText?: string;
  error?: string;
  emptyPrompt?: string;
  noResultsText?: string;
  minChars?: number;
  debounceMs?: number;
  fetcher: (query: string, signal: AbortSignal) => Promise<T[]>;
  getOptionValue: (item: T) => string;
  getOptionTitle: (item: T) => string;
  getOptionSubtitle?: (item: T) => string | undefined;
  isSelected: (item: T) => boolean;
  onSelectItem: (item: T) => void;
  onBlur?: () => void;
  extraOption?: {
    value: string;
    label: string;
    subtitle?: string;
    selected?: boolean;
    onSelect: () => void;
  };
}

export function SearchCombobox<T>({
  id,
  label,
  required = false,
  placeholder,
  searchPlaceholder = "Type to search...",
  selectedLabel,
  helperText,
  error,
  emptyPrompt = "Type at least 2 characters to search...",
  noResultsText = "No matching results found.",
  minChars = 2,
  debounceMs = 250,
  fetcher,
  getOptionValue,
  getOptionTitle,
  getOptionSubtitle,
  isSelected,
  onSelectItem,
  onBlur,
  extraOption,
}: SearchComboboxProps<T>) {
  const [open, setOpen] = React.useState(false);
  const [openUpward, setOpenUpward] = React.useState(false);
  const [query, setQuery] = React.useState("");
  const [items, setItems] = React.useState<T[]>([]);
  const [loading, setLoading] = React.useState(false);
  const [fetchError, setFetchError] = React.useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = React.useState(0);

  const containerRef = React.useRef<HTMLDivElement | null>(null);
  const triggerRef = React.useRef<HTMLButtonElement | null>(null);
  const inputRef = React.useRef<HTMLInputElement | null>(null);

  const errorId = error ? `${id}-error` : undefined;
  const helperId = helperText ? `${id}-helper` : undefined;
  const listboxId = `${id}-listbox`;
  const describedBy =
    [errorId, helperId].filter(Boolean).join(" ") || undefined;

  React.useEffect(() => {
    if (!open) return;

    const rafId = window.requestAnimationFrame(() => {
      inputRef.current?.focus({ preventScroll: true });
    });
    return () => window.cancelAnimationFrame(rafId);
  }, [open]);

  React.useEffect(() => {
    if (!open) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
        onBlur?.();
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        setOpen(false);
        triggerRef.current?.focus({ preventScroll: true });
      }
    };

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, onBlur]);

  React.useEffect(() => {
    if (!open) return;

    const trimmed = query.trim();
    if (trimmed.length < minChars) {
      setItems([]);
      setLoading(false);
      setFetchError(null);
      return;
    }

    const controller = new AbortController();
    setLoading(true);
    setFetchError(null);

    const timer = window.setTimeout(async () => {
      try {
        const res = await fetcher(trimmed, controller.signal);
        if (!controller.signal.aborted) {
          setItems(res);
          setLoading(false);
        }
      } catch (err) {
        if (controller.signal.aborted) return;
        setLoading(false);
        setItems([]);
        setFetchError(
          err instanceof Error && err.message
            ? err.message
            : "Unable to load suggestions right now."
        );
      }
    }, debounceMs);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [open, query, minChars, debounceMs, fetcher, reloadNonce]);

  const closeAndKeepScroll = React.useCallback(() => {
    setOpen(false);
    window.requestAnimationFrame(() => {
      triggerRef.current?.focus({ preventScroll: true });
    });
  }, []);

  const trimmedQuery = query.trim();

  return (
    <div ref={containerRef} className="relative min-w-0 w-full space-y-1.5">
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
        aria-expanded={open}
        aria-controls={open ? listboxId : undefined}
        aria-haspopup="listbox"
        aria-invalid={Boolean(error)}
        aria-describedby={describedBy}
        onClick={() => {
          if (open) {
            setOpen(false);
            onBlur?.();
          } else {
            if (typeof window !== "undefined" && triggerRef.current) {
              const rect = triggerRef.current.getBoundingClientRect();
              const vv = window.visualViewport;
              let boundTop = vv ? vv.offsetTop : 0;
              let boundBottom = vv ? vv.offsetTop + vv.height : window.innerHeight;
              let parent: HTMLElement | null = triggerRef.current.parentElement;
              while (parent && parent !== document.body) {
                const style = window.getComputedStyle(parent);
                if (style.overflowY === "auto" || style.overflowY === "scroll") {
                  const pr = parent.getBoundingClientRect();
                  boundTop = Math.max(boundTop, pr.top);
                  boundBottom = Math.min(boundBottom, pr.bottom);
                  break;
                }
                parent = parent.parentElement;
              }
              setOpenUpward(boundBottom - rect.bottom < 260 && rect.top - boundTop > boundBottom - rect.bottom);
            }
            setOpen(true);
          }
        }}
        className={cn(
          "flex h-11 min-h-11 w-full min-w-0 items-center justify-between gap-2 rounded-xl border border-[#E4EAF2] bg-[#F7F9FC] px-3.5 text-left text-base transition-colors outline-none md:text-sm",
          "hover:border-[#CBD7E6] focus-visible:bg-white focus-visible:border-[#0755B8] focus-visible:ring-2 focus-visible:ring-[#0755B8]/12",
          selectedLabel ? "text-[#101D38]" : "text-[#8A98AD]",
          error && "border-destructive bg-white focus-visible:border-destructive focus-visible:ring-destructive/15"
        )}
      >
        <span className="min-w-0 flex-1 truncate">{selectedLabel || placeholder}</span>
        <ChevronsUpDown
          className="size-4 shrink-0 text-muted-foreground"
          aria-hidden="true"
        />
      </button>

      {open && (
        <div
          id={listboxId}
          data-combobox-panel="true"
          className={cn(
            "absolute left-0 right-0 z-30 w-full max-w-full overflow-hidden rounded-xl border border-[#E4EAF2] bg-white shadow-lg",
            openUpward ? "bottom-full mb-1.5" : "top-full mt-1.5"
          )}
        >
          <Command shouldFilter={false} className="bg-white text-slate-900">
            <CommandInput
              ref={inputRef}
              value={query}
              onValueChange={setQuery}
              placeholder={searchPlaceholder}
              aria-label={searchPlaceholder}
              inputMode="search"
              enterKeyHint="search"
              className="text-base md:text-sm"
            />
            <CommandList className="max-h-48 sm:max-h-64">
              {loading && (
                <div
                  role="status"
                  aria-live="polite"
                  className="flex items-center gap-2 px-3 py-4 text-sm text-muted-foreground"
                >
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                  <span>Searching...</span>
                </div>
              )}

              {!loading && fetchError && (
                <div className="space-y-2 px-3 py-4 text-sm">
                  <div className="flex items-start gap-2 text-destructive">
                    <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                    <span>{fetchError}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setReloadNonce((n) => n + 1)}
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-md border border-border bg-card px-3 text-xs font-medium text-foreground hover:bg-muted"
                  >
                    <RotateCcw className="size-3.5" aria-hidden="true" />
                    Retry
                  </button>
                </div>
              )}

              {!loading && !fetchError && trimmedQuery.length < minChars && (
                <div className="px-3 py-3 text-xs text-muted-foreground">
                  {emptyPrompt}
                </div>
              )}

              {!loading &&
                !fetchError &&
                trimmedQuery.length >= minChars &&
                items.length === 0 && (
                  <CommandEmpty className="px-3 py-4 text-center text-sm text-muted-foreground">
                    {noResultsText}
                  </CommandEmpty>
                )}

              {!loading && !fetchError && items.length > 0 && (
                <CommandGroup>
                  {items.map((item) => {
                    const selected = isSelected(item);
                    const subtitle = getOptionSubtitle?.(item);
                    return (
                      <CommandItem
                        key={getOptionValue(item)}
                        value={getOptionValue(item)}
                        onSelect={() => {
                          onSelectItem(item);
                          closeAndKeepScroll();
                        }}
                        className="flex min-h-11 items-start gap-2.5 rounded-md px-2.5 py-2 text-foreground data-[selected=true]:bg-muted"
                      >
                        <Check
                          className={cn(
                            "mt-0.5 size-4 shrink-0 text-primary",
                            selected ? "opacity-100" : "opacity-0"
                          )}
                          aria-hidden="true"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-sm font-medium leading-snug">
                            {getOptionTitle(item)}
                          </div>
                          {subtitle && (
                            <div className="truncate text-xs text-muted-foreground">
                              {subtitle}
                            </div>
                          )}
                        </div>
                      </CommandItem>
                    );
                  })}
                </CommandGroup>
              )}

              {extraOption && (
                <CommandGroup className="border-t border-border">
                  <CommandItem
                    value={extraOption.value}
                    onSelect={() => {
                      extraOption.onSelect();
                      closeAndKeepScroll();
                    }}
                    className="flex min-h-11 items-start gap-2.5 rounded-md px-2.5 py-2 text-foreground data-[selected=true]:bg-muted"
                  >
                    <Check
                      className={cn(
                        "mt-0.5 size-4 shrink-0 text-primary",
                        extraOption.selected ? "opacity-100" : "opacity-0"
                      )}
                      aria-hidden="true"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-medium leading-snug text-primary">
                        {extraOption.label}
                      </div>
                      {extraOption.subtitle && (
                        <div className="text-xs text-muted-foreground">
                          {extraOption.subtitle}
                        </div>
                      )}
                    </div>
                  </CommandItem>
                </CommandGroup>
              )}
            </CommandList>
          </Command>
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
