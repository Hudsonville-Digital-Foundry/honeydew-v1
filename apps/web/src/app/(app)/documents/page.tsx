"use client";

import type { Document } from "@honeydew/core";
import { DOCUMENT_CATEGORIES } from "@honeydew/core";
import { cn, Skeleton } from "@honeydew/ui";
import { useState } from "react";
import { useDocuments } from "@/lib/hooks";
import { useDb } from "@/lib/providers/home-provider";
import { DocumentDetailSheet } from "./_components/document-detail-sheet";
import { DocumentRow } from "./_components/document-row";
import { UploadZone } from "./_components/upload-zone";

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

const SKELETON_KEYS = ["s1", "s2", "s3", "s4", "s5"];

export default function DocumentsPage() {
  const { homeId } = useDb();
  const [selectedDoc, setSelectedDoc] = useState<Document | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<string | null>(null);

  const { data: docs = [], isLoading } = useDocuments(homeId);

  const filteredDocs = categoryFilter ? docs.filter((d) => d.category === categoryFilter) : docs;

  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <div className="mb-6">
        <h1 className="text-3xl font-light text-foreground tracking-[-0.02em]">Documents</h1>
        <p className="mt-1 text-sm font-light text-muted-foreground">
          {docs.length} document{docs.length !== 1 ? "s" : ""} — the warranties, the manuals, the
          inspection reports — one quiet place that knows where everything is.
        </p>
      </div>

      <div className="mb-4 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setCategoryFilter(null)}
          className={cn(
            "rounded-full px-3 py-1.5 text-xs transition-colors",
            categoryFilter === null
              ? "bg-accent text-primary"
              : "bg-muted text-foreground hover:bg-muted",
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
                ? "bg-accent text-primary"
                : "bg-muted text-foreground hover:bg-muted",
            )}
          >
            {CATEGORY_LABELS[cat]}
          </button>
        ))}
      </div>

      <UploadZone homeId={homeId} />

      {isLoading ? (
        <div className="rounded-2xl bg-card px-5 py-3 shadow-sm space-y-3">
          {SKELETON_KEYS.map((k) => (
            <Skeleton key={k} className="h-12 w-full" />
          ))}
        </div>
      ) : docs.length === 0 ? (
        <div className="flex flex-col items-center gap-3 py-24 text-center">
          <p className="text-2xl font-light text-foreground tracking-[-0.02em]">
            No documents yet.
          </p>
          <p className="max-w-sm text-sm font-light text-muted-foreground">
            Upload a warranty, a manual, or an inspection report — they'll be here when you need
            them.
          </p>
        </div>
      ) : (
        <>
          <div className="rounded-2xl bg-card px-5 shadow-sm">
            {filteredDocs.map((doc) => (
              <DocumentRow key={doc.id} doc={doc} onClick={() => setSelectedDoc(doc)} />
            ))}
          </div>

          {categoryFilter && filteredDocs.length === 0 && docs.length > 0 && (
            <div className="flex flex-col items-center gap-3 py-16 text-center">
              <p className="text-sm font-light text-muted-foreground">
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
          onDeleted={() => setSelectedDoc(null)}
        />
      )}
    </div>
  );
}
