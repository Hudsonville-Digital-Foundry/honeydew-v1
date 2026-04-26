import type { SearchableType } from "./types";

const STORAGE_KEY = "honeydew:search-recents-v1";
const MAX_RECENTS = 5;

export type Recent = { type: SearchableType; entityId: string };

function read(): Recent[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter(isRecent) : [];
  } catch {
    return [];
  }
}

function write(recents: Recent[]) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(recents.slice(0, MAX_RECENTS)));
  } catch {}
}

function isRecent(value: unknown): value is Recent {
  return (
    typeof value === "object" &&
    value !== null &&
    typeof (value as Recent).type === "string" &&
    typeof (value as Recent).entityId === "string"
  );
}

export function getRecents(): Recent[] {
  return read();
}

export function pushRecent(recent: Recent): void {
  const current = read().filter(
    (r) => !(r.type === recent.type && r.entityId === recent.entityId),
  );
  write([recent, ...current]);
}

export function clearRecents(): void {
  write([]);
}
