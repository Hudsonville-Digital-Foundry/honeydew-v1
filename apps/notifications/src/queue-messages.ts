import type {
  HomeDigest,
  SendEmailInput,
  SendMagicLinkInput,
  SendOrgInvitationInput,
  SendPasswordResetInput,
} from "./types";

/**
 * Versioned discriminated union for the notifications queue. Producers emit
 * one of these shapes; the queue consumer dispatches on `kind` and forwards
 * to the existing send helpers.
 *
 * The `v` field is bumped when the payload shape for a `kind` changes in a
 * non-additive way — older queued messages are then discarded by the consumer
 * with a structured log entry rather than crashing the worker.
 *
 * Two logical queues map onto these messages:
 *   - notifications-transactional → magic_link, password_reset, org_invitation, raw_email
 *   - notifications-bulk          → digest_home
 */
export type NotificationQueueMessage =
  | { v: 1; kind: "magic_link"; payload: SendMagicLinkInput }
  | { v: 1; kind: "password_reset"; payload: SendPasswordResetInput }
  | { v: 1; kind: "org_invitation"; payload: SendOrgInvitationInput }
  | { v: 1; kind: "raw_email"; payload: SendEmailInput }
  | { v: 1; kind: "digest_home"; payload: HomeDigest };

export type TransactionalKind = "magic_link" | "password_reset" | "org_invitation" | "raw_email";
export type BulkKind = "digest_home";

export const CURRENT_SCHEMA_VERSION = 1 as const;
