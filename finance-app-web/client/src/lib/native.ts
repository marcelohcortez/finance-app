import { Capacitor } from "@capacitor/core";

// True inside the Android app, false in a normal browser.
export const isNativeApp = (): boolean => Capacitor.isNativePlatform();

// Address of an API route. On the web the API is on the same origin, so a relative path works. Inside
// the app a relative "/api/..." would point at the app itself, so the app build sets VITE_API_BASE_URL
// to the deployed site and every call goes there.
export function apiUrl(path: string, base: string = import.meta.env.VITE_API_BASE_URL ?? ""): string {
  return `${base.replace(/\/+$/, "")}${path}`;
}
