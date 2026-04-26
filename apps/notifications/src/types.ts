export type Env = {
  DB: D1Database;
  EMAIL: SendEmail;
  LOCAL_INBOX?: string;
};

export type HomeDigest = {
  home: { id: string; name: string };
  members: { email: string; name: string }[];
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
