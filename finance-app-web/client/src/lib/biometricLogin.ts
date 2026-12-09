import { BiometricAuth } from "@aparajita/capacitor-biometric-auth";
import { SecureStorage } from "@aparajita/capacitor-secure-storage";
import { isNativeApp } from "@/lib/native";

// Fingerprint sign-in, phone app only. The password stays the main way to sign in. When the user opts
// in, the email and password are saved in the phone's secure storage (the Android Keystore), and the
// phone's own fingerprint check, using the fingerprints already registered on the phone, must pass
// before they are read back and used to sign in. The app never sees the fingerprint itself.

const KEY = "morrow-saved-login";

export type SavedLogin = { email: string; password: string };

export function isSavedLogin(value: unknown): value is SavedLogin {
  if (typeof value !== "object" || value === null) return false;
  const candidate = value as Record<string, unknown>;
  return typeof candidate.email === "string" && typeof candidate.password === "string" && candidate.email !== "" && candidate.password !== "";
}

// Whether this phone has a fingerprint (or other biometric) set up that the app can use.
export async function biometricsAvailable(): Promise<boolean> {
  if (!isNativeApp()) return false;
  try {
    return (await BiometricAuth.checkBiometry()).isAvailable;
  } catch {
    return false;
  }
}

// Whether a login has been saved for fingerprint sign-in.
export async function hasSavedLogin(): Promise<boolean> {
  if (!isNativeApp()) return false;
  try {
    return isSavedLogin(await SecureStorage.get(KEY));
  } catch {
    return false;
  }
}

export async function saveLogin(login: SavedLogin): Promise<void> {
  await SecureStorage.set(KEY, login);
}

export async function clearSavedLogin(): Promise<void> {
  try {
    await SecureStorage.remove(KEY);
  } catch {
    // Nothing saved, nothing to clear.
  }
}

// Asks the phone for the fingerprint, then returns the saved login. Throws if the check is cancelled
// or fails, so a caller can leave the password form in place. Returns null if nothing usable is saved.
export async function readSavedLogin(): Promise<SavedLogin | null> {
  await BiometricAuth.authenticate({
    reason: "Sign in to Morrow",
    cancelTitle: "Use password",
    allowDeviceCredential: false,
    androidTitle: "Sign in to Morrow",
    androidSubtitle: "Use your fingerprint",
  });
  const saved = await SecureStorage.get(KEY);
  return isSavedLogin(saved) ? saved : null;
}

// Asks the phone for the fingerprint to confirm an action (e.g. showing hidden amounts). Resolves
// true only when the check passes; a cancel or a failed check resolves false.
export async function confirmWithFingerprint(reason: string): Promise<boolean> {
  try {
    await BiometricAuth.authenticate({
      reason,
      cancelTitle: "Cancel",
      allowDeviceCredential: false,
      androidTitle: "Morrow",
      androidSubtitle: "Use your fingerprint",
    });
    return true;
  } catch {
    return false;
  }
}
