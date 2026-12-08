"use client";

import * as React from "react";
import { COUNTRY_CODES } from "@/constants/enquiry";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

export interface PhoneFieldProps {
  idPrefix: string;
  label: string;
  countryCode: string;
  number: string;
  onCountryCodeChange: (code: string) => void;
  onNumberChange: (num: string) => void;
  onBlur?: () => void;
  required?: boolean;
  readOnly?: boolean;
  disabled?: boolean;
  error?: string;
  helperText?: string;
  autoComplete?: string;
  headerAction?: React.ReactNode;
}

export function PhoneField({
  idPrefix,
  label,
  countryCode,
  number,
  onCountryCodeChange,
  onNumberChange,
  onBlur,
  required = false,
  readOnly = false,
  disabled = false,
  error,
  helperText,
  autoComplete = "tel-national",
  headerAction,
}: PhoneFieldProps) {
  const ccId = `${idPrefix}-cc`;
  const numId = `${idPrefix}-number`;
  const errorId = error ? `${idPrefix}-error` : undefined;
  const helperId = helperText ? `${idPrefix}-helper` : undefined;
  const describedBy =
    [errorId, helperId].filter(Boolean).join(" ") || undefined;

  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Label
          htmlFor={numId}
          className="text-sm font-medium text-foreground"
        >
          <span>{label}</span>
          {required && (
            <span className="text-destructive" aria-hidden="true">
              *
            </span>
          )}
        </Label>
        {headerAction}
      </div>

      <div className="flex items-stretch gap-2">
        <div className="shrink-0">
          <label htmlFor={ccId} className="sr-only">
            {label} country code
          </label>
          <select
            id={ccId}
            value={countryCode}
            onChange={(e) => onCountryCodeChange(e.target.value)}
            onBlur={onBlur}
            disabled={disabled || readOnly}
            aria-label={`${label} country code`}
            className={cn(
              "h-11 rounded-lg border border-border bg-card px-2.5 text-sm font-medium text-foreground transition-colors outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50",
              (disabled || readOnly) && "bg-muted/60 text-muted-foreground cursor-not-allowed",
              error && "border-destructive"
            )}
          >
            {COUNTRY_CODES.map((cc) => (
              <option key={cc.code} value={cc.code}>
                {cc.iso} ({cc.code})
              </option>
            ))}
          </select>
        </div>

        <Input
          id={numId}
          name={numId}
          type="tel"
          inputMode="tel"
          autoComplete={autoComplete}
          value={number}
          onChange={(e) => onNumberChange(e.target.value)}
          onBlur={onBlur}
          placeholder={countryCode === "+91" ? "98765 43210" : "Phone number"}
          required={required}
          readOnly={readOnly}
          disabled={disabled}
          maxLength={24}
          aria-invalid={Boolean(error)}
          aria-describedby={describedBy}
          className={cn(
            "h-11 flex-1 rounded-lg border-border bg-card px-3.5 text-base text-foreground placeholder:text-muted-foreground md:text-sm",
            readOnly && "bg-muted/60 text-foreground/85 cursor-default",
            error && "border-destructive focus-visible:border-destructive"
          )}
        />
      </div>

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
