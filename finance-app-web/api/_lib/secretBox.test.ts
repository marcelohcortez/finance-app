import { randomBytes } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";

let encryptSecret: typeof import("./secretBox").encryptSecret;
let decryptSecret: typeof import("./secretBox").decryptSecret;

// The module throws at import time if CONNECTION_SECRETS_KEY is missing, so it's set before the
// (dynamic) import rather than via a static one, which ESM would hoist above this assignment.
beforeAll(async () => {
  process.env.CONNECTION_SECRETS_KEY = randomBytes(32).toString("base64");
  ({ encryptSecret, decryptSecret } = await import("./secretBox"));
});

describe("encryptSecret / decryptSecret", () => {
  it("round-trips a plaintext value", () => {
    const plaintext = "session-abc-123";
    const encrypted = encryptSecret(plaintext);
    expect(encrypted).not.toContain(plaintext);
    expect(decryptSecret(encrypted)).toBe(plaintext);
  });

  it("produces a different ciphertext each time (random IV)", () => {
    const a = encryptSecret("same-value");
    const b = encryptSecret("same-value");
    expect(a).not.toBe(b);
    expect(decryptSecret(a)).toBe("same-value");
    expect(decryptSecret(b)).toBe("same-value");
  });

  it("rejects a tampered ciphertext (GCM auth tag)", () => {
    const encrypted = encryptSecret("session-abc-123");
    const [iv, authTag, ciphertext] = encrypted.split(".");
    const tamperedCiphertext = Buffer.from(ciphertext, "base64");
    tamperedCiphertext[0] ^= 0xff;
    const tampered = `${iv}.${authTag}.${tamperedCiphertext.toString("base64")}`;
    expect(() => decryptSecret(tampered)).toThrow();
  });

  it("rejects a malformed value", () => {
    expect(() => decryptSecret("not-a-valid-encrypted-value")).toThrow();
  });
});
