import { pgTable, uuid, primaryKey } from "drizzle-orm/pg-core"
import { tasks } from "./tasks"
import { documents } from "./documents"
import { contractors } from "./contractors"
import { maintenanceItems } from "./maintenance"

export const taskDocuments = pgTable(
  "task_documents",
  {
    taskId: uuid("task_id")
      .notNull()
      .references(() => tasks.id, { onDelete: "cascade" }),
    documentId: uuid("document_id")
      .notNull()
      .references(() => documents.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.taskId, t.documentId] })]
)

export const taskContractors = pgTable(
  "task_contractors",
  {
    taskId: uuid("task_id")
      .notNull()
      .references(() => tasks.id, { onDelete: "cascade" }),
    contractorId: uuid("contractor_id")
      .notNull()
      .references(() => contractors.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.taskId, t.contractorId] })]
)

export const maintenanceDocuments = pgTable(
  "maintenance_documents",
  {
    maintenanceItemId: uuid("maintenance_item_id")
      .notNull()
      .references(() => maintenanceItems.id, { onDelete: "cascade" }),
    documentId: uuid("document_id")
      .notNull()
      .references(() => documents.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.maintenanceItemId, t.documentId] })]
)

export const maintenanceContractors = pgTable(
  "maintenance_contractors",
  {
    maintenanceItemId: uuid("maintenance_item_id")
      .notNull()
      .references(() => maintenanceItems.id, { onDelete: "cascade" }),
    contractorId: uuid("contractor_id")
      .notNull()
      .references(() => contractors.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.maintenanceItemId, t.contractorId] })]
)

export const contractorDocuments = pgTable(
  "contractor_documents",
  {
    contractorId: uuid("contractor_id")
      .notNull()
      .references(() => contractors.id, { onDelete: "cascade" }),
    documentId: uuid("document_id")
      .notNull()
      .references(() => documents.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.contractorId, t.documentId] })]
)
