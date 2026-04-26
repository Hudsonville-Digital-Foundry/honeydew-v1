"use client";

import { cn } from "@honeydew/ui";
import { Paperclip, Plus, Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import {
  useCreateWarranty,
  useDeleteWarranty,
  useDocuments,
  useLinkDocument,
  useUploadDocument,
  useWarranties,
} from "@/lib/hooks";
import { useDb } from "@/lib/providers/home-provider";

const ghostInputClass =
  "w-full border-0 border-b-2 border-border/40 bg-transparent px-0 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none transition-colors";

function expiryLabel(date: Date): { text: string; overdue: boolean } {
  const now = new Date();
  const diffMs = date.getTime() - now.getTime();
  const diffDays = Math.round(diffMs / (1000 * 60 * 60 * 24));

  if (diffDays < 0) {
    const n = Math.abs(diffDays);
    return { text: `Expired ${n}d ago`, overdue: true };
  }
  if (diffDays <= 30) {
    return { text: `Expires in ${diffDays}d`, overdue: true };
  }
  if (diffDays <= 90) {
    return { text: `Expires in ${diffDays}d`, overdue: false };
  }
  return {
    text: date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }),
    overdue: false,
  };
}

type FormState = {
  name: string;
  provider: string;
  expiresAt: string;
  documentId: string;
  notes: string;
};

function emptyForm(): FormState {
  return { name: "", provider: "", expiresAt: "", documentId: "", notes: "" };
}

