"use client";

import type { ProjectLinkEntityType } from "@honeydew/core";
import { Button, Sheet, SheetContent, SheetFooter, SheetHeader, SheetTitle } from "@honeydew/ui";
import { useState } from "react";
import { useContractors, useCreateLink, useDocuments, useTasks } from "@/lib/hooks";
import { useDb } from "@/lib/providers/home-provider";

const ALL_TABS: { type: ProjectLinkEntityType; label: string }[] = [
  { type: "task", label: "Tasks" },
  { type: "contractor", label: "Contractors" },
  { type: "document", label: "Documents" },
];

export function LinkEntitySheet({
  projectId,
  phaseId,
  open,
  onOpenChange,
  excludeIds,
  tabs,
}: {
  projectId: string;
  phaseId: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  excludeIds: { task: Set<string>; contractor: Set<string>; document: Set<string> };
  tabs?: ProjectLinkEntityType[];
}) {
  const { homeId } = useDb();
  const create = useCreateLink(homeId, projectId);
  const visibleTabs = tabs ? ALL_TABS.filter((t) => tabs.includes(t.type)) : ALL_TABS;
  const [tab, setTab] = useState<ProjectLinkEntityType>(visibleTabs[0]?.type ?? "task");

  const { data: tasks = [] } = useTasks(homeId);
  const { data: contractors = [] } = useContractors(homeId);
  const { data: documents = [] } = useDocuments(homeId);

  const items =
    tab === "task"
      ? tasks.filter((t) => !excludeIds.task.has(t.id)).map((t) => ({ id: t.id, label: t.title }))
      : tab === "contractor"
        ? contractors
            .filter((c) => !excludeIds.contractor.has(c.id))
            .map((c) => ({ id: c.id, label: c.name }))
        : documents
            .filter((d) => !excludeIds.document.has(d.id))
            .map((d) => ({ id: d.id, label: d.name }));

  async function onLink(entityId: string) {
    await create.mutateAsync({ entityType: tab, entityId, phaseId });
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent>
        <SheetHeader>
          <SheetTitle>Link to project</SheetTitle>
        </SheetHeader>
        <div className="mt-6 flex gap-1">
          {visibleTabs.map((t) => (
            <button
              key={t.type}
              type="button"
              onClick={() => setTab(t.type)}
              className={`rounded-full border border-border/40 px-3 py-1 text-xs ${
                tab === t.type ? "bg-card text-foreground" : "bg-transparent text-muted-foreground"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
        <div className="mt-4 max-h-96 overflow-y-auto">
          {items.length === 0 ? (
            <p className="text-xs font-light text-muted-foreground">Nothing to link.</p>
          ) : (
            items.map((it) => (
              <button
                key={it.id}
                type="button"
                onClick={() => onLink(it.id)}
                className="block w-full border-b border-border/15 px-1 py-2 text-left text-sm text-foreground hover:bg-accent/30"
              >
                {it.label}
              </button>
            ))
          )}
        </div>
        <SheetFooter className="mt-2">
          <Button type="button" variant="whisper" size="pill" onClick={() => onOpenChange(false)}>
            Done
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
