import { Heading, Section, Text } from "@react-email/components";
import { BrandedButton } from "../components/branded-button";
import { Layout } from "../components/layout";
import { brand } from "../theme";

export type PasswordResetEmailProps = {
  email: string;
  url: string;
  expiresIn?: string;
};

export const passwordResetSubject = (_props: PasswordResetEmailProps) =>
  "Reset your Honeydew password";

export function PasswordResetEmail({
  email = "you@example.com",
  url = "https://honeydewdone.app/reset-password?token=preview",
  expiresIn = "1 hour",
}: PasswordResetEmailProps) {
  return (
    <Layout
      preview="Reset your Honeydew password"
      footerNote={`This reset was requested for ${email}. If that wasn't you, you can ignore this email — your password won't change.`}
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
        Reset your password
      </Heading>
      <Text
        style={{
          margin: "0 0 24px 0",
          fontSize: 15,
          color: brand.text,
          lineHeight: 1.55,
        }}
      >
        Click the button below to choose a new password. The link expires in {expiresIn} and can
        only be used once.
      </Text>
      <Section style={{ paddingBottom: 24 }}>
        <BrandedButton href={url}>Reset password</BrandedButton>
      </Section>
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
        {url}
      </Text>
    </Layout>
  );
}

export default PasswordResetEmail;
