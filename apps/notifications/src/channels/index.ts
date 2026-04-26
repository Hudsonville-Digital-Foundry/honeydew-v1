import type { NotificationChannel } from "@honeydew/core";
import { sendEmailChannel } from "./email";
import { sendInAppChannel } from "./in-app";
import { sendPushChannel } from "./push";
import type { ChannelSender } from "./types";

export const senders: Record<NotificationChannel, ChannelSender> = {
  in_app: sendInAppChannel,
  push: sendPushChannel,
  email: sendEmailChannel,
};

export type { ChannelSender, EnqueueInput, SenderCtx, SenderResult } from "./types";
