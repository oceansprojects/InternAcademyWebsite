import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Explore Programs & Cohorts",
  description:
    "Browse hybrid training cohorts at InternAcademy. Master Full Stack MERN, Full Stack Python, DSA with Python, Java & C, Data Science, Data Engineering, and Generative AI.",
};

export default function CoursesLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
