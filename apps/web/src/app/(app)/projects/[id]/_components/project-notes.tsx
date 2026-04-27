"use client";

import { useEffect, useState } from "react";
import { useUpdateProject } from "@/lib/hooks";
import { useDb } from "@/lib/providers/home-provider";

export function ProjectNotes({
  projectId,
  initialNotes,
}: {
  projectId: string;
  initialNotes: string | null;
}) {
  const { homeId } = useDb();
  const update = useUpdateProject(homeId, projectId);
  const [notes, setNotes] = useState(initialNotes ?? "");

  useEffect(() => {
    setNotes(initialNotes ?? "");
  }, [initialNotes]);

  function onBlur() {
    if (notes === (initialNotes ?? "")) return;
    update.mutate({ notes: notes.trim() ? notes : null });
  }

  return (
    <div>
      <label
        htmlFor="project-notes"
        className="mb-2 block text-xs font-medium uppercase tracking-[0.02em] text-muted-foreground"
      >
        Notes
      </label>
      <textarea
        id="project-notes"
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
        onBlur={onBlur}
        rows={6}
        placeholder="Anything you want to remember about this project."
        className="w-full resize-none rounded-md border border-border/40 bg-background p-3 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none transition-colors"
      />
    </div>
  );
}
