-- ============================================================================
-- D1 reset script — drops every table from the pre-org-plugin schema so the
-- new consolidated migration (0000_known_bruce_banner.sql) can apply cleanly.
--
-- Usage (LOCAL D1):
--   cd apps/api
--   bunx wrangler d1 execute honeydew-db --local --file=../../packages/db/reset-d1.sql
--   cd ../../packages/db && bun db:migrate
--
-- Usage (REMOTE / production D1):
--   cd apps/api
--   bunx wrangler d1 execute honeydew-db --remote --file=../../packages/db/reset-d1.sql
--   bunx wrangler d1 migrations apply honeydew-db --remote
--
-- THIS DELETES EVERYTHING. The two demo accounts will need to re-register.
-- ============================================================================

PRAGMA foreign_keys = OFF;

-- Application tables (Drizzle-managed)
DROP TABLE IF EXISTS `harvests`;
DROP TABLE IF EXISTS `plant_care_completions`;
DROP TABLE IF EXISTS `plant_care_schedules`;
DROP TABLE IF EXISTS `plant_tasks`;
DROP TABLE IF EXISTS `plants`;

DROP TABLE IF EXISTS `maintenance_completions`;
DROP TABLE IF EXISTS `maintenance_items`;

DROP TABLE IF EXISTS `electrical_circuits`;
DROP TABLE IF EXISTS `electrical_panels`;
DROP TABLE IF EXISTS `lv_runs`;
DROP TABLE IF EXISTS `lv_cabinets`;
DROP TABLE IF EXISTS `av_speakers`;
DROP TABLE IF EXISTS `av_zones`;
DROP TABLE IF EXISTS `control_systems`;

DROP TABLE IF EXISTS `inventory_items`;
DROP TABLE IF EXISTS `warranties`;

DROP TABLE IF EXISTS `document_links`;
DROP TABLE IF EXISTS `contractor_links`;
DROP TABLE IF EXISTS `documents`;
DROP TABLE IF EXISTS `contractors`;

DROP TABLE IF EXISTS `tasks`;
DROP TABLE IF EXISTS `rooms`;

DROP TABLE IF EXISTS `home_report_links`;
DROP TABLE IF EXISTS `home_invites`;
DROP TABLE IF EXISTS `home_members`;
DROP TABLE IF EXISTS `homes`;

-- User settings (new in this migration but DROP IF EXISTS is safe regardless)
DROP TABLE IF EXISTS `user_settings`;

-- Better Auth tables (core + organization plugin)
DROP TABLE IF EXISTS `invitation`;
DROP TABLE IF EXISTS `member`;
DROP TABLE IF EXISTS `organization`;
DROP TABLE IF EXISTS `verification`;
DROP TABLE IF EXISTS `account`;
DROP TABLE IF EXISTS `session`;
DROP TABLE IF EXISTS `user`;

-- Migration tracking tables — drop both so either `drizzle-kit migrate`
-- (uses `__drizzle_migrations`) or `wrangler d1 migrations apply` (uses
-- `d1_migrations`) can re-run from a clean slate.
DROP TABLE IF EXISTS `__drizzle_migrations`;
DROP TABLE IF EXISTS `d1_migrations`;

PRAGMA foreign_keys = ON;
