import type { NotificationQueueMessage } from "./queue-messages";

export type Env = {
  DB: D1Database;
  EMAIL: SendEmail;
  LOCAL_INBOX?: string;
  /** Base64url-encoded VAPID public key. Exposed to web clients. */
  VAPID_PUBLIC_KEY?: string;
  /** Base64url-encoded VAPID private key. Worker secret. */
  VAPID_PRIVATE_KEY?: string;
  /** mailto:... subject for VAPID, identifies the sender to push services. */
  VAPID_SUBJECT?: string;
  /** Time-sensitive sends (magic links, invites, password resets, raw email). */
  NOTIFICATIONS_TRANSACTIONAL: Queue<NotificationQueueMessage>;
  /** Per-home digest fan-out and other broadcast-style sends. */
  NOTIFICATIONS_BULK: Queue<NotificationQueueMessage>;
};

export type HomeDigest = {
  home: { id: string; name: string };
  members: { userId: string; email: string; name: string }[];
  overdue: { title: string; daysOverdue: number }[];
  dueThisWeek: { title: string; dueDay: string }[];
  openTasks: { title: string; dueLabel: string | null }[];
  recentCompletions: { title: string; completedAt: Date }[];
  expiringWarranties: { itemName: string; warrantyName: string; daysUntil: number }[];
  stats: {
    inventoryCount: number;
    maintenanceCount: number;
    documentCount: number;
  };
  seasonalTasks: { title: string; description: string }[];
};

/** Per-home content without the recipient list — used inside a UserDigest. */
export type HomeDigestContent = Omit<HomeDigest, "members">;

/**
 * One weekly digest per recipient, bundling every home they're a member of.
 * Replaces the old per-home fan-out so a user in N homes gets 1 email, not N.
 */
export type UserDigest = {
  recipient: { userId: string; email: string; name: string };
  homes: HomeDigestContent[];
};

export type SendEmailInput = {
  to: string | { email: string; name?: string };
  subject: string;
  html: string;
  text: string;
  from?: string | { email: string; name?: string };
  replyTo?: string;
};

export type SendMagicLinkInput = {
  email: string;
  url: string;
  expiresIn?: string;
};

export type SendPasswordResetInput = {
  email: string;
  url: string;
  expiresIn?: string;
};

export type SendOrgInvitationInput = {
  to: string;
  inviterName: string;
  inviterEmail: string;
  organizationName: string;
  inviteUrl: string;
  expiresAt?: string;
  role?: string;
};

export type SendDigestRunResult = {
  homesProcessed: number;
  homesSkipped: number;
  emailsSent: number;
  errors: string[];
  timestamp: string;
};

export type TrialExpiryRunResult = {
  candidates: number;
  flipped: number;
  emailsSent: number;
  errors: string[];
  durationMs: number;
  timestamp: string;
};
