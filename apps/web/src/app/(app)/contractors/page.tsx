"use client";

import { Separator } from "@honeydew/ui";
import { Users } from "lucide-react";
import { useState } from "react";
import { useContractors } from "@/lib/hooks";
import { useDb } from "@/lib/providers/home-provider";
import { AddContractorSheet } from "./_components/add-contractor-sheet";
import { ContractorDetailSheet } from "./_components/contractor-detail-sheet";
import { ContractorRow } from "./_components/contractor-row";

export default function ContractorsPage() {
  const { homeId } = useDb();
  const { data: contractors = [] } = useContractors(homeId);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = contractors.find((c) => c.id === selectedId) ?? null;

  return (
    <div className="mx-auto max-w-2xl px-4 py-8">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-light text-foreground tracking-[-0.02em]">Contractors</h1>
          <p className="mt-1 text-sm font-light text-muted-foreground">
            The plumber, the electrician, the gutter person — kept where you'll find them.
          </p>
        </div>
        <AddContractorSheet />
      </div>

      {contractors.length === 0 ? (
        <div className="border rounded-lg px-6 py-12 text-center">
          <Users className="text-muted-foreground mx-auto mb-3 h-8 w-8" />
          <p className="text-sm font-medium">No contractors yet</p>
          <p className="text-muted-foreground mt-1 text-xs">
            Add a contractor above to get started.
          </p>
        </div>
      ) : (
        <div className="bg-card border rounded-lg px-4">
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
