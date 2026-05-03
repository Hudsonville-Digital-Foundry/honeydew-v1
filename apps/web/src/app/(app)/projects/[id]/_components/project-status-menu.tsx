"use client";

import type { ProjectStatus } from "@honeydew/core";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@honeydew/ui";
import { MSym } from "@/components/msym";
import { useUpdateProject } from "@/lib/hooks";
import { useDb } from "@/lib/providers/home-provider";

const TONE: Record<ProjectStatus, string> = {
  reported: "text-muted-foreground border-border/40 bg-card",
  planning: "text-muted-foreground border-border/40 bg-card",
  in_progress: "text-primary border-primary/40 bg-primary/10",
  on_hold: "text-muted-foreground border-border/40 bg-muted/30",
  done: "text-primary border-primary/40 bg-primary/10",
  cancelled: "text-muted-foreground border-border/40 bg-muted/20 line-through",
};

const LABEL: Record<ProjectStatus, string> = {
  reported: "Reported",
  planning: "Planning",
  in_progress: "In progress",
  on_hold: "On hold",
  done: "Done",
  cancelled: "Cancelled",
};

const ORDER: ProjectStatus[] = [
  "reported",
  "planning",
  "in_progress",
  "on_hold",
  "done",
  "cancelled",
];

export function ProjectStatusMenu({
  projectId,
  status,
}: {
  projectId: string;
  status: ProjectStatus;
}) {
  const { homeId } = useDb();
  const update = useUpdateProject(homeId, projectId);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-mono uppercase tracking-wide transition-colors hover:opacity-80 ${TONE[status]}`}
        >
          {LABEL[status]}
          <MSym name="expand_more" size={12} />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-44">
        {ORDER.map((s) => (
          <DropdownMenuItem
            key={s}
            onSelect={(e) => {
              e.preventDefault();
              if (s !== status) update.mutate({ status: s });
            }}
            className="flex items-center justify-between gap-2"
          >
            <span>{LABEL[s]}</span>
            {s === status && <MSym name="check" size={14} className="text-primary" />}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
