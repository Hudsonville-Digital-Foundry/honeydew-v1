import type { NotificationChannel } from "@honeydew/core";
import type { Env } from "../types";

export type EnqueueInput = {
  userId: string;
  homeId?: string | null;
  category: string;
  title: string;
  body?: string;
  link?: string;
  metadata?: Record<string, unknown>;
  email?: { subject: string; html: string; text: string };
  channelOverrides?: Partial<Record<NotificationChannel, unknown>>;
};

export type SenderCtx = {
  env: Env;
  input: EnqueueInput;
  recipient: {
    userId: string;
    email: string;
    name: string | null;
  };
};

export type SenderResult = {
  channel: NotificationChannel;
  ok: boolean;
  attempted: number;
  succeeded: number;
  failed: number;
  errors?: string[];
};

export type ChannelSender = (ctx: SenderCtx) => Promise<SenderResult>;
