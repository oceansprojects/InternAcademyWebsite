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
        "h-12 w-full rounded-xl bg-[#0755B8] px-6 text-sm font-semibold text-white shadow-sm hover:bg-[#06469A] transition-colors focus-visible:ring-2 focus-visible:ring-[#0755B8]/25 focus-visible:ring-offset-2 cursor-pointer",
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
