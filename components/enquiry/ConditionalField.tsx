"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

export interface ConditionalFieldProps {
  visible: boolean;
  children: React.ReactNode;
  className?: string;
}

/**
 * Unmounts collapsed conditional controls completely so hidden fields are never
 * focusable or announced out of context.
 */
export function ConditionalField({
  visible,
  children,
  className,
}: ConditionalFieldProps) {
  if (!visible) return null;
  return (
    <div className={cn("min-w-0 w-full pt-1 border-l-2 border-primary/30 pl-3.5", className)}>
      {children}
    </div>
  );
}
