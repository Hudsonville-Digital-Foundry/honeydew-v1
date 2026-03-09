import { Text, Link } from "@react-email/components";
import { BaseLayout } from "./base-layout";

interface InvitationEmailProps {
  inviterName: string;
  homeName: string;
  inviteUrl: string;
}

const heading = { fontSize: "20px", fontWeight: "600" as const, lineHeight: "28px", margin: "0 0 12px" };
const paragraph = { fontSize: "14px", lineHeight: "24px", color: "#27272a", margin: "0 0 24px" };
const button = { backgroundColor: "#18181b", borderRadius: "8px", color: "#ffffff", display: "inline-block" as const, fontSize: "14px", fontWeight: "500" as const, lineHeight: "1", padding: "12px 24px", textDecoration: "none" };
const muted = { fontSize: "12px", lineHeight: "20px", color: "#71717a", margin: "24px 0 0" };

export function InvitationEmail({ inviterName, homeName, inviteUrl }: InvitationEmailProps) {
  return (
    <BaseLayout preview={`${inviterName} invited you to ${homeName}`}>
      <Text style={heading}>You&apos;ve been invited</Text>
      <Text style={paragraph}>
        {inviterName} invited you to collaborate on <strong>{homeName}</strong> in Honeydew.
      </Text>
      <Link href={inviteUrl} style={button}>
        Accept invitation
      </Link>
      <Text style={muted}>
        This link expires in 7 days.
      </Text>
    </BaseLayout>
  );
}

export default InvitationEmail;
