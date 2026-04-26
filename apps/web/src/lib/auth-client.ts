"use client";

import { apiKeyClient } from "@better-auth/api-key/client";
import { magicLinkClient, organizationClient } from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";

export const authClient = createAuthClient({
  baseURL: "https://api.honeydewdone.app",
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
