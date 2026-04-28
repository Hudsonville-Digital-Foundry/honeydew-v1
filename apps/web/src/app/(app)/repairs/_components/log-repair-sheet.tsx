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
import { useRouter } from "next/navigation";
import { useState } from "react";
import { MSym } from "@/components/msym";
import { useCreateProject } from "@/lib/hooks";
import { useDb } from "@/lib/providers/home-provider";

const ghostInputClass =
  "w-full border-0 border-b-2 border-border/40 bg-transparent px-0 py-2 text-base sm:text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none transition-colors";

export function LogRepairSheet() {
  const router = useRouter();
  const { homeId } = useDb();
  const create = useCreateProject(homeId);

  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [markFixed, setMarkFixed] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    const result = await create.mutateAsync({
      name: trimmed,
      description: description.trim() || null,
      type: "repair",
      status: markFixed ? "done" : "reported",
    });
    setName("");
    setDescription("");
    setMarkFixed(false);
    setOpen(false);
    router.push(`/projects/${result.id}`);
  }

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="anchor" size="pill-sm">
          <MSym name="add" size={16} />
          Log a repair
        </Button>
      </SheetTrigger>
      <SheetContent>
        <SheetHeader>
          <SheetTitle>Log a repair</SheetTitle>
          <SheetDescription>
            Capture an incident — leaky faucet, broken appliance, anything that needs attention.
            You can add quotes, contractors, and photos on the detail page.
          </SheetDescription>
        </SheetHeader>
        <form onSubmit={onSubmit} className="mt-6 flex flex-col gap-6">
          <div className="flex flex-col gap-2">
            <label
              htmlFor="repair-name"
              className="text-xs font-medium text-muted-foreground tracking-[0.02em]"
            >
              What broke?
            </label>
            <input
              id="repair-name"
              required
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Dishwasher leak"
              className={ghostInputClass}
            />
          </div>
          <div className="flex flex-col gap-2">
            <label
              htmlFor="repair-description"
              className="text-xs font-medium text-muted-foreground tracking-[0.02em]"
            >
              What happened? (optional)
            </label>
            <textarea
              id="repair-description"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Water under the dishwasher Sunday morning."
              className={`${ghostInputClass} resize-none`}
            />
          </div>
          <label className="flex items-center gap-2 text-sm text-foreground">
            <input
              type="checkbox"
              checked={markFixed}
              onChange={(e) => setMarkFixed(e.target.checked)}
              className="h-4 w-4 accent-primary"
            />
            Already fixed
          </label>
          <SheetFooter className="mt-2">
            <Button type="button" variant="whisper" size="pill" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="anchor" size="pill" disabled={create.isPending}>
              {create.isPending ? "Logging…" : "Log repair"}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}
