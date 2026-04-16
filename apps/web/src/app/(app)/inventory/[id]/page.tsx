"use client";

import type { ContractorLink, DocumentLink } from "@honeydew/core";
import { INVENTORY_CATEGORIES, INVENTORY_CONDITIONS } from "@honeydew/core";
import { useQuery } from "@tanstack/react-query";
import { ExternalLink, Trash2, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { use } from "react";
import { AttachCombobox } from "@/components/attach-combobox";
import { EditableField } from "@/components/editable-field";
import {
  useContractorLinks,
  useContractors,
  useDb,
  useDocumentLinks,
  useInventoryItems,
  useMaintenanceItems,
  useRooms,
} from "@/lib/db";
import { CategoryIcon } from "../_components/category-icon";
import { ConditionBadge } from "../_components/condition-badge";

type DocumentRecord = {
  id: string;
  name: string;
  mimeType: string;
  createdAt: string | Date;
};

const CATEGORY_LABELS: Record<string, string> = {
  hvac: "HVAC",
  plumbing: "Plumbing",
  electrical: "Electrical",
  roofing: "Roofing",
  appliance: "Appliance",
  fixture: "Fixture",
  structural: "Structural",
  exterior: "Exterior",
  safety: "Safety",
  other: "Other",
};

const CONDITION_LABELS: Record<string, string> = {
  new: "New",
  good: "Good",
  fair: "Fair",
  poor: "Poor",
  needs_replacement: "Needs replacement",
};

function warrantyLabel(date: Date | null): string | null {
  if (!date) return null;
  const now = new Date();
  const diffMs = date.getTime() - now.getTime();
  const diffDays = Math.round(diffMs / (1000 * 60 * 60 * 24));
  if (diffDays < 0) {
    const over = Math.abs(diffDays);
    return `Expired ${over} day${over !== 1 ? "s" : ""} ago`;
  }
  if (diffDays === 0) return "Expires today";
  if (diffDays === 1) return "Expires tomorrow";
  if (diffDays < 30) return `Expires in ${diffDays} days`;
  if (diffDays < 365) {
    const months = Math.round(diffDays / 30);
    return `Expires in ${months} month${months !== 1 ? "s" : ""}`;
  }
  const years = Math.round(diffDays / 365);
  return `Expires in ${years} year${years !== 1 ? "s" : ""}`;
}

function dateToInputValue(date: Date | null): string {
  if (!date) return "";
  return date.toISOString().split("T")[0];
}

function priceToDisplay(cents: number | null): string {
  if (cents === null) return "";
  return (cents / 100).toFixed(2);
}

function displayToPrice(str: string): number | null {
  const val = Number.parseFloat(str.replace(/[^0-9.]/g, ""));
  if (Number.isNaN(val)) return null;
  return Math.round(val * 100);
}

export default function InventoryDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const { homeId } = useDb();
  const { data: items, collection } = useInventoryItems();
  const { data: rooms } = useRooms();
  const { data: maintenanceItems } = useMaintenanceItems();
  const { data: allDocLinks, collection: documentLinksCollection } = useDocumentLinks();
  const { data: allContractorLinks, collection: contractorLinksCollection } = useContractorLinks();
  const { data: contractors } = useContractors();

  const { data: allDocs = [] } = useQuery<DocumentRecord[]>({
    queryKey: ["documents", homeId],
    queryFn: async () => {
      const res = await fetch(`/api/documents?homeId=${homeId}`);
      if (!res.ok) throw new Error("Failed");
      return res.json();
    },
  });

  const item = items.find((i) => i.id === id);

  if (!item) {
    return (
      <div className="mx-auto max-w-3xl p-6 md:p-8">
        <Link
          href="/inventory"
          className="mb-6 inline-flex items-center gap-1.5 text-sm font-light text-aether-text-muted transition-colors hover:text-aether-text"
        >
          ← Inventory
        </Link>
        <p className="mt-8 text-aether-text-muted font-light">Item not found.</p>
      </div>
    );
  }

  // Capture narrowed item so closures below can reference it without TS complaining
  const foundItem = item;

  function update(changes: Partial<typeof foundItem>) {
    collection.update(id, (draft) => {
      Object.assign(draft, changes, { updatedAt: new Date() });
    });
  }

  // Maintenance schedules linked to this item
  const linkedMaintenance = maintenanceItems.filter((m) => m.inventoryItemId === item.id);

  // Document links
  const docLinks = allDocLinks.filter(
    (l) => l.entityType === "inventory_item" && l.entityId === item.id,
  );
  const linkedDocIds = new Set(docLinks.map((l) => l.documentId));
  const docComboboxItems = allDocs
    .filter((d) => !linkedDocIds.has(d.id))
    .map((d) => ({ id: d.id, label: d.name }));

  // Contractor links
  const contractorLinks = allContractorLinks.filter(
    (l) => l.entityType === "inventory_item" && l.entityId === item.id,
  );
  const linkedContractorIds = new Set(contractorLinks.map((l) => l.contractorId));
  const contractorComboboxItems = contractors
    .filter((c) => !linkedContractorIds.has(c.id))
    .map((c) => ({ id: c.id, label: c.name }));

  function handleAttachDoc(documentId: string) {
    documentLinksCollection.insert({
      id: crypto.randomUUID(),
      documentId,
      entityType: "inventory_item",
      entityId: foundItem.id,
      homeId,
      createdAt: new Date(),
    } satisfies DocumentLink);
  }

  function handleUnlinkDoc(linkId: string) {
    documentLinksCollection.delete(linkId);
  }

  function handleAttachContractor(contractorId: string) {
    contractorLinksCollection.insert({
      id: crypto.randomUUID(),
      contractorId,
      entityType: "inventory_item",
      entityId: foundItem.id,
      homeId,
      createdAt: new Date(),
    } satisfies ContractorLink);
  }

  function handleUnlinkContractor(linkId: string) {
    contractorLinksCollection.delete(linkId);
  }

  const warrantyInfo = warrantyLabel(item.warrantyExpiresAt);

  return (
    <div className="mx-auto max-w-3xl p-6 md:p-8">
      {/* Back link */}
      <Link
        href="/inventory"
        className="mb-6 inline-flex items-center gap-1.5 text-sm font-light text-aether-text-muted transition-colors hover:text-aether-text"
      >
        ← Inventory
      </Link>

      {/* H1: editable name */}
      <h1 className="text-3xl font-light tracking-[-0.02em] text-aether-text">
        <EditableField
          value={item.name}
          onSave={(v) => {
            if (v.trim()) update({ name: v.trim() });
          }}
          placeholder="Item name"
          className="text-3xl font-light tracking-[-0.02em] text-aether-text"
        />
      </h1>

      {/* Category pills + condition badge */}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        {INVENTORY_CATEGORIES.map((cat) => {
          const isSelected = item.category === cat;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => update({ category: cat })}
              className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium transition-colors ${
                isSelected
                  ? "bg-aether-text text-aether-linen"
                  : "bg-aether-stone text-aether-text-muted hover:bg-aether-stone-high"
              }`}
            >
              <CategoryIcon category={cat} className="h-3 w-3" />
              {CATEGORY_LABELS[cat]}
            </button>
          );
        })}
        <ConditionBadge condition={item.condition} />
      </div>

      {/* Two-column grid */}
      <div className="mt-10 grid grid-cols-1 gap-x-12 gap-y-10 md:grid-cols-2">
        {/* Left: Details */}
        <div className="space-y-4">
          <h2 className="text-xs font-medium tracking-[0.02em] text-aether-text-muted">Details</h2>

          <div className="space-y-2">
            {/* Room select */}
            <div className="flex items-center gap-4 py-4">
              <span className="w-24 shrink-0 text-xs font-light text-aether-text-muted">Room</span>
              <select
                value={item.roomId ?? ""}
                onChange={(e) => update({ roomId: e.target.value || null })}
                className="flex-1 border-0 border-b border-aether-outline/40 bg-transparent px-0 py-1 text-sm text-aether-text focus:border-aether-mint focus:border-b-2 focus:outline-none transition-colors"
              >
                <option value="">No room</option>
                {rooms
                  .sort((a, b) => a.sortOrder - b.sortOrder)
                  .map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}{r.floor ? ` (${r.floor})` : ""}
                    </option>
                  ))}
              </select>
            </div>

            {(
              [
                { label: "Manufacturer", field: "manufacturer", value: item.manufacturer },
                { label: "Model", field: "modelNumber", value: item.modelNumber },
                { label: "Serial", field: "serialNumber", value: item.serialNumber },
                { label: "Color", field: "color", value: item.color },
                { label: "Dimensions", field: "dimensions", value: item.dimensions },
              ] as const
            ).map(({ label, field, value }) => (
              <div key={field} className="flex items-start gap-3">
                <span className="w-24 shrink-0 pt-1.5 text-xs font-light text-aether-text-muted">
                  {label}
                </span>
                <EditableField
                  value={value}
                  onSave={(v) => update({ [field]: v.trim() || null })}
                  placeholder="—"
                />
              </div>
            ))}
          </div>
        </div>

        {/* Right: Dates & value */}
        <div className="space-y-4">
          <h2 className="text-xs font-medium tracking-[0.02em] text-aether-text-muted">
            Dates & Value
          </h2>

          <div className="space-y-2">
            {/* Install date */}
            <div className="flex items-start gap-3">
              <span className="w-24 shrink-0 pt-1.5 text-xs font-light text-aether-text-muted">
                Installed
              </span>
              <EditableField
                value={dateToInputValue(item.installDate)}
                onSave={(v) => update({ installDate: v ? new Date(v) : null })}
                placeholder="—"
                type="date"
              />
            </div>

            {/* Warranty expiry */}
            <div className="flex items-start gap-3">
              <span className="w-24 shrink-0 pt-1.5 text-xs font-light text-aether-text-muted">
                Warranty
              </span>
              <div className="flex-1">
                <EditableField
                  value={dateToInputValue(item.warrantyExpiresAt)}
                  onSave={(v) => update({ warrantyExpiresAt: v ? new Date(v) : null })}
                  placeholder="—"
                  type="date"
                />
                {warrantyInfo && (
                  <p
                    className={`mt-0.5 px-2 text-xs font-light ${
                      item.warrantyExpiresAt && item.warrantyExpiresAt < new Date()
                        ? "text-aether-overdue"
                        : "text-aether-text-muted"
                    }`}
                  >
                    {warrantyInfo}
                  </p>
                )}
              </div>
            </div>

            {/* Purchase price */}
            <div className="flex items-start gap-3">
              <span className="w-24 shrink-0 pt-1.5 text-xs font-light text-aether-text-muted">
                Price
              </span>
              <EditableField
                value={priceToDisplay(item.purchasePrice)}
                onSave={(v) => update({ purchasePrice: displayToPrice(v) })}
                placeholder="—"
              />
            </div>

            {/* Condition selector */}
            <div className="flex items-start gap-3">
              <span className="w-24 shrink-0 pt-1.5 text-xs font-light text-aether-text-muted">
                Condition
              </span>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {INVENTORY_CONDITIONS.map((cond) => {
                  const isSelected = item.condition === cond;
                  return (
                    <button
                      key={cond}
                      type="button"
                      onClick={() => update({ condition: cond })}
                      className={`rounded-full px-2 py-0.5 text-[10px] font-medium tracking-[0.02em] transition-colors ${
                        isSelected
                          ? "bg-aether-text text-aether-linen"
                          : "bg-aether-stone text-aether-text-muted hover:bg-aether-stone-high"
                      }`}
                    >
                      {CONDITION_LABELS[cond]}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Full-width sections */}
      <div className="mt-12 space-y-10">
        {/* Maintenance schedules */}
        <div className="space-y-3">
          <h2 className="text-xs font-medium tracking-[0.02em] text-aether-text-muted">
            Maintenance
          </h2>
          {linkedMaintenance.length === 0 ? (
            <p className="text-sm font-light text-aether-text-muted">
              No maintenance scheduled for this item.
            </p>
          ) : (
            <div className="rounded-2xl bg-card px-5 whisper-lift">
              {linkedMaintenance.map((m, idx) => (
                <div
                  key={m.id}
                  className={`flex items-center gap-3 py-3.5 ${
                    idx < linkedMaintenance.length - 1 ? "border-b border-border/50" : ""
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-normal text-aether-text">{m.title}</p>
                    {m.nextDueAt && (
                      <p className="mt-0.5 truncate text-xs font-light text-aether-text-muted">
                        Due{" "}
                        {m.nextDueAt.toLocaleDateString("en-US", {
                          month: "short",
                          day: "numeric",
                          year: "numeric",
                        })}
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Documents */}
        <div className="space-y-3">
          <h2 className="text-xs font-medium tracking-[0.02em] text-aether-text-muted">
            Documents
          </h2>
          {docLinks.length === 0 ? (
            <p className="text-sm font-light text-aether-text-muted">Nothing attached yet.</p>
          ) : (
            <ul className="space-y-1.5">
              {docLinks.map((link) => {
                const doc = allDocs.find((d) => d.id === link.documentId);
                if (!doc) return null;
                return (
                  <li key={link.id} className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm">{doc.name}</span>
                    <div className="flex shrink-0 items-center gap-1">
                      <a
                        href={`/api/documents/${doc.id}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-muted-foreground hover:text-foreground"
                        aria-label="Open document"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                      <button
                        type="button"
                        onClick={() => handleUnlinkDoc(link.id)}
                        className="text-muted-foreground hover:text-destructive transition-colors"
                        aria-label="Remove document"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
          <AttachCombobox
            items={docComboboxItems}
            onSelect={handleAttachDoc}
            placeholder="Search documents…"
            triggerLabel="Attach document"
          />
        </div>

        {/* Contractors */}
        <div className="space-y-3">
          <h2 className="text-xs font-medium tracking-[0.02em] text-aether-text-muted">
            Contractors
          </h2>
          {contractorLinks.length === 0 ? (
            <p className="text-sm font-light text-aether-text-muted">Nobody linked yet.</p>
          ) : (
            <ul className="space-y-1.5">
              {contractorLinks.map((link) => {
                const contractor = contractors.find((c) => c.id === link.contractorId);
                if (!contractor) return null;
                return (
                  <li key={link.id} className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm">{contractor.name}</span>
                    <button
                      type="button"
                      onClick={() => handleUnlinkContractor(link.id)}
                      className="text-muted-foreground hover:text-destructive shrink-0 transition-colors"
                      aria-label="Remove contractor"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          <AttachCombobox
            items={contractorComboboxItems}
            onSelect={handleAttachContractor}
            placeholder="Search contractors…"
            triggerLabel="Link contractor"
          />
        </div>

        {/* Notes */}
        <div className="space-y-3">
          <h2 className="text-xs font-medium tracking-[0.02em] text-aether-text-muted">Notes</h2>
          <EditableField
            value={item.notes}
            onSave={(v) => update({ notes: v.trim() || null })}
            placeholder="Add notes…"
            type="textarea"
          />
        </div>

        {/* Delete */}
        <div className="flex justify-start pb-8">
          <button
            type="button"
            onClick={() => {
              collection.delete(item.id);
              router.push("/inventory");
            }}
            className="text-muted-foreground hover:text-destructive flex items-center gap-1.5 text-sm transition-colors"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Delete item
          </button>
        </div>
      </div>
    </div>
  );
}
