/// <reference types="@cloudflare/workers-types" />

interface CloudflareEnv {
  ASSETS: Fetcher;
  API: Fetcher;
  BETTER_AUTH_URL: string;
  NEXT_PUBLIC_API_URL: string;
}
