CREATE TABLE contractor_links (
  id TEXT PRIMARY KEY,
  contractor_id TEXT NOT NULL REFERENCES contractors(id) ON DELETE CASCADE,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  home_id TEXT NOT NULL REFERENCES homes(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL
);
CREATE INDEX contractor_links_contractor_idx ON contractor_links (contractor_id);
CREATE INDEX contractor_links_entity_idx ON contractor_links (home_id, entity_type, entity_id);
CREATE UNIQUE INDEX contractor_links_uidx ON contractor_links (contractor_id, entity_type, entity_id);
