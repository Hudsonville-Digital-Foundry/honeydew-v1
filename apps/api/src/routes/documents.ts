import {
  deriveSubscriptionTier,
  ORG_STORAGE_LIMIT_BYTES,
  type OrgBillingStatus,
} from "@honeydew/core";
import * as schema from "@honeydew/db";
import { createRoute, OpenAPIHono, z } from "@hono/zod-openapi";
import { and, desc, eq, getTableColumns, inArray, sql } from "drizzle-orm";
import { getDb, ser, serMany } from "../lib/db";
import { ApiError, notFound } from "../lib/errors";
import { buildStorageKey, deleteFromR2, streamFromR2, uploadToR2 } from "../lib/r2";
import {
  FILE_RESPONSE_HEADERS,
  safeContentDisposition,
  validateUpload,
} from "../lib/upload-safety";
import { guestBlockedMiddleware, homeMiddleware } from "../middleware/home";
import type { AppEnv } from "../types";

const router = new OpenAPIHono<AppEnv>();
// Documents may include mortgage paperwork, insurance, leases, and other
// owner-private files. Guests don't get to enumerate or download any of
// them — including documents nested under other entity routes (a guest
// hitting GET /v1/homes/.../inventory/{id}/documents would otherwise list
// everything attached to that item). The sidebar entry is also hidden.
router.use("/v1/homes/:homeId/documents", homeMiddleware, guestBlockedMiddleware);
router.use("/v1/homes/:homeId/documents/*", homeMiddleware, guestBlockedMiddleware);
router.use("/v1/homes/:homeId/tasks/:id/documents", homeMiddleware, guestBlockedMiddleware);
router.use("/v1/homes/:homeId/inventory/:id/documents", homeMiddleware, guestBlockedMiddleware);
router.use("/v1/homes/:homeId/maintenance/:id/documents", homeMiddleware, guestBlockedMiddleware);
router.use("/v1/homes/:homeId/contractors/:id/documents", homeMiddleware, guestBlockedMiddleware);
router.use("/v1/homes/:homeId/plants/:id/documents", homeMiddleware, guestBlockedMiddleware);
router.use("/v1/homes/:homeId/panels/:id/documents", homeMiddleware, guestBlockedMiddleware);
router.use("/v1/homes/:homeId/cabinets/:id/documents", homeMiddleware, guestBlockedMiddleware);
router.use("/v1/homes/:homeId/av/zones/:id/documents", homeMiddleware, guestBlockedMiddleware);
router.use(
  "/v1/homes/:homeId/control-systems/:id/documents",
  homeMiddleware,
  guestBlockedMiddleware,
);

const CategoryEnum = z.enum([
  "warranty",
  "manual",
  "lease",
  "insurance",
  "receipt",
  "inspection",
  "permit",
  "other",
]);
const LinkEntityEnum = z.enum([
  "task",
  "maintenance_item",
  "contractor",
  "plant",
  "inventory_item",
  "electrical_panel",
  "electrical_circuit",
  "lv_cabinet",
  "lv_run",
  "av_zone",
  "av_speaker",
  "control_system",
]);

const DocumentSchema = z
  .object({
    id: z.string(),
    homeId: z.string(),
    uploadedById: z.string(),
    name: z.string(),
    size: z.number().int(),
    mimeType: z.string(),
    storageKey: z.string(),
    category: CategoryEnum.nullable(),
    createdAt: z.string(),
  })
  .openapi("Document");

const UpdateDocumentSchema = z.object({
  category: CategoryEnum.nullish().transform((v) => v ?? undefined),
  name: z
    .string()
    .min(1)
    .max(500)
    .nullish()
    .transform((v) => v ?? undefined),
});

const DocumentLinkSchema = z
  .object({
    id: z.string(),
    documentId: z.string(),
    entityType: LinkEntityEnum,
    entityId: z.string(),
    homeId: z.string(),
    createdAt: z.string(),
  })
  .openapi("DocumentLink");

const LinkedDocumentSchema = DocumentSchema.extend({
  linkId: z.string(),
}).openapi("LinkedDocument");
const CreateLinkSchema = z.object({
  entityType: LinkEntityEnum,
  entityId: z.string(),
});

const HomeIdParams = z.object({ homeId: z.string() });
const HomeIdWithIdParams = z.object({ homeId: z.string(), id: z.string() });
const LinkParams = z.object({ homeId: z.string(), id: z.string(), lid: z.string() });

const MAX_UPLOAD_BYTES = 25 * 1024 * 1024;

// ─── Documents ─────────────────────────────────────────────────────────────

