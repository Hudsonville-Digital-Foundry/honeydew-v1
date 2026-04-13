"use client";

import { useEffect, useRef, useState } from "react";

type Props = {
  value: string | null;
  onSave: (value: string) => void; // sync — collection mutations are synchronous + optimistic
  placeholder?: string;
  type?: "text" | "textarea" | "date";
  className?: string;
};

export function EditableField({
  value,
  onSave,
  placeholder = "Click to edit",
  type = "text",
  className,
}: Props) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value ?? "");
  const inputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Sync draft when value changes externally (e.g. collection update arrives)
  useEffect(() => {
    if (!editing) setDraft(value ?? "");
  }, [value, editing]);

  // Auto-focus on enter edit mode
  useEffect(() => {
    if (editing) {
      if (type === "textarea") {
        textareaRef.current?.focus();
      } else {
        inputRef.current?.focus();
      }
    }
  }, [editing, type]);

  function handleSave() {
    onSave(draft);
    setEditing(false);
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Enter" && type !== "textarea") {
      e.preventDefault();
      handleSave();
    }
    if (e.key === "Escape") {
      setDraft(value ?? "");
      setEditing(false);
    }
  }

  const baseInputClass =
    "w-full rounded border border-input bg-background px-2 py-1 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

  if (editing) {
    if (type === "textarea") {
      return (
        <textarea
          ref={textareaRef}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={handleSave}
          onKeyDown={handleKeyDown}
          rows={3}
          className={`${baseInputClass} resize-none ${className ?? ""}`}
        />
      );
    }
    return (
      <input
        ref={inputRef}
        type={type}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={handleSave}
        onKeyDown={handleKeyDown}
        className={`${baseInputClass} ${className ?? ""}`}
      />
    );
  }

  return (
    <button
      type="button"
      onClick={() => setEditing(true)}
      className={`w-full rounded px-2 py-1 text-left text-sm transition-colors hover:bg-muted/50 ${
        value ? "" : "text-muted-foreground"
      } ${className ?? ""}`}
    >
      {value || placeholder}
    </button>
  );
}
