import { Link } from "wouter";

export default function Privacy() {
  return (
    <div className="legal-page">
      <div className="legal-card">
        <div className="brand-lockup" aria-label="Morrow">
          <span className="brand-wordmark">morrow</span>
        </div>
        <h1>Privacy policy</h1>
        <p className="legal-updated">Last updated 2026-11-25</p>

        <p>
          Morrow is a personal finance app built and operated by Marcelo Cortez for his own
          household's use. It is not a commercial product, and accounts are created by Marcelo
          directly - there is no public sign-up. This page describes, in plain language, what data
          the app collects and how it's handled.
        </p>

        <h2>What's collected</h2>
        <p>Account holders' data includes:</p>
        <ul>
          <li>Email address and password (for sign-in).</li>
          <li>Display name and currency display preference.</li>
          <li>
            Financial data you enter yourself: accounts, bills, transactions, and investment
            positions.
          </li>
          <li>
            Financial data synced from connected services, where you've explicitly connected
            them: bank account balances and transactions (via Enable Banking, a licensed PSD2
            account-information provider) and crypto account balances and transactions (via
            Coinbase).
          </li>
        </ul>

        <h2>How bank and crypto connections work</h2>
        <p>
          Connections to Nordea, Novo Banco, Coinbase, or any other institution are{" "}
          <strong>read-only</strong>. Nothing in this app can move money, initiate a payment, or
          place a trade. Your bank login credentials are never seen by this app - connecting a
          bank redirects you to the bank's own login/consent screen, and this app only ever
          receives a limited, revocable access reference afterward, not your password.
        </p>
        <p>
          Those access references are encrypted before being stored, using a key that is kept
          separately from the database itself, so that database access alone isn't enough to use
          them.
        </p>

        <h2>Where data is stored</h2>
        <p>
          Data is stored in a Supabase (PostgreSQL) database and the app itself runs on Vercel.
          Access to your financial data is restricted to your own household - if you share your
          household with another person, they can see and add to the same data you can, once they
          accept the invitation.
        </p>

        <h2>Sharing with third parties</h2>
        <p>
          Data is not sold, and is not shared with advertisers or data brokers. It is only sent to
          the services this app is built on and that you've chosen to connect: Supabase (database
          hosting), Vercel (application hosting), Enable Banking (bank connections), and Coinbase
          (crypto connections).
        </p>

        <h2>Retention and deletion</h2>
        <p>
          Data is kept for as long as your account exists. You can ask Marcelo directly to delete
          your account and all associated data at any time.
        </p>

        <h2>Questions</h2>
        <p>
          This app is operated by one person for personal use, not a company - if you have
          questions about this policy or your data, reach out directly.
        </p>

        <Link href="/" className="text-button legal-back">
          ← Back to Morrow
        </Link>
      </div>
    </div>
  );
}
