import { toast } from "sonner";

export function toastSuccess(message: string) {
  toast.success(message);
}

export function toastError(fallback: string, err?: unknown) {
  const message =
    err instanceof Error && err.message && err.message.length < 120 ? err.message : fallback;
  toast.error(message);
}
