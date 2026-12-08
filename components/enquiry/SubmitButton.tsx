"use client";

import * as React from "react";
import { Loader2, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export interface SubmitButtonProps {
  loading?: boolean;
  disabled?: boolean;
  label?: string;
  loadingLabel?: string;
  className?: string;
}

export function SubmitButton({
  loading = false,
  disabled = false,
  label = "Submit Enquiry",
  loadingLabel = "Submitting...",
  className,
}: SubmitButtonProps) {
  return (
    <Button
      type="submit"
      disabled={loading || disabled}
      aria-busy={loading}
      className={cn(
        "h-12 w-full rounded-lg bg-primary px-6 text-sm font-semibold text-primary-foreground hover:bg-primary/90",
        className
      )}
    >
      {loading ? (
        <>
          <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          <span>{loadingLabel}</span>
        </>
      ) : (
        <>
          <Send className="size-4" aria-hidden="true" />
          <span>{label}</span>
        </>
      )}
    </Button>
  );
}
