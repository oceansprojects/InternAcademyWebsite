"use client";

import * as React from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

export interface TextFieldProps {
  id: string;
  name: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  type?: React.HTMLInputTypeAttribute;
  inputMode?: React.HTMLAttributes<HTMLInputElement>["inputMode"];
  enterKeyHint?: React.HTMLAttributes<HTMLInputElement>["enterKeyHint"];
  autoComplete?: string;
  placeholder?: string;
  required?: boolean;
  readOnly?: boolean;
  disabled?: boolean;
  maxLength?: number;
  helperText?: string;
  error?: string;
  className?: string;
}

export function TextField({
  id,
  name,
  label,
  value,
  onChange,
  onBlur,
  type = "text",
  inputMode,
  enterKeyHint,
  autoComplete,
  placeholder,
  required = false,
  readOnly = false,
  disabled = false,
  maxLength,
  helperText,
  error,
  className,
}: TextFieldProps) {
  const helperId = helperText ? `${id}-helper` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy =
    [errorId, helperId].filter(Boolean).join(" ") || undefined;

  return (
    <div className={cn("min-w-0 w-full space-y-1.5", className)}>
      <Label
        htmlFor={id}
        className="text-sm font-medium text-[#101D38]"
      >
        <span>{label}</span>
        {required && (
          <span className="text-destructive" aria-hidden="true">
            *
          </span>
        )}
      </Label>

      <Input
        id={id}
        name={name}
        type={type}
        inputMode={inputMode}
        enterKeyHint={enterKeyHint}
        autoComplete={autoComplete}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onBlur={onBlur}
        placeholder={placeholder}
        required={required}
        readOnly={readOnly}
        disabled={disabled}
        maxLength={maxLength}
        aria-invalid={Boolean(error)}
        aria-describedby={describedBy}
        className={cn(
          "h-11 w-full min-w-0 rounded-xl border-[#E4EAF2] bg-[#F7F9FC] px-3.5 text-base text-[#101D38] placeholder:text-[#8A98AD] transition-colors hover:border-[#CBD7E6] focus-visible:bg-white focus-visible:border-[#0755B8] focus-visible:ring-2 focus-visible:ring-[#0755B8]/12 md:text-sm",
          readOnly && "bg-[#F1F5FA] text-[#53647D] cursor-default hover:border-[#E4EAF2]",
          error && "border-destructive bg-white focus-visible:border-destructive focus-visible:ring-destructive/15"
        )}
      />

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
