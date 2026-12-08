"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  Search,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  Inbox,
  Loader2,
  ExternalLink,
  AlertTriangle,
} from "lucide-react";
import {
  ENQUIRY_STATUS_OPTIONS,
  ENQUIRY_TYPE_OPTIONS,
  INTEREST_DOMAIN_OPTIONS,
  getOptionLabel,
  type EnquiryStatus,
} from "@/constants/enquiry";

interface AdminEnquiryRow {
  id: string;
  full_name: string;
  email: string;
  phone_e164: string;
  whatsapp_e164: string;
  enquiry_type: string;
  interest_domain: string;
  other_interest: string | null;
  college_name: string | null;
  city_name: string;
  state_name: string;
  status: EnquiryStatus;
  submission_count: number;
  last_submitted_at: string;
  created_at: string;
}

const STATUS_BADGE_CLASSES: Record<EnquiryStatus, string> = {
  new: "bg-blue-50 text-blue-700 border-blue-200",
  contacted: "bg-amber-50 text-amber-700 border-amber-200",
  in_progress: "bg-indigo-50 text-indigo-700 border-indigo-200",
  converted: "bg-emerald-50 text-emerald-700 border-emerald-200",
  closed: "bg-slate-100 text-slate-600 border-slate-200",
};

export default function AdminEnquiriesListClient() {
  const [enquiries, setEnquiries] = useState<AdminEnquiryRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [domainFilter, setDomainFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [sort, setSort] = useState<"newest" | "oldest" | "last_submitted">("newest");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const fetchEnquiries = useCallback(async () => {
    setLoading(true);
    setError(false);
    try {
      const qs = new URLSearchParams({
        q: search.trim(),
        type: typeFilter,
        domain: domainFilter,
        status: statusFilter,
        sort,
        page: String(page),
        pageSize: "20",
      });
      const res = await fetch(`/api/admin/enquiries?${qs.toString()}`, {
        cache: "no-store",
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.message || "Failed to load enquiries");
      }
      setEnquiries(json.data || []);
      setTotal(json.pagination?.total ?? 0);
      setTotalPages(json.pagination?.totalPages ?? 1);
    } catch (err) {
      console.error(err);
      setError(true);
      toast.error("Failed to load enquiries.");
    } finally {
      setLoading(false);
    }
  }, [search, typeFilter, domainFilter, statusFilter, sort, page]);

  useEffect(() => {
    fetchEnquiries();
  }, [fetchEnquiries]);

  async function handleStatusChange(id: string, nextStatus: EnquiryStatus) {
    setUpdatingId(id);
    try {
      const res = await fetch(`/api/admin/enquiries/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        toast.error(json.message || "Failed to update status.");
        return;
      }
      setEnquiries((prev) =>
        prev.map((row) => (row.id === id ? { ...row, status: nextStatus } : row))
      );
      toast.success(`Status updated to "${getOptionLabel(ENQUIRY_STATUS_OPTIONS, nextStatus)}".`);
    } catch {
      toast.error("Error updating enquiry status.");
    } finally {
      setUpdatingId(null);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2.5">
            <Inbox className="size-6 text-blue-700" />
            <span>Student Enquiries</span>
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Review, triage, and follow up with prospective candidates from <code>/enquiry</code>.
          </p>
        </div>

        <button
          type="button"
          onClick={fetchEnquiries}
          disabled={loading}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-200 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
        >
          <RefreshCw className={`size-4 ${loading ? "animate-spin" : ""}`} />
          <span>Refresh</span>
        </button>
      </div>

      {/* Filters & Search */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="relative lg:col-span-2">
            <Search className="size-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search name, email, phone, college, or city..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <select
            value={typeFilter}
            onChange={(e) => {
              setTypeFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by enquiry type"
            className="rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white"
          >
            <option value="all">All Enquiry Types</option>
            {ENQUIRY_TYPE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>

          <select
            value={domainFilter}
            onChange={(e) => {
              setDomainFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by interest domain"
            className="rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white"
          >
            <option value="all">All Domains</option>
            {INTEREST_DOMAIN_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>

          <div className="flex gap-2">
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              aria-label="Filter by status"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white"
            >
              <option value="all">All Statuses</option>
              {ENQUIRY_STATUS_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>

            <select
              value={sort}
              onChange={(e) => {
                setSort(e.target.value as "newest" | "oldest" | "last_submitted");
                setPage(1);
              }}
              aria-label="Sort enquiries"
              className="rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white"
            >
              <option value="newest">Newest</option>
              <option value="oldest">Oldest</option>
              <option value="last_submitted">Last Activity</option>
            </select>
          </div>
        </div>
      </div>

      {/* Table / States */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        {loading ? (
          <div className="py-16 flex flex-col items-center justify-center gap-3 text-slate-500 text-sm">
            <Loader2 className="size-6 animate-spin text-blue-600" />
            <span>Loading enquiries...</span>
          </div>
        ) : error ? (
          <div className="py-16 flex flex-col items-center justify-center gap-3 text-slate-600 text-sm">
            <AlertTriangle className="size-6 text-amber-600" />
            <span>Could not load enquiries.</span>
            <button
              type="button"
              onClick={fetchEnquiries}
              className="px-4 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold"
            >
              Retry
            </button>
          </div>
        ) : enquiries.length === 0 ? (
          <div className="py-16 text-center text-sm text-slate-500">
            No enquiries matched your filters.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b bg-slate-50 text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  <th className="py-3.5 px-4">Candidate</th>
                  <th className="py-3.5 px-4">Track / Domain</th>
                  <th className="py-3.5 px-4">College & City</th>
                  <th className="py-3.5 px-4">Submitted</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4 text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {enquiries.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50/70">
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-slate-900">
                        {row.full_name}
                      </div>
                      <div className="text-xs text-slate-500">{row.email}</div>
                      <div className="text-xs text-slate-500">{row.phone_e164}</div>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-medium text-slate-800">
                        {getOptionLabel(ENQUIRY_TYPE_OPTIONS, row.enquiry_type)}
                      </div>
                      <div className="text-xs text-slate-500">
                        {row.interest_domain === "other" && row.other_interest
                          ? `Other: ${row.other_interest}`
                          : getOptionLabel(INTEREST_DOMAIN_OPTIONS, row.interest_domain)}
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="text-slate-800 max-w-xs truncate">
                        {row.college_name || "—"}
                      </div>
                      <div className="text-xs text-slate-500">
                        {row.city_name}, {row.state_name}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-500 whitespace-nowrap">
                      <div>{new Date(row.created_at).toLocaleDateString("en-IN")}</div>
                      {row.submission_count > 1 && (
                        <div className="text-amber-700 font-medium">
                          {row.submission_count}x submissions
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-2">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium border ${
                            STATUS_BADGE_CLASSES[row.status] || STATUS_BADGE_CLASSES.new
                          }`}
                        >
                          {getOptionLabel(ENQUIRY_STATUS_OPTIONS, row.status)}
                        </span>
                        <select
                          aria-label={`Change status for ${row.full_name}`}
                          value={row.status}
                          disabled={updatingId === row.id}
                          onChange={(e) =>
                            handleStatusChange(row.id, e.target.value as EnquiryStatus)
                          }
                          className="rounded-lg border border-slate-200 px-2 py-1 text-xs bg-white disabled:opacity-50"
                        >
                          {ENQUIRY_STATUS_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <Link
                        href={`/admin/enquiries/${row.id}`}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:underline"
                      >
                        <span>View</span>
                        <ExternalLink className="size-3.5" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        <div className="border-t bg-slate-50 px-4 py-3 flex items-center justify-between text-xs text-slate-600">
          <span>
            Showing page {page} of {totalPages} ({total} total)
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="p-1.5 rounded-lg border bg-white disabled:opacity-40"
              aria-label="Previous page"
            >
              <ChevronLeft className="size-4" />
            </button>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="p-1.5 rounded-lg border bg-white disabled:opacity-40"
              aria-label="Next page"
            >
              <ChevronRight className="size-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
