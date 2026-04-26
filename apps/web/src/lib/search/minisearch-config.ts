import MiniSearch from "minisearch";
import type { IndexDoc } from "./types";

export function createIndex(): MiniSearch<IndexDoc> {
  return new MiniSearch<IndexDoc>({
    fields: ["title", "subtitle", "body", "keywords"],
    storeFields: ["id", "type", "entityId", "title", "subtitle", "href", "icon"],
    searchOptions: {
      boost: { title: 3, subtitle: 1.5, keywords: 2 },
      prefix: true,
      fuzzy: 0.2,
    },
  });
}
