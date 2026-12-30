"use client";

import { useEffect, useRef } from "react";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Highlight from "@tiptap/extension-highlight";
import TextAlign from "@tiptap/extension-text-align";
import Image from "@tiptap/extension-image";
import { TextStyle } from "@tiptap/extension-text-style";
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  Code,
  Heading1,
  Heading2,
  Heading3,
  Highlighter,
  ImagePlus,
  Italic,
  List,
  ListOrdered,
  Quote,
  Redo2,
  Strikethrough,
  Undo2,
} from "lucide-react";

export function RichTextEditor({
  label,
  required = false,
  value,
  onChange,
  minHeight = "180px",
}: {
  label?: string;
  required?: boolean;
  value: string;
  onChange: (html: string) => void;
  minHeight?: string;
}) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const editor = useEditor({
    extensions: [
      StarterKit,
      TextStyle,
      Highlight,
      Image.configure({ inline: false }),
      TextAlign.configure({ types: ["heading", "paragraph"] }),
    ],
    content: value,
    immediatelyRender: false,
    onUpdate: ({ editor: ed }) => {
      onChange(ed.getHTML());
    },
    editorProps: {
      attributes: {
        class:
          "px-4 py-3 text-sm text-slate-900 outline-none focus:outline-none [&_ul]:list-disc [&_ul]:pl-6 [&_ol]:list-decimal [&_ol]:pl-6 [&_h1]:text-2xl [&_h1]:font-bold [&_h2]:text-xl [&_h2]:font-bold [&_h3]:text-lg [&_h3]:font-semibold [&_blockquote]:border-l-4 [&_blockquote]:border-slate-300 [&_blockquote]:pl-3 [&_blockquote]:italic [&_img]:max-w-full [&_img]:rounded-lg [&_img]:my-2",
        style: `min-height: ${minHeight};`,
      },
    },
  });

  useEffect(() => {
    if (editor && value !== editor.getHTML()) {
      editor.commands.setContent(value || "", { emitUpdate: false });
    }
  }, [value, editor]);

  const handleImageFile = (file?: File) => {
    if (!file || !editor) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        editor.chain().focus().setImage({ src: reader.result }).run();
      }
    };
    reader.readAsDataURL(file);
  };

  if (!editor) {
    return (
      <div
        className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-400"
        style={{ minHeight }}
      >
        Loading editor...
      </div>
    );
  }

  const wordCount = editor
    .getText()
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;

  const btn = (active: boolean) =>
    `p-2 rounded-lg text-xs transition-colors ${
      active
        ? "bg-slate-900 text-white"
        : "text-slate-700 hover:bg-slate-100"
    }`;

  return (
    <div className="w-full space-y-2">
      <div className="flex items-center justify-between gap-2">
        {label ? (
          <h2 className="text-base font-bold text-slate-900">
            {label} {required && <span className="text-red-600">*</span>}
          </h2>
        ) : (
          <span />
        )}
        <span className="text-xs font-medium text-slate-600 px-2.5 py-1 rounded-lg bg-slate-100 border border-slate-200">
          {wordCount} words
        </span>
      </div>

      <div className="w-full rounded-xl border border-slate-300 bg-white overflow-hidden">
        <div className="flex flex-wrap items-center gap-1 px-3 py-2 border-b border-slate-200 bg-white">
          <button type="button" title="Bold" onClick={() => editor.chain().focus().toggleBold().run()} className={btn(editor.isActive("bold"))}>
            <Bold className="h-4 w-4" />
          </button>
          <button type="button" title="Italic" onClick={() => editor.chain().focus().toggleItalic().run()} className={btn(editor.isActive("italic"))}>
            <Italic className="h-4 w-4" />
          </button>
          <button type="button" title="Strikethrough" onClick={() => editor.chain().focus().toggleStrike().run()} className={btn(editor.isActive("strike"))}>
            <Strikethrough className="h-4 w-4" />
          </button>
          <button type="button" title="Highlight" onClick={() => editor.chain().focus().toggleHighlight().run()} className={btn(editor.isActive("highlight"))}>
            <Highlighter className="h-4 w-4" />
          </button>

          <span className="h-5 w-px bg-slate-200 mx-1.5" />

          <button type="button" title="Heading 1" onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()} className={btn(editor.isActive("heading", { level: 1 }))}>
            <Heading1 className="h-4 w-4" />
          </button>
          <button type="button" title="Heading 2" onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()} className={btn(editor.isActive("heading", { level: 2 }))}>
            <Heading2 className="h-4 w-4" />
          </button>
          <button type="button" title="Heading 3" onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()} className={btn(editor.isActive("heading", { level: 3 }))}>
            <Heading3 className="h-4 w-4" />
          </button>

          <span className="h-5 w-px bg-slate-200 mx-1.5" />

          <button type="button" title="Bullet List" onClick={() => editor.chain().focus().toggleBulletList().run()} className={btn(editor.isActive("bulletList"))}>
            <List className="h-4 w-4" />
          </button>
          <button type="button" title="Numbered List" onClick={() => editor.chain().focus().toggleOrderedList().run()} className={btn(editor.isActive("orderedList"))}>
            <ListOrdered className="h-4 w-4" />
          </button>
          <button type="button" title="Blockquote" onClick={() => editor.chain().focus().toggleBlockquote().run()} className={btn(editor.isActive("blockquote"))}>
            <Quote className="h-4 w-4" />
          </button>
          <button type="button" title="Code Block" onClick={() => editor.chain().focus().toggleCodeBlock().run()} className={btn(editor.isActive("codeBlock"))}>
            <Code className="h-4 w-4" />
          </button>
          <button
            type="button"
            title="Attach Image"
            onClick={() => fileInputRef.current?.click()}
            className={btn(false)}
          >
            <ImagePlus className="h-4 w-4" />
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              handleImageFile(e.target.files?.[0]);
              e.target.value = "";
            }}
          />

          <span className="h-5 w-px bg-slate-200 mx-1.5" />

          <button type="button" title="Align Left" onClick={() => editor.chain().focus().setTextAlign("left").run()} className={btn(editor.isActive({ textAlign: "left" }))}>
            <AlignLeft className="h-4 w-4" />
          </button>
          <button type="button" title="Align Center" onClick={() => editor.chain().focus().setTextAlign("center").run()} className={btn(editor.isActive({ textAlign: "center" }))}>
            <AlignCenter className="h-4 w-4" />
          </button>
          <button type="button" title="Align Right" onClick={() => editor.chain().focus().setTextAlign("right").run()} className={btn(editor.isActive({ textAlign: "right" }))}>
            <AlignRight className="h-4 w-4" />
          </button>
          <button type="button" title="Justify" onClick={() => editor.chain().focus().setTextAlign("justify").run()} className={btn(editor.isActive({ textAlign: "justify" }))}>
            <AlignJustify className="h-4 w-4" />
          </button>

          <span className="h-5 w-px bg-slate-200 mx-1.5" />

          <button type="button" title="Undo" onClick={() => editor.chain().focus().undo().run()} disabled={!editor.can().undo()} className={`${btn(false)} disabled:opacity-40`}>
            <Undo2 className="h-4 w-4" />
          </button>
          <button type="button" title="Redo" onClick={() => editor.chain().focus().redo().run()} disabled={!editor.can().redo()} className={`${btn(false)} disabled:opacity-40`}>
            <Redo2 className="h-4 w-4" />
          </button>
        </div>

        <EditorContent editor={editor} />
      </div>
    </div>
  );
}
