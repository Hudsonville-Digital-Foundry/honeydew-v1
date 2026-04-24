"use client";

import type { Contractor } from "@honeydew/core";
import { Separator, Sheet, SheetContent, SheetHeader, SheetTitle } from "@honeydew/ui";
import { Trash2 } from "lucide-react";
import { EditableField } from "@/components/editable-field";
import { useDeleteContractor, useUpdateContractor } from "@/lib/hooks";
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

  // TODO: needs API endpoint — tasks, maintenance items, and documents linked
  // to this contractor. The old UI pulled top-level contractor_links /
  // document_links tables and filtered by contractorId. The new API doesn't
  // expose those lists for an arbitrary contractor. Re-add when
  // GET /v1/homes/:homeId/contractors/:id/tasks (etc.) endpoints exist.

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

  async function handleDelete() {
    if (!confirm(`Remove "${contractor.name}"?`)) return;
    await deleteContractor.mutateAsync(contractor.id);
    onDeleted();
    onOpenChange(false);
  }

  const lastServiceDateValue = contractor.lastServiceDate
    ? new Date(contractor.lastServiceDate).toISOString().split("T")[0]
    : null;

  return (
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

          {/* TODO: needs API endpoint — tasks linked to this contractor */}
          {/* TODO: needs API endpoint — maintenance items linked to this contractor */}
          {/* TODO: needs API endpoint — documents attached to this contractor */}

          {/* Delete */}
          <button
            type="button"
            onClick={handleDelete}
            className="text-destructive hover:text-destructive/80 flex items-center gap-1.5 text-sm transition-colors"
          >
            <Trash2 className="h-4 w-4" />
            Delete contractor
          </button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
