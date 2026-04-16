export type Env = {
  DB: D1Database;
  SENDGRID_API_KEY: string;
};

export type HomeDigest = {
  home: { id: string; name: string };
  members: { email: string; name: string }[];
  overdue: { title: string; daysOverdue: number }[];
  dueThisWeek: { title: string; dueDay: string }[];
  openTasks: { title: string; dueLabel: string | null }[];
  recentCompletions: { title: string; completedAt: Date }[];
  stats: {
    inventoryCount: number;
    maintenanceCount: number;
    documentCount: number;
  };
};
