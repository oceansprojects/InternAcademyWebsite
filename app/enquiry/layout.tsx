import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Enquiry & Career Guidance",
  description:
    "Enquire about InternAcademy technical training cohorts, practical internships, and career guidance programs.",
};

export default function EnquiryLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
