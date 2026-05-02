"use client";

import { apiKeyClient } from "@better-auth/api-key/client";
import { ac, orgRoles } from "@honeydew/core";
import { magicLinkClient, organizationClient } from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";

// Better Auth's organizationClient expects the looser `AccessControl` /
// `{ [k]: Role }` shape; our narrowly-typed ac + orgRoles don't match
// because they carry the Statements parameter through. Casts here are
// scoped to the plugin wiring — every consumer site (inviteMember,
// updateMemberRole) gets the right widened role-string union from the
// returned client.
// biome-ignore lint/suspicious/noExplicitAny: Better Auth client plugin types are too narrow for shared roles
type LooseOrgClientOpts = any;

export const authClient = createAuthClient({
  // NEXT_PUBLIC_API_URL is inlined at build time. Defaults to production so a
  // missing env var still ships a working client. For local dev set it to
  // http://localhost:8787 in `apps/web/.env.local`.
  baseURL: process.env.NEXT_PUBLIC_API_URL ?? "https://api.honeydewdone.app",
  plugins: [
    magicLinkClient(),
    organizationClient({
      ac,
      roles: orgRoles,
    } as LooseOrgClientOpts),
    apiKeyClient(),
  ],
});

export const {
  signIn,
  signOut,
  signUp,
  useSession,
  organization,
  useActiveOrganization,
  useListOrganizations,
} = authClient;
