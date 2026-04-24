export { apiClient } from "./client";
export { ApiError, type ApiErrorCode } from "./errors";
// serverApi intentionally NOT re-exported here — it's server-only.
// Import from "@/lib/api/server" directly in Server Components.
