"use client";

import { Separator } from "@honeydew/ui";
import { useQuery } from "@tanstack/react-query";
import { FileX } from "lucide-react";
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
  createdAt: string | Date;
};

export default function DocumentsPage() {
  const { homeId } = useDb();
  const [selectedDoc, setSelectedDoc] = useState<DocumentRecord | null>(null);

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

  return (
    <div className="mx-auto max-w-2xl px-4 py-8">
      <div className="mb-6">
        <h1 className="text-3xl font-light text-aether-text tracking-[-0.02em]">Documents</h1>
        <p className="mt-1 text-sm font-light text-aether-text-muted">
          The warranties, the manuals, the inspection reports — one quiet place that knows where everything is.
        </p>
      </div>

      <UploadZone homeId={homeId} onUploadComplete={() => refetch()} />

      {isFetching && docs.length === 0 ? (
        <div className="bg-card border rounded-lg divide-y">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="flex items-center gap-3 px-4 py-3">
              <div className="bg-muted h-5 w-5 rounded animate-pulse shrink-0" />
              <div className="flex-1 space-y-1.5">
                <div className="bg-muted h-3.5 w-1/2 rounded animate-pulse" />
                <div className="bg-muted h-3 w-1/3 rounded animate-pulse" />
              </div>
            </div>
          ))}
        </div>
      ) : docs.length === 0 ? (
        <div className="border rounded-lg px-6 py-12 text-center">
          <FileX className="text-muted-foreground mx-auto mb-3 h-8 w-8" />
          <p className="text-sm font-medium">No documents yet</p>
          <p className="text-muted-foreground mt-1 text-xs">Upload a file above to get started.</p>
        </div>
      ) : (
        <div className="bg-card border rounded-lg px-4">
          {docs.map((doc, i) => (
            <div key={doc.id}>
              {i > 0 && <Separator />}
              <DocumentRow
                doc={doc}
                onClick={() => setSelectedDoc(doc)}
                onDeleted={() => refetch()}
              />
            </div>
          ))}
        </div>
      )}

      {selectedDoc && (
        <DocumentDetailSheet
          doc={selectedDoc}
          open={!!selectedDoc}
          onOpenChange={(open) => {
            if (!open) setSelectedDoc(null);
          }}
          onDeleted={() => refetch()}
        />
      )}
    </div>
  );
}
