import { createAccessControl } from "better-auth/plugins/access";
import { defaultStatements } from "better-auth/plugins/organization/access";

/**
 * Shared Better Auth organization roles + access-control statements. Imported
 * by both `apps/api/src/auth.ts` (server) and `apps/web/src/lib/auth-client.ts`
 * (client) so role names stay in lockstep across both surfaces.
 *
 * The four roles map onto Honeydew's three-tier permission model
 * (owner / member / guest) with `admin` retained as a Better-Auth-native
 * tier between owner and member:
 *
 *   - owner / admin → full member-management permissions (invite, remove,
 *     update role).
 *   - member       → no admin permissions; can use the home but can't manage
 *     other members.
 *   - guest        → no admin permissions; the homeMiddleware also enforces
 *     read-only access to `/v1/homes/:homeId/*` for this role.
 *
 * Read-only enforcement for guests lives in `apps/api/src/middleware/home.ts`
 * — the access-control here only concerns Better Auth's own member-management
 * surface (invitations, role updates, etc.).
 *
 * All four roles spell out the same statement keys so Better Auth's `roles`
 * config sees one homogeneous Role<K> type — heterogeneous shapes (some keys
 * present, some missing) trip up the plugin's index-signature inference.
 */
export const ac = createAccessControl(defaultStatements);

export const ownerRole = ac.newRole({
  organization: ["update", "delete"],
  member: ["create", "update", "delete"],
  invitation: ["create", "cancel"],
  team: ["create", "update", "delete"],
  ac: ["create", "read", "update", "delete"],
});

export const adminRole = ac.newRole({
  organization: ["update"],
  member: ["create", "update", "delete"],
  invitation: ["create", "cancel"],
  team: ["create", "update", "delete"],
  ac: ["create", "read", "update", "delete"],
});

export const memberRole = ac.newRole({
  organization: [],
  member: [],
  invitation: [],
  team: [],
  ac: ["read"],
});

export const guestRole = ac.newRole({
  organization: [],
  member: [],
  invitation: [],
  team: [],
  ac: [],
});

export const orgRoles = {
  owner: ownerRole,
  admin: adminRole,
  member: memberRole,
  guest: guestRole,
} as const;

export type OrgRoleName = keyof typeof orgRoles;
