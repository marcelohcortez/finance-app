import { useEffect, useState } from "react";
import { checkForUpdate, type AppUpdate } from "@/lib/appUpdate";
import { isNativeApp } from "@/lib/native";

const DISMISSED_KEY = "morrow-dismissed-update";

function dismissedVersion(): string | null {
  try {
    return localStorage.getItem(DISMISSED_KEY);
  } catch {
    return null;
  }
}

// A bar at the top of the Android app when a newer version has been released. It checks once each time
// the app opens, stays quiet when offline, and "Later" hides that version until an even newer one
// appears. Nothing shows on the web, which is always the latest version.
export default function UpdateBanner() {
  const [update, setUpdate] = useState<AppUpdate | null>(null);

  useEffect(() => {
    if (!isNativeApp()) return;
    let cancelled = false;
    checkForUpdate()
      .then((found) => {
        if (!cancelled && found && found.version !== dismissedVersion()) setUpdate(found);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  if (!update) return null;

  const later = () => {
    try {
      localStorage.setItem(DISMISSED_KEY, update.version);
    } catch {
      // Without storage the banner simply comes back next time the app opens.
    }
    setUpdate(null);
  };

  return (
    <div className="update-banner" role="status">
      <span>Morrow {update.version} is available.</span>
      <a className="update-banner-link" href={update.apkUrl} target="_blank" rel="noopener noreferrer">
        Download
      </a>
      <button type="button" className="update-banner-later" onClick={later}>
        Later
      </button>
    </div>
  );
}
