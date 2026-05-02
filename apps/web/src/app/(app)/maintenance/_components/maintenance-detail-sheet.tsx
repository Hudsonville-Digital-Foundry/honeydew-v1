"use client";

import type { MaintenanceItem } from "@honeydew/core";
import { Badge, Separator, Sheet, SheetContent, SheetHeader, SheetTitle } from "@honeydew/ui";
import { Trash2, X } from "lucide-react";
import Link from "next/link";
import { CategoryIcon } from "@/app/(app)/inventory/_components/category-icon";
import { EditableField } from "@/components/editable-field";
import {
  buildDocumentFileUrl,
  useAllMaintenanceCompletions,
  useDeleteMaintenanceItem,
  useEntityContractors,
  useEntityDocuments,
  useInventoryItems,
  useLastSavedRef,
  useUnlinkContractor,
  useUnlinkDocument,
  useUpdateMaintenanceItem,
} from "@/lib/hooks";
import { memberLabel, useOrgMembers } from "@/lib/hooks/org-members";
import { useDb } from "@/lib/providers/home-provider";
import { CompletionRow } from "./completion-row";
import { formatDueDate, formatIntervalLabel } from "./relative-date";

type Props = {
  item: MaintenanceItem;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export function MaintenanceDetailSheet({ item, open, onOpenChange }: Props) {
  const { homeId } = useDb();
  const updateItem = useUpdateMaintenanceItem(homeId);
  const deleteItem = useDeleteMaintenanceItem(homeId);
  const { data: linkedDocs = [] } = useEntityDocuments(homeId, "maintenance", item.id);
  const { data: linkedContractors = [] } = useEntityContractors(homeId, "maintenance", item.id);
  const unlinkDoc = useUnlinkDocument(homeId);
  const unlinkContractor = useUnlinkContractor(homeId);

  // Per-item completions: filter the all-completions list client-side
  const { data: completions = [] } = useAllMaintenanceCompletions(homeId);
  const itemCompletions = completions
    .filter((c) => c.itemId === item.id)
    .sort((a, b) => new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime());

  const { data: inventoryItems = [] } = useInventoryItems(homeId);
  const linkedInventoryItem = item.inventoryItemId
    ? inventoryItems.find((i) => i.id === item.inventoryItemId)
    : null;

  const { data: members = [] } = useOrgMembers();
  const assignedMember = item.assignedTo ? members.find((m) => m.userId === item.assignedTo) : null;

  // Inline-edit safety — see useLastSavedRef (DVFLW-319). EditableField has
  // its own state-isolated edit-mode pattern and doesn't need this; the raw
  // category onBlur below does.
  const categoryRef = useLastSavedRef(item.category);

  const intervalLabel = formatIntervalLabel(item.intervalType, item.intervalValue, item.season);
  const dueDateLabel = formatDueDate(item.nextDueAt);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent>
        <SheetHeader>
          <SheetTitle>
            <EditableField
              value={item.title}
              onSave={(v) => {
                if (v.trim()) {
                  updateItem.mutate({ id: item.id, title: v.trim() });
                }
              }}
              placeholder="Item title"
              className="text-2xl font-light tracking-[-0.02em] text-foreground"
            />
          </SheetTitle>
        </SheetHeader>

        {linkedInventoryItem && (
          <Link
            href={`/inventory/${linkedInventoryItem.id}`}
            className="mt-4 flex items-center gap-3 rounded-2xl bg-background/50 px-4 py-3 transition-colors hover:bg-background"
            onClick={() => onOpenChange(false)}
          >
            <CategoryIcon
              category={linkedInventoryItem.category}
              className="h-4 w-4 text-muted-foreground"
            />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-normal text-foreground">
                {linkedInventoryItem.name}
              </p>
              {linkedInventoryItem.manufacturer && (
                <p className="truncate text-xs font-light text-muted-foreground">
                  {linkedInventoryItem.manufacturer}
                </p>
              )}
            </div>
            <span className="text-xs font-light text-muted-foreground">→</span>
          </Link>
        )}

        <div className="mt-6 space-y-6">
          {/* Meta */}
          <div className="flex flex-wrap gap-2">
            <Badge variant="outline">{intervalLabel}</Badge>
            {item.nextDueAt && <Badge variant="outline">{dueDateLabel}</Badge>}
            {item.lastCompletedAt && (
              <Badge variant="outline">
                Last done{" "}
                {new Date(item.lastCompletedAt).toLocaleDateString("en-US", {
                  month: "short",
                  day: "numeric",
                  year: "numeric",
                })}
              </Badge>
            )}
            {item.category && (
              <Badge variant="secondary" className="capitalize">
                {item.category}
              </Badge>
            )}
            {assignedMember && (
              <Badge variant="outline">Assigned to {memberLabel(assignedMember)}</Badge>
            )}
          </div>

          <EditableField
            value={item.description}
            onSave={(v) => updateItem.mutate({ id: item.id, description: v.trim() || null })}
            placeholder="Notes, if you want them."
            type="textarea"
          />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor={`cat-${item.id}`}
                className="text-xs font-medium tracking-[0.02em] text-muted-foreground"
              >
                Category
              </label>
              <input
                id={`cat-${item.id}`}
                type="text"
                defaultValue={item.category ?? ""}
                placeholder="e.g. hvac"
                onBlur={(e) => {
                  const next = e.currentTarget.value.trim() || null;
                  if (next !== (categoryRef.current ?? null)) {
                    updateItem.mutate({ id: item.id, category: next });
                  }
                }}
                className="w-full border-0 border-b border-border/40 bg-transparent px-0 py-1.5 text-sm text-foreground focus:border-primary focus:outline-none"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor={`assignee-${item.id}`}
                className="text-xs font-medium tracking-[0.02em] text-muted-foreground"
              >
                Assigned to
              </label>
              <select
                id={`assignee-${item.id}`}
                value={item.assignedTo ?? ""}
                onChange={(e) =>
                  updateItem.mutate({ id: item.id, assignedTo: e.target.value || null })
                }
                className="w-full border-0 border-b border-border/40 bg-transparent px-0 py-1.5 text-sm text-foreground focus:border-primary focus:outline-none"
              >
                <option value="">Unassigned</option>
                {members.map((m) => (
                  <option key={m.userId} value={m.userId}>
                    {memberLabel(m)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              onClick={async () => {
                await deleteItem.mutateAsync(item.id);
                onOpenChange(false);
              }}
              className="text-muted-foreground hover:text-destructive flex items-center gap-1.5 text-sm transition-colors"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete item
            </button>
          </div>

          {linkedDocs.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-xs font-medium tracking-[0.02em] text-muted-foreground">
                Documents
              </h3>
              <ul className="space-y-1">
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

          {linkedContractors.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-xs font-medium tracking-[0.02em] text-muted-foreground">
                Contractors
              </h3>
              <ul className="space-y-1">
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
          )}

          <Separator />

          {/* History */}
          <div className="space-y-1">
            <h3 className="text-xs font-medium tracking-[0.02em] text-muted-foreground">History</h3>
            {itemCompletions.length === 0 ? (
              <p className="text-sm font-light text-muted-foreground">No completions logged yet.</p>
            ) : (
              <div className="group">
                {itemCompletions.map((completion) => (
                  <CompletionRow key={completion.id} completion={completion} />
                ))}
              </div>
            )}
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
