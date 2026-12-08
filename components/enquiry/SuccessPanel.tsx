"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2, Home } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ENQUIRY_NEXT_STEPS } from "@/lib/enquiry/form-logic";

export interface SuccessPanelProps {
  enquiryId: string;
  fullName: string;
  onReset?: () => void;
}

export function SuccessPanel({
  enquiryId,
  fullName,
  onReset,
}: SuccessPanelProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 space-y-6"
    >
      <div className="flex items-start gap-3.5">
        <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-[#EFF6FF] text-[#004aad] border border-[#DBEAFE]">
          <CheckCircle2 className="size-6" aria-hidden="true" />
        </div>
        <div className="space-y-1">
          <h2 className="font-heading text-xl font-bold tracking-tight text-foreground sm:text-2xl">
            Your enquiry has been submitted successfully!
          </h2>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Thank you, {fullName}. Your details have been recorded under reference{" "}
            <span className="font-mono text-xs text-foreground">
              {enquiryId.slice(0, 8).toUpperCase()}
            </span>
            .
          </p>
        </div>
      </div>

      <div className="rounded-lg border border-border bg-muted/40 p-4 space-y-2.5">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          What happens next
        </h3>
        <ul className="space-y-2 text-sm text-foreground/90">
          {ENQUIRY_NEXT_STEPS.map((step, i) => (
            <li key={i} className="flex items-start gap-2.5 leading-relaxed">
              <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-primary" aria-hidden="true" />
              <span>{step}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <Link href="/courses" className="w-full sm:w-auto">
          <Button className="h-11 w-full rounded-xl bg-[#004aad] px-5 text-sm font-semibold text-white hover:bg-[#00357f]">
            <span>Explore Courses</span>
            <ArrowRight className="size-4" aria-hidden="true" />
          </Button>
        </Link>

        <Link href="/" className="w-full sm:w-auto">
          <Button
            type="button"
            variant="outline"
            className="h-11 w-full rounded-xl border-slate-200 px-5 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <Home className="size-4" aria-hidden="true" />
            <span>Back to Home</span>
          </Button>
        </Link>

        {onReset && (
          <Button
            type="button"
            variant="ghost"
            onClick={onReset}
            className="h-11 w-full rounded-lg px-4 text-sm text-muted-foreground sm:ml-auto sm:w-auto"
          >
            Submit another enquiry
          </Button>
        )}
      </div>
    </div>
  );
}
