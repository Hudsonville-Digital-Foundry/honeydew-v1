"use client";

import { EmptyState, PageHeader, RowListSkeleton, Separator } from "@honeydew/ui";
import { useState } from "react";
import { useContractors } from "@/lib/hooks";
import { useDb } from "@/lib/providers/home-provider";
import { AddContractorSheet } from "./_components/add-contractor-sheet";
import { ContractorDetailSheet } from "./_components/contractor-detail-sheet";
import { ContractorRow } from "./_components/contractor-row";

export default function ContractorsPage() {
  const { homeId } = useDb();
  const { data: contractors = [], isLoading } = useContractors(homeId);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = contractors.find((c) => c.id === selectedId) ?? null;

  return (
    <div>
      <PageHeader
        title="Contractors"
        description="The plumber, the electrician, the gutter person — kept where you'll find them."
        actions={<AddContractorSheet />}
      />

      {isLoading ? (
        <RowListSkeleton count={4} />
      ) : contractors.length === 0 ? (
        <EmptyState
          title="No contractors yet."
          description="The plumber, the electrician, the gutter person — add the first one to get started."
        />
      ) : (
        <div className="rounded-2xl bg-card px-5 shadow-sm">
          {contractors.map((contractor, i) => (
            <div key={contractor.id}>
              {i > 0 && <Separator />}
              <ContractorRow
                contractor={contractor}
                onClick={() => setSelectedId(contractor.id)}
                onDeleted={() => {
                  if (selectedId === contractor.id) setSelectedId(null);
                }}
              />
            </div>
          ))}
        </div>
      )}

      {selected && (
        <ContractorDetailSheet
          contractor={selected}
          open={!!selected}
          onOpenChange={(o) => {
            if (!o) setSelectedId(null);
          }}
          onDeleted={() => setSelectedId(null)}
        />
      )}
    </div>
  );
}
