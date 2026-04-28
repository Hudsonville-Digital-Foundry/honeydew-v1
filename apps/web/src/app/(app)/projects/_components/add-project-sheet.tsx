"use client";

import {
  Button,
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@honeydew/ui";
import { useState } from "react";
import { MSym } from "@/components/msym";
import { useCreateProject } from "@/lib/hooks";
import { useDb } from "@/lib/providers/home-provider";

const ghostInputClass =
  "w-full border-0 border-b-2 border-border/40 bg-transparent px-0 py-2 text-base sm:text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none transition-colors";

export function AddProjectSheet({
  open,
  onOpenChange,
  hideTrigger,
}: {
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  hideTrigger?: boolean;
} = {}) {
  const { homeId } = useDb();
  const [internalOpen, setInternalOpen] = useState(false);
  const isControlled = open !== undefined;
  const isOpen = isControlled ? open : internalOpen;
  const setOpen = isControlled ? onOpenChange : setInternalOpen;

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [phasesText, setPhasesText] = useState("");

  const create = useCreateProject(homeId);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const initialPhases = phasesText
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean);
    await create.mutateAsync({
      name: name.trim(),
      description: description.trim() || null,
      type: "renovation",
      initialPhases: initialPhases.length > 0 ? initialPhases : undefined,
    });
    setName("");
    setDescription("");
    setPhasesText("");
    setOpen?.(false);
  }

  return (
    <Sheet open={isOpen} onOpenChange={setOpen}>
      {!hideTrigger && (
        <SheetTrigger asChild>
          <Button variant="anchor" size="pill-sm">
            <MSym name="add" size={16} />
            New project
          </Button>
        </SheetTrigger>
      )}
      <SheetContent>
        <SheetHeader>
          <SheetTitle>New project</SheetTitle>
          <SheetDescription>
            Renovations and other multi-step work. For a one-off fix, log a repair instead.
          </SheetDescription>
        </SheetHeader>
        <form onSubmit={onSubmit} className="mt-6 flex flex-col gap-6">
          <div className="flex flex-col gap-2">
            <label
              htmlFor="name"
              className="text-xs font-medium text-muted-foreground tracking-[0.02em]"
            >
              Name
            </label>
            <input
              id="name"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className={ghostInputClass}
            />
          </div>
          <div className="flex flex-col gap-2">
            <label
              htmlFor="description"
              className="text-xs font-medium text-muted-foreground tracking-[0.02em]"
            >
              Description (optional)
            </label>
            <input
              id="description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className={ghostInputClass}
            />
          </div>
          <div className="flex flex-col gap-2">
            <label
              htmlFor="phases"
              className="text-xs font-medium text-muted-foreground tracking-[0.02em]"
            >
              Initial phases (one per line, optional)
            </label>
            <textarea
              id="phases"
              rows={5}
              value={phasesText}
              onChange={(e) => setPhasesText(e.target.value)}
              className={`${ghostInputClass} resize-none`}
              placeholder={"Design\nDemo\nCabinets\nCounters"}
            />
          </div>
          <SheetFooter className="mt-2">
            <Button type="button" variant="whisper" size="pill" onClick={() => setOpen?.(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="anchor" size="pill" disabled={create.isPending}>
              {create.isPending ? "Creating…" : "Create project"}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}