router.openapi(
  createRoute({
    method: "get",
    path: "/v1/homes/{homeId}/documents",
    tags: ["Documents"],
    security: [{ bearerAuth: [] }],
    request: { params: HomeIdParams },
    responses: {
      200: {
        content: { "application/json": { schema: z.array(DocumentSchema) } },
        description: "OK",
      },
      401: { description: "Unauthorized" },
      403: { description: "Forbidden" },
    },
  }),
  async (c) => {
    const { homeId } = c.req.valid("param");
    const db = getDb(c.env.DB);
    const rows = await db
      .select()
      .from(schema.documents)
      .where(eq(schema.documents.homeId, homeId))
      .orderBy(desc(schema.documents.createdAt));
    return c.json(serMany(rows));
  },
);

// Upload is multipart/form-data — can't be fully described via createRoute body
// schemas, so this one route uses a plain handler. It's still advertised in the
// OpenAPI spec through a manual route registration below.
router.post("/v1/homes/:homeId/documents", async (c) => {
  const homeId = c.req.param("homeId");
  if (!homeId) throw new ApiError(422, "VALIDATION_ERROR", "Missing homeId");
  const userId = c.get("userId");

  const form = await c.req.formData();
  // Workers FormData types narrow `get()` to `string | null`, but at runtime a
  // multipart upload returns File instances. Cast through unknown to do the
  // instanceof check.
  const file = form.get("file") as unknown as File | string | null;
  const categoryRaw = form.get("category");

  if (!(file instanceof File)) {
    throw new ApiError(422, "VALIDATION_ERROR", "Missing 'file' field");
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new ApiError(422, "VALIDATION_ERROR", `File exceeds ${MAX_UPLOAD_BYTES} bytes`);
  }

  // Mime allowlist + magic-byte check defends against an attacker uploading
  // an HTML file with a forged Content-Type that we'd then serve from
  // api.honeydewdone.app (cookie-shared with the web app).
  const claimedType = file.type || "application/octet-stream";
  const validationError = await validateUpload(file, claimedType);
  if (validationError) {
    throw new ApiError(422, "VALIDATION_ERROR", validationError);
  }

  const category =
    typeof categoryRaw === "string"
      ? CategoryEnum.optional().parse(categoryRaw || undefined)
      : undefined;

  const db = getDb(c.env.DB);

  const [homeRow] = await db
    .select({ organizationId: schema.homes.organizationId })
    .from(schema.homes)
    .where(eq(schema.homes.id, homeId))
    .limit(1);
  if (!homeRow) {
    throw new ApiError(404, "NOT_FOUND", "Home not found");
  }

  const orgHomeIds = await db
    .select({ id: schema.homes.id })
    .from(schema.homes)
    .where(eq(schema.homes.organizationId, homeRow.organizationId));
  const homeIds = orgHomeIds.map((h) => h.id);
  let usedBytes = 0;
  if (homeIds.length > 0) {
    const [usage] = await db
      .select({ total: sql<number>`coalesce(sum(${schema.documents.size}), 0)` })
      .from(schema.documents)
      .where(inArray(schema.documents.homeId, homeIds));
    usedBytes = Number(usage?.total ?? 0);
  }

  const [billingRow] = await db
    .select({
      status: schema.orgBilling.status,
      isFounder: schema.orgBilling.isFounder,
    })
    .from(schema.orgBilling)
    .where(eq(schema.orgBilling.organizationId, homeRow.organizationId))
    .limit(1);
  const tier = deriveSubscriptionTier(
    (billingRow?.status ?? "free") as OrgBillingStatus,
    billingRow?.isFounder ?? false,
  );
  const orgStorageLimit = ORG_STORAGE_LIMIT_BYTES[tier];

  // Org-wide aggregate cap (read-then-write; small concurrent over-cap is acceptable).
  if (usedBytes + file.size > orgStorageLimit) {
    throw new ApiError(402, "FREE_TIER_LIMIT", "Storage quota exceeded for your plan.", {
      limit: "storage",
    });
  }

  // Generate the document ID up front so we can build the storage key.
  const id = crypto.randomUUID();
  const storageKey = buildStorageKey(homeId, id, file.name);

  await uploadToR2(c.env.FILES, storageKey, file.stream(), claimedType);

  const [row] = await db
    .insert(schema.documents)
    .values({
      id,
      homeId,
      uploadedById: userId,
      name: file.name,
      size: file.size,
      mimeType: claimedType,
      storageKey,
      category: category ?? null,
    })
    .returning();

  if (!row) {
    // R2 write already succeeded — attempt to roll it back. Log if cleanup
    // fails so we can detect orphans (cron sweep is a future concern).
    await deleteFromR2(c.env.FILES, storageKey).catch((err) => {
      console.error("[documents] orphan R2 cleanup failed:", { storageKey, error: err });
    });
    throw new Error("insert failed");
  }

  return c.json(ser(row), 201);
});

