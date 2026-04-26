/// <reference types="@cloudflare/workers-types" />

interface EmailServiceRpc {
  sendMagicLink: (input: {
    email: string;
    url: string;
    expiresIn?: string;
  }) => Promise<{ ok: true }>;
  sendOrgInvitation: (input: {
    to: string;
    inviterName: string;
    inviterEmail: string;
    organizationName: string;
    inviteUrl: string;
    expiresAt?: string;
    role?: string;
  }) => Promise<{ ok: true }>;
  sendEmail: (input: {
    to: string | { email: string; name?: string };
    subject: string;
    html: string;
    text: string;
    from?: string | { email: string; name?: string };
    replyTo?: string;
  }) => Promise<{ ok: true }>;
  sendWeeklyDigest: () => Promise<unknown>;
}

interface CloudflareEnv {
  ASSETS: Fetcher;
  API: Fetcher;
  EMAIL_SERVICE: Fetcher & EmailServiceRpc;
  BETTER_AUTH_URL: string;
  NEXT_PUBLIC_API_URL: string;
}
