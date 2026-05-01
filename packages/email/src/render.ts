import { render } from "@react-email/render";
import type { ComponentType, ReactElement } from "react";
import { createElement } from "react";
import {
  GenericNotificationEmail,
  type GenericNotificationEmailProps,
  genericNotificationSubject,
} from "./templates/generic-notification";
import { MagicLinkEmail, type MagicLinkEmailProps, magicLinkSubject } from "./templates/magic-link";
import {
  OrgInvitationEmail,
  type OrgInvitationEmailProps,
  orgInvitationSubject,
} from "./templates/org-invitation";
import {
  PasswordResetEmail,
  type PasswordResetEmailProps,
  passwordResetSubject,
} from "./templates/password-reset";
import {
  TrialEndedEmail,
  type TrialEndedEmailProps,
  trialEndedSubject,
} from "./templates/trial-ended";
import {
  WeeklyDigestEmail,
  type WeeklyDigestEmailProps,
  weeklyDigestSubject,
} from "./templates/weekly-digest";

export type RenderedEmail = {
  subject: string;
  html: string;
  text: string;
};

type TemplateDefinition<P> = {
  component: ComponentType<P>;
  subject: (props: P) => string;
};

const templates = {
  magicLink: {
    component: MagicLinkEmail as ComponentType<MagicLinkEmailProps>,
    subject: magicLinkSubject,
  },
  orgInvitation: {
    component: OrgInvitationEmail as ComponentType<OrgInvitationEmailProps>,
    subject: orgInvitationSubject,
  },
  passwordReset: {
    component: PasswordResetEmail as ComponentType<PasswordResetEmailProps>,
    subject: passwordResetSubject,
  },
  trialEnded: {
    component: TrialEndedEmail as ComponentType<TrialEndedEmailProps>,
    subject: trialEndedSubject,
  },
  weeklyDigest: {
    component: WeeklyDigestEmail as ComponentType<WeeklyDigestEmailProps>,
    subject: weeklyDigestSubject,
  },
  genericNotification: {
    component: GenericNotificationEmail as ComponentType<GenericNotificationEmailProps>,
    subject: genericNotificationSubject,
  },
} as const;

export type TemplateName = keyof typeof templates;

export type TemplatePropsMap = {
  magicLink: MagicLinkEmailProps;
  orgInvitation: OrgInvitationEmailProps;
  passwordReset: PasswordResetEmailProps;
  trialEnded: TrialEndedEmailProps;
  weeklyDigest: WeeklyDigestEmailProps;
  genericNotification: GenericNotificationEmailProps;
};

export async function renderEmail<T extends TemplateName>(
  name: T,
  props: TemplatePropsMap[T],
): Promise<RenderedEmail> {
  const def = templates[name] as TemplateDefinition<TemplatePropsMap[T]>;
  const element = createElement(def.component, props) as ReactElement;
  const [html, text] = await Promise.all([render(element), render(element, { plainText: true })]);
  return {
    subject: def.subject(props),
    html,
    text,
  };
}
