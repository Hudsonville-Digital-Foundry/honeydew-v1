import { Heading, Section, Text } from "@react-email/components";
import { BrandedButton } from "../components/branded-button";
import { Layout } from "../components/layout";
import { brand } from "../theme";

export type MagicLinkEmailProps = {
  email: string;
  url: string;
  expiresIn?: string;
};

export const magicLinkSubject = (_props: MagicLinkEmailProps) => "Your Honeydew sign-in link";

export function MagicLinkEmail({
  email = "you@example.com",
  url = "https://honeydewdone.app/auth/magic-link?token=preview",
  expiresIn = "5 minutes",
}: MagicLinkEmailProps) {
  return (
    <Layout
      preview="Your sign-in link for Honeydew"
      footerNote={`This link was requested for ${email}. If that wasn't you, you can ignore this email.`}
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
        Sign in to Honeydew
      </Heading>
      <Text
        style={{
          margin: "0 0 24px 0",
          fontSize: 15,
          color: brand.text,
          lineHeight: 1.55,
        }}
      >
        Click the button below to sign in. The link expires in {expiresIn} and can only be used
        once.
      </Text>
      <Section style={{ paddingBottom: 24 }}>
        <BrandedButton href={url}>Sign in</BrandedButton>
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

export default MagicLinkEmail;
