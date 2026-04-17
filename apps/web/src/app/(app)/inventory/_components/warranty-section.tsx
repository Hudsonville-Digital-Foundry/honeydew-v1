"use client";

import type { Warranty } from "@honeydew/core";
import { cn } from "@honeydew/ui";
import { useQuery } from "@tanstack/react-query";
import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { useDb, useWarranties } from "@/lib/db";

type DocumentRecord = {
  id: string;
  name: string;
  mimeType: string;
  category?: string | null;
  createdAt: string | Date;
};

const ghostInputClass =
  "w-full border-0 border-b border-aether-outline/40 bg-transparent px-0 py-2 text-sm text-aether-text placeholder:text-aether-text-muted focus:border-aether-mint focus:border-b-2 focus:outline-none transition-colors";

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

function dateToInputValue(date: Date | null | undefined): string {
  if (!date) return "";
  return date.toISOString().split("T")[0];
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
  const { homeId, warranties: warrantiesCollection } = useDb();
  const { data: allWarranties, collection } = useWarranties();
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState<FormState>(emptyForm());

  const warranties = allWarranties.filter((w) => w.inventoryItemId === inventoryItemId);

  const { data: allDocs = [] } = useQuery<DocumentRecord[]>({
    queryKey: ["documents", homeId],
    queryFn: async () => {
      const res = await fetch(`/api/documents?homeId=${homeId}`);
      if (!res.ok) throw new Error("Failed");
      return res.json();
    },
  });

  const warrantyDocs = allDocs.filter((d) => d.category === "warranty");

  function handleAdd() {
    if (!form.name.trim() || !form.expiresAt) return;
    collection.insert({
      id: crypto.randomUUID(),
      inventoryItemId,
      homeId,
      name: form.name.trim(),
      provider: form.provider.trim() || null,
      expiresAt: new Date(form.expiresAt),
      documentId: form.documentId || null,
      notes: form.notes.trim() || null,
      createdAt: new Date(),
      updatedAt: new Date(),
    } satisfies Warranty);
    setForm(emptyForm());
    setShowForm(false);
  }

  function handleDelete(id: string) {
    collection.delete(id);
  }

  return (
    <div className="space-y-3">
      <h2 className="text-xs font-medium text-aether-text-muted tracking-[0.02em]">Warranties</h2>

      {warranties.length === 0 && !showForm && (
        <p className="text-sm font-light text-aether-text-muted">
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
                className="rounded-2xl bg-card px-5 py-3.5 whisper-lift flex items-start gap-3"
              >
                <div className="min-w-0 flex-1 space-y-0.5">
                  <p className="text-sm font-normal text-aether-text">{w.name}</p>
                  {w.provider && (
                    <p className="text-xs font-light text-aether-text-muted">{w.provider}</p>
                  )}
                  <p
                    className={cn(
                      "text-xs font-light",
                      overdue ? "text-aether-overdue" : "text-aether-text-muted",
                    )}
                  >
                    {text}
                  </p>
                  {linkedDoc && (
                    <p className="text-xs font-light text-aether-text-muted">
                      Doc:{" "}
                      <a
                        href={`/api/documents/${linkedDoc.id}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="underline underline-offset-2 hover:text-aether-text transition-colors"
                      >
                        {linkedDoc.name}
                      </a>
                    </p>
                  )}
                  {w.notes && (
                    <p className="text-xs font-light text-aether-text-muted">{w.notes}</p>
                  )}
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
        <div className="space-y-3 rounded-2xl bg-card px-5 py-4 whisper-lift">
          <input
            type="text"
            placeholder="Warranty name"
            value={form.name}
            onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
            className={ghostInputClass}
            autoFocus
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
          {warrantyDocs.length > 0 && (
            <select
              value={form.documentId}
              onChange={(e) => setForm((f) => ({ ...f, documentId: e.target.value }))}
              className="w-full border-0 border-b border-aether-outline/40 bg-transparent px-0 py-2 text-sm text-aether-text focus:border-aether-mint focus:border-b-2 focus:outline-none transition-colors"
            >
              <option value="">No document</option>
              {warrantyDocs.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          )}
          <textarea
            placeholder="Notes (optional)"
            value={form.notes}
            onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
            rows={2}
            className="w-full border-0 border-b border-aether-outline/40 bg-transparent px-0 py-2 text-sm text-aether-text placeholder:text-aether-text-muted focus:border-aether-mint focus:border-b-2 focus:outline-none transition-colors resize-none"
          />
          <div className="flex items-center gap-3 pt-1">
            <button
              type="button"
              onClick={handleAdd}
              disabled={!form.name.trim() || !form.expiresAt}
              className="rounded-full bg-aether-text px-3 py-1 text-xs font-medium text-aether-linen transition-colors hover:opacity-80 disabled:opacity-40"
            >
              Add
            </button>
            <button
              type="button"
              onClick={() => {
                setShowForm(false);
                setForm(emptyForm());
              }}
              className="text-xs font-light text-aether-text-muted hover:text-aether-text transition-colors"
            >
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setShowForm(true)}
          className="flex items-center gap-1.5 text-sm font-light text-aether-text-muted hover:text-aether-text transition-colors"
        >
          <Plus className="h-3.5 w-3.5" />
          Add a warranty
        </button>
      )}
    </div>
  );
}
