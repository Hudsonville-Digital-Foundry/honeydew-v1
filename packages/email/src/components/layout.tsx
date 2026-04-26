import {
  Body,
  Container,
  Head,
  Hr,
  Html,
  Preview,
  Section,
  Tailwind,
  Text,
} from "@react-email/components";
import type { ReactNode } from "react";
import { APP_URL, brand, fontStack } from "../theme";

type LayoutProps = {
  preview: string;
  children: ReactNode;
  footerNote?: string;
};

export function Layout({ preview, children, footerNote }: LayoutProps) {
  return (
    <Html lang="en">
      <Head />
      <Preview>{preview}</Preview>
      <Tailwind>
        <Body
          style={{
            margin: 0,
            padding: 0,
            backgroundColor: brand.background,
            fontFamily: fontStack,
            color: brand.text,
          }}
        >
          <Container
            style={{
              maxWidth: 560,
              margin: "0 auto",
              padding: "32px 16px",
            }}
          >
            <Section style={{ paddingBottom: 16 }}>
              <Text
                style={{
                  margin: 0,
                  fontSize: 18,
                  fontWeight: 700,
                  color: brand.primary,
                  letterSpacing: "-0.01em",
                }}
              >
                honeydew
              </Text>
            </Section>

            <Section
              style={{
                backgroundColor: brand.surface,
                borderRadius: 12,
                border: `1px solid ${brand.border}`,
                padding: "32px 36px",
              }}
            >
              {children}
            </Section>

            <Section style={{ paddingTop: 20 }}>
              <Hr
                style={{
                  border: "none",
                  borderTop: `1px solid ${brand.border}`,
                  margin: "0 0 16px 0",
                }}
              />
              <Text
                style={{
                  margin: 0,
                  fontSize: 12,
                  color: brand.textMuted,
                  lineHeight: 1.5,
                }}
              >
                {footerNote ??
                  `You're receiving this from Honeydew, your home management companion.`}
              </Text>
              <Text
                style={{
                  margin: "8px 0 0 0",
                  fontSize: 12,
                  color: brand.textMuted,
                }}
              >
                <a href={APP_URL} style={{ color: brand.textMuted, textDecoration: "underline" }}>
                  honeydewdone.app
                </a>
              </Text>
            </Section>
          </Container>
        </Body>
      </Tailwind>
    </Html>
  );
}
