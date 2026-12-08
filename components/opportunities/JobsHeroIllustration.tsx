import * as React from "react";

/**
 * Clean geometric blue briefcase hero illustration consistent with the
 * InternAcademy Stitch design tokens (#004aad primary, #eff6ff soft backdrop).
 */
export function JobsHeroIllustration({ className }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 320 260"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      {/* Soft light-blue organic backdrop */}
      <path
        d="M248.5 34.2C278.4 55.8 299.2 92.6 296.4 128.4C293.6 164.2 267.2 199 234.8 219.6C202.4 240.2 164 246.6 127.6 240.8C91.2 235 56.8 217 37.6 187.4C18.4 157.8 14.4 116.6 29.2 82.8C44 49 77.6 22.6 116.8 14.4C156 6.2 200.8 16.2 248.5 34.2Z"
        fill="#EFF6FF"
      />
      <circle cx="62" cy="64" r="9" fill="#DBEAFE" />
      <circle cx="268" cy="194" r="12" fill="#DBEAFE" />
      <circle cx="252" cy="54" r="5" fill="#BFDBFE" />

      {/* Subtle motion accent lines (matching reference) */}
      <path
        d="M52 84L64 96M42 108H58M62 66L70 80"
        stroke="#004AAD"
        strokeWidth="4"
        strokeLinecap="round"
        opacity="0.7"
      />

      {/* Flat ground oval (no blur/drop-shadow) */}
      <rect x="86" y="198" width="148" height="10" rx="5" fill="#DBEAFE" />

      {/* Tilted briefcase group */}
      <g transform="rotate(6 160 140)">
        {/* Handle */}
        <path
          d="M132 84V70C132 63.3726 137.373 58 144 58H176C182.627 58 188 63.3726 188 70V84"
          stroke="#003087"
          strokeWidth="10"
          strokeLinecap="round"
        />
        {/* Main body */}
        <rect x="76" y="84" width="168" height="110" rx="14" fill="#004AAD" />
        {/* Darker top flap */}
        <path
          d="M76 98C76 90.268 82.268 84 90 84H230C237.732 84 244 90.268 244 98V128C244 135.732 237.732 142 230 142H90C82.268 142 76 135.732 76 128V98Z"
          fill="#1D4ED8"
        />
        {/* Accent divider stripe */}
        <rect x="76" y="128" width="168" height="5" fill="#3B82F6" />
        {/* Center clasp */}
        <rect x="148" y="120" width="24" height="28" rx="6" fill="#FFFFFF" />
        <rect x="154" y="128" width="12" height="12" rx="3" fill="#004AAD" />
        {/* Subtle geometric pocket accents */}
        <rect x="96" y="158" width="44" height="6" rx="3" fill="#3B82F6" />
        <rect x="96" y="170" width="28" height="6" rx="3" fill="#60A5FA" />
      </g>
    </svg>
  );
}
