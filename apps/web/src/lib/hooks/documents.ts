"use client";

import type { Document, DocumentLink } from "@honeydew/core";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/api";

export const documentsKey = (homeId: string) => ["documents", homeId] as const;
export const documentKey = (homeId: string, id: string) => ["documents", homeId, id] as const;

export function useDocuments(homeId: string) {
  return useQuery({
    queryKey: documentsKey(homeId),
    queryFn: () => apiClient.get<Document[]>(`/v1/homes/${homeId}/documents`),
    enabled: Boolean(homeId),
  });
}

export function useUploadDocument(homeId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ file, category }: { file: File; category?: string }) => {
      const form = new FormData();
      form.append("file", file);
      if (category) form.append("category", category);
      return apiClient.upload<Document>(`/v1/homes/${homeId}/documents`, form);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: documentsKey(homeId) }),
  });
}

export function useUpdateDocument(homeId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...patch }: { id: string; name?: string; category?: string | null }) =>
      apiClient.patch<Document>(`/v1/homes/${homeId}/documents/${id}`, patch),
    onSuccess: (doc) => {
      qc.setQueryData(documentKey(homeId, doc.id), doc);
      qc.invalidateQueries({ queryKey: documentsKey(homeId) });
    },
  });
}

export function useDeleteDocument(homeId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiClient.delete(`/v1/homes/${homeId}/documents/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: documentsKey(homeId) }),
  });
}

/**
 * Build a URL that streams the document file. Uses the public API base so the
 * browser can render PDFs / images inline. The Better Auth cookie is sent
 * automatically by the browser because the URL is same-site to the cookie.
 */
export function buildDocumentFileUrl(homeId: string, id: string): string {
  const base = process.env.NEXT_PUBLIC_API_URL ?? "https://api.honeydewdone.app";
  return `${base}/v1/homes/${homeId}/documents/${id}`;
}

// ─── Document links ────────────────────────────────────────────────────────

export function useLinkDocument(homeId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      documentId,
      entityType,
      entityId,
    }: {
      documentId: string;
      entityType: "task" | "maintenance_item" | "contractor" | "plant" | "inventory_item";
      entityId: string;
    }) =>
      apiClient.post<DocumentLink>(`/v1/homes/${homeId}/documents/${documentId}/links`, {
        entityType,
        entityId,
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: documentsKey(homeId) }),
  });
}

export function useUnlinkDocument(homeId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ documentId, linkId }: { documentId: string; linkId: string }) =>
      apiClient.delete(`/v1/homes/${homeId}/documents/${documentId}/links/${linkId}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: documentsKey(homeId) }),
  });
}
