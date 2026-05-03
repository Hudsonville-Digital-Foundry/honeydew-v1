import { toast } from "@honeydew/ui";

export function toastSuccess(message: string) {
  toast.success(message);
}

export function toastError(fallback: string, err?: unknown) {
  const message =
    err instanceof Error && err.message && err.message.length < 120 ? err.message : fallback;
  toast.error(message);
}

/**
 * Wrap a promise in a sonner toast that walks loading → success/error.
 * Use this for mutations that can't be applied optimistically (network-dependent
 * side effects like email sends, file uploads, or anything where the visible
 * result requires a real server round trip).
 */
export function toastPromise<T>(
  promise: Promise<T>,
  opts: {
    loading: string;
    success: string | ((data: T) => string);
    error: string | ((err: unknown) => string);
  },
): Promise<T> {
  toast.promise(promise, opts);
  return promise;
}
