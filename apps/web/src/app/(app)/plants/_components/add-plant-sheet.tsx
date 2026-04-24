"use client";

import { PLANT_SPECIES, PLANT_TYPES } from "@honeydew/core";
import { Button, Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@honeydew/ui";
import { Check, ChevronDown, Plus, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useDb, usePlants, useRooms } from "@/lib/db";

// ─── FreeformCombobox ────────────────────────────────────────────────────────
// Text input with suggestion dropdown. If the typed value is not in suggestions,
// shows a "Add X as a new [label]?" confirm option.

type FreeformComboboxProps = {
  id: string;
  value: string;
  onChange: (v: string) => void;
  suggestions: string[];
  placeholder?: string;
  confirmLabel?: string; // e.g. "type"
  required?: boolean;
};

function FreeformCombobox({
  id,
  value,
  onChange,
  suggestions,
  placeholder,
  confirmLabel = "option",
  required,
}: FreeformComboboxProps) {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState(value);
  const inputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // Keep input in sync when value changes externally
  useEffect(() => {
    setInput(value);
  }, [value]);

  // Close on outside click
  useEffect(() => {
    function handle(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handle);
    return () => document.removeEventListener("mousedown", handle);
  }, []);

  const normalizedInput = input.trim().toLowerCase();
  const filtered = suggestions.filter((s) => s.toLowerCase().includes(normalizedInput)).slice(0, 8);
  const exactMatch = suggestions.some((s) => s.toLowerCase() === normalizedInput);
  const showAddNew = normalizedInput.length > 0 && !exactMatch;

  function handleSelect(s: string) {
    setInput(s);
    onChange(s);
    setOpen(false);
  }

  function handleAddNew() {
    const trimmed = input.trim();
    onChange(trimmed);
    setOpen(false);
  }

  return (
    <div ref={containerRef} className="relative">
      <div className="relative">
        <input
          ref={inputRef}
          id={id}
          type="text"
          value={input}
          required={required}
          placeholder={placeholder}
          onChange={(e) => {
            setInput(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          className="border-input bg-background ring-offset-background placeholder:text-muted-foreground focus-visible:ring-ring w-full rounded-md border px-3 py-2 pr-8 text-sm focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none"
        />
        <ChevronDown className="text-muted-foreground pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2" />
      </div>

      {open && (filtered.length > 0 || showAddNew) && (
        <div className="border-border bg-background absolute z-50 mt-1 w-full overflow-hidden rounded-md border shadow-md">
          {filtered.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => handleSelect(s)}
              className="hover:bg-accent flex w-full items-center gap-2 px-3 py-1.5 text-left text-sm transition-colors"
            >
              {value === s && <Check className="h-3.5 w-3.5 shrink-0" />}
              {value !== s && <span className="w-3.5" />}
              <span className="capitalize">{s.replace(/_/g, " ")}</span>
            </button>
          ))}
          {showAddNew && (
            <button
              type="button"
              onClick={handleAddNew}
              className="hover:bg-accent border-border flex w-full items-center gap-2 border-t px-3 py-1.5 text-left text-sm transition-colors"
            >
              <Plus className="h-3.5 w-3.5 shrink-0 text-primary" />
              <span>
                Add <strong>"{input.trim()}"</strong> as a new {confirmLabel}
              </span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}

// ─── SpeciesCombobox ─────────────────────────────────────────────────────────
// Fuzzy search over PLANT_SPECIES by commonName or scientificName.
// Stores the scientificName as the value. Allows free-form entry.

type SpeciesComboboxProps = {
  id: string;
  value: string;
  onChange: (v: string) => void;
};

function SpeciesCombobox({ id, value, onChange }: SpeciesComboboxProps) {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState(value);
  const inputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setInput(value);
  }, [value]);

  useEffect(() => {
    function handle(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handle);
    return () => document.removeEventListener("mousedown", handle);
  }, []);

  const q = input.trim().toLowerCase();
  const results =
    q.length < 2
      ? []
      : PLANT_SPECIES.filter(
          (s) =>
            s.commonName.toLowerCase().includes(q) ||
            s.scientificName.toLowerCase().includes(q) ||
            (s.alternateNames ?? []).some((n) => n.toLowerCase().includes(q)),
        ).slice(0, 8);

  function handleSelect(scientificName: string) {
    setInput(scientificName);
    onChange(scientificName);
    setOpen(false);
  }

  function handleClear() {
    setInput("");
    onChange("");
    inputRef.current?.focus();
  }

  return (
    <div ref={containerRef} className="relative">
      <div className="relative">
        <input
          ref={inputRef}
          id={id}
          type="text"
          value={input}
          placeholder="e.g. Monstera deliciosa"
          onChange={(e) => {
            setInput(e.target.value);
            onChange(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          className="border-input bg-background ring-offset-background placeholder:text-muted-foreground focus-visible:ring-ring w-full rounded-md border px-3 py-2 pr-8 text-sm focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none"
        />
        {input && (
          <button
            type="button"
            onClick={handleClear}
            className="text-muted-foreground hover:text-foreground absolute right-2.5 top-1/2 -translate-y-1/2"
            aria-label="Clear species"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {open && results.length > 0 && (
        <div className="border-border bg-background absolute z-50 mt-1 w-full overflow-hidden rounded-md border shadow-md">
          {results.map((s) => (
            <button
              key={s.scientificName}
              type="button"
              onClick={() => handleSelect(s.scientificName)}
              className="hover:bg-accent flex w-full flex-col px-3 py-1.5 text-left text-sm transition-colors"
            >
              <span className="font-medium">{s.commonName}</span>
              <span className="text-muted-foreground text-xs italic">{s.scientificName}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── AddPlantSheet ────────────────────────────────────────────────────────────

const DEFAULT_TYPE_SUGGESTIONS = PLANT_TYPES.map((t) => t.replace(/_/g, " "));
const TYPE_STORAGE_KEY = "honeydew:plant-types";

function getCustomTypes(): string[] {
  try {
    return JSON.parse(localStorage.getItem(TYPE_STORAGE_KEY) ?? "[]");
  } catch {
    return [];
  }
}

function saveCustomType(t: string) {
  const existing = getCustomTypes();
  if (!existing.includes(t)) {
    localStorage.setItem(TYPE_STORAGE_KEY, JSON.stringify([...existing, t]));
  }
}

export function AddPlantSheet() {
  const { homeId } = useDb();
  const { collection } = usePlants();
  const { data: rooms } = useRooms();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [species, setSpecies] = useState("");
  const [type, setType] = useState("");
  const [roomId, setRoomId] = useState<string | null>(null);
  const [zone, setZone] = useState("");
  const [isEdible, setIsEdible] = useState(false);
  const [isFixture, setIsFixture] = useState(false);
  const [plantedDate, setPlantedDate] = useState("");
  const [notes, setNotes] = useState("");
  const [customTypes, setCustomTypes] = useState<string[]>([]);

  useEffect(() => {
    if (open) setCustomTypes(getCustomTypes());
  }, [open]);

  const typeSuggestions = [...DEFAULT_TYPE_SUGGESTIONS, ...customTypes];

  function handleTypeChange(v: string) {
    setType(v);
    // If it's not a default and not already saved, save it
    if (v && !DEFAULT_TYPE_SUGGESTIONS.includes(v) && !customTypes.includes(v)) {
      saveCustomType(v);
      setCustomTypes((prev) => [...prev, v]);
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !type.trim()) return;
    const now = new Date();
    collection.insert({
      id: crypto.randomUUID(),
      homeId,
      name: name.trim(),
      species: species.trim() || null,
      type: type.trim(),
      location: null,
      roomId,
      zone: zone.trim() || null,
      isEdible,
      isFixture,
      notes: notes.trim() || null,
      plantedAt: plantedDate ? new Date(plantedDate) : null,
      createdAt: now,
      updatedAt: now,
    });
    setName("");
    setSpecies("");
    setType("");
    setRoomId(null);
    setZone("");
    setIsEdible(false);
    setIsFixture(false);
    setPlantedDate("");
    setNotes("");
    setOpen(false);
  }

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="anchor" size="pill-sm">
          <Plus className="h-4 w-4" />
          Add a plant
        </Button>
      </SheetTrigger>

      <SheetContent>
        <SheetHeader>
          <SheetTitle>Add a plant</SheetTitle>
        </SheetHeader>

        <form onSubmit={handleSubmit} className="mt-6 flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="plant-name" className="text-sm font-medium">
              Name <span className="text-destructive">*</span>
            </label>
            <input
              id="plant-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Big Leaf Bob"
              required
              className="border-input bg-background ring-offset-background placeholder:text-muted-foreground focus-visible:ring-ring w-full rounded-md border px-3 py-2 text-sm focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="plant-species" className="text-sm font-medium">
              Species
            </label>
            <SpeciesCombobox id="plant-species" value={species} onChange={setSpecies} />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="plant-type" className="text-sm font-medium">
              Type <span className="text-destructive">*</span>
            </label>
            <FreeformCombobox
              id="plant-type"
              value={type}
              onChange={handleTypeChange}
              suggestions={typeSuggestions}
              placeholder="e.g. Houseplant"
              confirmLabel="type"
              required
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="plant-room" className="text-sm font-medium">
              Room
            </label>
            <select
              id="plant-room"
              value={roomId ?? ""}
              onChange={(e) => setRoomId(e.target.value || null)}
              className="w-full border-0 border-b border-border/40 bg-transparent px-0 py-2 text-sm text-foreground focus:border-primary focus:border-b-2 focus:outline-none transition-colors"
            >
              <option value="">No room (optional)</option>
              {rooms
                .sort((a, b) => a.sortOrder - b.sortOrder)
                .map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                    {r.floor ? ` (${r.floor})` : ""}
                  </option>
                ))}
            </select>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="plant-zone" className="text-sm font-medium">
              Hardiness zone
            </label>
            <input
              id="plant-zone"
              type="text"
              value={zone}
              onChange={(e) => setZone(e.target.value)}
              placeholder="e.g. Zone 7b"
              className="border-input bg-background ring-offset-background placeholder:text-muted-foreground focus-visible:ring-ring w-full rounded-md border px-3 py-2 text-sm focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none"
            />
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              role="switch"
              aria-checked={isEdible}
              onClick={() => setIsEdible((v) => !v)}
              className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors focus-visible:ring-ring focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none ${
                isEdible ? "bg-primary" : "bg-input"
              }`}
            >
              <span
                className={`pointer-events-none block h-4 w-4 rounded-full bg-white shadow-lg ring-0 transition-transform ${
                  isEdible ? "translate-x-4" : "translate-x-0"
                }`}
              />
            </button>
            <label className="text-sm font-medium">Edible plant</label>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              role="switch"
              aria-checked={isFixture}
              onClick={() => setIsFixture((v) => !v)}
              className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors focus-visible:ring-ring focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none ${
                isFixture ? "bg-primary" : "bg-input"
              }`}
            >
              <span
                className={`pointer-events-none block h-4 w-4 rounded-full bg-white shadow-lg ring-0 transition-transform ${
                  isFixture ? "translate-x-4" : "translate-x-0"
                }`}
              />
            </button>
            <label className="text-sm font-medium">Permanent fixture</label>
          </div>
          <p className="text-muted-foreground text-xs ml-12">
            Built-in planters, raised beds, mature trees — things that stay with the home.
          </p>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="plant-planted" className="text-sm font-medium">
              Date planted
            </label>
            <input
              id="plant-planted"
              type="date"
              value={plantedDate}
              onChange={(e) => setPlantedDate(e.target.value)}
              className="border-input bg-background ring-offset-background focus-visible:ring-ring w-full rounded-md border px-3 py-2 text-sm focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="plant-notes" className="text-sm font-medium">
              Notes
            </label>
            <textarea
              id="plant-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Optional notes"
              rows={2}
              className="border-input bg-background ring-offset-background placeholder:text-muted-foreground focus-visible:ring-ring w-full rounded-md border px-3 py-2 text-sm focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none"
            />
          </div>

          <div className="flex gap-3 pt-2">
            <Button
              type="submit"
              variant="anchor"
              size="pill"
              disabled={!name.trim() || !type.trim()}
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
