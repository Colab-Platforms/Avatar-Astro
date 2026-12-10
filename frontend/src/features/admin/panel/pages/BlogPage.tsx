import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import DOMPurify from "dompurify";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { panelSend, usePanel, errorMessage } from "../api";
import { QueryView } from "../QueryView";
import { Badge, Card, Empty, Field, fmtDate, ghostBtn, inputClass, PageHeader, primaryBtn, Table } from "../ui";
import RichTextEditor from "../../components/blog/RichTextEditor";
import { blogAdminApi, toLocalInput, type AdminBlogCategory, type AdminBlogList, type AdminBlogRow, type BlogStatus } from "../../api/blogAdminApi";

interface Form {
  id?: string; title: string; slug: string; slugTouched: boolean; excerpt: string; content: string;
  coverImageUrl: string; coverImageAlt: string; categoryId: string; tags: string; status: BlogStatus; publishedAt: string;
  seoTitle: string; seoDescription: string; ogImageUrl: string; canonicalUrl: string;
}

const blank: Form = {
  title: "", slug: "", slugTouched: false, excerpt: "", content: "", coverImageUrl: "", coverImageAlt: "", categoryId: "", tags: "",
  status: "DRAFT", publishedAt: "", seoTitle: "", seoDescription: "", ogImageUrl: "", canonicalUrl: "",
};

