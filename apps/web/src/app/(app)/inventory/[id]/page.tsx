"use client";

import { INVENTORY_CATEGORIES, INVENTORY_CONDITIONS } from "@honeydew/core";
import { Paperclip, Trash2, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { use, useRef } from "react";
import { EditableField } from "@/components/editable-field";
import {
  buildDocumentFileUrl,
  useDeleteInventoryItem,
  useEntityContractors,
  useEntityDocuments,
  useInventoryItems,
  useLinkDocument,
  useMaintenanceItems,
  useProjectsByLink,
  useRooms,
  useUnlinkContractor,
  useUnlinkDocument,
  useUpdateInventoryItem,
  useUploadDocument,
} from "@/lib/hooks";
import { useDb } from "@/lib/providers/home-provider";
import { CategoryIcon } from "../_components/category-icon";
import { ConditionBadge } from "../_components/condition-badge";
import { WarrantySection } from "../_components/warranty-section";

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

function dateToInputValue(date: Date | string | null): string {
  if (!date) return "";
  const d = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(d.getTime())) return "";
  return d.toISOString().split("T")[0];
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
  const { data: items = [] } = useInventoryItems(homeId);
  const { data: rooms = [] } = useRooms(homeId);
  const { data: maintenanceItems = [] } = useMaintenanceItems(homeId);
  const updateItem = useUpdateInventoryItem(homeId);
  const deleteItem = useDeleteInventoryItem(homeId);
  const { data: linkedDocs = [] } = useEntityDocuments(homeId, "inventory", id);
  const { data: linkedContractors = [] } = useEntityContractors(homeId, "inventory", id);
  const { data: linkedProjects = [] } = useProjectsByLink(homeId, "inventory_item", id);
  const unlinkDoc = useUnlinkDocument(homeId);
  const unlinkContractor = useUnlinkContractor(homeId);
  const uploadDoc = useUploadDocument(homeId);
  const linkDoc = useLinkDocument(homeId);
  const fileInputRef = useRef<HTMLInputElement>(null);

  async function handleUploadFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const created = await uploadDoc.mutateAsync({ file });
    await linkDoc.mutateAsync({
      documentId: created.id,
      entityType: "inventory_item",
      entityId: id,
    });
  }

  const item = items.find((i) => i.id === id);

  if (!item) {
    return (
      <div className="mx-auto max-w-3xl">
        <Link
          href="/inventory"
          className="mb-6 inline-flex items-center gap-1.5 text-sm font-light text-muted-foreground transition-colors hover:text-foreground"
        >
          ← Inventory
        </Link>
        <p className="mt-8 text-muted-foreground font-light">Item not found.</p>
      </div>
    );
  }

  // Capture narrowed item so closures below can reference it without TS complaining
  const foundItem = item;

  function update(changes: Partial<typeof foundItem>) {
    updateItem.mutate({ id, ...changes });
  }

  // Maintenance schedules linked to this item
  const linkedMaintenance = maintenanceItems.filter((m) => m.inventoryItemId === item.id);

  // Repairs linked to this item via project_links (hook called above to satisfy rules-of-hooks)
  const linkedRepairs = linkedProjects.filter((s) => s.project.type === "repair");

  return (
    <div className="mx-auto max-w-3xl">
      {/* Back link */}
      <Link
        href="/inventory"
        className="mb-6 inline-flex items-center gap-1.5 text-sm font-light text-muted-foreground transition-colors hover:text-foreground"
      >
        ← Inventory
      </Link>

      {/* H1: editable name */}
      <h1 className="text-3xl font-light tracking-[-0.02em] text-foreground">
        <EditableField
          value={item.name}
          onSave={(v) => {
            if (v.trim()) update({ name: v.trim() });
          }}
          placeholder="Item name"
          className="text-3xl font-light tracking-[-0.02em] text-foreground"
        />
      </h1>

      {/* Category dropdown + condition badge */}
      <div className="mt-4 flex flex-wrap items-center gap-3">
        {item.category ? (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-muted px-2.5 py-1 text-xs font-medium text-muted-foreground">
            <CategoryIcon category={item.category} className="h-3 w-3" />
            {CATEGORY_LABELS[item.category]}
          </span>
        ) : null}
        <select
          value={item.category ?? ""}
          onChange={(e) => update({ category: (e.target.value || null) as typeof item.category })}
          aria-label="Category"
          className="border-0 border-b-2 border-border/40 bg-transparent px-0 py-0.5 text-xs text-muted-foreground focus:border-primary focus:outline-none transition-colors"
        >
          <option value="">Uncategorized</option>
          {INVENTORY_CATEGORIES.map((cat) => (
            <option key={cat} value={cat}>
              {CATEGORY_LABELS[cat]}
            </option>
          ))}
        </select>
        <ConditionBadge condition={item.condition} />
      </div>

      {/* Two-column grid */}
      <div className="mt-10 grid grid-cols-1 gap-x-12 gap-y-10 md:grid-cols-2">
        {/* Left: Details */}
        <div className="space-y-4">
          <h2 className="text-xs font-medium uppercase tracking-[0.02em] text-muted-foreground">
            Details
          </h2>

          <div className="space-y-2">
            {/* Room select */}
            <div className="flex items-center gap-4 py-4">
              <span className="w-24 shrink-0 text-xs font-light text-muted-foreground">Room</span>
              <select
                value={item.roomId ?? ""}
                onChange={(e) => update({ roomId: e.target.value || null })}
                className="flex-1 border-0 border-b-2 border-border/40 bg-transparent px-0 py-1 text-sm text-foreground focus:border-primary focus:outline-none transition-colors"
              >
                <option value="">No room</option>
                {rooms
                  .sort((a, b) => a.sortOrder - b.sortOrder)
                  .map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                      {r.floor ? ` (${r.floor})` : ""}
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
                <span className="w-24 shrink-0 pt-1.5 text-xs font-light text-muted-foreground">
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
          <h2 className="text-xs font-medium uppercase tracking-[0.02em] text-muted-foreground">
            Dates & Value
          </h2>

          <div className="space-y-2">
            {/* Install date */}
            <div className="flex items-start gap-3">
              <span className="w-24 shrink-0 pt-1.5 text-xs font-light text-muted-foreground">
                Installed
              </span>
              <EditableField
                value={dateToInputValue(item.installDate)}
                onSave={(v) => update({ installDate: v ? new Date(v) : null })}
                placeholder="—"
                type="date"
              />
            </div>

            {/* Purchase price */}
            <div className="flex items-start gap-3">
              <span className="w-24 shrink-0 pt-1.5 text-xs font-light text-muted-foreground">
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
              <span className="w-24 shrink-0 pt-1.5 text-xs font-light text-muted-foreground">
                Condition
              </span>
              <select
                value={item.condition ?? ""}
                onChange={(e) =>
                  update({ condition: (e.target.value || null) as typeof item.condition })
                }
                className="flex-1 border-0 border-b-2 border-border/40 bg-transparent px-0 py-1 text-sm text-foreground focus:border-primary focus:outline-none transition-colors"
              >
                <option value="">Not set</option>
                {INVENTORY_CONDITIONS.map((cond) => (
                  <option key={cond} value={cond}>
                    {CONDITION_LABELS[cond]}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
      </div>

      {/* Full-width sections */}
      <div className="mt-12 space-y-10">
        {/* Warranties */}
        <WarrantySection inventoryItemId={item.id} />

        {/* Maintenance schedules */}
        <div className="space-y-3">
          <h2 className="text-xs font-medium uppercase tracking-[0.02em] text-muted-foreground">
            Maintenance
          </h2>
          {linkedMaintenance.length === 0 ? (
            <p className="text-sm font-light text-muted-foreground">
              No maintenance scheduled for this item.
            </p>
          ) : (
            <div className="rounded-2xl bg-card px-5 shadow-sm">
              {linkedMaintenance.map((m, idx) => (
                <div
                  key={m.id}
                  className={`flex items-center gap-3 py-3.5 ${
                    idx < linkedMaintenance.length - 1 ? "border-b border-border/50" : ""
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-normal text-foreground">{m.title}</p>
                    {m.nextDueAt && (
                      <p className="mt-0.5 truncate text-xs font-light text-muted-foreground">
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

        {/* Repair history */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-medium uppercase tracking-[0.02em] text-muted-foreground">
              Repair history
            </h2>
            {linkedRepairs.length > 0 && (
              <Link
                href="/repairs"
                className="text-xs font-light text-muted-foreground hover:text-foreground"
              >
                All repairs →
              </Link>
            )}
          </div>
          {linkedRepairs.length === 0 ? (
            <p className="text-sm font-light text-muted-foreground">
              No repairs logged for this item yet.
            </p>
          ) : (
            <div className="rounded-2xl bg-card px-5 shadow-sm">
              {linkedRepairs.map((s, idx) => (
                <Link
                  key={s.project.id}
                  href={`/projects/${s.project.id}`}
                  className={`flex items-center justify-between py-3.5 transition-colors hover:text-primary ${
                    idx < linkedRepairs.length - 1 ? "border-b border-border/50" : ""
                  }`}
                >
                  <span className="truncate text-sm font-normal text-foreground">
                    {s.project.name}
                  </span>
                  <span className="ml-3 shrink-0 text-[11px] font-light text-muted-foreground capitalize">
                    {s.project.status.replace(/_/g, " ")}
                  </span>
                </Link>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-medium uppercase tracking-[0.02em] text-muted-foreground">
              Documents
            </h2>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploadDoc.isPending || linkDoc.isPending}
              className="flex items-center gap-1.5 text-xs font-light text-muted-foreground transition-colors hover:text-foreground disabled:opacity-50"
            >
              <Paperclip className="h-3.5 w-3.5" />
              {uploadDoc.isPending || linkDoc.isPending ? "Uploading…" : "Upload"}
            </button>
            <input ref={fileInputRef} type="file" className="hidden" onChange={handleUploadFile} />
          </div>
          {linkedDocs.length === 0 ? (
            <p className="text-sm font-light text-muted-foreground">No documents attached.</p>
          ) : (
            <div className="rounded-2xl bg-card px-5 py-4 shadow-sm">
              <ul className="space-y-2">
                {linkedDocs.map((doc) => (
                  <li key={doc.id} className="group flex items-center gap-2">
                    <a
                      href={buildDocumentFileUrl(homeId, doc.id)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-sm text-foreground hover:text-primary flex-1 min-w-0 truncate"
                    >
                      {doc.name}
                    </a>
                    <button
                      type="button"
                      onClick={() => unlinkDoc.mutate({ documentId: doc.id, linkId: doc.linkId })}
                      className="shrink-0 text-muted-foreground opacity-100 md:opacity-0 md:group-hover:opacity-100 hover:text-destructive transition"
                      aria-label={`Unlink ${doc.name}`}
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {linkedContractors.length > 0 && (
          <div className="space-y-3">
            <h2 className="text-xs font-medium uppercase tracking-[0.02em] text-muted-foreground">
              Contractors
            </h2>
            <div className="rounded-2xl bg-card px-5 py-4 shadow-sm">
              <ul className="space-y-2">
                {linkedContractors.map((c) => (
                  <li key={c.id} className="group flex items-center gap-2 text-sm text-foreground">
                    <span className="flex-1 min-w-0 truncate">{c.name}</span>
                    <button
                      type="button"
                      onClick={() =>
                        unlinkContractor.mutate({ contractorId: c.id, linkId: c.linkId })
                      }
                      className="shrink-0 text-muted-foreground opacity-100 md:opacity-0 md:group-hover:opacity-100 hover:text-destructive transition"
                      aria-label={`Unlink ${c.name}`}
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}

        {/* Notes */}
        <div className="space-y-3">
          <h2 className="text-xs font-medium uppercase tracking-[0.02em] text-muted-foreground">
            Notes
          </h2>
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
              deleteItem.mutate(item.id);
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
