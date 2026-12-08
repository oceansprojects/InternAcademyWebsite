import { requireAdmin } from "@/lib/permissions";
import AdminEnquiriesListClient from "@/components/admin/enquiries/AdminEnquiriesListClient";

export default async function AdminEnquiriesPage() {
  await requireAdmin();
  return <AdminEnquiriesListClient />;
}
