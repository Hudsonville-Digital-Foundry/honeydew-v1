import { relations } from "drizzle-orm";
import { integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";
import { contractors } from "./contractors";
import { documents } from "./documents";
import { homes } from "./homes";

export const projects = sqliteTable("projects", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  homeId: text("home_id")
    .notNull()
    .references(() => homes.id, { onDelete: "cascade" }),
  type: text("type", { enum: ["repair", "renovation", "other"] })
    .notNull()
    .default("renovation"),
  name: text("name").notNull(),
  description: text("description"),
  status: text("status", {
    enum: ["reported", "planning", "in_progress", "on_hold", "done", "cancelled"],
  })
    .notNull()
    .$default(() => "planning"),
  startDate: integer("start_date", { mode: "timestamp" }),
  targetDate: integer("target_date", { mode: "timestamp" }),
  completedAt: integer("completed_at", { mode: "timestamp" }),
  notes: text("notes"),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
  updatedAt: integer("updated_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date())
    .$onUpdate(() => new Date()),
});

export const projectPhases = sqliteTable("project_phases", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  projectId: text("project_id")
    .notNull()
    .references(() => projects.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  position: integer("position").notNull(),
  status: text("status", { enum: ["pending", "in_progress", "done"] })
    .notNull()
    .$default(() => "pending"),
  budgetCents: integer("budget_cents"),
  spentOverrideCents: integer("spent_override_cents"),
  startedAt: integer("started_at", { mode: "timestamp" }),
  completedAt: integer("completed_at", { mode: "timestamp" }),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
  updatedAt: integer("updated_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date())
    .$onUpdate(() => new Date()),
});

export const projectExpenses = sqliteTable("project_expenses", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  projectId: text("project_id")
    .notNull()
    .references(() => projects.id, { onDelete: "cascade" }),
  phaseId: text("phase_id").references(() => projectPhases.id, { onDelete: "set null" }),
  amountCents: integer("amount_cents").notNull(),
  occurredAt: integer("occurred_at", { mode: "timestamp" }).notNull(),
  description: text("description").notNull(),
  contractorId: text("contractor_id").references(() => contractors.id, { onDelete: "set null" }),
  documentId: text("document_id").references(() => documents.id, { onDelete: "set null" }),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const projectLinks = sqliteTable(
  "project_links",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    projectId: text("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    phaseId: text("phase_id").references(() => projectPhases.id, { onDelete: "set null" }),
    entityType: text("entity_type", {
      enum: ["task", "contractor", "document", "inventory_item"],
    }).notNull(),
    entityId: text("entity_id").notNull(),
    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (t) => ({
    uniqEntity: uniqueIndex("project_links_uniq").on(t.projectId, t.entityType, t.entityId),
  }),
);

export const projectsRelations = relations(projects, ({ one, many }) => ({
  home: one(homes, { fields: [projects.homeId], references: [homes.id] }),
  phases: many(projectPhases),
  expenses: many(projectExpenses),
  links: many(projectLinks),
}));

export const projectPhasesRelations = relations(projectPhases, ({ one, many }) => ({
  project: one(projects, { fields: [projectPhases.projectId], references: [projects.id] }),
  expenses: many(projectExpenses),
  links: many(projectLinks),
}));

export const projectExpensesRelations = relations(projectExpenses, ({ one }) => ({
  project: one(projects, { fields: [projectExpenses.projectId], references: [projects.id] }),
  phase: one(projectPhases, { fields: [projectExpenses.phaseId], references: [projectPhases.id] }),
  contractor: one(contractors, {
    fields: [projectExpenses.contractorId],
    references: [contractors.id],
  }),
  document: one(documents, { fields: [projectExpenses.documentId], references: [documents.id] }),
}));

export const projectLinksRelations = relations(projectLinks, ({ one }) => ({
  project: one(projects, { fields: [projectLinks.projectId], references: [projects.id] }),
  phase: one(projectPhases, { fields: [projectLinks.phaseId], references: [projectPhases.id] }),
}));
