import type { Metadata } from "next";
import { LegalPage } from "../_components/legal-page";

export const metadata: Metadata = {
  title: "Privacy — honeydew",
  description: "How Honeydew handles your manuals, receipts, and home records.",
};

export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy">
      <p>
        Honeydew is in private beta. This page is a placeholder while we finalize a full privacy
        policy for launch. The notes below describe how we handle data today, in plain language,
        with the expectation that the formal policy will replace this document before public
        release.
      </p>

      <h2>What we collect</h2>
      <p>
        When you use Honeydew during the beta, we store the data you give us — the chores,
        documents, reminders, and household members you create — alongside the email address you
        sign up with. We collect anonymous usage data (which features get used, errors that occur)
        so we can improve the product.
      </p>

      <h2>Where it lives</h2>
      <p>
        Your data is stored on Cloudflare infrastructure. It stays scoped to your home — other
        Honeydew users cannot access it. Honeydew is designed to be offline-first, so a copy of your
        data also lives on your own devices. When connectivity returns, those copies sync to the
        server.
      </p>

      <h2>Who can see it</h2>
      <p>
        The members of your home can see your home's data. Honeydew employees can access data only
        when required to support you or operate the service — for example, to investigate a bug
        you've reported. We do not sell, share, or rent your data to third parties.
      </p>

      <h2>How to reach us</h2>
      <p>
        For privacy questions during the beta, email{" "}
        <a href="mailto:privacy@honeydew.app">privacy@honeydew.app</a>. We will respond within five
        business days.
      </p>

      <p className="text-xs text-muted-foreground/70">
        Last updated: 2026-04-15. Placeholder version pending formal policy.
      </p>
    </LegalPage>
  );
}
