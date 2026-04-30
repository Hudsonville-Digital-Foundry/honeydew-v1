"use client";

import { Button, Card, PageHeader } from "@honeydew/ui";
import { DeleteAccountSection } from "./_components/delete-account-section";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { ImageEditDialog } from "@/components/image-edit-dialog";
import { apiClient } from "@/lib/api";
import { ApiError } from "@/lib/api/errors";
import { authClient } from "@/lib/auth-client";
import { useHomeContext } from "@/lib/providers/home-provider";
import { toastError, toastPromise, toastSuccess } from "@/lib/toasts";

const MAX_AVATAR_BYTES = 2 * 1024 * 1024;

const ghostInputClass =
  "w-full border-0 border-b-2 border-border/40 bg-transparent px-0 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none transition-colors";

export default function ProfilePage() {
  const router = useRouter();
  const { userName, userEmail, userImage } = useHomeContext();
  const [name, setName] = useState(userName ?? "");
  const [imageUrl, setImageUrl] = useState<string | null>(userImage);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [editorSource, setEditorSource] = useState<File | null>(null);

  const trimmed = name.trim();
  const dirty = trimmed !== (userName ?? "") || imageUrl !== userImage;

  function handleAvatarChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      toastError("Avatar must be an image.");
      return;
    }
    // Cap is enforced again post-edit (filerobot can output a larger file
    // than the input if the user e.g. zooms in dramatically).
    setEditorSource(file);
    // Reset the input so re-selecting the same file re-opens the editor.
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  async function handleAvatarUpload(blob: Blob) {
    if (blob.size > MAX_AVATAR_BYTES) {
      toastError("Avatar must be under 2 MB after editing.");
      return;
    }
    setUploading(true);
    try {
      const form = new FormData();
      form.append("file", new File([blob], "avatar.jpg", { type: blob.type || "image/jpeg" }));
      const result = await toastPromise(
        apiClient.upload<{ url: string }>("/v1/uploads/avatar", form),
        {
          loading: "Uploading…",
          success: "Avatar uploaded.",
          error: (err) => (err instanceof ApiError ? err.message : "Couldn't upload that image."),
        },
      );
      // Append a cache-buster so the <img> reloads — same canonical URL.
      setImageUrl(`${result.url}?v=${Date.now()}`);
    } catch {
      // Toast handled the surface; nothing else to do.
    } finally {
      setUploading(false);
    }
  }

  async function handleRemoveAvatar() {
    setUploading(true);
    try {
      await toastPromise(apiClient.delete("/v1/uploads/avatar"), {
        loading: "Removing avatar…",
        success: "Avatar removed.",
        error: (err) =>
          err instanceof ApiError ? err.message : "Couldn't remove the avatar right now.",
      });
      setImageUrl(null);
    } catch {
      /* surfaced via toast */
    } finally {
      setUploading(false);
    }
  }

  async function handleSave(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!trimmed) {
      toastError("Your name is required.");
      return;
    }

    setSubmitting(true);
    try {
      await authClient.updateUser({ name: trimmed, image: imageUrl ?? undefined });
      toastSuccess("Profile saved.");
      router.refresh();
    } catch (err) {
      toastError("Couldn't save your profile.", err);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-4">
      <PageHeader title="Profile" description="How you show up in your household." />

      <form onSubmit={handleSave} className="space-y-6">
        <Card className="p-6">
          <div className="flex flex-col gap-6 md:flex-row md:items-center md:gap-8">
            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploading}
                className="relative size-20 shrink-0 overflow-hidden rounded-full border-2 border-border/40 bg-muted transition hover:border-primary disabled:opacity-50"
                aria-label="Upload avatar"
              >
                {imageUrl ? (
                  // biome-ignore lint/performance/noImgElement: avatar source is dynamic and on the api worker origin
                  <img src={imageUrl} alt="" className="size-full object-cover" />
                ) : (
                  <span className="flex size-full items-center justify-center text-xs font-medium text-muted-foreground">
                    {uploading ? "…" : "Add"}
                  </span>
                )}
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleAvatarChange}
              />
              <div className="text-xs font-light text-muted-foreground">
                <p>PNG or JPG up to 2 MB.</p>
                {imageUrl && (
                  <button
                    type="button"
                    onClick={handleRemoveAvatar}
                    disabled={uploading}
                    className="mt-1 text-xs text-destructive underline-offset-2 hover:underline disabled:opacity-50"
                  >
                    Remove avatar
                  </button>
                )}
              </div>
            </div>

            <div className="flex-1 space-y-4">
              <div>
                <label
                  htmlFor="profile-name"
                  className="text-xs font-medium text-muted-foreground tracking-[0.02em]"
                >
                  Name
                </label>
                <input
                  id="profile-name"
                  name="name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className={ghostInputClass}
                />
              </div>
              <div>
                <p className="text-xs font-medium text-muted-foreground tracking-[0.02em]">Email</p>
                <p className="py-2 text-sm text-foreground">{userEmail}</p>
              </div>
            </div>
          </div>
        </Card>

        <div className="flex justify-end">
          <Button type="submit" disabled={submitting || uploading || !dirty}>
            {submitting ? "Saving…" : "Save changes"}
          </Button>
        </div>
      </form>

      <DeleteAccountSection />

      <ImageEditDialog
        open={!!editorSource}
        onOpenChange={(open) => !open && setEditorSource(null)}
        source={editorSource}
        aspectRatio={1}
        onSave={handleAvatarUpload}
      />
    </div>
  );
}
