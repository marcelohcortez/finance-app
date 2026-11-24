import { beforeAll, describe, expect, it } from "vitest";

let signState: typeof import("./enablebanking").signState;
let verifyState: typeof import("./enablebanking").verifyState;

// The module throws at import time if its env vars are missing, so they're set before the
// (dynamic) import rather than via a static one, which ESM would hoist above this assignment.
beforeAll(async () => {
  process.env.EB_APPLICATION_ID = "test-application-id";
  process.env.EB_PRIVATE_KEY = "test-private-key";
  process.env.EB_STATE_SECRET = "test-state-secret";
  ({ signState, verifyState } = await import("./enablebanking"));
});

describe("signState / verifyState", () => {
  it("round-trips the original state", () => {
    const state = { userId: "u1", householdId: "h1", nonce: "n1" };
    const token = signState(state);
    expect(verifyState(token)).toEqual(state);
  });

  it("rejects a tampered payload", () => {
    const token = signState({ userId: "u1", householdId: "h1", nonce: "n1" });
    const [payload, signature] = token.split(".");
    const tamperedPayload = Buffer.from(JSON.stringify({ userId: "attacker", householdId: "h2", nonce: "n1" })).toString("base64url");
    expect(verifyState(`${tamperedPayload}.${signature}`)).toBeNull();
  });

  it("rejects a tampered signature", () => {
    const token = signState({ userId: "u1", householdId: "h1", nonce: "n1" });
    const [payload] = token.split(".");
    expect(verifyState(`${payload}.not-a-real-signature`)).toBeNull();
  });

  it("rejects a malformed token", () => {
    expect(verifyState("not-a-valid-token")).toBeNull();
  });
});
