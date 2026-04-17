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
  expiringWarranties: { itemName: string; warrantyName: string; daysUntil: number }[];
  stats: {
    inventoryCount: number;
    maintenanceCount: number;
    documentCount: number;
  };
  seasonalTasks: { title: string; description: string }[];
};
