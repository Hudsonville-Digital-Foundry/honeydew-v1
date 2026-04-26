"use client";

import type { Document, DocumentLink } from "@honeydew/core";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/api";
import { toastError, toastSuccess } from "@/lib/toasts";

export const documentsKey = (homeId: string) => ["documents", homeId] as const;
export const documentKey = (homeId: string, id: string) => ["documents", homeId, id] as const;
export const documentLinksKey = (homeId: string, docId: string) =>
  ["documents", homeId, docId, "links"] as const;
export const entityDocumentsKey = (homeId: string, entity: string, id: string) =>
  ["documents-by-entity", homeId, entity, id] as const;

export type DocumentEntity = "tasks" | "inventory" | "maintenance" | "contractors" | "plants";

export type LinkedDocument = Document & { linkId: string };

export function useDocumentLinks(homeId: string, documentId: string) {
  return useQuery({
    queryKey: documentLinksKey(homeId, documentId),
    queryFn: () =>
      apiClient.get<DocumentLink[]>(`/v1/homes/${homeId}/documents/${documentId}/links`),
    enabled: Boolean(homeId) && Boolean(documentId),
  });
}

export function useEntityDocuments(homeId: string, entity: DocumentEntity, id: string) {
  return useQuery({
    queryKey: entityDocumentsKey(homeId, entity, id),
    queryFn: () => apiClient.get<LinkedDocument[]>(`/v1/homes/${homeId}/${entity}/${id}/documents`),
    enabled: Boolean(homeId) && Boolean(id),
  });
}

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
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: documentsKey(homeId) });
      toastSuccess("Document uploaded");
    },
    onError: (err) => toastError("Couldn't upload document", err),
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
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: documentsKey(homeId) });
      toastSuccess("Document removed");
    },
    onError: (err) => toastError("Couldn't delete document", err),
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
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: documentsKey(homeId) });
      qc.invalidateQueries({ queryKey: documentLinksKey(homeId, vars.documentId) });
      qc.invalidateQueries({ queryKey: ["documents-by-entity", homeId] });
    },
  });
}

export function useUnlinkDocument(homeId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ documentId, linkId }: { documentId: string; linkId: string }) =>
      apiClient.delete(`/v1/homes/${homeId}/documents/${documentId}/links/${linkId}`),
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: documentsKey(homeId) });
      qc.invalidateQueries({ queryKey: documentLinksKey(homeId, vars.documentId) });
      qc.invalidateQueries({ queryKey: ["documents-by-entity", homeId] });
    },
  });
}
