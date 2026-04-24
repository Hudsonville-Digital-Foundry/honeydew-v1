"use client";

import { Separator, Skeleton } from "@honeydew/ui";
import { Users } from "lucide-react";
import { useState } from "react";
import { useContractors } from "@/lib/hooks";
import { useDb } from "@/lib/providers/home-provider";
import { AddContractorSheet } from "./_components/add-contractor-sheet";
import { ContractorDetailSheet } from "./_components/contractor-detail-sheet";
import { ContractorRow } from "./_components/contractor-row";

const SKELETON_KEYS = ["s1", "s2", "s3", "s4"];

export default function ContractorsPage() {
  const { homeId } = useDb();
  const { data: contractors = [], isLoading } = useContractors(homeId);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = contractors.find((c) => c.id === selectedId) ?? null;

  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-light text-foreground tracking-[-0.02em]">Contractors</h1>
          <p className="mt-1 text-sm font-light text-muted-foreground">
            The plumber, the electrician, the gutter person — kept where you'll find them.
          </p>
        </div>
        <AddContractorSheet />
      </div>

      {isLoading ? (
        <div className="bg-card border rounded-lg px-4 py-3 space-y-3">
          {SKELETON_KEYS.map((k) => (
            <Skeleton key={k} className="h-12 w-full" />
          ))}
        </div>
      ) : contractors.length === 0 ? (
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
