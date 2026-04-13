"use client";

import { Plus, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";

type Item = { id: string; label: string };

type Props = {
  items: Item[];
  onSelect: (id: string) => void;
  placeholder?: string;
  disabled?: boolean;
  triggerLabel?: string;
};

export function AttachCombobox({
  items,
  onSelect,
  placeholder = "Search…",
  disabled = false,
  triggerLabel = "Attach",
}: Props) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  const filtered = items.filter((item) => item.label.toLowerCase().includes(search.toLowerCase()));

  function handleSelect(id: string) {
    onSelect(id);
    setOpen(false);
    setSearch("");
  }

  function handleClose() {
    setOpen(false);
    setSearch("");
  }

  if (!open || disabled) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        disabled={disabled}
        className="text-muted-foreground hover:text-foreground flex items-center gap-1 text-sm transition-colors disabled:opacity-50"
      >
        <Plus className="h-3.5 w-3.5" />
        {triggerLabel}
      </button>
    );
  }

  return (
    <div className="space-y-1">
      <div className="flex items-center gap-1">
        <input
          ref={inputRef}
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={placeholder}
          className="border-input bg-background ring-offset-background placeholder:text-muted-foreground focus-visible:ring-ring flex-1 rounded-md border px-2 py-1 text-sm focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none"
        />
        <button
          type="button"
          onClick={handleClose}
          className="text-muted-foreground hover:text-foreground flex h-7 w-7 items-center justify-center rounded transition-colors"
          aria-label="Cancel"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {filtered.length > 0 && (
        <div className="border-border bg-background max-h-48 overflow-y-auto rounded-md border">
          {filtered.slice(0, 10).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelect(item.id)}
              className="hover:bg-accent w-full px-3 py-1.5 text-left text-sm transition-colors"
            >
              {item.label}
            </button>
          ))}
        </div>
      )}

      {filtered.length === 0 && (
        <p className="text-muted-foreground px-1 py-1 text-xs">
          {search ? `No results for "${search}"` : "No items available"}
        </p>
      )}
    </div>
  );
}
