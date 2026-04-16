"use client";

import { DOCUMENT_CATEGORIES } from "@honeydew/core";
import { cn } from "@honeydew/ui";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useDb } from "@/lib/db/provider";
import { DocumentDetailSheet } from "./_components/document-detail-sheet";
import { DocumentRow } from "./_components/document-row";
import { UploadZone } from "./_components/upload-zone";

type DocumentRecord = {
  id: string;
  name: string;
  size: number;
  mimeType: string;
  category?: string | null;
  createdAt: string | Date;
};

const CATEGORY_LABELS: Record<string, string> = {
  warranty: "Warranty",
  manual: "Manual",
  lease: "Lease",
  insurance: "Insurance",
  receipt: "Receipt",
  inspection: "Inspection",
  permit: "Permit",
  other: "Other",
};

export default function DocumentsPage() {
  const { homeId } = useDb();
  const [selectedDoc, setSelectedDoc] = useState<DocumentRecord | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<string | null>(null);

  const {
    data: docs = [],
    isFetching,
    refetch,
  } = useQuery<DocumentRecord[]>({
    queryKey: ["documents", homeId],
    queryFn: async () => {
      const res = await fetch(`/api/documents?homeId=${homeId}`);
      if (!res.ok) throw new Error("Failed to load documents");
      return res.json();
    },
  });

  const filteredDocs = categoryFilter
    ? docs.filter((d) => d.category === categoryFilter)
    : docs;

  return (
    <div className="mx-auto max-w-2xl px-4 py-8">
      <div className="mb-6">
        <h1 className="text-3xl font-light text-aether-text tracking-[-0.02em]">Documents</h1>
        <p className="mt-1 text-sm font-light text-aether-text-muted">
          {docs.length} document{docs.length !== 1 ? "s" : ""} — the warranties, the manuals, the inspection reports — one quiet place that knows where everything is.
        </p>
      </div>

      <div className="mb-4 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setCategoryFilter(null)}
          className={cn(
            "rounded-full px-3 py-1.5 text-xs transition-colors",
            categoryFilter === null
              ? "bg-aether-mint-soft text-aether-forest-deep"
              : "bg-aether-stone-high text-aether-text hover:bg-aether-stone",
          )}
        >
          All
        </button>
        {DOCUMENT_CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategoryFilter(categoryFilter === cat ? null : cat)}
            className={cn(
              "rounded-full px-3 py-1.5 text-xs transition-colors",
              categoryFilter === cat
                ? "bg-aether-mint-soft text-aether-forest-deep"
                : "bg-aether-stone-high text-aether-text hover:bg-aether-stone",
            )}
          >
            {CATEGORY_LABELS[cat]}
          </button>
        ))}
      </div>

      <UploadZone homeId={homeId} onUploadComplete={() => refetch()} />

      {isFetching && docs.length === 0 ? (
        <div className="rounded-2xl bg-card px-5 whisper-lift">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="flex items-center gap-3 py-3">
              <div className="bg-muted h-5 w-5 rounded animate-pulse shrink-0" />
              <div className="flex-1 space-y-1.5">
                <div className="bg-muted h-3.5 w-1/2 rounded animate-pulse" />
                <div className="bg-muted h-3 w-1/3 rounded animate-pulse" />
              </div>
            </div>
          ))}
        </div>
      ) : docs.length === 0 ? (
        <div className="flex flex-col items-center gap-3 py-24 text-center">
          <p className="text-2xl font-light text-aether-text tracking-[-0.02em]">No documents yet.</p>
          <p className="max-w-sm text-sm font-light text-aether-text-muted">
            Upload a warranty, a manual, or an inspection report — they'll be here when you need them.
          </p>
        </div>
      ) : (
        <>
          <div className="rounded-2xl bg-card px-5 whisper-lift">
            {filteredDocs.map((doc) => (
              <DocumentRow
                key={doc.id}
                doc={doc}
                onClick={() => setSelectedDoc(doc)}
                onDeleted={() => refetch()}
              />
            ))}
          </div>

          {categoryFilter && filteredDocs.length === 0 && docs.length > 0 && (
            <div className="flex flex-col items-center gap-3 py-16 text-center">
              <p className="text-sm font-light text-aether-text-muted">
                No {CATEGORY_LABELS[categoryFilter]?.toLowerCase()} documents.
              </p>
            </div>
          )}
        </>
      )}

      {selectedDoc && (
        <DocumentDetailSheet
          doc={selectedDoc}
          open={!!selectedDoc}
          onOpenChange={(open) => {
            if (!open) setSelectedDoc(null);
          }}
          onDeleted={() => refetch()}
          onUpdated={() => refetch()}
        />
      )}
    </div>
  );
}
