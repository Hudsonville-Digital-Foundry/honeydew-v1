import { redirectIfAuthenticated } from "@/lib/redirect-if-authenticated";
import LoginForm from "./login-form";

type SearchParams = Record<string, string | string[] | undefined>;

function pickString(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const params = await searchParams;

  // OAuth bounce: if Better Auth's MCP plugin sent the user here mid-flow and
  // they're already signed in, resume the flow instead of dropping them on
  // the dashboard. Mirrors the client-side getRedirect() logic in login-form.
  let target = "/dashboard";
  if (params.response_type && params.client_id) {
    const apiOrigin = process.env.NEXT_PUBLIC_API_URL ?? "https://api.honeydewdone.app";
    const qs = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
      const v = pickString(value);
      if (v !== undefined) qs.set(key, v);
    }
    target = `${apiOrigin}/api/auth/mcp/authorize?${qs.toString()}`;
  } else {
    const redirectParam = pickString(params.redirect);
    if (redirectParam?.startsWith("/")) target = redirectParam;
  }

  await redirectIfAuthenticated(target);
  return <LoginForm />;
}
