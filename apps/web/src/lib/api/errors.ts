export type ApiErrorCode =
  | "UNAUTHORIZED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "VALIDATION_ERROR"
  | "CONFLICT"
  | "GONE"
  | "RATE_LIMITED"
  | "INTERNAL_ERROR"
  | "FREE_TIER_LIMIT";

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: ApiErrorCode | string,
    message: string,
    public readonly details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export async function toApiError(response: Response): Promise<ApiError> {
  let code = "INTERNAL_ERROR";
  let message = response.statusText || "Request failed";
  let details: Record<string, unknown> | undefined;
  try {
    const body = (await response.json()) as {
      error?: { code?: string; message?: string } & Record<string, unknown>;
    };
    if (body?.error) {
      code = body.error.code ?? code;
      message = body.error.message ?? message;
      // Preserve any extra fields the server included (e.g. `limit`, `tier`).
      const { code: _c, message: _m, ...rest } = body.error;
      if (Object.keys(rest).length > 0) details = rest;
    }
  } catch {
    // non-JSON response (e.g. 502 from a gateway) — keep defaults
  }
  return new ApiError(response.status, code, message, details);
}
