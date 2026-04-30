"use client";

import { useEffect, useRef, useState } from "react";
import { ImageEditDialog } from "@/components/image-edit-dialog";
import { apiClient } from "@/lib/api";
import { ApiError } from "@/lib/api/errors";
import { authClient } from "@/lib/auth-client";

const ghostInputClass =
  "w-full border-0 border-b-2 border-border/40 bg-transparent px-0 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none transition-colors";

const MAX_AVATAR_BYTES = 2 * 1024 * 1024;

export function ProfileStep({
  initialName,
  initialImage,
  onSuccess,
}: {
  initialName: string;
  initialImage: string | null;
  onSuccess: () => void;
}) {
  const [name, setName] = useState(initialName);
  const [imageUrl, setImageUrl] = useState<string | null>(initialImage);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const nameInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [editorSource, setEditorSource] = useState<File | null>(null);

  useEffect(() => {
    nameInputRef.current?.focus();
  }, []);

  function handleAvatarChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setError("Avatar must be an image.");
      return;
    }
    setError(null);
    setEditorSource(file);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  async function handleAvatarUpload(blob: Blob) {
    if (blob.size > MAX_AVATAR_BYTES) {
      setError("Avatar must be under 2 MB after editing.");
      return;
    }
    setError(null);
    setUploading(true);
    try {
      const form = new FormData();
      form.append("file", new File([blob], "avatar.jpg", { type: blob.type || "image/jpeg" }));
      const { url } = await apiClient.upload<{ url: string }>("/v1/uploads/avatar", form);
      setImageUrl(`${url}?v=${Date.now()}`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Couldn't upload that image.");
    } finally {
      setUploading(false);
    }
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    const trimmed = name.trim();
    if (!trimmed) {
      setError("Your name is required.");
      return;
    }

    setSubmitting(true);
    try {
      await authClient.updateUser({ name: trimmed, image: imageUrl ?? undefined });
      onSuccess();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't save your profile.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-6">
      <div className="flex items-center gap-4">
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="relative size-16 shrink-0 overflow-hidden rounded-full border-2 border-border/40 bg-muted transition hover:border-primary"
          aria-label="Upload avatar"
        >
          {imageUrl ? (
            // biome-ignore lint/performance/noImgElement: avatar source is dynamic and on a separate origin (api worker); next/image would require remotePatterns config and adds little here
            <img src={imageUrl} alt="" className="size-full object-cover" />
          ) : (
            <span className="flex size-full items-center justify-center text-xs font-medium text-muted-foreground">
              {uploading ? "…" : "Add"}
            </span>
          )}
        </button>
        <div className="text-xs font-light text-muted-foreground">
          {uploading
            ? "Uploading…"
            : imageUrl
              ? "Tap to change your avatar."
              : "Optional. PNG or JPG up to 2 MB."}
        </div>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={handleAvatarChange}
        />
      </div>

      <div className="flex flex-col gap-2">
        <label
          htmlFor="profile-name"
          className="text-xs font-medium text-muted-foreground tracking-[0.02em]"
        >
          What should we call you?
        </label>
        <input
          ref={nameInputRef}
          id="profile-name"
          name="name"
          type="text"
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Alex Smith"
          className={ghostInputClass}
        />
        <p className="text-xs font-light text-muted-foreground">
          Shown to people you invite to your household.
        </p>
      </div>

      {error && <p className="text-sm font-light text-destructive">{error}</p>}

      <button
        type="submit"
        disabled={submitting || uploading}
        className="mt-2 w-full rounded-full bg-primary px-6 py-3 text-sm font-medium text-white transition-transform hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50"
      >
        {submitting ? "Saving…" : "Continue"}
      </button>

      <ImageEditDialog
        open={!!editorSource}
        onOpenChange={(open) => !open && setEditorSource(null)}
        source={editorSource}
        aspectRatio={1}
        onSave={handleAvatarUpload}
      />
    </form>
  );
}
