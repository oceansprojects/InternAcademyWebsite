"use client";

import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import {
  BookText,
  CheckCircle2,
  Clock,
  Edit2,
  Eye,
  Loader2,
  Mail,
  Plus,
  Search,
  Send,
  Sparkles,
  Tag,
  Trash2,
  X,
} from "lucide-react";
import ConfirmDialog from "@/components/admin/ConfirmDialog";

interface BlogPost {
  id: string;
  slug: string;
  title: string;
  excerpt: string | null;
  content: string | null;
  cover_image_url: string | null;
  status: "draft" | "published" | "archived";
  published_at: string | null;
  notification_sent_at: string | null;
  read_time_mins: number | null;
  category: string | null;
  author_name: string | null;
  tags: string[];
  meta_title: string | null;
  meta_description: string | null;
  is_featured: boolean;
  created_at: string;
}

const BLOG_CATEGORIES = [
  "Technology",
  "Engineering",
  "AI & Data",
  "Career Advice",
  "Internships",
  "Product & Design",
];

function slugifyBlog(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function estimateReadTime(content: string): { words: number; mins: number } {
  const words = content
    .replace(/[#*_`>\-\[\]()]/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
  return { words, mins: Math.max(1, Math.ceil(words / 200)) };
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function renderMarkdownPreviewHtml(markdown: string): string {
  if (!markdown.trim()) {
    return '<p class="text-slate-400 italic">Start writing Markdown on the left to see a live preview...</p>';
  }

  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  const out: string[] = [];
  let inList = false;
  let inCode = false;
  const codeBuf: string[] = [];

  const formatInline = (text: string) => {
    let s = escapeHtml(text);
    s = s.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
    s = s.replace(/\*(.+?)\*/g, "<em>$1</em>");
    s = s.replace(
      /`([^`]+)`/g,
      '<code class="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs text-slate-800">$1</code>'
    );
    s = s.replace(
      /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g,
      '<a href="$2" target="_blank" rel="noopener noreferrer" class="text-blue-600 underline">$1</a>'
    );
    return s;
  };

  for (const line of lines) {
    if (line.trim().startsWith("```")) {
      if (inList) {
        out.push("</ul>");
        inList = false;
      }
      if (!inCode) {
        inCode = true;
        codeBuf.length = 0;
      } else {
        inCode = false;
        out.push(
          `<pre class="my-3 overflow-x-auto rounded-lg bg-slate-900 p-3 font-mono text-xs text-slate-100"><code>${escapeHtml(
            codeBuf.join("\n")
          )}</code></pre>`
        );
      }
      continue;
    }

    if (inCode) {
      codeBuf.push(line);
      continue;
    }

    const trimmed = line.trim();
    if (!trimmed) {
      if (inList) {
        out.push("</ul>");
        inList = false;
      }
      continue;
    }

    if (trimmed.startsWith("### ")) {
      if (inList) {
        out.push("</ul>");
        inList = false;
      }
      out.push(
        `<h3 class="mt-5 mb-2 text-base font-bold text-slate-900">${formatInline(
          trimmed.slice(4)
        )}</h3>`
      );
    } else if (trimmed.startsWith("## ")) {
      if (inList) {
        out.push("</ul>");
        inList = false;
      }
      out.push(
        `<h2 class="mt-6 mb-2 text-lg font-bold text-slate-900">${formatInline(
          trimmed.slice(3)
        )}</h2>`
      );
    } else if (trimmed.startsWith("# ")) {
      if (inList) {
        out.push("</ul>");
        inList = false;
      }
      out.push(
        `<h1 class="mt-4 mb-3 text-xl font-extrabold text-slate-900">${formatInline(
          trimmed.slice(2)
        )}</h1>`
      );
    } else if (trimmed.startsWith("> ")) {
      if (inList) {
        out.push("</ul>");
        inList = false;
      }
      out.push(
        `<blockquote class="my-3 border-l-4 border-blue-500 pl-3 italic text-slate-600">${formatInline(
          trimmed.slice(2)
        )}</blockquote>`
      );
    } else if (trimmed.startsWith("- ") || trimmed.startsWith("* ")) {
      if (!inList) {
        out.push('<ul class="my-2 list-disc pl-5 space-y-1 text-slate-700">');
        inList = true;
      }
      out.push(`<li>${formatInline(trimmed.slice(2))}</li>`);
    } else {
      if (inList) {
        out.push("</ul>");
        inList = false;
      }
      out.push(
        `<p class="my-2 text-sm leading-relaxed text-slate-700">${formatInline(
          trimmed
        )}</p>`
      );
    }
  }

  if (inList) out.push("</ul>");
  return out.join("");
}

const EMPTY_FORM = {
  title: "",
  slug: "",
  excerpt: "",
  content: "",
  cover_image_url: "",
  category: "Technology",
  author_name: "InternAcademy Editorial",
  tagsInput: "",
  meta_title: "",
  meta_description: "",
  is_featured: false,
};

export default function AdminBlogsPage() {
  const [posts, setPosts] = useState<BlogPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "published" | "draft">("all");

  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [previewTab, setPreviewTab] = useState<"split" | "write" | "preview">("split");
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [publishingId, setPublishingId] = useState<string | null>(null);

  const [postToDelete, setPostToDelete] = useState<BlogPost | null>(null);
  const [deleting, setDeleting] = useState(false);

  async function loadPosts() {
    try {
      setLoading(true);
      const res = await fetch("/api/admin/blogs", { cache: "no-store" });
      const json = await res.json();
      if (json.success) {
        setPosts(json.data || []);
      }
    } catch (error) {
      console.error(error);
      toast.error("Failed to load blog posts.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadPosts();
  }, []);

  const readStats = useMemo(() => estimateReadTime(form.content), [form.content]);

  const filteredPosts = useMemo(() => {
    return posts.filter((post) => {
      if (statusFilter !== "all" && post.status !== statusFilter) {
        return false;
      }
      if (!search.trim()) return true;
      const q = search.toLowerCase();
      return (
        post.title.toLowerCase().includes(q) ||
        post.slug.toLowerCase().includes(q) ||
        (post.category || "").toLowerCase().includes(q) ||
        (post.author_name || "").toLowerCase().includes(q)
      );
    });
  }, [posts, search, statusFilter]);

  function openNewPost() {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setEditorOpen(true);
  }

  async function openEditPost(post: BlogPost) {
    try {
      const res = await fetch(`/api/admin/blogs/${post.id}`, { cache: "no-store" });
      const json = await res.json();
      const full: BlogPost = json.success && json.data ? json.data : post;

      setEditingId(full.id);
      setForm({
        title: full.title || "",
        slug: full.slug || "",
        excerpt: full.excerpt || "",
        content: full.content || "",
        cover_image_url: full.cover_image_url || "",
        category: full.category || "Technology",
        author_name: full.author_name || "InternAcademy Editorial",
        tagsInput: Array.isArray(full.tags) ? full.tags.join(", ") : "",
        meta_title: full.meta_title || "",
        meta_description: full.meta_description || "",
        is_featured: Boolean(full.is_featured),
      });
      setEditorOpen(true);
    } catch {
      toast.error("Failed to open blog post editor.");
    }
  }

  function insertMarkdownSnippet(snippet: string) {
    setForm((prev) => ({
      ...prev,
      content: prev.content ? `${prev.content}\n${snippet}` : snippet,
    }));
  }

  async function handleSavePost(publishAfterSave: boolean) {
    if (!form.title.trim() || !form.slug.trim()) {
      toast.error("Title and slug are required.");
      return;
    }

    setSaving(true);
    try {
      const payload = {
        title: form.title.trim(),
        slug: slugifyBlog(form.slug),
        excerpt: form.excerpt.trim() || null,
        content: form.content.trim() || null,
        cover_image_url: form.cover_image_url.trim() || null,
        category: form.category.trim() || null,
        author_name: form.author_name.trim() || null,
        tags: form.tagsInput,
        meta_title: form.meta_title.trim() || null,
        meta_description: form.meta_description.trim() || null,
        read_time_mins: readStats.mins,
        is_featured: form.is_featured,
        status: "draft" as const,
      };

      const saveRes = await fetch(
        editingId ? `/api/admin/blogs/${editingId}` : "/api/admin/blogs",
        {
          method: editingId ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );
      const saveJson = await saveRes.json();
      if (!saveRes.ok || !saveJson.success) {
        throw new Error(saveJson.message || "Failed to save blog post.");
      }

      const savedId: string | undefined = saveJson.data?.id || editingId || undefined;

      if (publishAfterSave && savedId) {
        const pubRes = await fetch(`/api/admin/blogs/${savedId}/publish`, {
          method: "POST",
        });
        const pubJson = await pubRes.json();
        if (!pubRes.ok || !pubJson.success) {
          throw new Error(pubJson.message || "Saved draft, but publish failed.");
        }
        toast.success(
          pubJson.message || "Blog post published and subscriber alerts triggered!"
        );
      } else {
        toast.success(
          editingId ? "Blog post updated." : "Blog post saved as draft."
        );
      }

      setEditorOpen(false);
      await loadPosts();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save post.");
    } finally {
      setSaving(false);
    }
  }

  async function handlePublishExisting(post: BlogPost) {
    setPublishingId(post.id);
    try {
      const res = await fetch(`/api/admin/blogs/${post.id}/publish`, {
        method: "POST",
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.message || "Failed to publish.");
      }
      toast.success(json.message || `Published "${post.title}"`);
      await loadPosts();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Publish failed.");
    } finally {
      setPublishingId(null);
    }
  }

  async function confirmDelete() {
    if (!postToDelete) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/admin/blogs/${postToDelete.id}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.message || "Delete failed.");
      }
      toast.success(`Deleted "${postToDelete.title}"`);
      setPostToDelete(null);
      await loadPosts();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to delete post.");
    } finally {
      setDeleting(false);
    }
  }

  const publishedCount = posts.filter((p) => p.status === "published").length;
  const draftCount = posts.filter((p) => p.status === "draft").length;

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-slate-900 via-slate-800 to-[#004aad] p-7 text-white shadow-xl">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 bg-white/10 px-3 py-1 rounded-full text-xs font-semibold text-[#00d2fd] mb-2">
              <Sparkles className="size-3.5" />
              <span>Editorial Publishing &amp; Digests</span>
            </div>
            <h1 className="font-montserrat text-2xl sm:text-3xl font-extrabold">
              Blog Posts
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 mt-1">
              Write articles in Markdown with live preview, manage drafts, and notify blog subscribers on publish.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <div className="rounded-2xl bg-white/10 border border-white/20 px-4 py-2 text-center">
              <p className="text-lg font-extrabold">{publishedCount}</p>
              <p className="text-[10px] text-slate-300 uppercase">Published</p>
            </div>
            <div className="rounded-2xl bg-white/10 border border-white/20 px-4 py-2 text-center">
              <p className="text-lg font-extrabold">{draftCount}</p>
              <p className="text-[10px] text-slate-300 uppercase">Drafts</p>
            </div>
            <button
              type="button"
              onClick={openNewPost}
              className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-xs sm:text-sm font-bold text-[#004aad] shadow hover:bg-slate-100 transition-colors"
            >
              <Plus className="size-4" />
              New Blog Post
            </button>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="relative flex-1 max-w-md">
          <Search className="size-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by title, slug, category, or author..."
            className="w-full rounded-xl border border-slate-200 pl-9 pr-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        <div className="flex items-center gap-1.5">
          {(["all", "published", "draft"] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setStatusFilter(tab)}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold capitalize transition-colors ${
                statusFilter === tab
                  ? "bg-[#004aad] text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      {/* List */}
      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-16 text-slate-500 gap-2">
            <Loader2 className="size-5 animate-spin" />
            <span className="text-sm">Loading blog posts...</span>
          </div>
        ) : filteredPosts.length === 0 ? (
          <div className="py-16 text-center space-y-3">
            <BookText className="size-8 mx-auto text-slate-300" />
            <p className="text-sm font-medium text-slate-600">
              {search || statusFilter !== "all"
                ? "No blog posts match your filters."
                : "No blog posts yet. Write your first editorial post!"}
            </p>
            {!search && statusFilter === "all" && (
              <button
                type="button"
                onClick={openNewPost}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700"
              >
                <Plus className="size-4" />
                Write First Article
              </button>
            )}
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {filteredPosts.map((post) => (
              <div
                key={post.id}
                className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 p-5 hover:bg-slate-50/70 transition-colors"
              >
                <div className="flex items-start gap-4 min-w-0 flex-1">
                  {post.cover_image_url ? (
                    <img
                      src={post.cover_image_url}
                      alt={post.title}
                      className="h-16 w-24 rounded-xl object-cover border border-slate-200 shrink-0"
                    />
                  ) : (
                    <div className="h-16 w-24 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-400 shrink-0">
                      <BookText className="size-6" />
                    </div>
                  )}

                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-sm font-bold text-slate-900">
                        {post.title}
                      </h2>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                          post.status === "published"
                            ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                            : "bg-amber-50 text-amber-800 border border-amber-200"
                        }`}
                      >
                        {post.status === "published" ? "Published" : "Draft"}
                      </span>
                      {post.category && (
                        <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-blue-700 border border-blue-200">
                          {post.category}
                        </span>
                      )}
                      {post.notification_sent_at && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600">
                          <Mail className="size-3" />
                          Digest sent
                        </span>
                      )}
                    </div>

                    {post.excerpt && (
                      <p className="text-xs text-slate-600 line-clamp-1">
                        {post.excerpt}
                      </p>
                    )}

                    <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
                      <span>/{post.slug}</span>
                      {post.author_name && <span>By {post.author_name}</span>}
                      <span className="inline-flex items-center gap-1">
                        <Clock className="size-3" />
                        {post.read_time_mins || 1} min read
                      </span>
                      {Array.isArray(post.tags) && post.tags.length > 0 && (
                        <span className="inline-flex items-center gap-1">
                          <Tag className="size-3" />
                          {post.tags.slice(0, 3).join(", ")}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {post.status !== "published" && (
                    <button
                      type="button"
                      disabled={publishingId === post.id}
                      onClick={() => handlePublishExisting(post)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                    >
                      {publishingId === post.id ? (
                        <Loader2 className="size-3.5 animate-spin" />
                      ) : (
                        <Send className="size-3.5" />
                      )}
                      Publish
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => openEditPost(post)}
                    aria-label={`Edit ${post.title}`}
                    title="Edit"
                    className="p-2 rounded-lg border border-slate-200 text-blue-600 hover:bg-blue-50"
                  >
                    <Edit2 className="size-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setPostToDelete(post)}
                    aria-label={`Delete ${post.title}`}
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

      {/* Markdown Editor Modal */}
      {editorOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="blog-editor-title"
        >
          <div className="flex flex-col w-full max-w-6xl max-h-[92vh] rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <div>
                <h2
                  id="blog-editor-title"
                  className="text-lg font-bold text-slate-900"
                >
                  {editingId ? "Edit Blog Post" : "Create Blog Post"}
                </h2>
                <p className="text-xs text-slate-500">
                  {readStats.words} words • Auto read time:{" "}
                  <strong>{readStats.mins} min read</strong>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                aria-label="Close blog editor"
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X className="size-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-5">
              {/* Metadata grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                <div className="lg:col-span-2">
                  <label
                    htmlFor="blog-title"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Article Title <span className="text-red-500">*</span>
                  </label>
                  <input
                    id="blog-title"
                    required
                    value={form.title}
                    onChange={(e) => {
                      const nextTitle = e.target.value;
                      setForm((prev) => ({
                        ...prev,
                        title: nextTitle,
                        slug:
                          !prev.slug || prev.slug === slugifyBlog(prev.title)
                            ? slugifyBlog(nextTitle)
                            : prev.slug,
                      }));
                    }}
                    placeholder="e.g., How to Prepare for Full Stack Interviews in 2026"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label
                    htmlFor="blog-slug"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    URL Slug <span className="text-red-500">*</span>
                  </label>
                  <input
                    id="blog-slug"
                    required
                    value={form.slug}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        slug: slugifyBlog(e.target.value),
                      }))
                    }
                    placeholder="prepare-full-stack-interviews"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label
                    htmlFor="blog-category"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Category
                  </label>
                  <select
                    id="blog-category"
                    value={form.category}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, category: e.target.value }))
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    {BLOG_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="blog-author"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Author Name
                  </label>
                  <input
                    id="blog-author"
                    value={form.author_name}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        author_name: e.target.value,
                      }))
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label
                    htmlFor="blog-tags"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Tags (comma-separated)
                  </label>
                  <input
                    id="blog-tags"
                    value={form.tagsInput}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        tagsInput: e.target.value,
                      }))
                    }
                    placeholder="react, fastapi, placements"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div className="lg:col-span-2">
                  <label
                    htmlFor="blog-cover"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Cover Image URL
                  </label>
                  <input
                    id="blog-cover"
                    value={form.cover_image_url}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        cover_image_url: e.target.value,
                      }))
                    }
                    placeholder="https://images.unsplash.com/..."
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div className="flex items-end pb-2">
                  <label className="flex items-center gap-2 text-sm font-medium text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.is_featured}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          is_featured: e.target.checked,
                        }))
                      }
                      className="h-4 w-4 rounded border-slate-300 text-blue-600"
                    />
                    <span>Featured Article</span>
                  </label>
                </div>
              </div>

              <div>
                <label
                  htmlFor="blog-excerpt"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Short Excerpt (shown in cards &amp; email digest)
                </label>
                <textarea
                  id="blog-excerpt"
                  rows={2}
                  value={form.excerpt}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, excerpt: e.target.value }))
                  }
                  placeholder="A 1-2 sentence summary of the article..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              {/* Markdown Editor + Preview */}
              <div className="rounded-xl border border-slate-200 overflow-hidden">
                <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 border-b border-slate-200 px-3 py-2">
                  <div className="flex flex-wrap items-center gap-1">
                    <button
                      type="button"
                      onClick={() => insertMarkdownSnippet("## Section Heading")}
                      className="rounded px-2 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-200"
                    >
                      H2
                    </button>
                    <button
                      type="button"
                      onClick={() => insertMarkdownSnippet("**Bold text**")}
                      className="rounded px-2 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-200"
                    >
                      Bold
                    </button>
                    <button
                      type="button"
                      onClick={() => insertMarkdownSnippet("- List item")}
                      className="rounded px-2 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-200"
                    >
                      List
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        insertMarkdownSnippet("```\nconst example = true;\n```")
                      }
                      className="rounded px-2 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-200"
                    >
                      Code
                    </button>
                  </div>

                  <div className="flex items-center gap-1 rounded-lg bg-white border border-slate-200 p-0.5">
                    {(["split", "write", "preview"] as const).map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => setPreviewTab(mode)}
                        className={`rounded-md px-2.5 py-1 text-xs font-semibold capitalize ${
                          previewTab === mode
                            ? "bg-blue-600 text-white"
                            : "text-slate-600 hover:bg-slate-100"
                        }`}
                      >
                        {mode === "preview" && (
                          <Eye className="inline size-3 mr-1" />
                        )}
                        {mode}
                      </button>
                    ))}
                  </div>
                </div>

                <div
                  className={`grid ${
                    previewTab === "split"
                      ? "grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-slate-200"
                      : "grid-cols-1"
                  }`}
                >
                  {previewTab !== "preview" && (
                    <textarea
                      aria-label="Article Markdown Content"
                      rows={14}
                      value={form.content}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, content: e.target.value }))
                      }
                      placeholder="# Article Title&#10;&#10;Write your content in **Markdown**..."
                      className="w-full p-4 font-mono text-xs sm:text-sm text-slate-800 focus:outline-none resize-y"
                    />
                  )}

                  {previewTab !== "write" && (
                    <div
                      className="p-4 bg-white overflow-y-auto max-h-[380px] prose-sm"
                      dangerouslySetInnerHTML={{
                        __html: renderMarkdownPreviewHtml(form.content),
                      }}
                    />
                  )}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50 px-6 py-3.5">
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100"
              >
                Cancel
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleSavePost(false)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-800 hover:bg-slate-100 disabled:opacity-50"
                >
                  {saving && <Loader2 className="size-3.5 animate-spin" />}
                  Save Draft
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleSavePost(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-5 py-2 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                >
                  {saving ? (
                    <Loader2 className="size-3.5 animate-spin" />
                  ) : (
                    <CheckCircle2 className="size-3.5" />
                  )}
                  Save &amp; Publish
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(postToDelete)}
        title="Delete Blog Post"
        description={`Are you sure you want to delete "${postToDelete?.title}"? This action cannot be undone.`}
        onConfirm={confirmDelete}
        onCancel={() => setPostToDelete(null)}
        loading={deleting}
      />
    </div>
  );
}
