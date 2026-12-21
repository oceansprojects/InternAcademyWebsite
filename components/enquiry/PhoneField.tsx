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
  enterKeyHint?: React.HTMLAttributes<HTMLInputElement>["enterKeyHint"];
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
  enterKeyHint,
  headerAction,
}: PhoneFieldProps) {
  const ccId = `${idPrefix}-cc`;
  const numId = `${idPrefix}-number`;
  const errorId = error ? `${idPrefix}-error` : undefined;
  const helperId = helperText ? `${idPrefix}-helper` : undefined;
  const describedBy =
    [errorId, helperId].filter(Boolean).join(" ") || undefined;

  return (
    <div className="min-w-0 w-full space-y-1.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Label
          htmlFor={numId}
          className="text-sm font-medium text-[#101D38]"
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

      <div className="flex min-w-0 items-stretch gap-2">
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
              "h-11 w-full max-w-[116px] min-w-0 rounded-xl border border-[#E4EAF2] bg-[#F7F9FC] px-2.5 text-base font-medium text-[#101D38] transition-colors outline-none hover:border-[#CBD7E6] focus-visible:bg-white focus-visible:border-[#0755B8] focus-visible:ring-2 focus-visible:ring-[#0755B8]/12 md:text-sm",
              (disabled || readOnly) && "bg-[#F1F5FA] text-[#53647D] cursor-not-allowed hover:border-[#E4EAF2]",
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
          enterKeyHint={enterKeyHint}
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
            "h-11 min-w-0 flex-1 rounded-xl border-[#E4EAF2] bg-[#F7F9FC] px-3.5 text-base text-[#101D38] placeholder:text-[#8A98AD] transition-colors hover:border-[#CBD7E6] focus-visible:bg-white focus-visible:border-[#0755B8] focus-visible:ring-2 focus-visible:ring-[#0755B8]/12 md:text-sm",
            readOnly && "bg-[#F1F5FA] text-[#53647D] cursor-default hover:border-[#E4EAF2]",
            error && "border-destructive bg-white focus-visible:border-destructive focus-visible:ring-destructive/15"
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
