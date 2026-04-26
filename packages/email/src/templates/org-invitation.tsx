import { Heading, Section, Text } from "@react-email/components";
import { BrandedButton } from "../components/branded-button";
import { Layout } from "../components/layout";
import { brand } from "../theme";

export type OrgInvitationEmailProps = {
  inviterName: string;
  inviterEmail: string;
  organizationName: string;
  inviteUrl: string;
  expiresAt?: Date | string;
  role?: string;
};

export const orgInvitationSubject = (props: OrgInvitationEmailProps) =>
  `${props.inviterName} invited you to ${props.organizationName} on Honeydew`;

function formatExpires(value: OrgInvitationEmailProps["expiresAt"]): string | null {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function OrgInvitationEmail({
  inviterName = "Alex",
  inviterEmail = "alex@example.com",
  organizationName = "The Smith Household",
  inviteUrl = "https://honeydewdone.app/accept-invitation/preview",
  expiresAt,
  role = "member",
}: OrgInvitationEmailProps) {
  const expiry = formatExpires(expiresAt);
  return (
    <Layout
      preview={`${inviterName} invited you to ${organizationName} on Honeydew`}
      footerNote={`If you don't recognize ${inviterEmail}, you can safely ignore this invitation.`}
    >
      <Heading
        style={{
          margin: "0 0 16px 0",
          fontSize: 24,
          fontWeight: 400,
          color: brand.text,
          lineHeight: 1.25,
        }}
      >
        You're invited to {organizationName}
      </Heading>
      <Text
        style={{
          margin: "0 0 16px 0",
          fontSize: 15,
          color: brand.text,
          lineHeight: 1.55,
        }}
      >
        <strong>{inviterName}</strong> ({inviterEmail}) invited you to join{" "}
        <strong>{organizationName}</strong> on Honeydew as a {role}.
      </Text>
      <Text
        style={{
          margin: "0 0 24px 0",
          fontSize: 15,
          color: brand.text,
          lineHeight: 1.55,
        }}
      >
        Honeydew helps your household stay on top of home maintenance, warranties, documents, and
        seasonal tasks — together.
      </Text>
      <Section style={{ paddingBottom: 24 }}>
        <BrandedButton href={inviteUrl}>Accept invitation</BrandedButton>
      </Section>
      {expiry ? (
        <Text
          style={{
            margin: "0 0 12px 0",
            fontSize: 13,
            color: brand.textMuted,
          }}
        >
          This invitation expires on {expiry}.
        </Text>
      ) : null}
      <Text
        style={{
          margin: 0,
          fontSize: 12,
          color: brand.textMuted,
          lineHeight: 1.55,
          wordBreak: "break-all",
        }}
      >
        Or paste this URL into your browser:
        <br />
        {inviteUrl}
      </Text>
    </Layout>
  );
}

export default OrgInvitationEmail;
