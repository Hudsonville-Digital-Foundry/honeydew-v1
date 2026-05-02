"use client";

import { useEffect, useRef, useState } from "react";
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
  // Tracks the prop value last reflected into local state. The naive
  // `setNotes(initialNotes ?? "")` resync stomps in-progress typing whenever
  // a sibling refetch lands while the user is mid-edit (DVFLW-326). Same
  // root cause as DVFLW-319: blindly trusting the latest prop. The guard
  // below only adopts a new prop value when local state still matches the
  // previously-known prop — i.e., the user has no pending edits.
  const lastInitialRef = useRef(initialNotes ?? "");

  useEffect(() => {
    const next = initialNotes ?? "";
    setNotes((cur) => (cur === lastInitialRef.current ? next : cur));
    lastInitialRef.current = next;
  }, [initialNotes]);

  function onBlur() {
    if (notes === lastInitialRef.current) return;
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
