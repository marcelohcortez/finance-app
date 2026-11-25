import {
  getExchangeRates,
  listAccounts as listCoinbaseAccounts,
  listTransactions as listCoinbaseTransactions,
  type CoinbaseTransaction,
} from "./coinbase.js";
import { getBalances, getSession, getTransactions } from "./enablebanking.js";
import { decryptSecret } from "./secretBox.js";
import { supabaseAdmin } from "./supabaseAdmin.js";

// Must match client/src/lib/currency.ts's CurrencyCode - duplicated rather than shared since api/
// and client/src are separate build contexts.
const SUPPORTED_CURRENCIES = ["SEK", "BRL", "EUR", "USD"] as const;

export type SyncResult = { connectionId: string; accountsSynced: number; transactionsSynced: number };
export type SyncError = { connectionId: string; message: string };
export type SyncSummary = { results: SyncResult[]; errors: SyncError[] };

// ---------- pure mapping helpers (tested in syncAccounts.test.ts) ----------

export type NormalizedTransaction = {
  externalId: string;
  amount: number;
  direction: "credit" | "debit";
  description: string | null;
  date: string;
};

// Enable Banking's balances array can hold several balance types with no single documented "the"
// balance. Confirmed with a real Novo Banco account that "closing booked" (CLBD) can read 0 while
// "interim available" (ITAV) - the actual real-time spendable figure - reads the true balance, so
// ITAV is preferred first; CLBD (closer to an official bank-statement figure on accounts where the
// two don't diverge) is the fallback, then the first entry.
export function pickPrimaryBalance(
  balances: { name: string; amount: number; currency: string; balanceType: string }[],
): { amount: number; currency: string } | null {
  if (balances.length === 0) return null;
  const interimAvailable = balances.find((b) => b.balanceType === "ITAV" || /interim available/i.test(b.name));
  const closingBooked = balances.find((b) => b.balanceType === "CLBD" || /closing booked/i.test(b.name));
  const chosen = interimAvailable ?? closingBooked ?? balances[0];
  return { amount: chosen.amount, currency: chosen.currency };
}

// Keeps only the currencies this app actually offers (see SUPPORTED_CURRENCIES), parsed to
// numbers, dropping anything Coinbase didn't quote a rate for.
export function extractReferencePrices(rates: Record<string, string>): Record<string, number> {
  const result: Record<string, number> = {};
  for (const currency of SUPPORTED_CURRENCIES) {
    const rate = rates[currency];
    if (rate === undefined) continue;
    const parsed = Number(rate);
    if (!Number.isNaN(parsed)) result[currency] = parsed;
  }
  return result;
}

// Returns null for zero-amount entries (Coinbase's transaction history includes non-monetary
// events - e.g. pending requests - that aren't real money movements) since the transactions table
// requires amount > 0, same as a real deposit/withdrawal/trade would.
export function mapCoinbaseTransaction(tx: CoinbaseTransaction): NormalizedTransaction | null {
  const amount = Number(tx.amount.amount);
  if (amount === 0) return null;
  return {
    externalId: tx.id,
    amount: Math.abs(amount),
    direction: amount >= 0 ? "credit" : "debit",
    description: tx.type,
    date: tx.created_at,
  };
}

// Field names confirmed against a real response from Enable Banking's Nordea integration
// 2026-11-25 (see BANK_CONNECTIONS_RESEARCH.md) - snake_case throughout, not the camelCase
// originally guessed from generic Berlin Group docs, which silently dropped every real transaction
// (0 synced out of 145 returned) until this was fixed. transaction_id was null in the real
// response; entry_reference is what's actually populated and stable. remittance_information is an
// array of strings, not a single string. Defensive/nullable throughout; returns null for anything
// that doesn't match so one malformed record can't crash the whole sync.
export function mapEnableBankingTransaction(tx: Record<string, unknown>): NormalizedTransaction | null {
  const transactionAmount = tx.transaction_amount as { amount?: string; currency?: string } | undefined;
  const rawAmount = transactionAmount?.amount;
  const externalId = (tx.entry_reference as string | undefined) ?? (tx.transaction_id as string | undefined);
  const date = (tx.booking_date as string | undefined) ?? (tx.value_date as string | undefined);
  if (typeof externalId !== "string" || typeof rawAmount !== "string" || typeof date !== "string") return null;

  const amount = Number(rawAmount);
  if (Number.isNaN(amount) || amount === 0) return null;

  const creditDebitIndicator = tx.credit_debit_indicator;
  const direction: "credit" | "debit" =
    creditDebitIndicator === "CRDT" ? "credit" : creditDebitIndicator === "DBIT" ? "debit" : amount >= 0 ? "credit" : "debit";

  const remittance = tx.remittance_information;
  const description = Array.isArray(remittance) && remittance.length > 0
    ? remittance.filter((part): part is string => typeof part === "string").join(" ")
    : ((tx.creditor as { name?: string } | null)?.name ?? (tx.debtor as { name?: string } | null)?.name ?? null);

  return { externalId, amount: Math.abs(amount), direction, description, date };
}

