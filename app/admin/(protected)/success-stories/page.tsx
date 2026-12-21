"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import {
  ArrowDown,
  ArrowUp,
  Edit2,
  Eye,
  EyeOff,
  Loader2,
  Plus,
  Quote,
  Sparkles,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import ConfirmDialog from "@/components/admin/ConfirmDialog";

interface Story {
  id: string;
  name: string;
  role_title: string;
  company: string | null;
  program_id: string | null;
  program_title: string | null;
  quote: string;
  image_url: string;
  is_published: boolean;
  sort_order: number;
}

interface ProgramOption {
  id: string;
  title: string;
}

const EMPTY_FORM = {
  name: "",
  role_title: "",
  company: "",
  program_id: "",
  quote: "",
  image_url: "",
  is_published: true,
};

export default function AdminSuccessStoriesPage() {
  const [stories, setStories] = useState<Story[]>([]);
  const [programs, setPrograms] = useState<ProgramOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingStory, setEditingStory] = useState<Story | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadEnabled, setUploadEnabled] = useState(false);
  const [reorderingId, setReorderingId] = useState<string | null>(null);
  const [storyToDelete, setStoryToDelete] = useState<Story | null>(null);
  const [deleting, setDeleting] = useState(false);

  async function loadAll() {
    try {
      setLoading(true);
      const [storiesRes, programsRes, uploadStatusRes] = await Promise.all([
        fetch("/api/admin/success-stories", { cache: "no-store" }),
        fetch("/api/admin/programs", { cache: "no-store" }),
        fetch("/api/admin/success-stories/upload", { cache: "no-store" }),
      ]);
      const storiesJson = await storiesRes.json();
      const programsJson = await programsRes.json();
      const uploadStatusJson = await uploadStatusRes.json().catch(() => ({}));

      if (storiesJson.success) {
        setStories(storiesJson.data || []);
      }
      if (programsJson.success && Array.isArray(programsJson.data)) {
        setPrograms(
          programsJson.data.map((p: { id: string; title: string }) => ({
            id: p.id,
            title: p.title,
          }))
        );
      }
      setUploadEnabled(Boolean(uploadStatusJson?.uploadEnabled));
    } catch (error) {
      console.error(error);
      toast.error("Failed to load success stories.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  function openCreateModal() {
    setEditingStory(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  }

  function openEditModal(story: Story) {
    setEditingStory(story);
    setForm({
      name: story.name,
      role_title: story.role_title,
      company: story.company || "",
      program_id: story.program_id || "",
      quote: story.quote,
      image_url: story.image_url,
      is_published: story.is_published,
    });
    setModalOpen(true);
  }

  async function handleImageUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/admin/success-stories/upload", {
        method: "POST",
        body: fd,
      });
      const json = await res.json();
      if (!res.ok || !json.success || !json.url) {
        throw new Error(json.message || "Upload failed.");
      }
      setForm((prev) => ({ ...prev, image_url: json.url }));
      toast.success("Image uploaded!");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Image upload failed.");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const endpoint = editingStory
        ? `/api/admin/success-stories/${editingStory.id}`
        : "/api/admin/success-stories";
      const method = editingStory ? "PATCH" : "POST";

      const res = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.name.trim(),
          role_title: form.role_title.trim(),
          company: form.company.trim() || null,
          program_id: form.program_id || null,
          quote: form.quote.trim(),
          image_url: form.image_url.trim(),
          is_published: form.is_published,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.message || "Failed to save story.");
      }
      toast.success(
        editingStory ? "Success story updated!" : "Success story created!"
      );
      setModalOpen(false);
      await loadAll();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save story.");
    } finally {
      setSaving(false);
    }
  }

  async function handleTogglePublish(story: Story) {
    try {
      const res = await fetch(`/api/admin/success-stories/${story.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ is_published: !story.is_published }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.message || "Failed to update visibility.");
      }
      setStories((prev) =>
        prev.map((item) =>
          item.id === story.id
            ? { ...item, is_published: !story.is_published }
            : item
        )
      );
      toast.success(
        !story.is_published ? "Story published" : "Story moved to draft"
      );
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to update status."
      );
    }
  }

  async function handleReorder(story: Story, direction: "up" | "down") {
    setReorderingId(story.id);
    try {
      const res = await fetch("/api/admin/success-stories/reorder", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: story.id, direction }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.message || "Reorder failed.");
      }
      setStories(json.data || []);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Reorder failed.");
    } finally {
      setReorderingId(null);
    }
  }

  async function confirmDelete() {
    if (!storyToDelete) return;
    setDeleting(true);
    try {
      const res = await fetch(
        `/api/admin/success-stories/${storyToDelete.id}`,
        { method: "DELETE" }
      );
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.message || "Failed to delete story.");
      }
      toast.success(`Deleted "${storyToDelete.name}"`);
      setStoryToDelete(null);
      await loadAll();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to delete story."
      );
    } finally {
      setDeleting(false);
    }
  }

  const publishedCount = stories.filter((s) => s.is_published).length;

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-slate-900 via-slate-800 to-[#004aad] p-7 text-white shadow-xl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 bg-white/10 px-3 py-1 rounded-full text-xs font-semibold text-[#00d2fd] mb-2">
              <Sparkles className="size-3.5" />
              <span>Homepage &amp; Outcomes Showcase</span>
            </div>
            <h1 className="font-montserrat text-2xl sm:text-3xl font-extrabold">
              Success Stories
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 mt-1">
              Manage student placement testimonials, linked courses, portraits, and display order.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <div className="rounded-2xl bg-white/10 border border-white/20 px-4 py-2.5 text-center">
              <p className="text-xl font-extrabold">
                {publishedCount}/{stories.length}
              </p>
              <p className="text-[11px] text-slate-300">Published</p>
            </div>
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-xs sm:text-sm font-bold text-[#004aad] shadow hover:bg-slate-100 transition-colors"
            >
              <Plus className="size-4" />
              Add Story
            </button>
          </div>
        </div>
      </div>

      {/* Stories List */}
      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-16 text-slate-500 gap-2">
            <Loader2 className="size-5 animate-spin" />
            <span className="text-sm">Loading success stories...</span>
          </div>
        ) : stories.length === 0 ? (
          <div className="py-16 text-center space-y-3">
            <Quote className="size-8 mx-auto text-slate-300" />
            <p className="text-sm font-medium text-slate-600">
              No success stories yet. Add student outcomes to publish on the site.
            </p>
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700"
            >
              <Plus className="size-4" />
              Create First Story
            </button>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {stories.map((story, idx) => (
              <div
                key={story.id}
                className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-5 hover:bg-slate-50/70 transition-colors"
              >
                <div className="flex items-start gap-4 min-w-0 flex-1">
                  <img
                    src={story.image_url}
                    alt={story.name}
                    className="size-14 rounded-2xl object-cover border border-slate-200 shrink-0 bg-slate-100"
                  />
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-sm font-bold text-slate-900">
                        {story.name}
                      </h2>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                          story.is_published
                            ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                            : "bg-amber-50 text-amber-800 border border-amber-200"
                        }`}
                      >
                        {story.is_published ? "Published" : "Draft"}
                      </span>
                      {story.program_title && (
                        <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-semibold text-blue-700 border border-blue-200">
                          {story.program_title}
                        </span>
                      )}
                    </div>
                    <p className="text-xs font-medium text-slate-600">
                      {story.role_title}
                      {story.company ? ` @ ${story.company}` : ""}
                    </p>
                    <p className="text-xs text-slate-500 line-clamp-2 italic">
                      &ldquo;{story.quote}&rdquo;
                    </p>
                  </div>
                </div>

                {/* Actions */}
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    disabled={idx === 0 || reorderingId === story.id}
                    onClick={() => handleReorder(story, "up")}
                    aria-label={`Move ${story.name} up`}
                    title="Move up"
                    className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 disabled:opacity-30"
                  >
                    <ArrowUp className="size-4" />
                  </button>
                  <button
                    type="button"
                    disabled={
                      idx === stories.length - 1 || reorderingId === story.id
                    }
                    onClick={() => handleReorder(story, "down")}
                    aria-label={`Move ${story.name} down`}
                    title="Move down"
                    className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 disabled:opacity-30"
                  >
                    <ArrowDown className="size-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleTogglePublish(story)}
                    aria-label={
                      story.is_published
                        ? `Unpublish ${story.name}`
                        : `Publish ${story.name}`
                    }
                    title={story.is_published ? "Unpublish" : "Publish"}
                    className="p-2 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100"
                  >
                    {story.is_published ? (
                      <EyeOff className="size-4 text-amber-600" />
                    ) : (
                      <Eye className="size-4 text-emerald-600" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => openEditModal(story)}
                    aria-label={`Edit ${story.name}`}
                    title="Edit"
                    className="p-2 rounded-lg border border-slate-200 text-blue-600 hover:bg-blue-50"
                  >
                    <Edit2 className="size-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setStoryToDelete(story)}
                    aria-label={`Delete ${story.name}`}
                    title="Delete"
                    className="p-2 rounded-lg border border-slate-200 text-rose-600 hover:bg-rose-50"
                  >
                    <Trash2 className="size-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Add/Edit Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="story-modal-title"
        >
          <div className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-2xl bg-white border border-slate-200 shadow-2xl p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2
                id="story-modal-title"
                className="text-lg font-bold text-slate-900"
              >
                {editingStory ? "Edit Success Story" : "Add Success Story"}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close modal"
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X className="size-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="story-name"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Student Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    id="story-name"
                    required
                    value={form.name}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, name: e.target.value }))
                    }
                    placeholder="e.g., Aditya Rao"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label
                    htmlFor="story-role"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Role / Offer Title <span className="text-red-500">*</span>
                  </label>
                  <input
                    id="story-role"
                    required
                    value={form.role_title}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        role_title: e.target.value,
                      }))
                    }
                    placeholder="e.g., SDE Intern"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label
                    htmlFor="story-company"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Company
                  </label>
                  <input
                    id="story-company"
                    value={form.company}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, company: e.target.value }))
                    }
                    placeholder="e.g., TechNova"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label
                    htmlFor="story-program"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Linked Course
                  </label>
                  <select
                    id="story-program"
                    value={form.program_id}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        program_id: e.target.value,
                      }))
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="">General / No specific course</option>
                    {programs.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.title}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label
                  htmlFor="story-quote"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Student Quote <span className="text-red-500">*</span>
                </label>
                <textarea
                  id="story-quote"
                  required
                  rows={3}
                  value={form.quote}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, quote: e.target.value }))
                  }
                  placeholder="Share the student's journey and outcome..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="space-y-2">
                <label
                  htmlFor="story-image-url"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Portrait Photo URL <span className="text-red-500">*</span>
                </label>
                <div className="flex flex-wrap gap-2">
                  <input
                    id="story-image-url"
                    required
                    value={form.image_url}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        image_url: e.target.value,
                      }))
                    }
                    placeholder="/images/students/student-aarav.jpg or https://..."
                    className="flex-1 min-w-[200px] rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  {uploadEnabled && (
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100">
                      {uploading ? (
                        <Loader2 className="size-3.5 animate-spin" />
                      ) : (
                        <Upload className="size-3.5" />
                      )}
                      <span>{uploading ? "Uploading..." : "Upload Image"}</span>
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        className="hidden"
                        disabled={uploading}
                        onChange={handleImageUpload}
                      />
                    </label>
                  )}
                </div>
                {!uploadEnabled && (
                  <p className="text-[11px] text-slate-500">
                    Paste an image URL (file upload needs storage configured)
                  </p>
                )}
                {form.image_url && (
                  <img
                    src={form.image_url}
                    alt="Story preview"
                    className="h-20 w-20 rounded-xl object-cover border border-slate-200 mt-1"
                  />
                )}
              </div>

              <label className="flex items-center gap-2 text-sm font-medium text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.is_published}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      is_published: e.target.checked,
                    }))
                  }
                  className="h-4 w-4 rounded border-slate-300 text-blue-600"
                />
                <span>Published (visible via public API)</span>
              </label>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving || uploading}
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg bg-blue-600 text-xs font-bold text-white hover:bg-blue-700 disabled:opacity-50"
                >
                  {saving && <Loader2 className="size-3.5 animate-spin" />}
                  {editingStory ? "Save Changes" : "Create Story"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(storyToDelete)}
        title="Delete Success Story"
        description={`Are you sure you want to delete "${storyToDelete?.name}"? This action cannot be undone.`}
        onConfirm={confirmDelete}
        onCancel={() => setStoryToDelete(null)}
        loading={deleting}
      />
    </div>
  );
}
