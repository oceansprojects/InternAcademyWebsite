import { requireAdmin } from "@/lib/permissions";
import AdminEnquiryDetailClient from "@/components/admin/enquiries/AdminEnquiryDetailClient";

export default async function AdminEnquiryDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireAdmin();
  const { id } = await params;
  return <AdminEnquiryDetailClient id={id} />;
}
