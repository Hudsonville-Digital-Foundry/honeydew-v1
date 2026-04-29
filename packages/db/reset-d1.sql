-- ============================================================================
-- D1 reset script — drops every Drizzle-managed table so migrations can apply
-- cleanly from scratch.
--
-- Usage (LOCAL D1):
--   cd apps/api
--   bunx wrangler d1 execute honeydew-db --local --file=../../packages/db/reset-d1.sql
--   bunx wrangler d1 migrations apply honeydew-db --local
--
-- Usage (REMOTE / production D1):
--   cd apps/api
--   bunx wrangler d1 execute honeydew-db --remote --file=../../packages/db/reset-d1.sql
--   bunx wrangler d1 migrations apply honeydew-db --remote
--
-- THIS DELETES EVERYTHING. Existing accounts need to re-register.
-- Keep this file in sync with packages/db/src/schema/* — every table that
-- can exist in the database must have a DROP IF EXISTS here, otherwise a
-- partial reset will leave tables that conflict with migration 0001.
-- ============================================================================

PRAGMA foreign_keys = OFF;

-- Plants
DROP TABLE IF EXISTS `harvests`;
DROP TABLE IF EXISTS `plant_care_completions`;
DROP TABLE IF EXISTS `plant_care_schedules`;
DROP TABLE IF EXISTS `plant_tasks`;
DROP TABLE IF EXISTS `plants`;

-- Maintenance + care plans
DROP TABLE IF EXISTS `maintenance_item_plants`;
DROP TABLE IF EXISTS `maintenance_completions`;
DROP TABLE IF EXISTS `maintenance_items`;
DROP TABLE IF EXISTS `home_care_plan_installations`;
DROP TABLE IF EXISTS `care_plan_step_materials`;
DROP TABLE IF EXISTS `care_plan_steps`;
DROP TABLE IF EXISTS `care_plans`;

-- Projects
DROP TABLE IF EXISTS `project_links`;
DROP TABLE IF EXISTS `project_expenses`;
DROP TABLE IF EXISTS `project_phases`;
DROP TABLE IF EXISTS `projects`;

-- Electrical / network / AV
DROP TABLE IF EXISTS `electrical_circuits`;
DROP TABLE IF EXISTS `electrical_panels`;
DROP TABLE IF EXISTS `lv_runs`;
DROP TABLE IF EXISTS `lv_cabinets`;
DROP TABLE IF EXISTS `av_speakers`;
DROP TABLE IF EXISTS `av_zones`;
DROP TABLE IF EXISTS `control_systems`;

-- Inventory + warranties
DROP TABLE IF EXISTS `inventory_items`;
DROP TABLE IF EXISTS `warranties`;

-- Documents + contractors
DROP TABLE IF EXISTS `document_links`;
DROP TABLE IF EXISTS `contractor_links`;
DROP TABLE IF EXISTS `documents`;
DROP TABLE IF EXISTS `contractors`;

-- Tasks + rooms
DROP TABLE IF EXISTS `tasks`;
DROP TABLE IF EXISTS `rooms`;

-- Notifications
DROP TABLE IF EXISTS `push_subscriptions`;
DROP TABLE IF EXISTS `notification_preferences`;
DROP TABLE IF EXISTS `notifications`;

-- Homes + report links + legacy invite tables
DROP TABLE IF EXISTS `home_report_links`;
DROP TABLE IF EXISTS `home_invites`;
DROP TABLE IF EXISTS `home_members`;
DROP TABLE IF EXISTS `homes`;

-- User settings
DROP TABLE IF EXISTS `user_settings`;

-- Better Auth tables (core + organization + apiKey plugins)
DROP TABLE IF EXISTS `apikey`;
DROP TABLE IF EXISTS `invitation`;
DROP TABLE IF EXISTS `member`;
DROP TABLE IF EXISTS `organization`;
DROP TABLE IF EXISTS `verification`;
DROP TABLE IF EXISTS `account`;
DROP TABLE IF EXISTS `session`;
DROP TABLE IF EXISTS `user`;

-- Notifications worker dev-only inbox (created on demand by the local mail capture)
DROP TABLE IF EXISTS `dev_outbox`;

-- Migration tracking tables — drop both so either `drizzle-kit migrate`
-- (uses `__drizzle_migrations`) or `wrangler d1 migrations apply` (uses
-- `d1_migrations`) can re-run from a clean slate.
DROP TABLE IF EXISTS `__drizzle_migrations`;
DROP TABLE IF EXISTS `d1_migrations`;

PRAGMA foreign_keys = ON;
