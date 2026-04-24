import * as schema from "@honeydew/db";
import { createRoute, OpenAPIHono, z } from "@hono/zod-openapi";
import { and, eq } from "drizzle-orm";
import { getDb, ser, serMany } from "../lib/db";
import { ApiError, notFound } from "../lib/errors";
import { homeMiddleware, requireOwner } from "../middleware/home";
import type { AppEnv } from "../types";

const router = new OpenAPIHono<AppEnv>();
router.use("/v1/homes/:homeId/invites", homeMiddleware);
router.use("/v1/homes/:homeId/invites/*", homeMiddleware);

const RoleEnum = z.enum(["owner", "member", "guest"]);
const StatusEnum = z.enum(["pending", "accepted", "expired", "revoked"]);

const InviteSchema = z
  .object({
    id: z.string(),
    homeId: z.string(),
    invitedByUserId: z.string(),
    email: z.string(),
    role: RoleEnum,
    status: StatusEnum,
    expiresAt: z.string(),
    createdAt: z.string(),
  })
  .openapi("HomeInvite");

const CreateInviteSchema = z.object({
  email: z.string().email(),
  role: RoleEnum.nullish().transform((v) => v ?? undefined),
});

const AcceptInviteSchema = z.object({
  token: z.string(),
});

const INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000;

const HomeIdParams = z.object({ homeId: z.string() });
const HomeIdWithIdParams = z.object({ homeId: z.string(), id: z.string() });

router.openapi(
  createRoute({
    method: "get",
    path: "/v1/homes/{homeId}/invites",
    tags: ["Invites"],
    summary: "List pending invites (owner only)",
    security: [{ bearerAuth: [] }],
    request: { params: HomeIdParams },
    responses: {
      200: {
        content: { "application/json": { schema: z.array(InviteSchema) } },
        description: "OK",
      },
      401: { description: "Unauthorized" },
      403: { description: "Forbidden" },
    },
  }),
  async (c) => {
    requireOwner(c.get("userRole"));
    const { homeId } = c.req.valid("param");
    const db = getDb(c.env.DB);
    const rows = await db
      .select({
        id: schema.homeInvites.id,
        homeId: schema.homeInvites.homeId,
        invitedByUserId: schema.homeInvites.invitedByUserId,
        email: schema.homeInvites.email,
        role: schema.homeInvites.role,
        status: schema.homeInvites.status,
        expiresAt: schema.homeInvites.expiresAt,
        createdAt: schema.homeInvites.createdAt,
      })
      .from(schema.homeInvites)
      .where(and(eq(schema.homeInvites.homeId, homeId), eq(schema.homeInvites.status, "pending")));
    return c.json(serMany(rows));
  },
);

router.openapi(
  createRoute({
    method: "post",
    path: "/v1/homes/{homeId}/invites",
    tags: ["Invites"],
    summary: "Create an invite (owner only)",
    security: [{ bearerAuth: [] }],
    request: {
      params: HomeIdParams,
      body: { content: { "application/json": { schema: CreateInviteSchema } } },
    },
    responses: {
      201: {
        content: { "application/json": { schema: InviteSchema } },
        description: "Created",
      },
      401: { description: "Unauthorized" },
      403: { description: "Forbidden" },
      422: { description: "Validation error" },
    },
  }),
  async (c) => {
    requireOwner(c.get("userRole"));
    const { homeId } = c.req.valid("param");
    const { email, role } = c.req.valid("json");
    const userId = c.get("userId");
    const db = getDb(c.env.DB);

    const token = crypto.randomUUID() + crypto.randomUUID().replace(/-/g, "");
    const expiresAt = new Date(Date.now() + INVITE_TTL_MS);

    const [row] = await db
      .insert(schema.homeInvites)
      .values({
        homeId,
        invitedByUserId: userId,
        email,
        token,
        role: role ?? "member",
        expiresAt,
      })
      .returning();
    if (!row) throw new Error("insert failed");

    // Strip the raw token from the response — callers get the invite record;
    // the token is delivered separately (email, copyable link in UI).
    const { token: _t, ...rest } = row;
    return c.json(ser(rest), 201);
  },
);

router.openapi(
  createRoute({
    method: "post",
    path: "/v1/homes/{homeId}/invites/accept",
    tags: ["Invites"],
    summary: "Accept an invite by token (any authenticated user)",
    security: [{ bearerAuth: [] }],
    request: {
      params: HomeIdParams,
      body: { content: { "application/json": { schema: AcceptInviteSchema } } },
    },
    responses: {
      200: {
        content: {
          "application/json": { schema: z.object({ homeId: z.string(), role: RoleEnum }) },
        },
        description: "Accepted",
      },
      401: { description: "Unauthorized" },
      404: { description: "Invite not found or already used" },
      410: { description: "Expired or revoked" },
      422: { description: "Validation error" },
    },
  }),
  async (c) => {
    const { homeId } = c.req.valid("param");
    const { token } = c.req.valid("json");
    const userId = c.get("userId");
    const db = getDb(c.env.DB);

    const [invite] = await db
      .select()
      .from(schema.homeInvites)
      .where(and(eq(schema.homeInvites.homeId, homeId), eq(schema.homeInvites.token, token)))
      .limit(1);

    if (!invite || invite.status !== "pending") throw notFound("Invite");
    if (invite.expiresAt < new Date()) {
      throw new ApiError(410, "GONE", "Invite expired");
    }

    // Upsert membership: if already a member, this is a no-op.
    const [existing] = await db
      .select()
      .from(schema.homeMembers)
      .where(and(eq(schema.homeMembers.homeId, homeId), eq(schema.homeMembers.userId, userId)))
      .limit(1);

    if (!existing) {
      await db.insert(schema.homeMembers).values({ homeId, userId, role: invite.role });
    }

    await db
      .update(schema.homeInvites)
      .set({ status: "accepted" })
      .where(eq(schema.homeInvites.id, invite.id));

    return c.json({ homeId, role: invite.role });
  },
);

router.openapi(
  createRoute({
    method: "delete",
    path: "/v1/homes/{homeId}/invites/{id}",
    tags: ["Invites"],
    summary: "Revoke a pending invite (owner only)",
    security: [{ bearerAuth: [] }],
    request: { params: HomeIdWithIdParams },
    responses: {
      204: { description: "Revoked" },
      401: { description: "Unauthorized" },
      403: { description: "Forbidden" },
      404: { description: "Not found" },
    },
  }),
  async (c) => {
    requireOwner(c.get("userRole"));
    const { homeId, id } = c.req.valid("param");
    const db = getDb(c.env.DB);
    const [row] = await db
      .update(schema.homeInvites)
      .set({ status: "revoked" })
      .where(and(eq(schema.homeInvites.id, id), eq(schema.homeInvites.homeId, homeId)))
      .returning();
    if (!row) throw notFound("Invite");
    return c.body(null, 204);
  },
);

export default router;
