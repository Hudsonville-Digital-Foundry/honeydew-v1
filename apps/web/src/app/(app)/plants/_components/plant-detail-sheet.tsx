"use client";

import type { Harvest, Plant, PlantTask, Task } from "@honeydew/core";
import { HARVEST_UNITS } from "@honeydew/core";
import { Badge, Separator, Sheet, SheetContent, SheetHeader, SheetTitle } from "@honeydew/ui";
import { Plus, Trash2, X } from "lucide-react";
import { useState } from "react";
import { useSession } from "@/lib/auth-client";
import { EditableField } from "@/components/editable-field";
import { useDb, useHarvests, usePlantTasks, usePlants, useRooms, useTasks } from "@/lib/db";

type Props = {
  plant: Plant;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

function formatDate(d: Date): string {
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

function isOverdue(task: Task): boolean {
  return task.dueDate !== null && task.dueDate < new Date();
}

function isDueSoon(task: Task): boolean {
  if (!task.dueDate) return false;
  const sevenDays = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  return task.dueDate <= sevenDays && task.dueDate >= new Date();
}

export function PlantDetailSheet({ plant, open, onOpenChange }: Props) {
  const { homeId } = useDb();
  const { data: session } = useSession();
  const { data: rooms } = useRooms();
  const { data: allPlantTaskLinks, collection: plantTasksCollection } = usePlantTasks();
  const { data: allTasks, collection: tasksCollection } = useTasks();
  const { data: allHarvests, collection: harvestsCollection } = useHarvests();
  const { collection: plantsCollection } = usePlants();

  // Care tasks
  const myLinks = allPlantTaskLinks.filter((pt) => pt.plantId === plant.id);
  const linkedTaskIds = new Set(myLinks.map((pt) => pt.taskId));
  const linkedTasks = allTasks
    .filter((t) => linkedTaskIds.has(t.id))
    .sort((a, b) => {
      if (isOverdue(a) && !isOverdue(b)) return -1;
      if (!isOverdue(a) && isOverdue(b)) return 1;
      if (a.dueDate && b.dueDate) return a.dueDate.getTime() - b.dueDate.getTime();
      if (a.dueDate) return -1;
      if (b.dueDate) return 1;
      return 0;
    });

  const attachableTasks = allTasks.filter(
    (t) =>
      !linkedTaskIds.has(t.id) &&
      t.status !== "done" &&
      t.status !== "cancelled",
  );

  // Harvests
  const myHarvests = allHarvests
    .filter((h) => h.plantId === plant.id)
    .sort((a, b) => b.harvestedAt.getTime() - a.harvestedAt.getTime());

  function handleLinkTask(taskId: string) {
    plantTasksCollection.insert({
      id: crypto.randomUUID(),
      plantId: plant.id,
      taskId,
      homeId,
      createdAt: new Date(),
    } satisfies PlantTask);
  }

  function handleUnlinkTask(linkId: string) {
    plantTasksCollection.delete(linkId);
  }

  function handleAddCareTask(title: string, priority: Task["priority"], dueDate: string) {
    if (!title.trim()) return;
    const now = new Date();
    const taskId = crypto.randomUUID();
    tasksCollection.insert({
      id: taskId,
      homeId,
      title: title.trim(),
      description: null,
      status: "todo",
      priority,
      dueDate: dueDate ? new Date(dueDate) : null,
      assignedTo: null,
      completedAt: null,
      createdAt: now,
      updatedAt: now,
    });
    plantTasksCollection.insert({
      id: crypto.randomUUID(),
      plantId: plant.id,
      taskId,
      homeId,
      createdAt: now,
    });
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent>
        <SheetHeader>
          <SheetTitle>
            <EditableField
              value={plant.name}
              onSave={(v) => {
                if (v.trim()) {
                  plantsCollection.update(plant.id, (draft) => {
                    draft.name = v.trim();
                    draft.updatedAt = new Date();
                  });
                }
              }}
              placeholder="Plant name"
              className="text-2xl font-light tracking-[-0.02em] text-aether-text"
            />
          </SheetTitle>
        </SheetHeader>

        <div className="mt-6 space-y-6 overflow-y-auto">
          {/* Info */}
          <div className="space-y-2">
            <div className="flex flex-wrap gap-2">
              <Badge variant="outline" className="capitalize">
                {plant.type.replace(/_/g, " ")}
              </Badge>
              {plant.isEdible && (
                <Badge variant="outline" className="text-aether-mint">
                  Edible
                </Badge>
              )}
            </div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                role="switch"
                aria-checked={plant.isFixture}
                onClick={() =>
                  plantsCollection.update(plant.id, (draft) => {
                    draft.isFixture = !plant.isFixture;
                    draft.updatedAt = new Date();
                  })
                }
                className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors focus-visible:ring-ring focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none ${
                  plant.isFixture ? "bg-aether-mint" : "bg-input"
                }`}
              >
                <span
                  className={`pointer-events-none block h-4 w-4 rounded-full bg-white shadow-lg ring-0 transition-transform ${
                    plant.isFixture ? "translate-x-4" : "translate-x-0"
                  }`}
                />
              </button>
              <span className="text-sm">Permanent fixture</span>
            </div>
            <EditableField
              value={plant.species}
              onSave={(v) =>
                plantsCollection.update(plant.id, (draft) => {
                  draft.species = v.trim() || null;
                  draft.updatedAt = new Date();
                })
              }
              placeholder="Add species…"
              className="text-sm italic"
            />
            <select
              value={plant.roomId ?? ""}
              onChange={(e) =>
                plantsCollection.update(plant.id, (draft) => {
                  draft.roomId = e.target.value || null;
                  draft.updatedAt = new Date();
                })
              }
              className="w-full border-0 border-b border-aether-outline/40 bg-transparent px-0 py-2 text-sm text-aether-text focus:border-aether-mint focus:border-b-2 focus:outline-none transition-colors"
            >
              <option value="">No room</option>
              {rooms
                .sort((a, b) => a.sortOrder - b.sortOrder)
                .map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}{r.floor ? ` (${r.floor})` : ""}
                  </option>
                ))}
            </select>
            <EditableField
              value={plant.zone}
              onSave={(v) =>
                plantsCollection.update(plant.id, (draft) => {
                  draft.zone = v.trim() || null;
                  draft.updatedAt = new Date();
                })
              }
              placeholder="Add zone…"
              className="text-sm"
            />
            <EditableField
              value={plant.plantedAt ? plant.plantedAt.toISOString().slice(0, 10) : null}
              onSave={(v) =>
                plantsCollection.update(plant.id, (draft) => {
                  draft.plantedAt = v ? new Date(v) : null;
                  draft.updatedAt = new Date();
                })
              }
              placeholder="Set planted date"
              type="date"
              className="text-sm"
            />
            <EditableField
              value={plant.notes}
              onSave={(v) =>
                plantsCollection.update(plant.id, (draft) => {
                  draft.notes = v.trim() || null;
                  draft.updatedAt = new Date();
                })
              }
              placeholder="Add notes…"
              type="textarea"
            />
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => {
                plantsCollection.delete(plant.id);
                onOpenChange(false);
              }}
              className="text-muted-foreground hover:text-destructive flex items-center gap-1.5 text-sm transition-colors"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete plant
            </button>
          </div>

          <Separator />

          {/* Care tasks */}
          <div className="space-y-3">
            <h3 className="text-sm font-medium">Care tasks</h3>

            {linkedTasks.length === 0 ? (
              <p className="text-muted-foreground text-sm">No care tasks linked.</p>
            ) : (
              <ul className="space-y-1.5">
                {linkedTasks.map((task) => {
                  const link = myLinks.find((l) => l.taskId === task.id);
                  return (
                    <li key={task.id} className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <span
                          className={`text-sm leading-snug ${
                            task.status === "done" || task.status === "cancelled"
                              ? "text-muted-foreground line-through"
                              : ""
                          }`}
                        >
                          {task.title}
                        </span>
                        {task.dueDate && (
                          <span
                            className={`ml-2 text-xs ${
                              isOverdue(task)
                                ? "font-medium text-destructive"
                                : isDueSoon(task)
                                  ? "font-medium text-aether-overdue"
                                  : "text-aether-text-muted"
                            }`}
                          >
                            {isOverdue(task) ? "Overdue · " : ""}
                            {formatDate(task.dueDate)}
                          </span>
                        )}
                      </div>
                      {link && (
                        <button
                          type="button"
                          onClick={() => handleUnlinkTask(link.id)}
                          className="text-muted-foreground hover:text-destructive shrink-0 transition-colors"
                          aria-label="Unlink task"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}

            <AddCareTaskInline onAdd={handleAddCareTask} />

            <LinkTaskInline tasks={attachableTasks} onLink={handleLinkTask} />
          </div>

          {/* Harvests — only for edible plants */}
          {plant.isEdible && (
            <>
              <Separator />
              <div className="space-y-3">
                <h3 className="text-sm font-medium">Harvests</h3>
                <LogHarvestForm
                  onLog={(quantity, unit, date, notes) => {
                    const userId = session?.user?.id ?? "unknown";
                    harvestsCollection.insert({
                      id: crypto.randomUUID(),
                      plantId: plant.id,
                      harvestedById: userId,
                      harvestedAt: date,
                      quantity,
                      unit,
                      notes,
                    } satisfies Harvest);
                  }}
                />
                {myHarvests.length === 0 ? (
                  <p className="text-muted-foreground text-sm">No harvests logged yet.</p>
                ) : (
                  <ul className="space-y-1.5">
                    {myHarvests.map((h) => (
                      <li key={h.id} className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <span className="text-sm">
                            {h.quantity != null
                              ? `${h.quantity} ${h.unit ?? ""}`.trim()
                              : "Harvest"}
                          </span>
                          <span className="text-muted-foreground ml-2 text-xs">
                            {formatDate(h.harvestedAt)}
                          </span>
                          {h.notes && (
                            <p className="text-muted-foreground mt-0.5 text-xs">{h.notes}</p>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => harvestsCollection.delete(h.id)}
                          className="text-muted-foreground hover:text-destructive shrink-0 transition-colors"
                          aria-label="Delete harvest"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}

// ─── AddCareTaskInline ────────────────────────────────────────────────────────

type AddCareTaskInlineProps = {
  onAdd: (title: string, priority: Task["priority"], dueDate: string) => void;
};

function AddCareTaskInline({ onAdd }: AddCareTaskInlineProps) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [priority, setPriority] = useState<Task["priority"]>("medium");
  const [dueDate, setDueDate] = useState("");

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="text-muted-foreground hover:text-foreground flex items-center gap-1 text-sm transition-colors"
      >
        <Plus className="h-3.5 w-3.5" />
        Add care task
      </button>
    );
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    onAdd(title, priority, dueDate);
    setTitle("");
    setPriority("medium");
    setDueDate("");
    setOpen(false);
  }

  return (
    <form onSubmit={handleSubmit} className="border-border space-y-2 rounded-md border p-3">
      <input
        type="text"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder="Task title"
        autoFocus
        className="border-input bg-background placeholder:text-muted-foreground focus-visible:ring-ring w-full rounded border px-2 py-1.5 text-sm focus-visible:ring-2 focus-visible:outline-none"
      />
      <div className="flex flex-wrap gap-1.5">
        {(["low", "medium", "high", "urgent"] as Task["priority"][]).map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => setPriority(p)}
            className={`border rounded px-2 py-0.5 text-xs capitalize transition-colors ${
              priority === p
                ? "border-foreground bg-foreground text-background"
                : "border-input hover:bg-accent"
            }`}
          >
            {p}
          </button>
        ))}
      </div>
      <input
        type="date"
        value={dueDate}
        onChange={(e) => setDueDate(e.target.value)}
        className="border-input bg-background focus-visible:ring-ring w-full rounded border px-2 py-1.5 text-sm focus-visible:ring-2 focus-visible:outline-none"
      />
      <div className="flex gap-2">
        <button
          type="submit"
          disabled={!title.trim()}
          className="rounded-full bg-aether-forest px-4 py-1.5 text-xs font-medium text-white transition-transform hover:scale-[1.02] disabled:opacity-50"
        >
          Add
        </button>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="text-muted-foreground hover:text-foreground text-sm"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}

// ─── LinkTaskInline ────────────────────────────────────────────────────────────

type LinkTaskInlineProps = {
  tasks: Task[];
  onLink: (taskId: string) => void;
};

function LinkTaskInline({ tasks, onLink }: LinkTaskInlineProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="text-muted-foreground hover:text-foreground flex items-center gap-1 text-sm transition-colors"
      >
        <Plus className="h-3.5 w-3.5" />
        Link existing task
      </button>
    );
  }

  const filtered = tasks
    .filter((t) => t.title.toLowerCase().includes(search.toLowerCase()))
    .slice(0, 8);

  return (
    <div className="border-border space-y-1.5 rounded-md border p-3">
      <input
        type="text"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Search tasks…"
        autoFocus
        className="border-input bg-background placeholder:text-muted-foreground focus-visible:ring-ring w-full rounded border px-2 py-1.5 text-sm focus-visible:ring-2 focus-visible:outline-none"
      />
      {filtered.length === 0 && (
        <p className="text-muted-foreground py-1 text-xs">No tasks found.</p>
      )}
      {filtered.map((t) => (
        <button
          key={t.id}
          type="button"
          onClick={() => {
            onLink(t.id);
            setSearch("");
            setOpen(false);
          }}
          className="hover:bg-accent flex w-full items-start rounded px-2 py-1 text-left text-sm transition-colors"
        >
          {t.title}
        </button>
      ))}
      <button
        type="button"
        onClick={() => setOpen(false)}
        className="text-muted-foreground hover:text-foreground text-xs"
      >
        Cancel
      </button>
    </div>
  );
}

// ─── LogHarvestForm ────────────────────────────────────────────────────────────

type LogHarvestFormProps = {
  onLog: (quantity: number | null, unit: Harvest["unit"], date: Date, notes: string | null) => void;
};

function LogHarvestForm({ onLog }: LogHarvestFormProps) {
  const [quantity, setQuantity] = useState("");
  const [unit, setUnit] = useState<Harvest["unit"]>("count");
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [notes, setNotes] = useState("");

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    onLog(
      quantity ? Number(quantity) : null,
      unit,
      new Date(date),
      notes.trim() || null,
    );
    setQuantity("");
    setUnit("count");
    setDate(new Date().toISOString().slice(0, 10));
    setNotes("");
  }

  return (
    <form onSubmit={handleSubmit} className="border-border space-y-2 rounded-md border p-3">
      <div className="flex gap-2">
        <input
          type="number"
          value={quantity}
          onChange={(e) => setQuantity(e.target.value)}
          placeholder="Qty"
          min="0"
          step="any"
          className="border-input bg-background placeholder:text-muted-foreground focus-visible:ring-ring w-24 rounded border px-2 py-1.5 text-sm focus-visible:ring-2 focus-visible:outline-none"
        />
        <select
          value={unit ?? "count"}
          onChange={(e) => setUnit(e.target.value as Harvest["unit"])}
          className="border-input bg-background focus-visible:ring-ring flex-1 rounded border px-2 py-1.5 text-sm focus-visible:ring-2 focus-visible:outline-none"
        >
          {HARVEST_UNITS.map((u) => (
            <option key={u} value={u}>
              {u}
            </option>
          ))}
        </select>
        <input
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          className="border-input bg-background focus-visible:ring-ring rounded border px-2 py-1.5 text-sm focus-visible:ring-2 focus-visible:outline-none"
        />
      </div>
      <input
        type="text"
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
        placeholder="Notes (optional)"
        className="border-input bg-background placeholder:text-muted-foreground focus-visible:ring-ring w-full rounded border px-2 py-1.5 text-sm focus-visible:ring-2 focus-visible:outline-none"
      />
      <button
        type="submit"
        className="rounded-full bg-aether-forest px-4 py-1.5 text-xs font-medium text-white transition-transform hover:scale-[1.02]"
      >
        Log harvest
      </button>
    </form>
  );
}
