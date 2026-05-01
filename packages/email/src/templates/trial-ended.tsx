import { Heading, Section, Text } from "@react-email/components";
import { BrandedButton } from "../components/branded-button";
import { Layout } from "../components/layout";
import { brand } from "../theme";

export type TrialEndedEmailProps = {
  name?: string;
  organizationName?: string;
  upgradeUrl: string;
};

export const trialEndedSubject = (_props: TrialEndedEmailProps) => "Your Honeydew trial has ended";

export function TrialEndedEmail({
  name,
  organizationName,
  upgradeUrl = "https://honeydewdone.app/upgrade",
}: TrialEndedEmailProps) {
  const greeting = name ? `Hi ${name},` : "Hi there,";
  const household = organizationName ?? "your household";

  return (
    <Layout
      preview="Your Honeydew trial has ended — pick a plan to keep everything you've added."
      footerNote="You can pick up right where you left off. Your homes, tasks, and records are still here — Free just keeps them to one home."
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
        Your trial has ended
      </Heading>
      <Text
        style={{
          margin: "0 0 16px 0",
          fontSize: 15,
          color: brand.text,
          lineHeight: 1.55,
        }}
      >
        {greeting}
      </Text>
      <Text
        style={{
          margin: "0 0 16px 0",
          fontSize: 15,
          color: brand.text,
          lineHeight: 1.55,
        }}
      >
        Your seven-day Family trial for {household} just wrapped. Nothing's been deleted — every
        room, task, warranty, and document you've added is still right where you left it.
      </Text>
      <Text
        style={{
          margin: "0 0 24px 0",
          fontSize: 15,
          color: brand.text,
          lineHeight: 1.55,
        }}
      >
        You're now on the Free tier, which keeps one home and one member. If you'd like to keep
        managing everything together — additional homes, household members, more storage — you can
        upgrade in a couple of clicks.
      </Text>
      <Section style={{ paddingBottom: 24 }}>
        <BrandedButton href={upgradeUrl}>Pick a plan</BrandedButton>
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
        {upgradeUrl}
      </Text>
    </Layout>
  );
}

export default TrialEndedEmail;
