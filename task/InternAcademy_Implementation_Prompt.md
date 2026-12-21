# InternAcademy — End-to-End Implementation Prompt (for Coding Agent)

You are a senior full-stack engineer working inside the existing **InternAcademy** Next.js 16 / React 19 / TypeScript / Tailwind 4 / Neon Postgres (`@neondatabase/serverless`, raw `sql` tagged queries) codebase.
Implement the 9 change requests below in **phases**. After **every phase**, stop and write a **Phase Report** (format at the bottom) before starting the next one.

---

## 0. NON-NEGOTIABLE RULES

1. **Do not break or restructure anything existing.** Extend, don't rewrite. Keep route names, API response shapes, component props, Tailwind look-and-feel, and folder layout unless a phase explicitly says otherwise.
2. **Additive DB changes only.** New numbered migration files in `database/migrations/` (continue after `013_*`). Use `IF NOT EXISTS`, `ADD COLUMN IF NOT EXISTS`, `ON CONFLICT`. **Never** use `DELETE FROM programs;` (migration 008 did that — do not repeat it). Every migration must be idempotent and ship with a `.rollback.sql` where feasible.
3. **Reuse before creating.** Follow existing patterns: `services/*.service.ts` (SQL) + `services/*.api.ts` (client fetch) + `app/api/admin/**/route.ts` (guarded by `verifyAdminSession()` from `lib/admin-auth`) + zod validators (`validators/`).
4. Every new admin API route must call `verifyAdminSession()` and validate input with zod.
5. After each phase run `npm run build` (and `npm run lint` if configured). Zero new TS/build errors. Fix before reporting.
6. Do not touch `.env`, auth config, Razorpay, or enrollment/payment logic.
7. If something is ambiguous, pick the most conservative option, **document the assumption in the phase report**, and continue — do not stall.
8. Keep the UI consistent with the existing design language (brand blues `#004aad` / `#00aeef`, `font-montserrat` headings, existing `components/ui/*`).

---

## 1. CODEBASE MAP (verified — start from these files)

| Area | Files |
|---|---|
| Admin program create | `app/admin/(protected)/programs/new/page.tsx` (multi-step wizard, `basicInfo` state, `generateSlug`), `components/admin/programs/ProgramForm.tsx`, `components/admin/ProgramForm.tsx`, `components/admin/programs/CategoryCombobox.tsx`, `components/admin/programs/editors/BasicInformationEditor.tsx` (already has syllabus field) |
| Admin program API | `app/api/admin/programs/route.ts`, `app/api/admin/programs/[id]/route.ts`, `app/api/admin/programs/test-syllabus/route.ts`, `services/program.service.ts`, `services/program.api.ts` |
| Syllabus util | `lib/syllabus.ts` (`validateSyllabusUrl`, `normalizeSyllabusUrl` — supports Google Drive/Docs + direct https `.pdf`; returns `{viewUrl, downloadUrl}`) |
| Public course page | `app/courses/[slug]/page.tsx` (Syllabus buttons at ~L380 and ~L986, already conditional on `syllabus`), `components/courses/CourseCatalogCard.tsx`, `app/courses/page.tsx` |
| Seed / legacy course refs | `lib/seed-data.ts` (slug `python-full-stack-development`, title "Python Full Stack Development"), `database/migrations/008_seed_three_core_courses.sql`, `009_replace_ai_with_data_analyst.sql`, `constants/enquiry.ts` (`python-full-stack`), `lib/enquiry/course-prioritization.ts`, `docs/proposals/seed_program_enquiry_domains.sql`, `constants/tech-stack.ts`, `components/enquiry/EnquiryExperience.tsx`, `scripts/test-enquiry-backend.mjs` |
| Curriculum tables | `curriculum_modules`, `curriculum_topics` (+ `services/curriculum-*.service.ts`), `technologies`, `projects`, `summary_cards`, `program_faqs`, `faculty`, `program_domain` (`services/program-domain.service.ts`) |
| Homepage | `app/page.tsx` (renders `TestimonialsSection`), `components/testimonials-section.tsx`, `components/success-stories.tsx` (**currently unused** static component), `components/programs.tsx`, `components/internships.tsx` |
| Bot | `lib/internbot.ts` (system prompt, `getFallbackAnswer`), `app/api/chat/route.ts` (OpenRouter models + local fallback), `components/internbot-widget.tsx` |
| Blog | `app/blog/page.tsx` (list + detail view, `getPostBody`, `dangerouslySetInnerHTML`), `lib/blog-feed.ts` (RSS + `fallbackArticles`), `app/api/blogs/route.ts`, `app/api/admin/blogs/**`, table `blog_posts` (has `content`, `slug`, `read_time_mins`), `react-markdown` + `remark-gfm` already installed |
| Jobs | `app/jobs/page.tsx`, `app/jobs/[id]/page.tsx`, `app/api/opportunities/**`, `services/opportunity.service.ts` (`getPublicOpportunities` filters only `status='active'` — **deadline is not checked**), table `internship_opportunities` (`status`, `application_deadline`, `is_active`), `app/api/company/opportunities/[id]/expire/route.ts` |
| Admin shell | `app/admin/(protected)/layout.tsx` (sidebar nav array: users, companies, opportunities, subscribers, enquiries, programs, instructors, enrollments, certificates, faqs) |

