"use client";

import { apiKeyClient } from "@better-auth/api-key/client";
import { magicLinkClient, organizationClient } from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";

export const authClient = createAuthClient({
  // NEXT_PUBLIC_API_URL is inlined at build time. Defaults to production so a
  // missing env var still ships a working client. For local dev set it to
  // http://localhost:8787 in `apps/web/.env.local`.
  baseURL: process.env.NEXT_PUBLIC_API_URL ?? "https://api.honeydewdone.app",
  plugins: [magicLinkClient(), organizationClient(), apiKeyClient()],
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
