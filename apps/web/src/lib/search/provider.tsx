"use client";

import type { QueryCacheNotifyEvent } from "@tanstack/react-query";
import { useQueryClient } from "@tanstack/react-query";
import type MiniSearch from "minisearch";
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  contractorsToDocs,
  documentsToDocs,
  inventoryToDocs,
  maintenanceToDocs,
  plantsToDocs,
  projectsToDocs,
  roomsToDocs,
  tasksToDocs,
  warrantiesToDocs,
} from "./adapters";
import { createIndex } from "./minisearch-config";
import { prefetchAllSearchSources } from "./prefetch";
import type { IndexDoc, SearchableType, SearchResult } from "./types";
import { SEARCHABLE_TYPES } from "./types";

type Ctx = {
  search: (query: string, opts?: { type?: SearchableType; limit?: number }) => SearchResult[];
  getDoc: (id: string) => IndexDoc | undefined;
  isReady: boolean;
  indexedTypes: Set<SearchableType>;
};

const SearchContext = createContext<Ctx | null>(null);

const ADAPTERS: Record<SearchableType, (data: unknown) => IndexDoc[]> = {
  task: (d) => tasksToDocs((d ?? []) as Parameters<typeof tasksToDocs>[0]),
  inventory: (d) => inventoryToDocs((d ?? []) as Parameters<typeof inventoryToDocs>[0]),
  contractor: (d) => contractorsToDocs((d ?? []) as Parameters<typeof contractorsToDocs>[0]),
  document: (d) => documentsToDocs((d ?? []) as Parameters<typeof documentsToDocs>[0]),
  maintenance: (d) => maintenanceToDocs((d ?? []) as Parameters<typeof maintenanceToDocs>[0]),
  plant: (d) => plantsToDocs((d ?? []) as Parameters<typeof plantsToDocs>[0]),
  project: (d) => projectsToDocs((d ?? []) as Parameters<typeof projectsToDocs>[0]),
  room: (d) => roomsToDocs((d ?? []) as Parameters<typeof roomsToDocs>[0]),
  warranty: (d) => warrantiesToDocs((d ?? []) as Parameters<typeof warrantiesToDocs>[0]),
};

const KEY_TO_TYPE: Record<string, SearchableType> = {
  tasks: "task",
  inventory: "inventory",
  contractors: "contractor",
  documents: "document",
  maintenance: "maintenance",
  plants: "plant",
  projects: "project",
  rooms: "room",
  warranties: "warranty",
};

function typeFromQueryKey(queryKey: readonly unknown[]): SearchableType | null {
  const head = queryKey[0];
  if (typeof head !== "string") return null;
  return KEY_TO_TYPE[head] ?? null;
}

export function SearchProvider({ homeId, children }: { homeId: string; children: ReactNode }) {
  const queryClient = useQueryClient();
  const indexRef = useRef<MiniSearch<IndexDoc> | null>(null);
  const idsByTypeRef = useRef<Map<SearchableType, Set<string>>>(new Map());
  const docsByIdRef = useRef<Map<string, IndexDoc>>(new Map());
  if (!indexRef.current) indexRef.current = createIndex();

  const [indexedTypes, setIndexedTypes] = useState<Set<SearchableType>>(new Set());
  const [prefetchDone, setPrefetchDone] = useState(false);

  const replaceType = useCallback((type: SearchableType, data: unknown) => {
    const index = indexRef.current;
    if (!index) return;
    const docs = ADAPTERS[type](data);
    const existing = idsByTypeRef.current.get(type);
    if (existing && existing.size > 0) {
      for (const id of existing) {
        index.discard(id);
        docsByIdRef.current.delete(id);
      }
    }
    if (docs.length) {
      index.addAll(docs);
      for (const d of docs) docsByIdRef.current.set(d.id, d);
    }
    idsByTypeRef.current.set(type, new Set(docs.map((d) => d.id)));
    setIndexedTypes((prev) => {
      if (prev.has(type)) return prev;
      const next = new Set(prev);
      next.add(type);
      return next;
    });
  }, []);

  // Reset on home change
  useEffect(() => {
    indexRef.current = createIndex();
    idsByTypeRef.current = new Map();
    docsByIdRef.current = new Map();
    setIndexedTypes(new Set());
    setPrefetchDone(false);

    const TYPE_TO_KEY: Record<SearchableType, string> = Object.fromEntries(
      Object.entries(KEY_TO_TYPE).map(([k, t]) => [t, k]),
    ) as Record<SearchableType, string>;

    // Hydrate from existing cache before subscribing
    for (const type of SEARCHABLE_TYPES) {
      const queries = queryClient.getQueriesData({ queryKey: [TYPE_TO_KEY[type], homeId] });
      for (const [, data] of queries) {
        if (data !== undefined) replaceType(type, data);
      }
    }

    // Subscribe to future cache updates — only react to list keys ([type, homeId]),
    // not individual-item keys ([type, homeId, id]).
    //
    // Defer via queueMicrotask: the cache fires this callback synchronously
    // during a consumer's render (e.g. a `useQuery` mounting), and our
    // setIndexedTypes call would otherwise schedule a setState on this
    // provider while the consumer is still rendering — React 19 yells at us
    // for that.
    const unsubscribe = queryClient.getQueryCache().subscribe((event: QueryCacheNotifyEvent) => {
      if (event.type !== "updated" && event.type !== "added") return;
      const key = event.query.queryKey;
      if (key.length !== 2 || key[1] !== homeId) return;
      const type = typeFromQueryKey(key);
      if (!type) return;
      const data = event.query.state.data;
      queueMicrotask(() => replaceType(type, data));
    });

    // Kick off background prefetch and mark complete when settled
    let cancelled = false;
    prefetchAllSearchSources(queryClient, homeId).finally(() => {
      if (!cancelled) setPrefetchDone(true);
    });

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [homeId, queryClient, replaceType]);

  const value = useMemo<Ctx>(() => {
    return {
      search: (query, opts) => {
        const index = indexRef.current;
        if (!index || !query.trim()) return [];
        const results = index.search(query, {
          filter: opts?.type ? (r) => r.type === opts.type : undefined,
        });
        const limit = opts?.limit ?? 50;
        return results.slice(0, limit) as unknown as SearchResult[];
      },
      getDoc: (id) => docsByIdRef.current.get(id),
      isReady: prefetchDone,
      indexedTypes,
    };
  }, [indexedTypes, prefetchDone]);

  return <SearchContext.Provider value={value}>{children}</SearchContext.Provider>;
}

export function useSearch(): Ctx {
  const ctx = useContext(SearchContext);
  if (!ctx) throw new Error("useSearch must be used within a SearchProvider");
  return ctx;
}
