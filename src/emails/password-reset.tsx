import { Text, Link } from "@react-email/components";
import { BaseLayout } from "./base-layout";

interface PasswordResetEmailProps {
  url: string;
}

const heading = { fontSize: "20px", fontWeight: "600" as const, lineHeight: "28px", margin: "0 0 12px" };
const paragraph = { fontSize: "14px", lineHeight: "24px", color: "#27272a", margin: "0 0 24px" };
const button = { backgroundColor: "#18181b", borderRadius: "8px", color: "#ffffff", display: "inline-block" as const, fontSize: "14px", fontWeight: "500" as const, lineHeight: "1", padding: "12px 24px", textDecoration: "none" };
const muted = { fontSize: "12px", lineHeight: "20px", color: "#71717a", margin: "24px 0 0" };

export function PasswordResetEmail({ url }: PasswordResetEmailProps) {
  return (
    <BaseLayout preview="Reset your Honeydew password">
      <Text style={heading}>Reset your password</Text>
      <Text style={paragraph}>
        We received a request to reset your password. Click the button below to choose a new one.
      </Text>
      <Link href={url} style={button}>
        Reset password
      </Link>
      <Text style={muted}>
        This link expires in 1 hour. If you didn&apos;t request this, you can safely ignore this email.
      </Text>
    </BaseLayout>
  );
}

export default PasswordResetEmail;
