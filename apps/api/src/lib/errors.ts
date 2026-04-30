export type ApiErrorCode =
  | "UNAUTHORIZED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "VALIDATION_ERROR"
  | "CONFLICT"
  | "GONE"
  | "RATE_LIMITED"
  | "INTERNAL_ERROR"
  | "BILLING_PROVIDER_ERROR"
  | "FREE_TIER_LIMIT";

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: ApiErrorCode,
    message: string,
    public readonly details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export const notFound = (what: string) => new ApiError(404, "NOT_FOUND", `${what} not found`);
export const forbidden = (msg = "Forbidden") => new ApiError(403, "FORBIDDEN", msg);
export const unauthorized = (msg = "Unauthorized") => new ApiError(401, "UNAUTHORIZED", msg);
export const ownerOnly = () => new ApiError(403, "FORBIDDEN", "Owner role required");
export const conflict = (msg = "Conflict") => new ApiError(409, "CONFLICT", msg);
export const internalError = (msg = "Internal error") => new ApiError(500, "INTERNAL_ERROR", msg);
