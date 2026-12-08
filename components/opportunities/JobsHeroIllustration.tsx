import * as React from "react";

/**
 * Clean flat vector blue briefcase illustration matching the approved
 * /jobs hero reference on a subtle pale-blue curved backdrop.
 */
export function JobsHeroIllustration({ className }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 300 220"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      {/* Subtle pale-blue decorative circle behind briefcase */}
      <circle cx="165" cy="112" r="88" fill="#E3EDFF" />

      {/* Ground oval */}
      <ellipse cx="162" cy="186" rx="78" ry="8" fill="#D5E3FC" />

      {/* 3 small accent dashes top-left of briefcase (matching reference) */}
      <path
        d="M84 54L74 42M70 72H54M98 46L94 30"
        stroke="#004AAD"
        strokeWidth="4.5"
        strokeLinecap="round"
      />

      {/* Briefcase */}
      <g transform="rotate(6 162 122)">
        {/* Handle */}
        <path
          d="M138 74V62C138 56.4772 142.477 52 148 52H176C181.523 52 186 56.4772 186 62V74"
          stroke="#003087"
          strokeWidth="9"
          strokeLinecap="round"
        />
        {/* Body */}
        <rect x="92" y="74" width="140" height="96" rx="12" fill="#004AAD" />
        {/* Darker top flap */}
        <path
          d="M92 86C92 79.3726 97.3726 74 104 74H220C226.627 74 232 79.3726 232 86V114C232 120.627 226.627 126 220 126H104C97.3726 126 92 120.627 92 114V86Z"
          fill="#1D4ED8"
        />
        {/* Clasp */}
        <rect x="152" y="114" width="20" height="22" rx="4" fill="#E5EFFF" />
        <rect x="157" y="120" width="10" height="10" rx="2" fill="#004AAD" />
      </g>
    </svg>
  );
}
