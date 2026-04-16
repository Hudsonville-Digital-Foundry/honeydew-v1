"use client";

import { DOCUMENT_CATEGORIES } from "@honeydew/core";
import { cn } from "@honeydew/ui";
import { Upload } from "lucide-react";
import { useRef, useState } from "react";
import { ACCEPTED_TYPES } from "./file-utils";

type Props = {
  homeId: string;
  onUploadComplete: () => void;
};

export function UploadZone({ homeId, onUploadComplete }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [category, setCategory] = useState<string>("");

  async function uploadFile(file: File) {
    setError(null);
    setUploading(true);
    try {
      const form = new FormData();
      form.append("file", file);
      form.append("homeId", homeId);
      if (category) {
        form.append("category", category);
      }
      const res = await fetch("/api/documents", { method: "POST", body: form });
      if (!res.ok) {
        const body = await res.json<{ error?: string }>();
        throw new Error(body.error ?? `Upload failed (${res.status})`);
      }
      onUploadComplete();
      setCategory("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  }

  function handleFiles(files: FileList | null) {
    if (!files?.length) return;
    uploadFile(files[0]);
  }

  return (
    <div className="mb-6">
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          handleFiles(e.dataTransfer.files);
        }}
        disabled={uploading}
        className={cn(
          "border-border hover:border-foreground/30 flex w-full flex-col items-center gap-2 rounded-lg border-2 border-dashed px-6 py-10 text-center transition-colors",
          dragging && "border-primary bg-primary/5",
          uploading && "opacity-60 cursor-wait",
        )}
      >
        <Upload className={cn("h-8 w-8", dragging ? "text-primary" : "text-muted-foreground")} />
        <div>
          <p className="text-sm font-medium">
            {uploading ? "Uploading…" : "Drop a file or click to browse"}
          </p>
          <p className="text-muted-foreground mt-0.5 text-xs">
            PDF, images, or documents up to 50 MB
          </p>
        </div>
      </button>
      <input
        ref={inputRef}
        type="file"
        accept={ACCEPTED_TYPES}
        className="hidden"
        onChange={(e) => handleFiles(e.target.files)}
      />
      <select
        value={category}
        onChange={(e) => setCategory(e.target.value)}
        className="w-full border-0 border-b border-aether-outline/40 bg-transparent px-0 py-2 text-sm text-aether-text focus:border-aether-mint focus:border-b-2 focus:outline-none transition-colors"
      >
        <option value="">Category (optional)</option>
        {DOCUMENT_CATEGORIES.map((cat) => (
          <option key={cat} value={cat}>
            {cat.charAt(0).toUpperCase() + cat.slice(1).replace(/_/g, " ")}
          </option>
        ))}
      </select>
      {error && <p className="text-destructive mt-2 text-sm">{error}</p>}
    </div>
  );
}
