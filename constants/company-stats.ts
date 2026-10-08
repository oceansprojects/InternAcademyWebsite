/**
 * Shared platform-wide stats — single source of truth.
 * Swap these for real DB queries when ready; both the home page
 * trust strip and the /company page read from here.
 */
export const PLATFORM_STATS = [
  {
    key: "students_enrolled",
    value: "2,300+",
    label: "Students enrolled",
    sub: "across all cohort tracks",
  },
  {
    key: "hiring_partners",
    value: "320+",
    label: "Hiring partners",
    sub: "companies actively posting",
  },
  {
    key: "placement_rate",
    value: "87%",
    label: "Placement rate",
    sub: "within 60 days of cohort end",
  },
  {
    key: "verified_certs",
    value: "1,800+",
    label: "QR certificates issued",
    sub: "verifiable by any recruiter",
  },
] as const;
