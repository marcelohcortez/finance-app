import { APP_VERSION } from "@/lib/appVersion";

// The Android app learns about new versions from the public GitHub Releases of this repository, the
// same Releases the APK is downloaded from. No token or server of our own is involved.
const LATEST_RELEASE_URL = "https://api.github.com/repos/marcelohcortez/finance-app/releases/latest";
// Links from the response are only trusted when they point back into this repository's releases, so a
// tampered response cannot send someone to another site to download an "update".
const RELEASES_PREFIX = "https://github.com/marcelohcortez/finance-app/releases/";
const DOWNLOAD_PREFIX = `${RELEASES_PREFIX}download/`;

export type AppUpdate = {
  /** 0.2 for v0.2, 0.2.1 for a fix. */
  version: string;
  notes: string;
  /** Direct link to the APK; opening it in the phone's browser downloads it. */
  apkUrl: string;
  /** The release page on GitHub. */
  pageUrl: string;
};

type Parts = [number, number, number];

// "v0.2", "0.2" and "0.2.1" all work. Anything else (for example "dev") gives null.
function parseParts(text: string): Parts | null {
  const match = /^v?(\d+)\.(\d+)(?:\.(\d+))?$/.exec(text.trim());
  if (!match) return null;
  return [Number(match[1]), Number(match[2]), Number(match[3] ?? 0)];
}

// True only when `latest` is a higher version than `current`. If either is not a version number
// (a dev build), nothing counts as newer, so a dev build never nags.
export function isNewerVersion(latest: string, current: string): boolean {
  const a = parseParts(latest);
  const b = parseParts(current);
  if (!a || !b) return false;
  for (let i = 0; i < 3; i++) {
    if (a[i] !== b[i]) return a[i] > b[i];
  }
  return false;
}

// Turns GitHub's "latest release" response into an update, or null when there is nothing to offer:
// the release is not newer, is a draft or pre-release, or has no APK attached.
export function updateFromRelease(release: unknown, currentVersion: string): AppUpdate | null {
  if (typeof release !== "object" || release === null) return null;
  const r = release as Record<string, unknown>;
  if (r.draft === true || r.prerelease === true) return null;
  if (typeof r.tag_name !== "string" || !isNewerVersion(r.tag_name, currentVersion)) return null;

  const assets = Array.isArray(r.assets) ? r.assets : [];
  const apk = assets.find((asset): asset is { name: string; browser_download_url: string } => {
    const a = asset as Record<string, unknown> | null;
    return (
      typeof a?.name === "string" &&
      a.name.toLowerCase().endsWith(".apk") &&
      typeof a.browser_download_url === "string" &&
      a.browser_download_url.startsWith(DOWNLOAD_PREFIX)
    );
  });
  if (!apk) return null;

  const pageUrl = typeof r.html_url === "string" && r.html_url.startsWith(RELEASES_PREFIX) ? r.html_url : RELEASES_PREFIX;
  return {
    version: r.tag_name.replace(/^v/, ""),
    notes: typeof r.body === "string" ? r.body.trim() : "",
    apkUrl: apk.browser_download_url,
    pageUrl,
  };
}

// Asks GitHub for the latest release. Resolves to the update, or null when the app is up to date.
// Rejects when GitHub cannot be reached, so the caller can tell "up to date" from "could not check".
export async function checkForUpdate(
  currentVersion: string = APP_VERSION,
  fetchImpl: typeof fetch = fetch,
  timeoutMs = 8000,
): Promise<AppUpdate | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetchImpl(LATEST_RELEASE_URL, {
      headers: { Accept: "application/vnd.github+json" },
      signal: controller.signal,
    });
    // 404 means no release has been published yet: nothing to offer, not an error.
    if (response.status === 404) return null;
    if (!response.ok) throw new Error(`GitHub answered ${response.status}`);
    return updateFromRelease(await response.json(), currentVersion);
  } finally {
    clearTimeout(timer);
  }
}