// ---------- DB orchestration ----------

type AccountUpsertInput = {
  householdId: string;
  userId: string;
  existingLocalAccountId: string | null;
  linkId: string;
  name: string;
  type: "bank" | "crypto";
  currency: string;
  balance: number;
  institution: string | null;
  source: "enablebanking" | "coinbase";
  referencePrices?: Record<string, number>;
};

async function upsertLocalAccount(input: AccountUpsertInput): Promise<string> {
  if (input.existingLocalAccountId) {
    await supabaseAdmin
      .from("accounts")
      .update({ name: input.name, current_balance: input.balance, reference_prices: input.referencePrices ?? null })
      .eq("id", input.existingLocalAccountId);
    return input.existingLocalAccountId;
  }

  const { data, error } = await supabaseAdmin
    .from("accounts")
    .insert({
      user_id: input.userId,
      household_id: input.householdId,
      name: input.name,
      type: input.type,
      currency: input.currency,
      current_balance: input.balance,
      institution: input.institution,
      source: input.source,
      reference_prices: input.referencePrices ?? null,
    })
    .select("id")
    .single();
  if (error || !data) throw new Error(error?.message ?? "Could not create the synced account");

  await supabaseAdmin.from("external_account_links").update({ local_account_id: data.id }).eq("id", input.linkId);
  return data.id;
}

async function upsertTransactions(
  accountId: string,
  householdId: string,
  userId: string,
  source: "enablebanking" | "coinbase",
  transactions: NormalizedTransaction[],
): Promise<number> {
  if (transactions.length === 0) return 0;
  const rows = transactions.map((tx) => ({
    user_id: userId,
    household_id: householdId,
    account_id: accountId,
    amount: tx.amount,
    direction: tx.direction,
    description: tx.description,
    date: tx.date,
    source,
    external_id: tx.externalId,
    synced: true,
  }));
  // onConflict matches the partial unique index from migration 022 - re-running the sync updates
  // rather than duplicates.
  const { error } = await supabaseAdmin.from("transactions").upsert(rows, { onConflict: "account_id,external_id" });
  if (error) throw new Error(error.message);
  return rows.length;
}

async function getOrCreateLink(connectionId: string, householdId: string, externalAccountId: string, rawMetadata: unknown) {
  const { data: existing } = await supabaseAdmin
    .from("external_account_links")
    .select("*")
    .eq("connection_id", connectionId)
    .eq("external_account_id", externalAccountId)
    .maybeSingle();
  if (existing) return existing;

  const { data: created, error } = await supabaseAdmin
    .from("external_account_links")
    .insert({ household_id: householdId, connection_id: connectionId, external_account_id: externalAccountId, raw_metadata: rawMetadata ?? {} })
    .select("*")
    .single();
  if (error || !created) throw new Error(error?.message ?? "Could not link the synced account");
  return created;
}

