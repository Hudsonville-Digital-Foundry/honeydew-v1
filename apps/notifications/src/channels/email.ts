import { renderEmail } from "@honeydew/email";
import { sendRendered } from "../email";
import type { ChannelSender } from "./types";

export const sendEmailChannel: ChannelSender = async ({ env, input, recipient }) => {
  try {
    const rendered = input.email
      ? input.email
      : await renderEmail("genericNotification", {
          title: input.title,
          body: input.body,
          link: input.link,
          category: input.category,
        });

    await sendRendered(env, {
      to: recipient.email,
      subject: rendered.subject,
      html: rendered.html,
      text: rendered.text,
    });

    return { channel: "email", ok: true, attempted: 1, succeeded: 1, failed: 0 };
  } catch (err) {
    return {
      channel: "email",
      ok: false,
      attempted: 1,
      succeeded: 0,
      failed: 1,
      errors: [err instanceof Error ? err.message : String(err)],
    };
  }
};
