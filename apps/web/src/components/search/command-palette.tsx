"use client";

import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@honeydew/ui";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { useSheetTrigger } from "@/app/(app)/_components/sheet-trigger-provider";
import {
  SEARCHABLE_TYPES,
  TYPE_LABEL,
  getRecents,
  pushRecent,
  useSearch,
  type SearchResult,
  type SearchableType,
} from "@/lib/search";
import { ACTION_COMMANDS } from "@/lib/search/actions";
import { SearchResultRow } from "./search-result-row";

export function CommandPalette({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const router = useRouter();
  const { openSheet } = useSheetTrigger();
  const { search, isReady, indexedTypes } = useSearch();
  const [query, setQuery] = useState("");

  useEffect(() => {
    if (!open) setQuery("");
  }, [open]);

  const results = useMemo(
    () => search(query, { limit: 50 }),
    // re-run when index updates (indexedTypes is a Set whose identity changes on update)
    [search, query, indexedTypes],
  );

  const grouped = useMemo(() => groupByType(results), [results]);

  const recents = !query ? getRecents() : [];

  const close = () => onOpenChange(false);

  const navigate = (href: string, type?: SearchableType, entityId?: string) => {
    if (type && entityId) pushRecent({ type, entityId });
    router.push(href);
    close();
  };

  const filteredActions = ACTION_COMMANDS.filter((a) =>
    !query ? true : a.label.toLowerCase().includes(query.toLowerCase()),
  );

  const indexingHint =
    !isReady &&
    `Indexing ${SEARCHABLE_TYPES.filter((t) => !indexedTypes.has(t))
      .map((t) => TYPE_LABEL[t].toLowerCase())
      .join(", ")}…`;

  return (
    <CommandDialog open={open} onOpenChange={onOpenChange}>
      <CommandInput
        placeholder="Search tasks, inventory, docs…"
        value={query}
        onValueChange={setQuery}
      />
      <CommandList>
        <CommandEmpty>No results found.</CommandEmpty>

        {filteredActions.length > 0 && (
          <CommandGroup heading={query ? "Actions" : "Quick actions"}>
            {filteredActions.map((a) => (
              <CommandItem
                key={a.id}
                value={a.id + " " + a.label}
                onSelect={() => {
                  if (a.href) {
                    router.push(a.href);
                    close();
                    return;
                  }
                  if (a.sheet) {
                    openSheet(a.sheet);
                    close();
                  }
                }}
              >
                <SearchResultRow icon={a.icon} title={a.label} />
              </CommandItem>
            ))}
          </CommandGroup>
        )}

        {!query && recents.length > 0 && (
          <CommandGroup heading="Recently viewed">
            {recents.map((r) => {
              const hit = findInResults(results, r.type, r.entityId);
              if (!hit) return null;
              return (
                <CommandItem
                  key={`${r.type}:${r.entityId}`}
                  value={hit.id + " " + hit.title}
                  onSelect={() => navigate(hit.href, hit.type, hit.entityId)}
                >
                  <SearchResultRow
                    icon={hit.icon}
                    title={hit.title}
                    subtitle={hit.subtitle}
                    type={hit.type}
                  />
                </CommandItem>
              );
            })}
          </CommandGroup>
        )}

        {SEARCHABLE_TYPES.map((type) => {
          const hits = grouped[type];
          if (!hits || hits.length === 0) return null;
          return (
            <CommandGroup key={type} heading={TYPE_LABEL[type]}>
              {hits.map((hit) => (
                <CommandItem
                  key={hit.id}
                  value={hit.id + " " + hit.title}
                  onSelect={() => navigate(hit.href, hit.type, hit.entityId)}
                >
                  <SearchResultRow
                    icon={hit.icon}
                    title={hit.title}
                    subtitle={hit.subtitle}
                    type={hit.type}
                  />
                </CommandItem>
              ))}
            </CommandGroup>
          );
        })}

        {indexingHint && (
          <div className="px-3 py-2 text-[11px] font-light text-muted-foreground">
            {indexingHint}
          </div>
        )}
      </CommandList>
    </CommandDialog>
  );
}

function groupByType(results: SearchResult[]): Partial<Record<SearchableType, SearchResult[]>> {
  const out: Partial<Record<SearchableType, SearchResult[]>> = {};
  for (const r of results) {
    (out[r.type] ??= []).push(r);
  }
  return out;
}

function findInResults(
  results: SearchResult[],
  type: SearchableType,
  entityId: string,
): SearchResult | undefined {
  return results.find((r) => r.type === type && r.entityId === entityId);
}
