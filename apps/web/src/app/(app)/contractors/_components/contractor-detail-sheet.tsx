"use client";

import type { Contractor } from "@honeydew/core";
import {
  ConfirmDialog,
  Separator,
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@honeydew/ui";
import { Trash2, X } from "lucide-react";
import { useState } from "react";
import { EditableField } from "@/components/editable-field";
import {
  buildDocumentFileUrl,
  useContractorLinks,
  useDeleteContractor,
  useEntityDocuments,
  useInventoryItems,
  useMaintenanceItems,
  useTasks,
  useUnlinkContractor,
  useUnlinkDocument,
  useUpdateContractor,
} from "@/lib/hooks";
import { useDb } from "@/lib/providers/home-provider";

type Props = {
  contractor: Contractor;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDeleted: () => void;
};

export function ContractorDetailSheet({ contractor, open, onOpenChange, onDeleted }: Props) {
  const { homeId } = useDb();
  const updateContractor = useUpdateContractor(homeId);
  const deleteContractor = useDeleteContractor(homeId);

  const { data: links = [] } = useContractorLinks(homeId, contractor.id);
  const { data: tasks = [] } = useTasks(homeId);
  const { data: maintenanceItems = [] } = useMaintenanceItems(homeId);
  const { data: inventoryItems = [] } = useInventoryItems(homeId);
  const { data: contractorDocs = [] } = useEntityDocuments(homeId, "contractors", contractor.id);
  const unlinkContractor = useUnlinkContractor(homeId);
  const unlinkDoc = useUnlinkDocument(homeId);

  const linkedTasks = links
    .filter((l) => l.entityType === "task")
    .map((l) => {
      const t = tasks.find((t) => t.id === l.entityId);
      return t ? { linkId: l.id, id: t.id, title: t.title } : null;
    })
    .filter((t): t is NonNullable<typeof t> => Boolean(t));
  const linkedMaintenance = links
    .filter((l) => l.entityType === "maintenance_item")
    .map((l) => {
      const m = maintenanceItems.find((m) => m.id === l.entityId);
      return m ? { linkId: l.id, id: m.id, title: m.title } : null;
    })
    .filter((m): m is NonNullable<typeof m> => Boolean(m));
  const linkedInventory = links
    .filter((l) => l.entityType === "inventory_item")
    .map((l) => {
      const i = inventoryItems.find((i) => i.id === l.entityId);
      return i ? { linkId: l.id, id: i.id, name: i.name } : null;
    })
    .filter((i): i is NonNullable<typeof i> => Boolean(i));

  // Field save handler — updates one field at a time (nullable string fields only)
  function saveField(
    field: "name" | "specialty" | "company" | "phone" | "email" | "notes",
    value: string,
  ) {
    updateContractor.mutate({ id: contractor.id, [field]: value.trim() || null });
  }

  function saveDateField(value: string) {
    updateContractor.mutate({
      id: contractor.id,
      lastServiceDate: value ? new Date(value) : null,
    });
  }

  const [confirmOpen, setConfirmOpen] = useState(false);

  async function handleDelete() {
    await deleteContractor.mutateAsync(contractor.id);
    onDeleted();
    onOpenChange(false);
  }

  const lastServiceDateValue = contractor.lastServiceDate
    ? new Date(contractor.lastServiceDate).toISOString().split("T")[0]
    : null;

  return (
    <>
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle className="pr-6">{contractor.name}</SheetTitle>
          </SheetHeader>

          <div className="mt-6 space-y-6">
            {/* Inline-editable fields */}
            <div className="space-y-2">
              <div className="grid grid-cols-[80px_1fr] items-center gap-2 text-sm">
                <span className="text-muted-foreground">Name</span>
                <EditableField
                  value={contractor.name}
                  onSave={(v) => saveField("name", v)}
                  placeholder="Name"
                />
              </div>
              <div className="grid grid-cols-[80px_1fr] items-center gap-2 text-sm">
                <span className="text-muted-foreground">Specialty</span>
                <EditableField
                  value={contractor.specialty}
                  onSave={(v) => saveField("specialty", v)}
                  placeholder="e.g. Plumbing"
                />
              </div>
              <div className="grid grid-cols-[80px_1fr] items-center gap-2 text-sm">
                <span className="text-muted-foreground">Company</span>
                <EditableField
                  value={contractor.company}
                  onSave={(v) => saveField("company", v)}
                  placeholder="Company name"
                />
              </div>
              <div className="grid grid-cols-[80px_1fr] items-center gap-2 text-sm">
                <span className="text-muted-foreground">Phone</span>
                <EditableField
                  value={contractor.phone}
                  onSave={(v) => saveField("phone", v)}
                  placeholder="Phone number"
                />
              </div>
              <div className="grid grid-cols-[80px_1fr] items-center gap-2 text-sm">
                <span className="text-muted-foreground">Email</span>
                <EditableField
                  value={contractor.email}
                  onSave={(v) => saveField("email", v)}
                  placeholder="Email address"
                />
              </div>
              <div className="grid grid-cols-[80px_1fr] items-start gap-2 text-sm">
                <span className="text-muted-foreground pt-1">Notes</span>
                <EditableField
                  value={contractor.notes}
                  onSave={(v) => saveField("notes", v)}
                  placeholder="Notes"
                  type="textarea"
                />
              </div>
              <div className="grid grid-cols-[80px_1fr] items-center gap-2 text-sm">
                <span className="text-muted-foreground">Last service</span>
                <EditableField
                  value={lastServiceDateValue}
                  onSave={saveDateField}
                  placeholder="Set date"
                  type="date"
                />
              </div>
            </div>

            <Separator />

            {linkedTasks.length > 0 && (
              <div>
                <h3 className="mb-2 text-xs font-medium tracking-[0.02em] text-muted-foreground">
                  Tasks
                </h3>
                <ul className="space-y-1">
                  {linkedTasks.map((t) => (
                    <li
                      key={t.linkId}
                      className="group flex items-center gap-2 text-sm text-foreground"
                    >
                      <span className="flex-1 min-w-0 truncate">{t.title}</span>
                      <button
                        type="button"
                        onClick={() =>
                          unlinkContractor.mutate({
                            contractorId: contractor.id,
                            linkId: t.linkId,
                          })
                        }
                        className="shrink-0 text-muted-foreground opacity-100 md:opacity-0 md:group-hover:opacity-100 hover:text-destructive transition"
                        aria-label={`Unlink ${t.title}`}
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {linkedMaintenance.length > 0 && (
              <div>
                <h3 className="mb-2 text-xs font-medium tracking-[0.02em] text-muted-foreground">
                  Maintenance
                </h3>
                <ul className="space-y-1">
                  {linkedMaintenance.map((m) => (
                    <li
                      key={m.linkId}
                      className="group flex items-center gap-2 text-sm text-foreground"
                    >
                      <span className="flex-1 min-w-0 truncate">{m.title}</span>
                      <button
                        type="button"
                        onClick={() =>
                          unlinkContractor.mutate({
                            contractorId: contractor.id,
                            linkId: m.linkId,
                          })
                        }
                        className="shrink-0 text-muted-foreground opacity-100 md:opacity-0 md:group-hover:opacity-100 hover:text-destructive transition"
                        aria-label={`Unlink ${m.title}`}
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {linkedInventory.length > 0 && (
              <div>
                <h3 className="mb-2 text-xs font-medium tracking-[0.02em] text-muted-foreground">
                  Inventory
                </h3>
                <ul className="space-y-1">
                  {linkedInventory.map((i) => (
                    <li
                      key={i.linkId}
                      className="group flex items-center gap-2 text-sm text-foreground"
                    >
                      <span className="flex-1 min-w-0 truncate">{i.name}</span>
                      <button
                        type="button"
                        onClick={() =>
                          unlinkContractor.mutate({
                            contractorId: contractor.id,
                            linkId: i.linkId,
                          })
                        }
                        className="shrink-0 text-muted-foreground opacity-100 md:opacity-0 md:group-hover:opacity-100 hover:text-destructive transition"
                        aria-label={`Unlink ${i.name}`}
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {contractorDocs.length > 0 && (
              <div>
                <h3 className="mb-2 text-xs font-medium tracking-[0.02em] text-muted-foreground">
                  Documents
                </h3>
                <ul className="space-y-1">
                  {contractorDocs.map((doc) => (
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

            {/* Delete */}
            <button
              type="button"
              onClick={() => setConfirmOpen(true)}
              className="text-destructive hover:text-destructive/80 flex items-center gap-1.5 text-sm transition-colors"
            >
              <Trash2 className="h-4 w-4" />
              Delete contractor
            </button>
          </div>
        </SheetContent>
      </Sheet>
      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Remove contractor?"
        description={`"${contractor.name}" will be removed from your records.`}
        confirmLabel="Remove"
        onConfirm={handleDelete}
      />
    </>
  );
}