/** Loose clean-up while typing (keeps a trailing hyphen so "my-title" can be typed). */
const slugLive = (t: string) => t.toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/-{2,}/g, "-").replace(/^-+/, "").slice(0, 100);
const slugFrom = (t: string) => t.toLowerCase().replace(/['"’]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 100);

const statusBadge = (r: Pick<AdminBlogRow, "status" | "publishedAt">) =>
  r.status === "DRAFT" ? <Badge tone="warn">Draft</Badge>
    : r.publishedAt && new Date(r.publishedAt) > new Date() ? <Badge>Scheduled</Badge>
    : <Badge tone="good">Published</Badge>;

const counter = (n: number, ideal: number, max: number) => (
  <span className={n > max ? "text-red-700" : n > ideal ? "text-amber-700" : "text-[#6B6259]"}>{n}/{ideal} recommended</span>
);

export default function BlogPage() {
  const [filter, setFilter] = useState<"ALL" | BlogStatus>("ALL");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [form, setForm] = useState<Form | null>(null);
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [showPreview, setShowPreview] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [newCategory, setNewCategory] = useState("");
  const [uploadingCover, setUploadingCover] = useState(false);
  const coverRef = useRef<HTMLInputElement>(null);
  const qc = useQueryClient();

  const query = `/blog/posts?page=${page}&limit=20${filter === "ALL" ? "" : `&status=${filter}`}${search.trim() ? `&q=${encodeURIComponent(search.trim())}` : ""}`;
  const posts = usePanel<AdminBlogList>(query);
  const cats = usePanel<{ items: AdminBlogCategory[] }>("/blog/categories");
  const refresh = () => qc.invalidateQueries({ queryKey: ["admin-panel"] });
  const fail = (e: unknown) => setMsg({ ok: false, text: errorMessage(e) });

  const save = useMutation({
    mutationFn: (v: { f: Form; status: BlogStatus }) => {
      const { f, status } = v;
      const body: Record<string, unknown> = {
        title: f.title, excerpt: f.excerpt, content: f.content, status,
        coverImageUrl: f.coverImageUrl.trim() || null, coverImageAlt: f.coverImageAlt,
        categoryId: f.categoryId || null,
        tags: f.tags.split(",").map((t) => t.trim()).filter(Boolean),
        seoTitle: f.seoTitle, seoDescription: f.seoDescription,
        ogImageUrl: f.ogImageUrl.trim() || null, canonicalUrl: f.canonicalUrl.trim() || null,
      };
      if (f.id || f.slugTouched) body.slug = slugFrom(f.slug);
      if (status === "PUBLISHED" && f.publishedAt) body.publishedAt = new Date(f.publishedAt).toISOString();
      return f.id ? panelSend("PUT", `/blog/posts/${f.id}`, body) : panelSend("POST", "/blog/posts", body);
    },
    onSuccess: (_d, v) => {
      setMsg({ ok: true, text: v.status === "PUBLISHED" ? (v.f.publishedAt && new Date(v.f.publishedAt) > new Date() ? "Saved. It will appear on the site at the chosen date." : "Published. It is now live on the Blog page.") : "Saved as a draft." });
      setForm(null); setShowPreview(false); refresh();
    },
    onError: fail,
  });
  const toggle = useMutation({
    mutationFn: (r: AdminBlogRow) => panelSend("PUT", `/blog/posts/${r.id}`, { status: r.status === "PUBLISHED" ? "DRAFT" : "PUBLISHED" }),
    onSuccess: (_d, r) => { setMsg({ ok: true, text: r.status === "PUBLISHED" ? "Moved back to draft." : "Published." }); refresh(); },
    onError: fail,
  });
  const del = useMutation({
    mutationFn: (id: string) => panelSend("DELETE", `/blog/posts/${id}`),
    onSuccess: () => { setMsg({ ok: true, text: "Deleted." }); refresh(); },
    onError: fail,
  });
  const addCat = useMutation({
    mutationFn: (name: string) => panelSend<{ id: string }>("POST", "/blog/categories", { name }),
    onSuccess: (c) => { setNewCategory(""); setMsg({ ok: true, text: "Category added." }); refresh(); setForm((f) => (f ? { ...f, categoryId: c.id } : f)); },
    onError: fail,
  });
  const delCat = useMutation({
    mutationFn: (id: string) => panelSend("DELETE", `/blog/categories/${id}`),
    onSuccess: () => { setMsg({ ok: true, text: "Category deleted. Its articles are now uncategorised." }); refresh(); },
    onError: fail,
  });

  const edit = async (id: string) => {
    setLoadingId(id); setMsg(null);
    try {
      const p = await blogAdminApi.getPost(id);
      setForm({
        id: p.id, title: p.title, slug: p.slug, slugTouched: true, excerpt: p.excerpt, content: p.content,
        coverImageUrl: p.coverImageUrl ?? "", coverImageAlt: p.coverImageAlt, categoryId: p.category?.id ?? "", tags: p.tags.join(", "),
        status: p.status, publishedAt: toLocalInput(p.publishedAt), seoTitle: p.seoTitle ?? "", seoDescription: p.seoDescription ?? "",
        ogImageUrl: p.ogImageUrl ?? "", canonicalUrl: p.canonicalUrl ?? "",
      });
      setShowPreview(false);
    } catch (e) { fail(e); } finally { setLoadingId(null); }
  };

  const uploadCover = async (file: File | undefined) => {
    if (!file || !form) return;
    setUploadingCover(true); setMsg(null);
    try {
      const url = await blogAdminApi.uploadImage(file);
      setForm((f) => (f ? { ...f, coverImageUrl: url } : f));
    } catch (e) { fail(e); } finally { setUploadingCover(false); if (coverRef.current) coverRef.current.value = ""; }
  };

  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((f) => (f ? { ...f, [k]: v } : f));
  const previewHtml = form ? DOMPurify.sanitize(form.content, { USE_PROFILES: { html: true }, FORBID_TAGS: ["style", "form", "input", "iframe"] }) : "";
  const busy = save.isPending;

  return (
    <div className="mx-auto max-w-6xl space-y-4">
      <PageHeader
        title="Blog"
        subtitle="Write, schedule and publish articles for the public Blog page. Drafts are visible only here."
        actions={!form && <button className={primaryBtn} onClick={() => { setForm({ ...blank }); setMsg(null); }}>New article</button>}
      />
      {msg && <p role="status" className={`rounded-lg px-3 py-2 text-sm ${msg.ok ? "bg-emerald-100 text-emerald-900" : "bg-red-100 text-red-900"}`}>{msg.text}</p>}

      {form && (
        <Card title={form.id ? "Edit article" : "New article"}>
          <form className="grid gap-4 sm:grid-cols-2" onSubmit={(e) => e.preventDefault()}>
            <div className="sm:col-span-2">
              <Field label="Title" htmlFor="b-title">
                <input id="b-title" required minLength={3} maxLength={200} className={inputClass} value={form.title}
                  onChange={(e) => setForm((f) => (f ? { ...f, title: e.target.value, slug: f.slugTouched ? f.slug : slugFrom(e.target.value) } : f))} />
              </Field>
            </div>
            <div className="sm:col-span-2">
              <Field label="Web address (slug)" htmlFor="b-slug" hint={`Shown as /blog/${form.slug || "your-title"}. Changing it later breaks links people already shared.`}>
                <input id="b-slug" maxLength={100} className={inputClass} value={form.slug} onChange={(e) => setForm((f) => (f ? { ...f, slug: slugLive(e.target.value), slugTouched: true } : f))} />
              </Field>
            </div>
            <div className="sm:col-span-2">
              <Field label="Short summary (excerpt)" htmlFor="b-excerpt" hint="Shown on article cards. Leave empty to use the start of the article.">
                <textarea id="b-excerpt" rows={2} maxLength={400} className={inputClass} value={form.excerpt} onChange={(e) => set("excerpt", e.target.value)} />
              </Field>
            </div>

            <div className="sm:col-span-2">
              <p className="mb-1 text-sm font-medium text-[#1F1B16]">Cover image</p>
              <div className="flex flex-wrap items-start gap-3">
                {form.coverImageUrl && <img src={form.coverImageUrl} alt="" referrerPolicy="no-referrer" className="h-24 w-40 rounded-lg border border-[#E8E3DC] object-cover" />}
                <div className="space-y-2">
                  <div className="flex flex-wrap gap-2">
                    <button type="button" className={ghostBtn} disabled={uploadingCover} onClick={() => coverRef.current?.click()}>{uploadingCover ? "Uploading…" : form.coverImageUrl ? "Replace image" : "Upload image"}</button>
                    {form.coverImageUrl && <button type="button" className={ghostBtn} onClick={() => set("coverImageUrl", "")}>Remove</button>}
                  </div>
                  <input ref={coverRef} type="file" accept="image/jpeg,image/png,image/webp,image/avif" className="sr-only" aria-label="Choose a cover image" onChange={(e) => void uploadCover(e.target.files?.[0])} />
                  <p className="text-xs text-[#6B6259]">JPEG, PNG, WebP or AVIF, up to 10 MB. A wide picture (16:9) looks best.</p>
                </div>
              </div>
            </div>
            <div className="sm:col-span-2">
              <Field label="Cover image description (alt text)" htmlFor="b-alt" hint="For screen readers and when the image cannot load."><input id="b-alt" maxLength={200} className={inputClass} value={form.coverImageAlt} onChange={(e) => set("coverImageAlt", e.target.value)} /></Field>
            </div>

            <Field label="Category" htmlFor="b-cat">
              <select id="b-cat" className={inputClass} value={form.categoryId} onChange={(e) => set("categoryId", e.target.value)}>
                <option value="">No category</option>
                {cats.data?.items.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </Field>
            <Field label="Tags" htmlFor="b-tags" hint="Separate with commas. Up to 10."><input id="b-tags" className={inputClass} value={form.tags} onChange={(e) => set("tags", e.target.value)} /></Field>

            <div className="sm:col-span-2">
              <p className="mb-1 text-sm font-medium text-[#1F1B16]">Article</p>
              <RichTextEditor key={form.id ?? "new"} initialHtml={form.content} onChange={(html) => set("content", html)} />
            </div>

            <Field label="Publish date (optional)" htmlFor="b-date" hint="Leave empty to publish immediately. A future date schedules the article."><input id="b-date" type="datetime-local" className={inputClass} value={form.publishedAt} onChange={(e) => set("publishedAt", e.target.value)} /></Field>
            <div className="flex items-end text-sm text-[#6B6259]">Currently: {form.id ? <span className="ml-1">{statusBadge({ status: form.status, publishedAt: form.publishedAt ? new Date(form.publishedAt).toISOString() : null })}</span> : <span className="ml-1">new</span>}</div>

            <fieldset className="grid gap-4 rounded-lg border border-[#E8E3DC] p-4 sm:col-span-2 sm:grid-cols-2">
              <legend className="px-2 text-sm font-semibold text-[#1F1B16]">Search and sharing (SEO)</legend>
              <div className="sm:col-span-2">
                <Field label="SEO title" htmlFor="b-seot" hint="Leave empty to use the article title.">
                  <input id="b-seot" maxLength={120} className={inputClass} value={form.seoTitle} onChange={(e) => set("seoTitle", e.target.value)} />
                  <p className="text-xs">{counter(form.seoTitle.length, 60, 120)}</p>
                </Field>
              </div>
              <div className="sm:col-span-2">
                <Field label="Meta description" htmlFor="b-seod" hint="Leave empty to use the summary.">
                  <textarea id="b-seod" rows={2} maxLength={320} className={inputClass} value={form.seoDescription} onChange={(e) => set("seoDescription", e.target.value)} />
                  <p className="text-xs">{counter(form.seoDescription.length, 160, 320)}</p>
                </Field>
              </div>
              <Field label="Share image URL (optional)" htmlFor="b-og" hint="Defaults to the cover image."><input id="b-og" className={inputClass} value={form.ogImageUrl} onChange={(e) => set("ogImageUrl", e.target.value)} /></Field>
              <Field label="Canonical URL (optional)" htmlFor="b-canon" hint="Only if this article is also published elsewhere."><input id="b-canon" className={inputClass} placeholder="https://" value={form.canonicalUrl} onChange={(e) => set("canonicalUrl", e.target.value)} /></Field>
            </fieldset>

            <div className="flex flex-wrap items-center gap-2 sm:col-span-2">
              <button type="button" className={primaryBtn} disabled={busy || form.title.trim().length < 3} onClick={() => save.mutate({ f: form, status: "PUBLISHED" })}>{busy ? "Saving…" : form.id && form.status === "PUBLISHED" ? "Save changes" : "Publish"}</button>
              <button type="button" className={ghostBtn} disabled={busy || form.title.trim().length < 3} onClick={() => save.mutate({ f: form, status: "DRAFT" })}>{form.id && form.status === "PUBLISHED" ? "Unpublish (save as draft)" : "Save draft"}</button>
              <button type="button" className={ghostBtn} onClick={() => setShowPreview((v) => !v)}>{showPreview ? "Hide preview" : "Preview"}</button>
              <button type="button" className={ghostBtn} onClick={() => { setForm(null); setShowPreview(false); }}>Cancel</button>
            </div>
          </form>

          {showPreview && (
            <div className="mt-5 rounded-xl border border-[#E8E3DC] bg-[#FBF5EC] p-5">
              <p className="mb-3 text-xs font-medium uppercase tracking-wider text-[#6B6259]">Preview (the public page adds its own styling)</p>
              {form.coverImageUrl && <img src={form.coverImageUrl} alt={form.coverImageAlt} referrerPolicy="no-referrer" className="mb-4 aspect-[16/9] w-full rounded-lg object-cover" />}
              <h3 className="mb-3 text-2xl font-semibold text-[#301607]">{form.title || "(no title)"}</h3>
              <div className="blog-editor text-[#301607]" dangerouslySetInnerHTML={{ __html: previewHtml || "<p>(nothing written yet)</p>" }} />
            </div>
          )}
        </Card>
      )}

      {!form && (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex flex-wrap gap-2" role="tablist" aria-label="Article status">
              {(["ALL", "PUBLISHED", "DRAFT"] as const).map((t) => (
                <button key={t} role="tab" aria-selected={filter === t} onClick={() => { setFilter(t); setPage(1); }} className={`${ghostBtn} ${filter === t ? "!bg-[#803003] !text-white" : ""}`}>{t === "ALL" ? "All" : t[0] + t.slice(1).toLowerCase()}</button>
              ))}
            </div>
            <label htmlFor="b-search" className="sr-only">Search articles</label>
            <input id="b-search" type="search" placeholder="Search by title" className={`${inputClass} max-w-xs`} value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
          </div>

          <QueryView q={posts}>
            {(d) =>
              d.items.length === 0 ? (
                <Empty title={search || filter !== "ALL" ? "No articles match" : "No articles yet"} hint={search || filter !== "ALL" ? "Try another search or filter." : "Click “New article” to write the first one."} />
              ) : (
                <>
                  <Table head={["Title", "Category", "Status", "Published", "Updated", ""]}>
                    {d.items.map((r) => (
                      <tr key={r.id}>
                        <td className="max-w-xs px-3 py-2"><p className="truncate font-medium">{r.title}</p><p className="truncate text-xs text-[#6B6259]">/blog/{r.slug}</p></td>
                        <td className="px-3 py-2 text-xs">{r.category?.name ?? "—"}</td>
                        <td className="px-3 py-2">{statusBadge(r)}</td>
                        <td className="px-3 py-2 text-xs">{fmtDate(r.publishedAt)}</td>
                        <td className="px-3 py-2 text-xs">{fmtDate(r.updatedAt ?? r.createdAt)}</td>
                        <td className="space-x-2 whitespace-nowrap px-3 py-2 text-right">
                          <button className={ghostBtn} disabled={loadingId === r.id} onClick={() => void edit(r.id)}>{loadingId === r.id ? "Opening…" : "Edit"}</button>
                          {r.status === "PUBLISHED" && <Link className={ghostBtn} to={`/blog/${r.slug}`} target="_blank" rel="noopener noreferrer">View</Link>}
                          <button className={ghostBtn} disabled={toggle.isPending} onClick={() => toggle.mutate(r)}>{r.status === "PUBLISHED" ? "Unpublish" : "Publish"}</button>
                          <button className={ghostBtn} disabled={del.isPending} onClick={() => { if (window.confirm(`Delete "${r.title}"? This cannot be undone.`)) del.mutate(r.id); }}>Delete</button>
                        </td>
                      </tr>
                    ))}
                  </Table>
                  <div className="flex items-center justify-between text-sm text-[#6B6259]">
                    <span>{d.total} article{d.total === 1 ? "" : "s"}</span>
                    <div className="flex gap-2">
                      <button className={ghostBtn} disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Previous</button>
                      <button className={ghostBtn} disabled={page * d.limit >= d.total} onClick={() => setPage((p) => p + 1)}>Next</button>
                    </div>
                  </div>
                </>
              )
            }
          </QueryView>

          <Card title="Categories" description="Deleting a category keeps its articles; they just become uncategorised.">
            <div className="mb-3 flex flex-wrap gap-2">
              {cats.data?.items.length === 0 && <p className="text-sm text-[#6B6259]">No categories yet.</p>}
              {cats.data?.items.map((c) => (
                <span key={c.id} className="inline-flex items-center gap-2 rounded-full border border-[#DDD6CC] bg-white px-3 py-1 text-sm">
                  {c.name} <span className="text-xs text-[#6B6259]">({c.posts})</span>
                  <button type="button" aria-label={`Delete category ${c.name}`} disabled={delCat.isPending} className="text-[#803003] hover:underline" onClick={() => { if (window.confirm(`Delete the category "${c.name}"?`)) delCat.mutate(c.id); }}>×</button>
                </span>
              ))}
            </div>
            <form className="flex max-w-sm gap-2" onSubmit={(e) => { e.preventDefault(); if (newCategory.trim().length >= 2) addCat.mutate(newCategory.trim()); }}>
              <label htmlFor="b-newcat" className="sr-only">New category name</label>
              <input id="b-newcat" className={inputClass} placeholder="New category name" maxLength={60} value={newCategory} onChange={(e) => setNewCategory(e.target.value)} />
              <button className={primaryBtn} type="submit" disabled={addCat.isPending || newCategory.trim().length < 2}>Add</button>
            </form>
          </Card>
        </>
      )}
    </div>
  );
}
