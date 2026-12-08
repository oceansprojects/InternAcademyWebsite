"use client";

import * as React from "react";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

export interface ChoiceOption<T extends string> {
  value: T;
  label: string;
  description?: string;
}

export interface ChoiceGroupProps<T extends string> {
  id: string;
  name: string;
  label: string;
  options: ReadonlyArray<ChoiceOption<T>>;
  value: T | "";
  onChange: (value: T) => void;
  onBlur?: () => void;
  required?: boolean;
  error?: string;
}

export function ChoiceGroup<T extends string>({
  id,
  name,
  label,
  options,
  value,
  onChange,
  onBlur,
  required = false,
  error,
}: ChoiceGroupProps<T>) {
  const legendId = `${id}-legend`;
  const errorId = error ? `${id}-error` : undefined;

  return (
    <fieldset
      id={id}
      aria-labelledby={legendId}
      aria-describedby={errorId}
      aria-invalid={Boolean(error)}
      className="min-w-0 w-full space-y-2.5"
    >
      <legend
        id={legendId}
        className="text-sm font-medium text-foreground"
      >
        <span>{label}</span>
        {required && (
          <span className="ml-0.5 text-destructive" aria-hidden="true">
            *
          </span>
        )}
      </legend>

      <div
        role="radiogroup"
        aria-labelledby={legendId}
        className="grid grid-cols-1 gap-2.5 sm:grid-cols-2"
      >
        {options.map((opt, idx) => {
          const isSelected = value === opt.value;
          const inputId = `${id}-${opt.value}`;
          return (
            <label
              key={opt.value}
              htmlFor={inputId}
              className={cn(
                "group relative flex min-h-11 min-w-0 w-full cursor-pointer items-start gap-3 rounded-xl border px-3.5 py-3 transition-colors",
                "focus-within:border-[#004aad] focus-within:ring-2 focus-within:ring-[#004aad]/15",
                isSelected
                  ? "border-[#004aad] bg-[#EFF6FF] text-slate-900"
                  : "border-slate-200 bg-[#F8FAFC] text-slate-900 hover:border-slate-300 hover:bg-white",
                error && !isSelected && "border-destructive/60"
              )}
            >
              <input
                id={inputId}
                type="radio"
                name={name}
                value={opt.value}
                checked={isSelected}
                onChange={() => onChange(opt.value)}
                onBlur={onBlur}
                data-first-radio={idx === 0 ? "true" : undefined}
                className="sr-only"
              />

              <span
                aria-hidden="true"
                className={cn(
                  "mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full border transition-colors",
                  isSelected
                    ? "border-[#004aad] bg-[#004aad] text-white"
                    : "border-slate-300 bg-white"
                )}
              >
                {isSelected && <Check className="size-2.5 stroke-[3]" />}
              </span>

              <span className="min-w-0 flex-1 space-y-0.5">
                <span className="block text-sm font-semibold leading-snug text-foreground">
                  {opt.label}
                </span>
                {opt.description && (
                  <span className="block text-xs leading-relaxed text-muted-foreground">
                    {opt.description}
                  </span>
                )}
              </span>
            </label>
          );
        })}
      </div>

      {error && (
        <p
          id={errorId}
          role="alert"
          className="text-xs font-medium text-destructive"
        >
          {error}
        </p>
      )}
    </fieldset>
  );
}
