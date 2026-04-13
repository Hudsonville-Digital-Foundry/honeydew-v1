CREATE UNIQUE INDEX IF NOT EXISTS document_links_doc_entity_uidx
  ON document_links (document_id, entity_type, entity_id);
