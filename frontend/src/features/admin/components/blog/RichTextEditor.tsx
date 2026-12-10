import { useRef, useState } from "react";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Image from "@tiptap/extension-image";
import Placeholder from "@tiptap/extension-placeholder";
import { Bold, Heading2, Heading3, ImagePlus, Italic, Link2, List, ListOrdered, Minus, Quote, Redo2, Strikethrough, Underline as UnderlineIcon, Undo2 } from "lucide-react";
import { blogAdminApi } from "../../api/blogAdminApi";

interface Props {
  /** HTML the editor starts with. To load a different article, mount a new editor (give it a new key). */
  initialHtml: string;
  onChange: (html: string) => void;
}

const SAFE_LINK = /^(https?:\/\/|mailto:|\/(?!\/))/i;

function ToolButton({ label, active, disabled, onClick, children }: { label: string; active?: boolean; disabled?: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button" title={label} aria-label={label} aria-pressed={active} disabled={disabled} onClick={onClick}
      className={`rounded-md p-1.5 transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#803003] disabled:opacity-40 ${active ? "bg-[#803003] text-white" : "text-[#1F1B16] hover:bg-[#F1ECE4]"}`}
    >
      {children}
    </button>
  );
}

export default function RichTextEditor({ initialHtml, onChange }: Props) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const [uploading, setUploading] = useState(false);

  const editor = useEditor({
    extensions: [
      // StarterKit 3 already includes links and underline.
      StarterKit.configure({ heading: { levels: [2, 3, 4] }, link: { openOnClick: false, autolink: true } }),
      Image.configure({ allowBase64: false }),
      Placeholder.configure({ placeholder: "Write the article here…" }),
    ],
    content: initialHtml,
    editorProps: { attributes: { class: "blog-editor min-h-[320px] px-4 py-3 text-[0.95rem] leading-7 text-[#1F1B16] focus:outline-none", "aria-label": "Article body" } },
    onUpdate: ({ editor: e }) => onChange(e.isEmpty ? "" : e.getHTML()),
  });

  if (!editor) return null;

  const setLink = () => {
    const prev = editor.getAttributes("link").href as string | undefined;
    const url = window.prompt("Link address (https://…, mailto:… or a /path). Leave empty to remove the link.", prev ?? "https://");
    if (url === null) return;
    if (url.trim() === "") { editor.chain().focus().extendMarkRange("link").unsetLink().run(); return; }
    if (!SAFE_LINK.test(url.trim())) { setNote({ ok: false, text: "Links must start with https://, http://, mailto: or /." }); return; }
    setNote(null);
    editor.chain().focus().extendMarkRange("link").setLink({ href: url.trim() }).run();
  };

  const addImage = async (file: File | undefined) => {
    if (!file) return;
    setUploading(true);
    setNote(null);
    try {
      const url = await blogAdminApi.uploadImage(file);
      const alt = window.prompt("Describe this image for people who cannot see it (alt text):", "") ?? "";
      editor.chain().focus().setImage({ src: url, alt }).run();
    } catch (e) {
      setNote({ ok: false, text: e instanceof Error ? e.message : "The image could not be uploaded." });
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const c = () => editor.chain().focus();
  return (
    <div className="overflow-hidden rounded-lg border border-[#DDD6CC] bg-white focus-within:border-[#803003] focus-within:ring-2 focus-within:ring-[#803003]/20">
      <div className="flex flex-wrap items-center gap-0.5 border-b border-[#E8E3DC] bg-[#FAF8F5] p-1.5" role="toolbar" aria-label="Formatting">
        <ToolButton label="Heading" active={editor.isActive("heading", { level: 2 })} onClick={() => c().toggleHeading({ level: 2 }).run()}><Heading2 className="h-4 w-4" /></ToolButton>
        <ToolButton label="Sub-heading" active={editor.isActive("heading", { level: 3 })} onClick={() => c().toggleHeading({ level: 3 }).run()}><Heading3 className="h-4 w-4" /></ToolButton>
        <span className="mx-1 h-5 w-px bg-[#E8E3DC]" aria-hidden="true" />
        <ToolButton label="Bold" active={editor.isActive("bold")} onClick={() => c().toggleBold().run()}><Bold className="h-4 w-4" /></ToolButton>
        <ToolButton label="Italic" active={editor.isActive("italic")} onClick={() => c().toggleItalic().run()}><Italic className="h-4 w-4" /></ToolButton>
        <ToolButton label="Underline" active={editor.isActive("underline")} onClick={() => c().toggleUnderline().run()}><UnderlineIcon className="h-4 w-4" /></ToolButton>
        <ToolButton label="Strikethrough" active={editor.isActive("strike")} onClick={() => c().toggleStrike().run()}><Strikethrough className="h-4 w-4" /></ToolButton>
        <span className="mx-1 h-5 w-px bg-[#E8E3DC]" aria-hidden="true" />
        <ToolButton label="Bulleted list" active={editor.isActive("bulletList")} onClick={() => c().toggleBulletList().run()}><List className="h-4 w-4" /></ToolButton>
        <ToolButton label="Numbered list" active={editor.isActive("orderedList")} onClick={() => c().toggleOrderedList().run()}><ListOrdered className="h-4 w-4" /></ToolButton>
        <ToolButton label="Quote" active={editor.isActive("blockquote")} onClick={() => c().toggleBlockquote().run()}><Quote className="h-4 w-4" /></ToolButton>
        <ToolButton label="Divider line" onClick={() => c().setHorizontalRule().run()}><Minus className="h-4 w-4" /></ToolButton>
        <span className="mx-1 h-5 w-px bg-[#E8E3DC]" aria-hidden="true" />
        <ToolButton label="Add or edit link" active={editor.isActive("link")} onClick={setLink}><Link2 className="h-4 w-4" /></ToolButton>
        <ToolButton label={uploading ? "Uploading image…" : "Insert image"} disabled={uploading} onClick={() => fileRef.current?.click()}><ImagePlus className="h-4 w-4" /></ToolButton>
        <span className="mx-1 h-5 w-px bg-[#E8E3DC]" aria-hidden="true" />
        <ToolButton label="Undo" disabled={!editor.can().undo()} onClick={() => c().undo().run()}><Undo2 className="h-4 w-4" /></ToolButton>
        <ToolButton label="Redo" disabled={!editor.can().redo()} onClick={() => c().redo().run()}><Redo2 className="h-4 w-4" /></ToolButton>
        <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp,image/avif" className="sr-only" tabIndex={-1} aria-label="Choose an image to insert" onChange={(e) => void addImage(e.target.files?.[0])} />
      </div>
      <EditorContent editor={editor} />
      {note && <p role="status" className={`border-t px-3 py-2 text-xs ${note.ok ? "border-emerald-200 bg-emerald-50 text-emerald-900" : "border-red-200 bg-red-50 text-red-900"}`}>{note.text}</p>}
      <style>{`
        .blog-editor>*+*{margin-top:.8em}
        .blog-editor h2{font-size:1.5rem;font-weight:700;line-height:1.3}
        .blog-editor h3{font-size:1.2rem;font-weight:700}
        .blog-editor h4{font-size:1.05rem;font-weight:700}
        .blog-editor ul{list-style:disc;padding-left:1.4em}
        .blog-editor ol{list-style:decimal;padding-left:1.4em}
        .blog-editor blockquote{border-left:4px solid #C9873A;padding-left:1em;font-style:italic;color:#4A423A}
        .blog-editor a{color:#803003;text-decoration:underline}
        .blog-editor img{max-width:100%;height:auto;border-radius:10px}
        .blog-editor hr{border:0;border-top:1px solid #DDD6CC;margin:1.2em 0}
        .blog-editor code{background:#F1ECE4;padding:.1em .3em;border-radius:4px}
        .blog-editor pre{background:#2A0F04;color:#F5E9D6;padding:.8em;border-radius:8px;overflow-x:auto}
        .blog-editor p.is-editor-empty:first-child::before{content:attr(data-placeholder);color:#8C8379;float:left;height:0;pointer-events:none}
      `}</style>
    </div>
  );
}
