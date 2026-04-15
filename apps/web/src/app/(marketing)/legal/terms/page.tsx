import type { Metadata } from "next";
import { LegalPage } from "../_components/legal-page";

export const metadata: Metadata = {
  title: "Terms — honeydew",
  description: "Terms of use for the Honeydew private beta.",
};

export default function TermsPage() {
  return (
    <LegalPage title="Terms">
      <p>
        Honeydew is in private beta. This page is a placeholder while we finalize
        full terms of service for launch. The notes below describe the
        understanding between Honeydew and beta participants today.
      </p>

      <h2>Beta access</h2>
      <p>
        Access is by invitation. We may add features, change features, or remove
        features without notice during the beta. We will let you know in advance
        before any change that would result in data loss.
      </p>

      <h2>Your content</h2>
      <p>
        The data you put into Honeydew belongs to you. You grant Honeydew the
        permission necessary to store, sync, and display it back to you and the
        members of your home. We do not claim ownership of your content.
      </p>

      <h2>Acceptable use</h2>
      <p>
        Use Honeydew for managing your own home, with the people in it.
        Don't use Honeydew to harm others, store unlawful content, or attempt to
        access another household's data. We may suspend access for violations.
      </p>

      <h2>No warranty during beta</h2>
      <p>
        Honeydew is provided "as is" during the beta period. We work hard to keep
        the service reliable and your data safe, but we cannot guarantee that
        beta features will be free of bugs. Keep important documents in a second
        location until full launch.
      </p>

      <h2>How to reach us</h2>
      <p>
        For questions about these terms, email{" "}
        <a href="mailto:hello@honeydew.app">hello@honeydew.app</a>.
      </p>

      <p className="text-xs text-aether-text-muted/70">
        Last updated: 2026-04-15. Placeholder version pending formal terms.
      </p>
    </LegalPage>
  );
}
