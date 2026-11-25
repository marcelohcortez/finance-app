import { Link } from "wouter";

export default function Terms() {
  return (
    <div className="legal-page">
      <div className="legal-card">
        <div className="brand-lockup" aria-label="Morrow">
          <span className="brand-wordmark">morrow</span>
        </div>
        <h1>Terms of service</h1>
        <p className="legal-updated">Last updated 2026-11-25</p>

        <p>
          Morrow is a personal project built and operated by Marcelo Cortez to track his own
          household's finances. It is not offered as a commercial service to the public, and
          access is by invitation only - there is no public sign-up.
        </p>

        <h2>What this app does</h2>
        <p>
          Morrow lets account holders record and view financial information - accounts, bills,
          transactions, and investments - either entered manually or synced read-only from
          connected services such as a bank (via Enable Banking) or a crypto exchange (via
          Coinbase).
        </p>

        <h2>Read-only, always</h2>
        <p>
          No part of this app can move money, initiate a payment, place a trade, or otherwise
          instruct a connected bank or exchange to do anything beyond reporting balances and
          transaction history. Any connection you make can be disconnected at any time from the
          app's Settings page.
        </p>

        <h2>No warranty</h2>
        <p>
          This app is provided as-is, as a personal project, without warranty of any kind. It may
          have bugs, downtime, or data that doesn't update as expected. It is not a substitute for
          your bank's own statements or official records, and financial decisions shouldn't be
          made on the basis of this app alone.
        </p>

        <h2>Acceptable use</h2>
        <p>
          Account access is for the household it was created for. Don't attempt to access another
          household's data, or use the app's connected-service credentials for anything outside
          what the app itself does.
        </p>

        <h2>Changes</h2>
        <p>
          Since this is a personal project under active development, these terms and the app
          itself may change at any time.
        </p>

        <Link href="/" className="text-button legal-back">
          ← Back to Morrow
        </Link>
      </div>
    </div>
  );
}
