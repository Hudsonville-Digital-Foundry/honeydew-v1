import type { Metadata } from "next";
import { JetBrains_Mono, Merriweather, Source_Serif_4 } from "next/font/google";
import { QueryProvider } from "@/lib/providers/query-provider";
import "./globals.css";

const merriweather = Merriweather({
  subsets: ["latin"],
  weight: ["300", "400", "700"],
  variable: "--font-merriweather",
  display: "swap",
});

const sourceSerif = Source_Serif_4({
  subsets: ["latin"],
  weight: ["400", "600", "700"],
  variable: "--font-source-serif",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-jetbrains",
  display: "swap",
});

const SITE_TITLE = "Honeydew — the binder your house has been missing";
const SITE_DESCRIPTION =
  "Honeydew is your home's living record — tasks, maintenance, warranties, and history in one place. Yours while you live there. Theirs when you sell.";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL ?? "https://honeydewdone.app"),
  title: {
    default: SITE_TITLE,
    template: "%s · Honeydew",
  },
  description: SITE_DESCRIPTION,
  openGraph: {
    type: "website",
    siteName: "Honeydew",
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    url: "/",
    locale: "en_US",
  },
  twitter: {
    card: "summary_large_image",
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
  },
  // The OG image at apps/web/src/app/opengraph-image.tsx is auto-attached by
  // Next.js to both openGraph.images and twitter.images.
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={`${merriweather.variable} ${sourceSerif.variable} ${jetbrainsMono.variable}`}
    >
      <body>
        <QueryProvider>{children}</QueryProvider>
      </body>
    </html>
  );
}
