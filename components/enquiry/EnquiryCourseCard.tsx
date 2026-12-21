"use client";

import type { PublicEnquiryCourse } from "@/services/enquiry.service";
import { CourseCatalogCard } from "@/components/courses/CourseCatalogCard";

interface EnquiryCourseCardProps {
  course: PublicEnquiryCourse;
  recommended: boolean;
}

export function EnquiryCourseCard({
  course,
  recommended,
}: EnquiryCourseCardProps) {
  return (
    <CourseCatalogCard
      program={course}
      recommended={recommended}
      syllabusDownloadUrl={course.syllabus?.downloadUrl ?? null}
      testId={`enquiry-course-card-${course.slug}`}
    />
  );
}