export async function syncEnableBankingConnection(connection: {
  id: string;
  household_id: string;
  created_by: string;
  institution_name: string | null;
  provider_session_id_encrypted: string | null;
}): Promise<SyncResult> {
  const { data: existingLinks, error } = await supabaseAdmin
    .from("external_account_links")
    .select("*")
    .eq("connection_id", connection.id);
  if (error) throw new Error(error.message);

  // Re-check the session for accounts that weren't confirmed yet when the connection was first
  // created. Confirmed via a live diagnostic 2026-11-25 (checked the raw response, both the
  // "accounts" and "accounts_data" fields, not just one): a session can come back fully
  // "AUTHORIZED" with zero accounts attached on Enable Banking's own side, even when the PSU
  // reports having selected an account during consent (seen with a real Novo Banco connection,
  // Marcelo confirmed he selected one) - this recheck covers the case where accounts show up
  // later, but can't invent a selection Enable Banking itself never recorded.
  let links = existingLinks;
  if (connection.provider_session_id_encrypted) {
    try {
      const session = await getSession(decryptSecret(connection.provider_session_id_encrypted));
      const knownUids = new Set((existingLinks ?? []).map((link) => link.external_account_id));
      const newUids = session.accountUids.filter((uid) => !knownUids.has(uid));
      if (newUids.length > 0) {
        const { error: insertError } = await supabaseAdmin.from("external_account_links").insert(
          newUids.map((uid) => ({ household_id: connection.household_id, connection_id: connection.id, external_account_id: uid, raw_metadata: {} })),
        );
        if (insertError) throw new Error(insertError.message);
        const { data: refreshed, error: refetchError } = await supabaseAdmin
          .from("external_account_links")
          .select("*")
          .eq("connection_id", connection.id);
        if (refetchError) throw new Error(refetchError.message);
        links = refreshed;
      }
    } catch {
      // Session may be expired/closed - fall through and sync whatever links already exist.
    }
  }

  let transactionsSynced = 0;
  for (const link of links ?? []) {
    if (link.ignored) continue;
    const balances = await getBalances(link.external_account_id);
    const balance = pickPrimaryBalance(balances);

    const metadata = link.raw_metadata as { name?: string; product?: string } | null;
    const accountId = await upsertLocalAccount({
      householdId: connection.household_id,
      userId: connection.created_by,
      existingLocalAccountId: link.local_account_id,
      linkId: link.id,
      // metadata.name is the account HOLDER's name (e.g. "AZZAM,ANA PAULA" on a joint account) -
      // not a useful account label. The institution name (e.g. "Nordea") is what the dashboard
      // should show, matching how Coinbase accounts are named by ticker rather than Coinbase's own
      // inconsistent account.name.
      name: connection.institution_name ?? metadata?.product ?? "Bank account",
      type: "bank",
      currency: balance?.currency ?? "EUR",
      balance: balance?.amount ?? 0,
      institution: connection.institution_name,
      source: "enablebanking",
    });

    const dateFrom = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const { transactions } = await getTransactions(link.external_account_id, { dateFrom });
    const normalized = transactions.map(mapEnableBankingTransaction).filter((tx): tx is NormalizedTransaction => tx !== null);
    transactionsSynced += await upsertTransactions(accountId, connection.household_id, connection.created_by, "enablebanking", normalized);
  }

  const syncedCount = (links ?? []).filter((link) => !link.ignored).length;
  return { connectionId: connection.id, accountsSynced: syncedCount, transactionsSynced };
}

// Coinbase has no per-connection OAuth session (the API key is a single static credential - see
// api/_lib/coinbase.ts) - this ensures the one external_connections row used to anchor its
// account links and show status in Settings exists, auto-creating it on first run rather than
// requiring a UI flow that wouldn't mean anything for a static key.
async function ensureCoinbaseConnection(householdId: string, ownerUserId: string): Promise<{ id: string; status: string } | null> {
  const { data: existing, error } = await supabaseAdmin
    .from("external_connections")
    .select("id, status")
    .eq("household_id", householdId)
    .eq("provider", "coinbase")
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (existing) return existing;

  const { data: created, error: insertError } = await supabaseAdmin
    .from("external_connections")
    .insert({ household_id: householdId, provider: "coinbase", institution_name: "Coinbase", status: "active", created_by: ownerUserId })
    .select("id, status")
    .single();
  if (insertError || !created) throw new Error(insertError?.message ?? "Could not create the Coinbase connection");
  return created;
}

