"use client";

import type { Priority } from "@honeydew/core";
import {
  Button,
  cn,
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@honeydew/ui";
import { Plus } from "lucide-react";
import { useState } from "react";
import { useDb, useTasks } from "@/lib/db";

const PRIORITIES: { value: Priority; label: string; dot: string }[] = [
  { value: "low", label: "Low", dot: "h-1.5 w-1.5 bg-muted" },
  { value: "medium", label: "Medium", dot: "h-2 w-2 bg-muted" },
  { value: "high", label: "High", dot: "h-2 w-2 bg-primary" },
  { value: "urgent", label: "Urgent", dot: "h-2.5 w-2.5 bg-destructive" },
];

const ghostInputClass =
  "w-full border-0 border-b border-border/40 bg-transparent px-0 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:border-b-2 focus:outline-none transition-colors";

export function AddTaskSheet() {
  const { homeId } = useDb();
  const { collection } = useTasks();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState<Priority>("medium");
  const [dueDate, setDueDate] = useState("");

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    const now = new Date();
    collection.insert({
      id: crypto.randomUUID(),
      homeId,
      title: title.trim(),
      description: description.trim() || null,
      status: "todo",
      priority,
      dueDate: dueDate ? new Date(dueDate) : null,
      assignedTo: null,
      completedAt: null,
      createdAt: now,
      updatedAt: now,
    });
    setTitle("");
    setDescription("");
    setPriority("medium");
    setDueDate("");
    setOpen(false);
  }

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="anchor" size="pill-sm">
          <Plus className="h-4 w-4" />
          Add a chore
        </Button>
      </SheetTrigger>

      <SheetContent>
        <SheetHeader>
          <SheetTitle>Add a chore</SheetTitle>
        </SheetHeader>

        <form onSubmit={handleSubmit} className="mt-8 flex flex-col gap-6">
          <div className="flex flex-col gap-2">
            <label
              htmlFor="task-title"
              className="text-xs font-medium text-muted-foreground tracking-[0.02em]"
            >
              What needs doing
            </label>
            <input
              id="task-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Call the plumber"
              className={ghostInputClass}
              required
            />
          </div>

          <div className="flex flex-col gap-2">
            <label
              htmlFor="task-description"
              className="text-xs font-medium text-muted-foreground tracking-[0.02em]"
            >
              Notes
            </label>
            <textarea
              id="task-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Notes, if you want them."
              rows={2}
              className={cn(ghostInputClass, "resize-none")}
            />
          </div>

          <div className="flex flex-col gap-2">
            <span className="text-xs font-medium text-muted-foreground tracking-[0.02em]">
              Priority
            </span>
            <div className="flex flex-wrap gap-2">
              {PRIORITIES.map((p) => {
                const selected = priority === p.value;
                return (
                  <button
                    key={p.value}
                    type="button"
                    onClick={() => setPriority(p.value)}
                    className={cn(
                      "inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-xs transition-colors",
                      selected
                        ? "bg-accent text-primary"
                        : "bg-muted text-foreground hover:bg-muted",
                    )}
                  >
                    <span className={cn("inline-block rounded-full", p.dot)} />
                    {p.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <label
              htmlFor="task-due"
              className="text-xs font-medium text-muted-foreground tracking-[0.02em]"
            >
              Due date
            </label>
            <input
              id="task-due"
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className={ghostInputClass}
            />
          </div>

          <div className="flex gap-3 pt-4">
            <Button
              type="submit"
              variant="anchor"
              size="pill"
              disabled={!title.trim()}
              className="flex-1"
            >
              Add it
            </Button>
            <Button type="button" variant="whisper" size="pill" onClick={() => setOpen(false)}>
              Cancel
            </Button>
          </div>
        </form>
      </SheetContent>
    </Sheet>
  );
}
