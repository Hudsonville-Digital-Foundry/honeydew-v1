"use client";

import { useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { CalendarIcon, XIcon } from "lucide-react";
import {
  updateTask,
  deleteTask,
  createTag,
  addTagToTask,
  removeTagFromTask,
} from "@/features/tasks/actions";
import {
  linkContractorToTask,
  unlinkContractorFromTask,
} from "@/features/contractors/actions";
import type { TaskWithTags } from "@/features/tasks/queries";
import { toast } from "sonner";

const STATUS_LABELS: Record<string, string> = {
  todo: "To Do",
  in_progress: "In Progress",
  waiting: "Waiting",
  done: "Done",
};

const PRIORITY_LABELS: Record<string, string> = {
  none: "None",
  low: "Low",
  medium: "Medium",
  high: "High",
};

export function TaskDetailSheet({
  task,
  tags: allTags,
  members,
  contractors = [],
  linkedContractors = [],
}: {
  task: TaskWithTags;
  tags: { id: string; name: string; color: string }[];
  members: { userId: string; role: string; userName: string }[];
  contractors?: { id: string; name: string; company: string | null; specialty: string | null }[];
  linkedContractors?: { id: string; name: string }[];
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [, startTransition] = useTransition();
  const [title, setTitle] = useState(task.title);
  const [description, setDescription] = useState(task.description ?? "");
  const [tagSearch, setTagSearch] = useState("");
  const [contractorSearch, setContractorSearch] = useState("");

  function close() {
    const params = new URLSearchParams(searchParams.toString());
    params.delete("id");
    router.push(`/tasks?${params.toString()}`, { scroll: false });
  }

  function handleFieldUpdate(fields: Parameters<typeof updateTask>[1]) {
    startTransition(async () => {
      try {
        await updateTask(task.id, fields);
        toast.success("Saved");
      } catch {
        toast.error("Failed to save");
      }
    });
  }

  function handleDelete() {
    startTransition(async () => {
      await deleteTask(task.id);
      close();
    });
  }

  function handleAddTag(tagName: string) {
    setTagSearch("");
    startTransition(async () => {
      const tag = await createTag(tagName);
      await addTagToTask(task.id, tag.id);
    });
  }

  function handleRemoveTag(tagId: string) {
    startTransition(async () => {
      await removeTagFromTask(task.id, tagId);
    });
  }

  const filteredTags = allTags.filter(
    (t) =>
      !task.tags.some((tt) => tt.id === t.id) &&
      t.name.toLowerCase().includes(tagSearch.toLowerCase()),
  );
  const showCreateOption =
    tagSearch.trim() &&
    !allTags.some(
      (t) => t.name.toLowerCase() === tagSearch.trim().toLowerCase(),
    );

  return (
    <Sheet open onOpenChange={(open) => !open && close()}>
      <SheetContent className="overflow-y-auto">
        <SheetHeader>
          <SheetTitle className="sr-only">Task details</SheetTitle>
        </SheetHeader>

        <div className="flex flex-col overflow-y-auto gap-6 px-4">
          {/* Title */}
          <Input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onBlur={() => {
              if (title.trim() && title !== task.title) {
                handleFieldUpdate({ title });
              }
            }}
            className="text-lg font-semibold border-none shadow-none px-0 focus-visible:ring-0"
          />

          {/* Status */}
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-muted-foreground">
              Status
            </span>
            <Select
              value={task.status}
              onValueChange={(v) =>
                handleFieldUpdate({
                  status: v as "todo" | "in_progress" | "waiting" | "done",
                })
              }
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(STATUS_LABELS).map(([value, label]) => (
                  <SelectItem key={value} value={value}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Priority */}
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-muted-foreground">
              Priority
            </span>
            <Select
              value={task.priority}
              onValueChange={(v) =>
                handleFieldUpdate({
                  priority: v as "none" | "low" | "medium" | "high",
                })
              }
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(PRIORITY_LABELS).map(([value, label]) => (
                  <SelectItem key={value} value={value}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Assignee */}
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-muted-foreground">
              Assignee
            </span>
            <Select
              value={task.assigneeId ?? "unassigned"}
              onValueChange={(v) =>
                handleFieldUpdate({
                  assigneeId: v === "unassigned" ? null : v,
                })
              }
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="unassigned">Unassigned</SelectItem>
                {members.map((m) => (
                  <SelectItem key={m.userId} value={m.userId}>
                    {m.userName}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Due date */}
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-muted-foreground">
              Due date
            </span>
            <div className="flex items-center gap-2">
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    size="sm"
                    className="justify-start gap-2"
                  >
                    <CalendarIcon className="size-3.5" />
                    {task.dueDate
                      ? new Intl.DateTimeFormat("en-US", {
                          month: "short",
                          day: "numeric",
                          year: "numeric",
                        }).format(new Date(task.dueDate))
                      : "Set due date"}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar
                    mode="single"
                    selected={task.dueDate ? new Date(task.dueDate) : undefined}
                    onSelect={(date) =>
                      handleFieldUpdate({ dueDate: date ?? null })
                    }
                  />
                </PopoverContent>
              </Popover>
              {task.dueDate && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => handleFieldUpdate({ dueDate: null })}
                >
                  <XIcon className="size-3.5" />
                </Button>
              )}
            </div>
          </div>

          {/* Tags */}
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-muted-foreground">
              Tags
            </span>
            <div className="flex flex-wrap gap-1.5">
              {task.tags.map((tag) => (
                <Badge
                  key={tag.id}
                  variant="outline"
                  style={{ borderColor: tag.color, color: tag.color }}
                  className="gap-1 cursor-default"
                >
                  {tag.name}
                  <button
                    type="button"
                    aria-label={`Remove tag ${tag.name}`}
                    onClick={() => handleRemoveTag(tag.id)}
                    className="hover:opacity-70"
                  >
                    <XIcon className="size-2.5" />
                  </button>
                </Badge>
              ))}
            </div>
            <div className="relative">
              <Input
                type="text"
                placeholder="Add tag..."
                value={tagSearch}
                onChange={(e) => setTagSearch(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && tagSearch.trim()) {
                    e.preventDefault();
                    handleAddTag(tagSearch.trim());
                  }
                }}
              />
              {tagSearch && (filteredTags.length > 0 || showCreateOption) && (
                <div className="absolute top-full left-0 right-0 z-10 mt-1 rounded-md border bg-popover p-1 shadow-md">
                  {filteredTags.map((tag) => (
                    <button
                      key={tag.id}
                      type="button"
                      className="flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-sm hover:bg-accent"
                      onClick={() => {
                        setTagSearch("");
                        startTransition(async () => {
                          await addTagToTask(task.id, tag.id);
                        });
                      }}
                    >
                      <span
                        className="size-2 rounded-full"
                        style={{ backgroundColor: tag.color }}
                      />
                      {tag.name}
                    </button>
                  ))}
                  {showCreateOption && (
                    <button
                      type="button"
                      className="flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-sm hover:bg-accent text-muted-foreground"
                      onClick={() => handleAddTag(tagSearch.trim())}
                    >
                      Create &ldquo;{tagSearch.trim()}&rdquo;
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Description */}
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-muted-foreground">
              Description
            </span>
            <Textarea
              placeholder="Add a description..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              onBlur={() => {
                if (description !== (task.description ?? "")) {
                  handleFieldUpdate({
                    description: description || null,
                  });
                }
              }}
              rows={4}
            />
          </div>

          {/* Stubbed sections */}
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-muted-foreground">
              Documents
            </span>
            <p className="text-sm text-muted-foreground">
              No documents linked. Coming soon.
            </p>
          </div>

          {/* Contractors */}
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-muted-foreground">
              Contractors
            </span>
            <div className="flex flex-wrap gap-1.5">
              {linkedContractors.map((c) => (
                <Badge key={c.id} variant="outline" className="gap-1 cursor-default">
                  {c.name}
                  <button
                    type="button"
                    aria-label={`Remove contractor ${c.name}`}
                    onClick={() => {
                      startTransition(async () => {
                        await unlinkContractorFromTask(c.id, task.id);
                      });
                    }}
                    className="hover:opacity-70"
                  >
                    <XIcon className="size-2.5" />
                  </button>
                </Badge>
              ))}
            </div>
            <div className="relative">
              <Input
                type="text"
                placeholder="Link contractor..."
                value={contractorSearch}
                onChange={(e) => setContractorSearch(e.target.value)}
              />
              {contractorSearch && (() => {
                const filtered = contractors.filter(
                  (c) =>
                    !linkedContractors.some((lc) => lc.id === c.id) &&
                    (c.name.toLowerCase().includes(contractorSearch.toLowerCase()) ||
                      c.company?.toLowerCase().includes(contractorSearch.toLowerCase()) ||
                      c.specialty?.toLowerCase().includes(contractorSearch.toLowerCase()))
                );
                return filtered.length > 0 ? (
                  <div className="absolute top-full left-0 right-0 z-10 mt-1 rounded-md border bg-popover p-1 shadow-md">
                    {filtered.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        className="flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-sm hover:bg-accent"
                        onClick={() => {
                          setContractorSearch("");
                          startTransition(async () => {
                            await linkContractorToTask(c.id, task.id);
                          });
                        }}
                      >
                        <span>{c.name}</span>
                        {c.specialty && (
                          <span className="text-muted-foreground text-xs">
                            {c.specialty}
                          </span>
                        )}
                      </button>
                    ))}
                  </div>
                ) : null;
              })()}
            </div>
          </div>

          {/* Footer */}
          <div className="flex items-center justify-between border-t pt-4 mt-2">
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="destructive" size="sm">
                  Delete task
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Delete this task?</AlertDialogTitle>
                  <AlertDialogDescription>
                    This can&apos;t be undone.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction variant="destructive" onClick={handleDelete}>
                    Delete
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>

            <span className="text-xs text-muted-foreground">
              Created{" "}
              {new Intl.DateTimeFormat("en-US", {
                month: "short",
                day: "numeric",
              }).format(new Date(task.createdAt))}
            </span>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
