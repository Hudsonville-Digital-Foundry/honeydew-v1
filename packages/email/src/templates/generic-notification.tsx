import { Heading, Section, Text } from "@react-email/components";
import { BrandedButton } from "../components/branded-button";
import { Layout } from "../components/layout";
import { APP_URL, brand } from "../theme";

export type GenericNotificationEmailProps = {
  title: string;
  body?: string;
  link?: string;
  category?: string;
};

export const genericNotificationSubject = (props: GenericNotificationEmailProps) => props.title;

export function GenericNotificationEmail({ title, body, link }: GenericNotificationEmailProps) {
  const href = link
    ? link.startsWith("http")
      ? link
      : `${APP_URL}${link.startsWith("/") ? link : `/${link}`}`
    : null;

  return (
    <Layout preview={title} footerNote="You can change what we send from notification settings.">
      <Heading
        style={{
          margin: "0 0 16px 0",
          fontSize: 22,
          fontWeight: 400,
          color: brand.text,
          lineHeight: 1.25,
        }}
      >
        {title}
      </Heading>
      {body ? (
        <Text style={{ margin: "0 0 24px 0", fontSize: 15, color: brand.text, lineHeight: 1.55 }}>
          {body}
        </Text>
      ) : null}
      {href ? (
        <Section style={{ paddingBottom: 24 }}>
          <BrandedButton href={href}>Take a look →</BrandedButton>
        </Section>
      ) : null}
    </Layout>
  );
}

export default GenericNotificationEmail;
