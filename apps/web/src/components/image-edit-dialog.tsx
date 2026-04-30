"use client";

import { Dialog, DialogContent, DialogTitle } from "@honeydew/ui";
import dynamic from "next/dynamic";
import { useEffect, useState } from "react";

// Filerobot uses Konva and a ton of bundle weight. Lazy-load it so the home
// page doesn't carry it around. Disable SSR — it touches `window` on import.
const FilerobotImageEditor = dynamic(() => import("react-filerobot-image-editor"), {
  ssr: false,
});

// Filerobot's TABS export is a string-enum-like object exposed at the
// package root. We type-narrow to what we use.
type TabKey = "Adjust" | "Finetune" | "Filters" | "Watermark" | "Annotate" | "Resize";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  source: File | string | null;
  /** Locked aspect ratio (width / height). Default 1 (square). */
  aspectRatio?: number;
  /** Called with the cropped/edited result as a Blob. */
  onSave: (blob: Blob) => void | Promise<void>;
};

export function ImageEditDialog({
  open,
  onOpenChange,
  source,
  aspectRatio = 1,
  onSave,
}: Props) {
  const [imageSrc, setImageSrc] = useState<string | null>(null);

  // Filerobot accepts a URL string. Convert any incoming File to an object URL,
  // and revoke it on close so we don't leak memory.
  useEffect(() => {
    if (!source) {
      setImageSrc(null);
      return;
    }
    if (typeof source === "string") {
      setImageSrc(source);
      return;
    }
    const url = URL.createObjectURL(source);
    setImageSrc(url);
    return () => URL.revokeObjectURL(url);
  }, [source]);

  if (!open || !imageSrc) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl p-0 overflow-hidden">
        {/* Visually hidden title for a11y — filerobot has its own header inside */}
        <DialogTitle className="sr-only">Edit image</DialogTitle>
        <div className="h-[80vh]">
          <FilerobotImageEditor
            source={imageSrc}
            defaultSavedImageType="jpeg"
            defaultSavedImageQuality={0.9}
            savingPixelRatio={1}
            previewPixelRatio={window.devicePixelRatio || 1}
            // Lock to the requested aspect ratio so the user can't ship a
            // non-square home/avatar by accident.
            Crop={{
              ratio: aspectRatio,
              noPresets: true,
            }}
            tabsIds={["Adjust", "Finetune", "Filters"] as TabKey[]}
            defaultTabId={"Adjust" as TabKey}
            defaultToolId={"Crop" as never}
            onClose={(closingReason) => {
              if (closingReason !== "saving") onOpenChange(false);
            }}
            onSave={async (saved) => {
              // Filerobot returns the edited image as a base64 data URL on
              // `imageBase64`. Convert to Blob, hand to the consumer, then
              // close. The consumer is responsible for upload / state update.
              if (!saved.imageBase64) return;
              const res = await fetch(saved.imageBase64);
              const blob = await res.blob();
              await onSave(blob);
              onOpenChange(false);
            }}
          />
        </div>
      </DialogContent>
    </Dialog>
  );
}