---

## PHASE 0 — Audit & Baseline (no code changes)

1. Install deps, run `npm run build`, record baseline errors/warnings.
2. Read every file in the map above. Confirm real column names via `database/schema.sql` + migrations 001–013 (do not assume).
3. Confirm the 4 target courses doc exists at `docs/Six_Month_Course_Roadmaps_Revised.docx` (copy it there from the provided upload if missing).
4. Locate the **syllabus PDF folder** (user will provide the path; default assumption `public/syllabus/`). Make the path a single constant (`SYLLABUS_DIR`) so it is easy to change. List the PDFs found.
5. Grep every occurrence of `Python Full Stack`, `python-full-stack`, `Full Stack Python` (case-insensitive) and list them.

**Report:** baseline build status, assumptions, file list, risks.

---

## PHASE 1 — Database foundation (additive migrations)

Create migrations (next free numbers) covering:

**1A. Programs rename — "Python Full Stack Development" → "Full Stack Development" (Request 3)**
- Update existing row: `title = 'Full Stack Development'`, new slug `full-stack-development`. Keep the old slug working: add `program_slug_aliases(old_slug, program_id)` (or equivalent) and make `/courses/[slug]` + `/api/programs/[slug]` + enroll routes resolve old slugs → **301 redirect** to the new slug. Existing enrollments/enquiries must still resolve.
- Update `subtitle`, `meta_title`, `meta_description`, overview text that mention "Python/Django" to match the doc (React + FastAPI).
- Update code refs: `lib/seed-data.ts`, `constants/enquiry.ts` (`python-full-stack` → `full-stack`, keep old value accepted as an alias for backward compatibility), `lib/enquiry/course-prioritization.ts` (regex must match both old/new wording), `docs/proposals/seed_program_enquiry_domains.sql`, `program_domain` mapping rows, `EnquiryExperience.tsx`, `scripts/test-enquiry-backend.mjs`.

**1B. Syllabus support (Request 1 + syllabus note)**
- `programs.syllabus_url` already exists — keep it. Do **not** drop it.
- Add `programs.syllabus_source TEXT NOT NULL DEFAULT 'none' CHECK (syllabus_source IN ('none','url','local'))` so admin can choose: external URL, or auto-detected local PDF.

**1C. Success stories (Request 7)** — new table `success_stories`:
`id uuid pk, name, role_title, company, program_id uuid null FK programs ON DELETE SET NULL, quote text, image_url text NOT NULL, is_published bool default true, sort_order int default 0, created_at, updated_at` + `updated_at` trigger (reuse `set_updated_at()`), index on `(is_published, sort_order)`.

**1D. Blog (Request 9)** — if `blog_posts` lacks them, add `category text`, `author_name text`, `author_avatar_url text`, `tags text[] default '{}'`, `is_featured bool default false`. Keep all existing columns.