router.openapi(
  createRoute({
    method: "get",
    path: "/v1/homes/{homeId}/documents/{id}",
    tags: ["Documents"],
    summary: "Stream the document file from R2",
    security: [{ bearerAuth: [] }],
    request: { params: HomeIdWithIdParams },
    responses: {
      200: { description: "File stream" },
      401: { description: "Unauthorized" },
      403: { description: "Forbidden" },
      404: { description: "Not found" },
    },
  }),
  async (c) => {
    const { homeId, id } = c.req.valid("param");
    const db = getDb(c.env.DB);
    const [doc] = await db
      .select()
      .from(schema.documents)
      .where(and(eq(schema.documents.id, id), eq(schema.documents.homeId, homeId)))
      .limit(1);
    if (!doc) throw notFound("Document");

    const streamed = await streamFromR2(c.env.FILES, doc.storageKey);
    if (!streamed) throw notFound("File");

    return new Response(streamed.body, {
      headers: {
        "Content-Type": streamed.contentType,
        "Content-Length": streamed.size.toString(),
        // Default to attachment; only safe types (PDF + images) get inline.
        // Defends against an HTML file slipping through with a forged
        // Content-Type from being rendered (and stealing cookies on the
        // shared *.honeydewdone.app eTLD).
        "Content-Disposition": safeContentDisposition(doc.name, streamed.contentType),
        "Cache-Control": "private, max-age=300",
        ...FILE_RESPONSE_HEADERS,
      },
    });
  },
);

router.openapi(
  createRoute({
    method: "patch",
    path: "/v1/homes/{homeId}/documents/{id}",
    tags: ["Documents"],
    security: [{ bearerAuth: [] }],
    request: {
      params: HomeIdWithIdParams,
      body: { content: { "application/json": { schema: UpdateDocumentSchema } } },
    },
    responses: {
      200: { content: { "application/json": { schema: DocumentSchema } }, description: "OK" },
      401: { description: "Unauthorized" },
      403: { description: "Forbidden" },
      404: { description: "Not found" },
      422: { description: "Validation error" },
    },
  }),
  async (c) => {
    const { homeId, id } = c.req.valid("param");
    const data = c.req.valid("json");
    const db = getDb(c.env.DB);
    const [row] = await db
      .update(schema.documents)
      .set(data)
      .where(and(eq(schema.documents.id, id), eq(schema.documents.homeId, homeId)))
      .returning();
    if (!row) throw notFound("Document");
    return c.json(ser(row));
  },
);

router.openapi(
  createRoute({
    method: "delete",
    path: "/v1/homes/{homeId}/documents/{id}",
    tags: ["Documents"],
    security: [{ bearerAuth: [] }],
    request: { params: HomeIdWithIdParams },
    responses: {
      204: { description: "Deleted" },
      401: { description: "Unauthorized" },
      403: { description: "Forbidden" },
      404: { description: "Not found" },
    },
  }),
  async (c) => {
    const { homeId, id } = c.req.valid("param");
    const db = getDb(c.env.DB);
    const [row] = await db
      .delete(schema.documents)
      .where(and(eq(schema.documents.id, id), eq(schema.documents.homeId, homeId)))
      .returning();
    if (!row) throw notFound("Document");
    await deleteFromR2(c.env.FILES, row.storageKey).catch((err) => {
      console.error(`[api] R2 delete failed for ${row.storageKey}:`, err);
    });
    return c.body(null, 204);
  },
);

// ─── Document links ────────────────────────────────────────────────────────

router.openapi(
  createRoute({
    method: "post",
    path: "/v1/homes/{homeId}/documents/{id}/links",
    tags: ["Documents"],
    security: [{ bearerAuth: [] }],
    request: {
      params: HomeIdWithIdParams,
      body: { content: { "application/json": { schema: CreateLinkSchema } } },
    },
    responses: {
      201: {
        content: { "application/json": { schema: DocumentLinkSchema } },
        description: "Created",
      },
      401: { description: "Unauthorized" },
      403: { description: "Forbidden" },
      404: { description: "Document not found" },
      422: { description: "Validation error" },
    },
  }),
  async (c) => {
    const { homeId, id } = c.req.valid("param");
    const { entityType, entityId } = c.req.valid("json");
    const db = getDb(c.env.DB);

    const [doc] = await db
      .select()
      .from(schema.documents)
      .where(and(eq(schema.documents.id, id), eq(schema.documents.homeId, homeId)))
      .limit(1);
    if (!doc) throw notFound("Document");

    const [row] = await db
      .insert(schema.documentLinks)
      .values({ documentId: id, entityType, entityId, homeId })
      .returning();
    if (!row) throw new Error("insert failed");
    return c.json(ser(row), 201);
  },
);

