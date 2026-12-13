import type { Metadata } from "next";
import { SimpleNav } from "@/components/chrome";

export const metadata: Metadata = { title: "Terms and Conditions" };

export default function TermsPage() {
  return (
    <>
      <SimpleNav />
      <main className="app">
        <div className="wrap legal">
          <p className="kicker mono">Legal</p>
          <h1 style={{ marginTop: 12 }}>Terms and Conditions</h1>
          <p className="lead">The terms for using Cornice &amp; Query. This is a plain-language draft; have it reviewed before launch.</p>

          <h2>Using CQ</h2>
          <p>Cornice &amp; Query is a resource hub for the builds featured on our channels. You may browse the site, download the code we publish, and use the live demos to learn and build your own projects.</p>

          <h2>Accounts</h2>
          <p>You are responsible for keeping your login details safe and for activity under your account. Give accurate information when you sign up, and do not attempt to access other people&rsquo;s accounts or the admin area.</p>

          <h2>Referrals and points</h2>
          <ul>
            <li>You may share your referral link honestly. Do not spam it or create fake accounts.</li>
            <li>Points are awarded only after we review and approve a qualifying referral, at our discretion.</li>
            <li>Points have no cash value and may be adjusted or removed if we find abuse.</li>
          </ul>

          <h2>Code and content</h2>
          <p>Code we publish is provided for learning and personal use, as is, without warranty. Our branding, written content and designs remain ours unless stated otherwise.</p>

          <h2>The AI assistant</h2>
          <p>The assistant gives general information and can be wrong. It is not professional advice, and quotes, prices or timelines are only confirmed by us directly.</p>

          <h2>Acceptable use</h2>
          <p>Do not misuse the site: no attempts to break security, overload the service, scrape in bulk, or submit unlawful or harmful content through our forms or chat.</p>

          <h2>Changes</h2>
          <p>We may update these terms as the site grows. Continued use after a change means you accept the updated terms.</p>

          <h2>Contact</h2>
          <p>Questions? Reach us through the CQ WhatsApp channel linked across the site.</p>
        </div>
      </main>
    </>
  );
}
