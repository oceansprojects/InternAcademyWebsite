export interface Program {
  id: string;
  slug: string;
  title: string;
  subtitle: string | null;
  category: string | null;
  duration_weeks: number;
  batch_mode: string;
  schedule: string | null;
  location: string | null;
  base_price: number;
  discounted_price: number;
  syllabus_url: string | null;
  syllabus_source?: "none" | "url" | "local" | string | null;
  detected_local_syllabus?: string | null;
  resolved_syllabus?: {
    viewUrl: string;
    downloadUrl: string;
    source: "url" | "local";
  } | null;
  demo_video_url: string | null;
  demo_video_duration_mins: number | null;
  demo_video_description: string | null;
  card_image_url?: string | null;
  detected_folder_image?: string | null;
  resolved_card_image?: {
    url: string | null;
    source: "folder" | "url" | "fallback";
    fileName: string | null;
  } | null;
  show_price?: boolean | null;
  meta_title: string | null;
  meta_description: string | null;
  is_published: boolean;
  is_popular: boolean;
  cohort_start: string | null;
}