router.openapi(
  createRoute({
    method: "delete",
    path: "/v1/homes/{homeId}/documents/{id}/links/{lid}",
    tags: ["Documents"],
    security: [{ bearerAuth: [] }],
    request: { params: LinkParams },
    responses: {
      204: { description: "Deleted" },
      401: { description: "Unauthorized" },
      403: { description: "Forbidden" },
      404: { description: "Not found" },
    },
  }),
  async (c) => {
    const { homeId, id, lid } = c.req.valid("param");
    const db = getDb(c.env.DB);
    const [row] = await db
      .delete(schema.documentLinks)
      .where(
        and(
          eq(schema.documentLinks.id, lid),
          eq(schema.documentLinks.documentId, id),
          eq(schema.documentLinks.homeId, homeId),
        ),
      )
      .returning();
    if (!row) throw notFound("Link");
    return c.body(null, 204);
  },
);

// ─── Reverse lookup: all links for a document ──────────────────────────────

router.openapi(
  createRoute({
    method: "get",
    path: "/v1/homes/{homeId}/documents/{id}/links",
    tags: ["Documents"],
    security: [{ bearerAuth: [] }],
    request: { params: HomeIdWithIdParams },
    responses: {
      200: {
        content: { "application/json": { schema: z.array(DocumentLinkSchema) } },
        description: "OK",
      },
      401: { description: "Unauthorized" },
      403: { description: "Forbidden" },
      404: { description: "Not found" },
    },
  }),
  async (c) => {
    const { homeId, id } = c.req.valid("param");
    const db = getDb(c.env.DB);
    const [doc] = await db
      .select()
      .from(schema.documents)
      .where(and(eq(schema.documents.id, id), eq(schema.documents.homeId, homeId)))
      .limit(1);
    if (!doc) throw notFound("Document");
    const rows = await db
      .select()
      .from(schema.documentLinks)
      .where(and(eq(schema.documentLinks.documentId, id), eq(schema.documentLinks.homeId, homeId)));
    return c.json(serMany(rows));
  },
);

// ─── Entity → documents joins ──────────────────────────────────────────────

function makeEntityDocsRoute(path: string) {
  return createRoute({
    method: "get" as const,
    path,
    tags: ["Documents"],
    security: [{ bearerAuth: [] }],
    request: { params: HomeIdWithIdParams },
    responses: {
      200: {
        content: { "application/json": { schema: z.array(LinkedDocumentSchema) } },
        description: "OK",
      },
      401: { description: "Unauthorized" },
      403: { description: "Forbidden" },
    },
  });
}

async function entityDocsHandler(
  c: {
    req: { valid: (k: "param") => { homeId: string; id: string } };
    env: { DB: D1Database };
    json: (v: unknown) => Response;
  },
  entityType: z.infer<typeof LinkEntityEnum>,
) {
  const { homeId, id } = c.req.valid("param");
  const db = getDb(c.env.DB);
  const rows = await db
    .select({ ...getTableColumns(schema.documents), linkId: schema.documentLinks.id })
    .from(schema.documents)
    .innerJoin(schema.documentLinks, eq(schema.documentLinks.documentId, schema.documents.id))
    .where(
      and(
        eq(schema.documents.homeId, homeId),
        eq(schema.documentLinks.entityType, entityType),
        eq(schema.documentLinks.entityId, id),
      ),
    );
  return c.json(serMany(rows));
}

router.openapi(makeEntityDocsRoute("/v1/homes/{homeId}/tasks/{id}/documents"), (c) =>
  entityDocsHandler(c, "task"),
);
router.openapi(makeEntityDocsRoute("/v1/homes/{homeId}/inventory/{id}/documents"), (c) =>
  entityDocsHandler(c, "inventory_item"),
);
router.openapi(makeEntityDocsRoute("/v1/homes/{homeId}/maintenance/{id}/documents"), (c) =>
  entityDocsHandler(c, "maintenance_item"),
);
router.openapi(makeEntityDocsRoute("/v1/homes/{homeId}/contractors/{id}/documents"), (c) =>
  entityDocsHandler(c, "contractor"),
);
router.openapi(makeEntityDocsRoute("/v1/homes/{homeId}/plants/{id}/documents"), (c) =>
  entityDocsHandler(c, "plant"),
);
router.openapi(makeEntityDocsRoute("/v1/homes/{homeId}/panels/{id}/documents"), (c) =>
  entityDocsHandler(c, "electrical_panel"),
);
router.openapi(makeEntityDocsRoute("/v1/homes/{homeId}/cabinets/{id}/documents"), (c) =>
  entityDocsHandler(c, "lv_cabinet"),
);
router.openapi(makeEntityDocsRoute("/v1/homes/{homeId}/av/zones/{id}/documents"), (c) =>
  entityDocsHandler(c, "av_zone"),
);
router.openapi(makeEntityDocsRoute("/v1/homes/{homeId}/control-systems/{id}/documents"), (c) =>
  entityDocsHandler(c, "control_system"),
);

export default router;