// A standing record of "how much of this coin did I hold, and when" - written only when the
// quantity actually changes (never on a price-only change, never every sync run), so Marcelo can
// query it directly from the DB later. One row per coin per change, never a cross-coin total.
async function recordCryptoHistoryIfChanged(accountId: string, householdId: string, assetSymbol: string, quantity: number): Promise<void> {
  const { data: latest } = await supabaseAdmin
    .from("crypto_balance_history")
    .select("quantity")
    .eq("account_id", accountId)
    .order("recorded_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (latest && Number(latest.quantity) === quantity) return;

  const { error } = await supabaseAdmin
    .from("crypto_balance_history")
    .insert({ account_id: accountId, household_id: householdId, asset_symbol: assetSymbol, quantity });
  if (error) throw new Error(error.message);
}

export async function syncCoinbase(householdId: string, ownerUserId: string): Promise<SyncResult | null> {
  const connection = await ensureCoinbaseConnection(householdId, ownerUserId);
  if (!connection || connection.status !== "active") return null; // disconnected via Settings - skip until reactivated

  const accounts = await listCoinbaseAccounts();
  let transactionsSynced = 0;
  for (const account of accounts) {
    const link = await getOrCreateLink(connection.id, householdId, account.id, account);

    let referencePrices: Record<string, number> | undefined;
    try {
      referencePrices = extractReferencePrices(await getExchangeRates(account.currency.code));
    } catch {
      // Not fatal - the balance itself still syncs, just without a converted-value display
      // until the next run.
    }

    const accountId = await upsertLocalAccount({
      householdId,
      userId: ownerUserId,
      existingLocalAccountId: link.local_account_id,
      linkId: link.id,
      // Coinbase's own account.name is locale-dependent and inconsistent ("DOGE Wallet" in
      // English, "Cartera de BTC" in Spanish) - the currency ticker is a cleaner, stable display
      // name and matches how the dashboard already labels crypto elsewhere (BTC, ETH, ...).
      name: account.currency.code,
      type: "crypto",
      currency: account.currency.code,
      balance: Number(account.balance.amount),
      institution: "Coinbase",
      source: "coinbase",
      referencePrices,
    });

    await recordCryptoHistoryIfChanged(accountId, householdId, account.currency.code, Number(account.balance.amount));

    const { transactions } = await listCoinbaseTransactions(account.id);
    const normalized = transactions.map(mapCoinbaseTransaction).filter((tx): tx is NormalizedTransaction => tx !== null);
    transactionsSynced += await upsertTransactions(accountId, householdId, ownerUserId, "coinbase", normalized);
  }

  return { connectionId: connection.id, accountsSynced: accounts.length, transactionsSynced };
}

// Best-effort bookkeeping for the "synced N times today" count shown in Settings - counts an
// attempt (whether or not it actually changed anything, or even succeeded), since a call to the
// bank's API consumes its rate limit regardless of what our own code does with the response
// afterward. Never lets a logging failure fail the sync itself.
async function logSyncAttempt(householdId: string, triggeredBy: "cron" | "manual"): Promise<void> {
  try {
    await supabaseAdmin.from("account_sync_log").insert({ household_id: householdId, triggered_by: triggeredBy });
  } catch {
    // Non-critical - see comment above.
  }
}

export async function getTodaySyncCount(householdId: string): Promise<number> {
  const since = new Date();
  since.setUTCHours(0, 0, 0, 0);
  const { count, error } = await supabaseAdmin
    .from("account_sync_log")
    .select("*", { count: "exact", head: true })
    .eq("household_id", householdId)
    .gte("synced_at", since.toISOString());
  if (error) throw new Error(error.message);
  return count ?? 0;
}

// `householdId` scopes a run to one household (the manual "Sync now" button, triggered by a signed
// -in user, should only ever touch their own data) - omitted, it syncs every household, which is
// what the daily cron does. `triggeredBy` is only for the account_sync_log entry.
export async function syncAllConnections(options?: { householdId?: string; triggeredBy?: "cron" | "manual" }): Promise<SyncSummary> {
  const triggeredBy = options?.triggeredBy ?? "cron";
  const results: SyncResult[] = [];
  const errors: SyncError[] = [];
  const attempted = new Set<string>();

  const coinbaseHouseholdId = process.env.COINBASE_HOUSEHOLD_ID;
  if (
    process.env.COINBASE_API_KEY_NAME &&
    coinbaseHouseholdId &&
    process.env.COINBASE_OWNER_USER_ID &&
    (!options?.householdId || options.householdId === coinbaseHouseholdId)
  ) {
    attempted.add(coinbaseHouseholdId);
    try {
      const result = await syncCoinbase(coinbaseHouseholdId, process.env.COINBASE_OWNER_USER_ID);
      if (result) results.push(result);
    } catch (err) {
      errors.push({ connectionId: "coinbase", message: err instanceof Error ? err.message : "Coinbase sync failed" });
    }
  }

  let query = supabaseAdmin
    .from("external_connections")
    .select("id, household_id, created_by, institution_name, provider_session_id_encrypted")
    .eq("provider", "enablebanking")
    .eq("status", "active");
  if (options?.householdId) query = query.eq("household_id", options.householdId);
  const { data: connections, error } = await query;
  if (error) throw new Error(error.message);

  for (const connection of connections ?? []) {
    attempted.add(connection.household_id);
    try {
      results.push(await syncEnableBankingConnection(connection));
    } catch (err) {
      errors.push({ connectionId: connection.id, message: err instanceof Error ? err.message : "Sync failed" });
    }
  }

  // A household that asked for a sync but had nothing to sync (no active connections yet) still
  // counts as an attempt for the button's own count, even though nothing above touched it.
  if (options?.householdId) attempted.add(options.householdId);

  for (const householdId of Array.from(attempted)) {
    await logSyncAttempt(householdId, triggeredBy);
  }

  return { results, errors };
}