export function WarrantySection({ inventoryItemId }: { inventoryItemId: string }) {
  const { homeId } = useDb();
  const { data: allWarranties = [] } = useWarranties(homeId);
  const createWarranty = useCreateWarranty(homeId);
  const deleteWarranty = useDeleteWarranty(homeId);
  const { data: allDocs = [] } = useDocuments(homeId);
  const uploadDoc = useUploadDocument(homeId);
  const linkDoc = useLinkDocument(homeId);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const nameInputRef = useRef<HTMLInputElement>(null);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState<FormState>(emptyForm());

  useEffect(() => {
    if (showForm) nameInputRef.current?.focus();
  }, [showForm]);

  const warranties = allWarranties.filter((w) => w.inventoryItemId === inventoryItemId);
  // Prefer warranty-categorized documents at the top, then the rest. Gives users
  // a narrow-by-default choice without hiding everything else.
  const sortedDocs = [...allDocs].sort((a, b) => {
    const aw = a.category === "warranty" ? 0 : 1;
    const bw = b.category === "warranty" ? 0 : 1;
    return aw - bw || a.name.localeCompare(b.name);
  });

  async function handleUploadDoc(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const created = await uploadDoc.mutateAsync({ file, category: "warranty" });
    await linkDoc.mutateAsync({
      documentId: created.id,
      entityType: "inventory_item",
      entityId: inventoryItemId,
    });
    setForm((f) => ({ ...f, documentId: created.id }));
  }

  async function handleAdd() {
    if (!form.name.trim() || !form.expiresAt) return;
    await createWarranty.mutateAsync({
      inventoryItemId,
      name: form.name.trim(),
      provider: form.provider.trim() || null,
      expiresAt: new Date(form.expiresAt),
      documentId: form.documentId || null,
      notes: form.notes.trim() || null,
    });
    setForm(emptyForm());
    setShowForm(false);
  }

  function handleDelete(id: string) {
    deleteWarranty.mutate(id);
  }

  return (
    <div className="space-y-3">
      <h2 className="text-xs font-medium uppercase tracking-[0.02em] text-muted-foreground">
        Warranties
      </h2>

      {warranties.length === 0 && !showForm && (
        <p className="text-sm font-light text-muted-foreground">
          No warranties tracked. Add a manufacturer warranty, service plan, or extended coverage.
        </p>
      )}

      {warranties.length > 0 && (
        <div className="space-y-2">
          {warranties.map((w) => {
            const { text, overdue } = expiryLabel(w.expiresAt);
            const linkedDoc = allDocs.find((d) => d.id === w.documentId);
            return (
              <div
                key={w.id}
                className="rounded-2xl bg-card px-5 py-3.5 shadow-sm flex items-start gap-3"
              >
                <div className="min-w-0 flex-1 space-y-0.5">
                  <p className="text-sm font-normal text-foreground">{w.name}</p>
                  {w.provider && (
                    <p className="text-xs font-light text-muted-foreground">{w.provider}</p>
                  )}
                  <p
                    className={cn(
                      "text-xs font-light",
                      overdue ? "text-destructive" : "text-muted-foreground",
                    )}
                  >
                    {text}
                  </p>
                  {linkedDoc && (
                    <p className="text-xs font-light text-muted-foreground">
                      Doc:{" "}
                      <a
                        href={`/api/documents/${linkedDoc.id}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="underline underline-offset-2 hover:text-foreground transition-colors"
                      >
                        {linkedDoc.name}
                      </a>
                    </p>
                  )}
                  {w.notes && <p className="text-xs font-light text-muted-foreground">{w.notes}</p>}
                </div>
                <button
                  type="button"
                  onClick={() => handleDelete(w.id)}
                  className="mt-0.5 shrink-0 text-muted-foreground hover:text-destructive transition-colors"
                  aria-label="Delete warranty"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      )}

      {showForm ? (
        <div className="space-y-3 rounded-2xl bg-card px-5 py-4 shadow-sm">
          <input
            ref={nameInputRef}
            type="text"
            placeholder="Warranty name"
            value={form.name}
            onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
            className={ghostInputClass}
          />
          <input
            type="text"
            placeholder="Provider (optional)"
            value={form.provider}
            onChange={(e) => setForm((f) => ({ ...f, provider: e.target.value }))}
            className={ghostInputClass}
          />
          <input
            type="date"
            value={form.expiresAt}
            onChange={(e) => setForm((f) => ({ ...f, expiresAt: e.target.value }))}
            className={ghostInputClass}
          />
          <div className="flex items-center gap-2">
            <select
              value={form.documentId}
              onChange={(e) => setForm((f) => ({ ...f, documentId: e.target.value }))}
              className="flex-1 border-0 border-b-2 border-border/40 bg-transparent px-0 py-2 text-sm text-foreground focus:border-primary focus:outline-none transition-colors"
            >
              <option value="">No document</option>
              {sortedDocs.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                  {d.category ? ` · ${d.category}` : ""}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploadDoc.isPending || linkDoc.isPending}
              className="shrink-0 flex items-center gap-1 text-xs font-light text-muted-foreground transition-colors hover:text-foreground disabled:opacity-50"
            >
              <Paperclip className="h-3.5 w-3.5" />
              {uploadDoc.isPending || linkDoc.isPending ? "Uploading…" : "Upload"}
            </button>
            <input ref={fileInputRef} type="file" className="hidden" onChange={handleUploadDoc} />
          </div>
          <textarea
            placeholder="Notes (optional)"
            value={form.notes}
            onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
            rows={2}
            className="w-full border-0 border-b-2 border-border/40 bg-transparent px-0 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none transition-colors resize-none"
          />
          <div className="flex items-center gap-3 pt-1">
            <button
              type="button"
              onClick={handleAdd}
              disabled={!form.name.trim() || !form.expiresAt || createWarranty.isPending}
              className="rounded-full bg-foreground px-3 py-1 text-xs font-medium text-background transition-colors hover:opacity-80 disabled:opacity-40"
            >
              Add
            </button>
            <button
              type="button"
              onClick={() => {
                setShowForm(false);
                setForm(emptyForm());
              }}
              className="text-xs font-light text-muted-foreground hover:text-foreground transition-colors"
            >
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setShowForm(true)}
          className="flex items-center gap-1.5 text-sm font-light text-muted-foreground hover:text-foreground transition-colors"
        >
          <Plus className="h-3.5 w-3.5" />
          Add a warranty
        </button>
      )}
    </div>
  );
}
