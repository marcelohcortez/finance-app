import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

// Encrypts bank/crypto session references and tokens before they're written to Supabase, so a
// database-only compromise (leaked service_role key, SQL injection, a misconfigured policy,
// a pg_dump leak) gets ciphertext, not something usable to call Enable Banking/Coinbase on the
// household's behalf. The key lives only here, in Vercel's environment - never in Supabase, in
// any table, or in a Postgres setting - so decrypting also requires compromising Vercel
// separately. AES-256-GCM is authenticated (tamper-evident, via its auth tag), not just
// confidentiality-only.

const KEY_B64 = process.env.CONNECTION_SECRETS_KEY;
if (!KEY_B64) {
  throw new Error("Missing CONNECTION_SECRETS_KEY server environment variable.");
}
const KEY = Buffer.from(KEY_B64, "base64");
if (KEY.length !== 32) {
  throw new Error("CONNECTION_SECRETS_KEY must base64-decode to exactly 32 bytes (AES-256).");
}

// Format: base64(iv) "." base64(authTag) "." base64(ciphertext). iv and authTag aren't secret -
// only the key is - so they travel alongside the ciphertext rather than needing separate storage.
export function encryptSecret(plaintext: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", KEY, iv);
  const ciphertext = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return `${iv.toString("base64")}.${authTag.toString("base64")}.${ciphertext.toString("base64")}`;
}

export function decryptSecret(encoded: string): string {
  const [ivB64, authTagB64, ciphertextB64] = encoded.split(".");
  if (!ivB64 || !authTagB64 || !ciphertextB64) {
    throw new Error("Malformed encrypted value");
  }
  const iv = Buffer.from(ivB64, "base64");
  const authTag = Buffer.from(authTagB64, "base64");
  const ciphertext = Buffer.from(ciphertextB64, "base64");
  const decipher = createDecipheriv("aes-256-gcm", KEY, iv);
  decipher.setAuthTag(authTag);
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString("utf8");
}