**1E. Jobs (Request 8)** — add a partial index on `internship_opportunities(status, application_deadline)`. Add a SQL function or documented query helper `is_open_opportunity` logic: **open = `status='active' AND is_active=true AND (application_deadline IS NULL OR application_deadline > NOW())`**.

Apply to the dev DB using the existing `scripts/apply-migration.mjs` pattern; verify idempotency by running twice.

**Report:** migrations added, rollback status, row counts before/after, alias behavior proof.

---

## PHASE 2 — Load the 4 new six-month courses into the DB (Request 2)

Parse `docs/Six_Month_Course_Roadmaps_Revised.docx` programmatically (script `scripts/seed-six-month-courses.mjs`, idempotent upsert by slug; **no destructive deletes**). Use the doc as the single source of truth — don't hand-retype.

| # | Title | Slug | Notes |
|---|---|---|---|
| 1 | Data Structures & Algorithms (DSA) with Python | `dsa-with-python` | doc §1 |
| 2 | Full Stack Development – React + FastAPI | `full-stack-development` | **this is the renamed existing course** (update in place, don't duplicate) |
| 3 | Data Science & Machine Learning | `data-science-machine-learning` | doc §3 |
| 4 | Generative AI & Agentic AI | `generative-ai-agentic-ai` | doc §4 |

For each course populate:
- `programs`: `duration_weeks = 24`, level text "Beginner to Intermediate" (put in `subtitle`/summary card), goal text from the doc's info table → `subtitle`/`overview`, `category`, `batch_mode`, `is_published = true`, `is_popular` (flag Full Stack + GenAI as popular), pricing: **keep the existing price if the course already exists; for new ones use placeholder `base_price`/`discounted_price` and list them in the report so the admin can edit** (do not invent final fees).
- `curriculum_modules` = 6 modules ("Month 1 – …" … "Month 6 – …") with `sort_order`; `curriculum_topics` = each "Topics to cover" bullet in order.
- `projects`: the "Monthly project / deliverable" line of each month (title + month number), linked to the program.
- `technologies`: derive from the doc topics (e.g., React, FastAPI, PostgreSQL, MongoDB, Docker, Pandas, NumPy, scikit-learn, LangChain, LangGraph, FAISS/ChromaDB, Streamlit …) via the existing `technologies` + join table.
- `summary_cards`: Duration (6 months), Level, Goal, Outcome (from "Suggested Final Outcomes by Track" + info tables), practical-first approach.
- `program_faqs`: 4–6 relevant FAQs per course using existing FAQ tables.
- `program_domain` mapping so the enquiry flow still routes properly.
- Reuse existing `card_image_url` assets in `public/images/courses/` where relevant (FullStackDev.png, DataScienceAndMachineLearning.png); for DSA/GenAI without an image, use a safe existing placeholder and list them in the report. Do not generate image files.
- Existing legacy courses not in the doc (e.g., Data Engineering, Data Analytics): **leave untouched and published as-is** unless the user says otherwise. Report them.

Also add the "Common Project and Delivery Standards" as a shared "How we teach" summary card (reuse, don't duplicate per course if a global mechanism exists).

**Report:** per-course counts (modules/topics/projects/technologies/FAQs), idempotency re-run proof, placeholder fields needing admin input.

---

## PHASE 3 — Syllabus PDF handling (folder-based + URL)

Rule from the product owner: **a folder contains syllabus PDFs named after the courses. If a matching PDF exists → show the Download Syllabus button. If not → do not render the button at all.**

1. Create `lib/syllabus-files.ts` (server-only):
   - `SYLLABUS_DIR` constant (default `public/syllabus`; read from env `SYLLABUS_DIR` if set).
   - `findLocalSyllabus(program)`: normalize both the filename and candidate names (`slug`, `title`, legacy slug/aliases) — lowercase, strip extension, replace `&`/`and`, spaces, `_`, `-` and punctuation → compare. Match e.g. `Full Stack Development.pdf`, `full-stack-development.pdf`, `Data_Science_&_Machine_Learning.pdf`. Only `.pdf`. Prevent path traversal (never join user input into a path).
   - Return `{ viewUrl, downloadUrl }` served from `/syllabus/<file>` (if in `public/`) or via a safe streaming route `app/api/syllabus/[slug]/route.ts` (with `Content-Disposition: attachment` for download, `inline` for view) if the folder is outside `public/`. Cache the directory listing for a short TTL.
2. Resolution priority in one helper `resolveSyllabus(program)`: **explicit `syllabus_url` (valid, via existing `normalizeSyllabusUrl`) → local folder match → `null`**. When `null`, no button, no empty link, no layout gap.
3. Wire it into the places that already render the button: `app/courses/[slug]/page.tsx` (both spots), `components/courses/CourseCatalogCard.tsx`, `components/enquiry/EnquiryCourseCard.tsx`. Keep the existing grid logic (`syllabus ? 2 cols : 1 col`).
4. Download must be a one-click direct file download (no dead `#` links, no broken Drive preview page when a direct PDF exists).
5. Add a tiny admin-side indicator (used in Phase 4): endpoint returns whether a local PDF was auto-detected for a slug.

**Report:** list of PDFs found vs. courses matched/unmatched, screenshots-in-words of both states (button present/absent).

---

## PHASE 4 — Admin: Add/Edit Program UX overhaul (Requests 1, 5)

Goal: **simple, fast, easy to understand**. Redesign the *content* of the existing wizard (`programs/new/page.tsx` + `ProgramForm`/editors) — keep the route, steps skeleton, and the post-create dashboard flow.

UX requirements (apply standard form-design best practices):
- **Progressive disclosure:** Step 1 shows only essentials (Title, Category, Duration, Mode, Price). Advanced/SEO fields in a collapsed "Advanced" section.
- **Smart defaults & auto-fill:** slug auto-generates from title (editable, with live availability check using the existing slug check), `discounted_price` defaults to `base_price`, meta title/description auto-suggested from title/subtitle.
- **Dropdowns instead of free text** wherever the value set is finite: Category (existing `CategoryCombobox` — allow "create new" inline), Batch mode (Online / Offline / Hybrid segmented control), Duration (preset chips: 4/8/12/16/24 weeks + custom, also show "≈ N months"), Level (Beginner / Intermediate / Advanced / Beginner→Intermediate), Location (dropdown of existing locations + "Online"), Schedule (preset: Weekdays / Weekends / Flexible + custom text), Published / Popular toggles.
- **Inline validation** with clear messages next to the field; disable "Next/Save" only when invalid; no silent failures; preserve entered data on error.
- **Price UX:** numeric inputs with ₹ prefix, auto-computed discount % badge, validation `discounted ≤ base`.
- **Syllabus section (new parameter — Request 1):** field **"Syllabus PDF URL"** bound to `programs.syllabus_url`, with:
  - helper text ("Paste a direct .pdf link or Google Drive link. Leave empty to auto-use a PDF from the syllabus folder if one matches.")
  - **"Test link"** button using the existing `/api/admin/programs/test-syllabus` route → ✅/❌ inline result
  - status chip: "Using URL" / "Auto-detected from folder: <file>.pdf" / "No syllabus — button will be hidden"
  - normalize through `validateSyllabusUrl`; reject `#` and junk.
- **Save UX:** sticky action bar (Back / Save draft / Publish), loading states, success toast (`sonner` is installed), unsaved-changes warning, keyboard-friendly (Enter/Tab order, labels, `aria-*`), mobile responsive.
- Add **"Duplicate program"** action on the programs list (clones program + curriculum as draft) — big time-saver for admins.
- Keep both `ProgramForm.tsx` copies consistent: if one is dead code, **don't delete it** — report it.

Make sure `POST /api/admin/programs` and `PATCH /api/admin/programs/[id]` accept/validate the new fields (`syllabus_url`, `syllabus_source`, level etc.) with zod and persist them.

**Report:** before/after step count, field list per step, validation matrix, accessibility checks done.

---

## PHASE 5 — "Everything manageable from Admin" wiring (Request 5)

Audit every public-facing content block and make sure each is editable from the admin panel. Add only what is missing, using the existing admin sidebar pattern (`app/admin/(protected)/layout.tsx` nav array) and CRUD patterns:

1. **Success Stories** (new) — `/admin/success-stories`: list, add/edit (name, role, company, linked program dropdown, quote, **image upload/URL**, order via up/down or drag, publish toggle), delete with `ConfirmDialog`. API: `app/api/admin/success-stories/**`; public read: `app/api/success-stories/route.ts` (published only, ordered).
2. **Blogs** (the API exists, UI doesn't) — `/admin/blogs`: list, create/edit with Markdown editor + live preview, cover image URL, category, tags, author, excerpt, read time (auto-calc from word count), slug, draft/publish (existing publish route + subscriber notification already there — don't break it).
3. **Opportunities** — ensure admin can see/expire/reopen and sees an "Expired (deadline passed)" badge computed from deadline.
4. **Programs** — confirm every child entity (curriculum, topics, projects, technologies, FAQs, faculty, summary cards, testimonials, overview, enquiry domain) is reachable from the program dashboard; fix any dead links.
5. Add sidebar entries for the new pages (icons from `lucide-react`, same style).
6. Optional site settings only if trivial; otherwise list as recommendation.

**Report:** matrix of "public section → admin page → CRUD complete (Y/N)".

---

## PHASE 6 — Public Courses/Platform presentation (Request 4)

Light-touch improvements only, so users clearly reach the key points:
- Course cards (`CourseCatalogCard`, `components/programs.tsx`): show Duration "6 months", Level, Mode, price + discount, "Popular" badge, key tech chips (3–4), and the Syllabus download icon only when available.
- Course detail page: ensure the 6-month **month-by-month curriculum accordion** renders cleanly for the 24-week courses, with the monthly project shown under each month; keep existing sections/order.
- Courses listing: add quick filter/sort (category chips, search) **only if** it doesn't alter the existing layout structure; otherwise skip and report.
- Make sure homepage "Programs" section shows the 4 new courses (+ legacy ones as configured) with correct links and the renamed Full Stack Development.

**Report:** components touched, visual diffs described, anything intentionally skipped.

---

## PHASE 7 — InternBot personality (Request 6)

Problem: greeting "hi" returns the hard refusal *"I'm not able to help with that beyond InternAcademy website topics…"* — both in `defaultPrompt` and in `getFallbackAnswer`.

Fix in `lib/internbot.ts` (+ `app/api/chat/route.ts` where it references the refusal string):
1. **Rewrite the system prompt:** friendly, warm, a bit playful, human emotions (excited, empathetic, encouraging), short answers, emojis sparingly (1–2). Rule order: (a) greet back warmly, (b) answer InternAcademy questions accurately from website data, (c) for off-topic or unknown → **never a cold refusal**; respond like a friend, e.g.: *"Uhh ahh, sorry — I don't know that one 😅 But I can help you pick the right course or tell you about InternAcademy programs, internships and fees!"*, then offer 2–3 helpful next options (suggest a course, fees, internships).
2. **Intent layer before the LLM** (deterministic, cheap, works when OpenRouter is down): detect greetings (`hi/hello/hey/namaste/good morning/yo/sup`, Hinglish variants), thanks, bye, "how are you", "who are you", small talk, and emotional messages (confused/stressed about career) → return friendly canned-but-varied replies (pick randomly from 3–4 variants per intent).
3. **Rewrite `getFallbackAnswer`:** no hard refusal string anywhere. Default branch = friendly "I don't know that, but I can help with…" reply with suggestions. Include course recommendation logic (goal → course: coding/web → Full Stack Development; problem solving/placements → DSA with Python; data/ML → Data Science & ML; AI/LLM/agents → Generative AI & Agentic AI).
4. Feed the bot the **updated course data** including the new titles, 6-month duration, and syllabus availability ("syllabus PDF available" only when resolved). Invalidate the 10-min `websiteKnowledgeCache` correctly (cache stays, but make sure program changes appear within TTL; optionally expose `revalidate` on admin program save).
5. Keep multilingual (Hindi/Hinglish) behavior, markdown formatting, conciseness, and the OpenRouter model list/failover. Keep truthfulness: never invent fees/dates — if unknown, say so warmly and point to the enquiry page.
6. Widget (`components/internbot-widget.tsx`): friendly first message, suggested quick-reply chips ("Suggest a course", "Fees", "Internships", "Talk to counsellor") — additive only.

Acceptance tests (run and paste outputs in report): `hi`, `hello 😊`, `thanks`, `who are you`, `what's the weather` (→ friendly "don't know" + redirect), `which course for AI jobs`, `fees of full stack`, `bye`, a Hindi query, empty/very long input.

**Report:** before/after replies for the test list, with source (`openrouter` vs `local`).

---

## PHASE 8 — Success Stories carousel (Request 7)

- Build `components/success-stories-carousel.tsx` (client) and render it on the homepage in `app/page.tsx` **near/inside the existing testimonials area without removing it**. (Existing `components/success-stories.tsx` is currently unused — you may repurpose or leave it; don't delete.)
- Data from `/api/success-stories` (server-fetch in `app/page.tsx` preferred, with a graceful fallback to a small static seed so the section never renders empty).
- Behavior: **image-first cards; the track moves one card to the left every 5 seconds** (smooth CSS transform transition ~600ms; infinite loop by cloning/index reset without visible jump). Pause on hover/focus/touch; resume after. Respect `prefers-reduced-motion` (no auto-slide; allow manual arrows). Prev/Next buttons + dots, swipe support on mobile, keyboard accessible, `aria-live="off"` for auto-motion, pause when tab hidden (`visibilitychange`).
- Responsive: 1 card on mobile, 2 on tablet, 3 on desktop. Use `next/image` with proper `sizes`, lazy-load off-screen images, fixed aspect ratio to avoid CLS.
- Each card: student photo (main visual), name, role @ company, program, short quote (clamped).
- Seed 6–8 starter stories using existing images in `public/images/students/*` (names must be clearly marked as sample/placeholder in the report so admin can replace them in `/admin/success-stories`).

**Report:** behavior checklist (5s timing verified, pause/resume, loop, reduced-motion), responsive breakpoints tested.

---

## PHASE 9 — Jobs: hide expired posts (Request 8)

1. `services/opportunity.service.ts → getPublicOpportunities`: change WHERE to the **open** definition:
   `status='active' AND is_active = TRUE AND (application_deadline IS NULL OR application_deadline > NOW())`. Apply the same rule to any count/pagination/total query and to `app/api/opportunities/route.ts`.
2. `app/jobs/page.tsx`: also defensively filter client-side; no expired card ever rendered; empty state message if none.
3. `app/jobs/[id]/page.tsx`: keep direct-link access working, but for an expired/closed post show a clear **"This position is closed"** banner and disable Apply (the page already has deadline logic ~L167 — verify and make consistent). Do not 404 (preserves shared links and student application history).
4. Student dashboard "applications" views must still show past applications to expired jobs (don't filter there).
5. Optional hygiene: a cron route (pattern: `app/api/cron/daily-blog-digest`, `vercel.json`) that flips `status='expired'` for passed deadlines daily. Only add if it fits the existing cron setup; the query-level filter is the source of truth either way.

**Report:** SQL before/after, test with 3 seeded rows (active/future, active/past deadline, expired status), confirm only the first shows.

---

## PHASE 10 — Blog depth, Medium-style detail pages (Request 9)

**Hard constraint: do NOT change the blog page structure/layout** (`app/blog/page.tsx` list grid, hero, sidebar, detail-view skeleton, classes). Only enrich *content* and the *body rendering*.

1. **Content:** create `scripts/seed-blog-posts.mjs` (idempotent, upsert by slug, author = an existing admin user via the `fix-author-id.mjs` approach) that inserts **15–20 high-quality original posts** (800–1500 words each) relevant to the platform: career roadmaps (DSA, Full Stack with React + FastAPI, Data Science & ML, GenAI & Agentic AI), interview prep, resume/GitHub portfolio tips, internship search, project ideas per month, Kaggle tips, RAG explained, LangGraph basics, FastAPI vs Node, Python for beginners, how to crack campus placements, etc. Medium-style structure: hook intro, `##` / `###` sections, short paragraphs, bullet lists, code blocks, a pull-quote, key takeaways, closing CTA linking to relevant course. Original writing only — no copying from the web. Include cover image URL (use existing `public/images/*` or stable placeholders), category, tags, `read_time_mins`.
2. **Data source:** merge DB `blog_posts` (published) with the existing RSS/fallback feed inside `lib/blog-feed.ts` / `/api/blogs` so the **response shape stays identical** (`BlogArticle`). DB posts first, deduped by slug/title; map `content` → `content` field used by the page. Keep caching headers sane (DB posts shouldn't be stuck behind a 6h cache — use short revalidate or tag-based revalidation on publish).
3. **Detail rendering:** replace the current `getPostBody` (plain `<p>` + `##` only) with a **Markdown renderer** (`react-markdown` + `remark-gfm`, already installed) styled via the existing typography classes inside the *same* container: headings h2/h3, lists, blockquote (pull-quote style), inline code, fenced code blocks (monospace, scroll, subtle bg), tables, images (responsive, rounded, caption), links (`rel="noopener noreferrer"`, new tab for external). Sanitization: no raw HTML passthrough (don't enable `rehype-raw`); strip `dangerouslySetInnerHTML` for DB content. RSS-sourced HTML bodies keep their current safe handling.
4. **Medium-like details (inside existing layout):** readable column width (~680px), 18–20px body, 1.7–1.8 line height, serif body/heading consistent with the current page, reading time, author + date, "Key takeaways" block when present, "Read next" (2–3 related posts by category) and CTA to the matching course — only if these fit inside the existing detail view without changing its structure; otherwise skip and report.
5. Admin can author/edit all of this via `/admin/blogs` (Phase 5).

**Report:** posts seeded (titles + word counts), screenshot-in-words of detail page, confirmation of unchanged list layout, sanitization notes.

---

## PHASE 11 — Regression, QA & Final Report

Run and verify:
- `npm run build` passes; no new lint/TS errors.
- Migrations: fresh DB apply and re-apply (idempotent).
- Old URLs: `/courses/python-full-stack-development` → redirect to `/courses/full-stack-development`; existing enrollments & enquiries open fine; enquiry form still accepts old `python-full-stack` value.
- Admin: create a program end-to-end using only dropdowns/presets in under ~1 minute; test syllabus link works; edit program; duplicate program; create success story; create + publish blog; expire a job.
- Public: syllabus button appears **only** for courses with a resolved PDF; success stories auto-slide every 5s; expired jobs hidden; blog detail renders Markdown; bot answers `hi` friendly.
- Mobile (≈375px) + desktop checks on homepage, courses, course detail, jobs, blog, admin program form.
- Security: admin routes all guarded; zod on inputs; no path traversal in syllabus route; no secrets logged.

**Final deliverables:** (1) summary of all changed/new files grouped by phase, (2) list of migrations in apply order, (3) list of assumptions + items needing human input (course prices, DSA/GenAI card images, syllabus folder path, sample success-story replacements), (4) known limitations, (5) suggested follow-ups.

---

## PHASE REPORT FORMAT (use after every phase — keep it tight)

```
### Phase N Report — <name>
Status: ✅ Done / ⚠️ Partial / ❌ Blocked
Files changed: <path — one-line why>
Files added: <path>
DB changes: <migration names + effect>
Tested: <what you ran + result>
Assumptions / decisions: <list>
Risks / needs human input: <list>
Build: pass/fail
```

Do not start the next phase until the report for the current one is written. If a phase is blocked, report why, skip safely, and continue with independent phases.
