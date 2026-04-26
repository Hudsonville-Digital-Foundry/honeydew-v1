"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { MSym } from "@/components/msym";
import { pushRecent, useSearch, type SearchableType } from "@/lib/search";
import { SearchResultRow } from "./search-result-row";

export function ScopedSearch({
  type,
  placeholder,
  className,
}: {
  type: SearchableType;
  placeholder?: string;
  className?: string;
}) {
  const router = useRouter();
  const { search } = useSearch();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);

  const results = query ? search(query, { type, limit: 8 }) : [];

  return (
    <div className={`relative ${className ?? ""}`}>
      <div className="flex items-center gap-2 rounded-md border border-border/40 bg-card px-3 py-1.5">
        <MSym name="search" size={16} className="text-muted-foreground" />
        <input
          type="text"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          placeholder={placeholder ?? "Search…"}
          className="w-full bg-transparent text-base sm:text-sm text-foreground outline-none placeholder:text-muted-foreground/70"
        />
      </div>
      {open && results.length > 0 && (
        <div className="absolute left-0 right-0 top-full z-30 mt-2 max-h-80 overflow-y-auto rounded-md border border-border/40 bg-card shadow-md">
          {results.map((hit) => (
            <button
              key={hit.id}
              type="button"
              className="block w-full text-left px-3 py-2 hover:bg-accent"
              onMouseDown={(e) => {
                e.preventDefault();
                pushRecent({ type: hit.type, entityId: hit.entityId });
                router.push(hit.href);
                setOpen(false);
                setQuery("");
              }}
            >
              <SearchResultRow icon={hit.icon} title={hit.title} subtitle={hit.subtitle} />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
