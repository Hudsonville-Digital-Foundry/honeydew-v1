"use client";

import type { Home } from "@honeydew/core";
import type { HomeIconKey } from "@honeydew/core";
import { Button } from "@honeydew/ui";
import { useQueryClient } from "@tanstack/react-query";
import { Upload } from "lucide-react";
import { useRef, useState } from "react";
import { HOME_ICON_OPTIONS, HomeAvatar } from "@/components/home-avatar";
import { ImageEditDialog } from "@/components/image-edit-dialog";
import { apiClient } from "@/lib/api";
import { ApiError } from "@/lib/api/errors";
import { homeKey, homesKey, useUpdateHome } from "@/lib/hooks";
import { toastPromise } from "@/lib/toasts";

const MAX_HOME_IMAGE_BYTES = 5 * 1024 * 1024;

type Props = {
  home: Home;
  onClose: () => void;
};

export function HomeAppearancePicker({ home, onClose }: Props) {
  const updateHome = useUpdateHome(home.id);
  const qc = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [editorSource, setEditorSource] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);

  async function pickIcon(key: HomeIconKey) {
    setBusy(true);
    try {
      await toastPromise(updateHome.mutateAsync({ iconKey: key }), {
        loading: "Updating…",
        success: "Updated.",
        error: (err) => (err instanceof Error ? err.message : "Couldn't update."),
      });
    } finally {
      setBusy(false);
    }
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) return;
    setEditorSource(file);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  async function handleUpload(blob: Blob) {
    if (blob.size > MAX_HOME_IMAGE_BYTES) {
      // Surface inline rather than via toast — the editor is dismissed.
      return;
    }
    setBusy(true);
    try {
      const form = new FormData();
      form.append("file", new File([blob], `home-${home.id}.jpg`, { type: blob.type || "image/jpeg" }));
      await toastPromise(
        apiClient.upload<{ url: string }>(`/v1/uploads/home-image/${home.id}`, form),
        {
          loading: "Uploading…",
          success: "Photo updated.",
          error: (err) => (err instanceof ApiError ? err.message : "Upload failed."),
        },
      );
      // The endpoint already mirrored imageUrl + cleared iconKey on the row.
      // Bust caches so the new image renders without a hard reload.
      await qc.invalidateQueries({ queryKey: homeKey(home.id) });
      await qc.invalidateQueries({ queryKey: homesKey });
    } finally {
      setBusy(false);
    }
  }

  async function removePhoto() {
    setBusy(true);
    try {
      await toastPromise(apiClient.delete(`/v1/uploads/home-image/${home.id}`), {
        loading: "Removing photo…",
        success: "Photo removed.",
        error: (err) => (err instanceof ApiError ? err.message : "Couldn't remove."),
      });
      await qc.invalidateQueries({ queryKey: homeKey(home.id) });
      await qc.invalidateQueries({ queryKey: homesKey });
    } finally {
      setBusy(false);
    }
  }

  const selectedIconKey = home.iconKey;

  return (
    <div className="space-y-4 rounded-2xl bg-card px-5 py-5 shadow-sm">
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-medium text-muted-foreground tracking-[0.02em]">
          Appearance
        </h3>
        <Button variant="whisper" size="pill-sm" type="button" onClick={onClose}>
          Done
        </Button>
      </div>

      <div className="grid grid-cols-3 gap-3 sm:grid-cols-6">
        {HOME_ICON_OPTIONS.map(({ key, label }) => {
          const active = !home.imageUrl && selectedIconKey === key;
          return (
            <button
              key={key}
              type="button"
              disabled={busy}
              onClick={() => pickIcon(key)}
              className={`flex flex-col items-center gap-1.5 rounded-xl border p-2 transition ${
                active
                  ? "border-primary bg-primary/10"
                  : "border-border/40 hover:border-primary/40"
              } disabled:opacity-50`}
              title={label}
              aria-label={label}
              aria-pressed={active}
            >
              <HomeAvatar
                home={{ id: home.id, name: label, iconKey: key, imageUrl: null }}
                size={36}
              />
              <span className="text-[10px] text-muted-foreground">{label}</span>
            </button>
          );
        })}
      </div>

      <div className="flex items-center gap-3 border-t border-border/30 pt-3">
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={handleFileChange}
        />
        <Button
          variant="outline"
          size="sm"
          type="button"
          disabled={busy}
          onClick={() => fileInputRef.current?.click()}
        >
          <Upload className="mr-1 h-3 w-3" />
          Upload photo
        </Button>
        {home.imageUrl && (
          <button
            type="button"
            onClick={removePhoto}
            disabled={busy}
            className="text-xs text-destructive underline-offset-2 hover:underline disabled:opacity-50"
          >
            Remove photo
          </button>
        )}
        <span className="ml-auto text-[11px] font-light text-muted-foreground">
          PNG or JPG, up to 5 MB. Cropped to square.
        </span>
      </div>

      <ImageEditDialog
        open={!!editorSource}
        onOpenChange={(open) => !open && setEditorSource(null)}
        source={editorSource}
        aspectRatio={1}
        onSave={handleUpload}
      />
    </div>
  );
}
