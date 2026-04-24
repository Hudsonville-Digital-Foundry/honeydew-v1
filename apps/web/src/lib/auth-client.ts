"use client";

import { apiKeyClient } from "@better-auth/api-key/client";
import { magicLinkClient } from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";

export const authClient = createAuthClient({
  baseURL: "https://api.honeydewdone.app",
  plugins: [magicLinkClient(), apiKeyClient()],
});

export const { signIn, signOut, signUp, useSession } = authClient;
