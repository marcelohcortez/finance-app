import { beforeEach, describe, expect, it, vi } from "vitest";

const plugins = vi.hoisted(() => ({
  native: true,
  authenticate: vi.fn(),
  checkBiometry: vi.fn(),
  get: vi.fn(),
  set: vi.fn(),
  remove: vi.fn(),
}));

vi.mock("@/lib/native", () => ({ isNativeApp: () => plugins.native }));
vi.mock("@aparajita/capacitor-biometric-auth", () => ({
  BiometricAuth: { authenticate: plugins.authenticate, checkBiometry: plugins.checkBiometry },
}));
vi.mock("@aparajita/capacitor-secure-storage", () => ({
  SecureStorage: { get: plugins.get, set: plugins.set, remove: plugins.remove },
}));

import { biometricsAvailable, clearSavedLogin, hasSavedLogin, isSavedLogin, readSavedLogin, saveLogin } from "./biometricLogin";

describe("biometric login", () => {
  beforeEach(() => {
    plugins.native = true;
    for (const fn of [plugins.authenticate, plugins.checkBiometry, plugins.get, plugins.set, plugins.remove]) fn.mockReset();
  });

  it("only accepts a saved login with an email and a password", () => {
    expect(isSavedLogin({ email: "a@b.se", password: "secret" })).toBe(true);
    expect(isSavedLogin({ email: "a@b.se" })).toBe(false);
    expect(isSavedLogin({ email: "", password: "secret" })).toBe(false);
    expect(isSavedLogin(null)).toBe(false);
    expect(isSavedLogin("a@b.se:secret")).toBe(false);
  });

  it("reports biometrics unavailable in a browser without asking the phone", async () => {
    plugins.native = false;

    expect(await biometricsAvailable()).toBe(false);
    expect(await hasSavedLogin()).toBe(false);
    expect(plugins.checkBiometry).not.toHaveBeenCalled();
  });

  it("reports whether the phone has a fingerprint set up", async () => {
    plugins.checkBiometry.mockResolvedValue({ isAvailable: true });
    expect(await biometricsAvailable()).toBe(true);

    plugins.checkBiometry.mockResolvedValue({ isAvailable: false });
    expect(await biometricsAvailable()).toBe(false);

    plugins.checkBiometry.mockRejectedValue(new Error("no hardware"));
    expect(await biometricsAvailable()).toBe(false);
  });

  it("checks the fingerprint before reading the saved login", async () => {
    plugins.authenticate.mockResolvedValue(undefined);
    plugins.get.mockResolvedValue({ email: "a@b.se", password: "secret" });

    const login = await readSavedLogin();

    expect(login).toEqual({ email: "a@b.se", password: "secret" });
    expect(plugins.authenticate.mock.invocationCallOrder[0]).toBeLessThan(plugins.get.mock.invocationCallOrder[0]);
  });

  it("does not read the saved login when the fingerprint check fails", async () => {
    plugins.authenticate.mockRejectedValue(new Error("cancelled"));

    await expect(readSavedLogin()).rejects.toThrow("cancelled");
    expect(plugins.get).not.toHaveBeenCalled();
  });

  it("returns null when what is saved is not a usable login", async () => {
    plugins.authenticate.mockResolvedValue(undefined);
    plugins.get.mockResolvedValue({ unexpected: true });

    expect(await readSavedLogin()).toBeNull();
  });

  it("saves and clears the login in secure storage", async () => {
    await saveLogin({ email: "a@b.se", password: "secret" });
    expect(plugins.set).toHaveBeenCalledWith("morrow-saved-login", { email: "a@b.se", password: "secret" });

    await clearSavedLogin();
    expect(plugins.remove).toHaveBeenCalledWith("morrow-saved-login");
  });

  it("does not throw when clearing a login that was never saved", async () => {
    plugins.remove.mockRejectedValue(new Error("not found"));

    await expect(clearSavedLogin()).resolves.toBeUndefined();
  });
});
