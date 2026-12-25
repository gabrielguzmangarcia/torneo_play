"use client";

import { useRef, useState } from "react";
import {
  Bold,
  Code2,
  Eye,
  Heading3,
  Italic,
  List,
  ListOrdered,
  RemoveFormatting,
  Underline,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { sanitizeTournamentHtml } from "@/lib/sanitize-html";
import { Button } from "@/components/ui/button";

interface RichHtmlEditorProps {
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
}

export function RichHtmlEditor({
  value,
  onChange,
  placeholder = "Escribe aquí las reglas del juego y del torneo...",
}: RichHtmlEditorProps) {
  const editorRef = useRef<HTMLDivElement>(null);
  const [sourceMode, setSourceMode] = useState(false);

  const exec = (command: string, commandValue?: string) => {
    if (sourceMode) return;
    editorRef.current?.focus();
    document.execCommand(command, false, commandValue);
    if (editorRef.current) {
      onChange(editorRef.current.innerHTML);
    }
  };

  const handleToggleMode = () => {
    if (sourceMode) {
      // Switching back from HTML source -> visual editor
      setSourceMode(false);
      requestAnimationFrame(() => {
        if (editorRef.current) {
          editorRef.current.innerHTML = value;
        }
      });
    } else {
      // Switching from visual editor -> HTML source
      if (editorRef.current) {
        onChange(editorRef.current.innerHTML);
      }
      setSourceMode(true);
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLDivElement>) => {
    e.preventDefault();
    const html = e.clipboardData.getData("text/html");
    const plain = e.clipboardData.getData("text/plain");

    if (html && html.trim()) {
      const cleaned = sanitizeTournamentHtml(html);
      if (cleaned) {
        document.execCommand("insertHTML", false, cleaned);
        if (editorRef.current) {
          onChange(editorRef.current.innerHTML);
        }
        return;
      }
    }

    if (plain) {
      document.execCommand("insertText", false, plain);
      if (editorRef.current) {
        onChange(editorRef.current.innerHTML);
      }
    }
  };

  return (
    <div className="overflow-hidden rounded-xl border border-slate-700/90 bg-slate-950/80 focus-within:ring-2 focus-within:ring-emerald-500">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-slate-900/70 px-2.5 py-2">
        <div className="flex flex-wrap items-center gap-1">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            disabled={sourceMode}
            onClick={() => exec("bold")}
            title="Negrita"
          >
            <Bold className="h-4 w-4" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            disabled={sourceMode}
            onClick={() => exec("italic")}
            title="Cursiva"
          >
            <Italic className="h-4 w-4" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            disabled={sourceMode}
            onClick={() => exec("underline")}
            title="Subrayado"
          >
            <Underline className="h-4 w-4" />
          </Button>
          <span className="mx-1 h-4 w-px bg-slate-700" />
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            disabled={sourceMode}
            onClick={() => exec("formatBlock", "H3")}
            title="Subtítulo"
          >
            <Heading3 className="h-4 w-4" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            disabled={sourceMode}
            onClick={() => exec("insertUnorderedList")}
            title="Lista con viñetas"
          >
            <List className="h-4 w-4" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            disabled={sourceMode}
            onClick={() => exec("insertOrderedList")}
            title="Lista numerada"
          >
            <ListOrdered className="h-4 w-4" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            disabled={sourceMode}
            onClick={() => exec("removeFormat")}
            title="Quitar formato"
          >
            <RemoveFormatting className="h-4 w-4" />
          </Button>
        </div>

        <Button
          type="button"
          variant={sourceMode ? "default" : "outline"}
          size="sm"
          onClick={handleToggleMode}
          className="h-7 px-2.5 text-xs"
        >
          {sourceMode ? (
            <>
              <Eye className="h-3.5 w-3.5" />
              Vista Visual
            </>
          ) : (
            <>
              <Code2 className="h-3.5 w-3.5" />
              HTML
            </>
          )}
        </Button>
      </div>

      {/* Editor Body */}
      {sourceMode ? (
        <textarea
          rows={6}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="<h3>Reglas del Torneo</h3><ul><li>Velocidad: Normal</li></ul>"
          className="w-full resize-y bg-slate-950 p-3.5 font-mono text-xs text-emerald-200 placeholder:text-slate-600 focus:outline-none"
        />
      ) : (
        <div className="relative">
          {!value.replace(/<[^>]+>/g, "").trim() && (
            <div className="pointer-events-none absolute left-3.5 top-3 text-sm text-slate-500">
              {placeholder}
            </div>
          )}
          <div
            ref={(node) => {
              editorRef.current = node;
              if (node && node.innerHTML !== value && document.activeElement !== node) {
                node.innerHTML = value;
              }
            }}
            contentEditable
            suppressContentEditableWarning
            onPaste={handlePaste}
            onInput={(e) => onChange(e.currentTarget.innerHTML)}
            className={cn(
              "min-h-[140px] max-h-72 overflow-y-auto px-3.5 py-3 text-sm text-slate-100 focus:outline-none",
              "[&_h3]:text-base [&_h3]:font-bold [&_h3]:text-emerald-300 [&_h3]:mt-2 [&_h3]:mb-1",
              "[&_ul]:list-disc [&_ul]:pl-5 [&_ul]:my-1.5 [&_ol]:list-decimal [&_ol]:pl-5 [&_ol]:my-1.5",
              "[&_li]:my-0.5 [&_p]:my-1 [&_strong]:text-white [&_b]:text-white"
            )}
          />
        </div>
      )}
    </div>
  );
}
