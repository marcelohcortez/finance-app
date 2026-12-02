import { describe, expect, it, vi } from "vitest";
import { checkForUpdate, isNewerVersion, updateFromRelease } from "./appUpdate";

const apk = (name = "morrow-0.2.apk") => ({
  name,
  browser_download_url: `https://github.com/marcelohcortez/finance-app/releases/download/v0.2/${name}`,
});
const release = (overrides: Record<string, unknown> = {}) => ({
  tag_name: "v0.2",
  draft: false,
  prerelease: false,
  body: "  Adds update notices.  ",
  html_url: "https://github.com/marcelohcortez/finance-app/releases/tag/v0.2",
  assets: [apk()],
  ...overrides,
});

describe("isNewerVersion", () => {
  it("compares major, minor and patch in order", () => {
    expect(isNewerVersion("v0.2", "0.1.0")).toBe(true);
    expect(isNewerVersion("v0.2.1", "0.2.0")).toBe(true);
    expect(isNewerVersion("v1.0", "0.99.99")).toBe(true);
    expect(isNewerVersion("v0.10", "0.9.0")).toBe(true);
  });

  it("is false for the same or an older version", () => {
    expect(isNewerVersion("v0.1", "0.1.0")).toBe(false);
    expect(isNewerVersion("v0.1", "0.2.0")).toBe(false);
    expect(isNewerVersion("v0.2.0", "0.2.1")).toBe(false);
  });

  it("never reports an update for a dev build or an unreadable tag", () => {
    expect(isNewerVersion("v0.2", "dev")).toBe(false);
    expect(isNewerVersion("nightly", "0.1.0")).toBe(false);
  });
});

describe("updateFromRelease", () => {
  it("returns the update with its APK and page links", () => {
    expect(updateFromRelease(release(), "0.1.0")).toEqual({
      version: "0.2",
      notes: "Adds update notices.",
      apkUrl: "https://github.com/marcelohcortez/finance-app/releases/download/v0.2/morrow-0.2.apk",
      pageUrl: "https://github.com/marcelohcortez/finance-app/releases/tag/v0.2",
    });
  });

  it("offers nothing when the release is not newer", () => {
    expect(updateFromRelease(release({ tag_name: "v0.1" }), "0.1.0")).toBeNull();
  });

  it("skips drafts and pre-releases", () => {
    expect(updateFromRelease(release({ draft: true }), "0.1.0")).toBeNull();
    expect(updateFromRelease(release({ prerelease: true }), "0.1.0")).toBeNull();
  });

  it("offers nothing when no APK is attached", () => {
    expect(updateFromRelease(release({ assets: [] }), "0.1.0")).toBeNull();
    expect(updateFromRelease(release({ assets: [{ name: "notes.txt", browser_download_url: "https://github.com/marcelohcortez/finance-app/releases/download/v0.2/notes.txt" }] }), "0.1.0")).toBeNull();
  });

  it("ignores an APK that does not point into this repository's releases", () => {
    const evil = { name: "morrow-0.2.apk", browser_download_url: "https://example.com/morrow-0.2.apk" };
    expect(updateFromRelease(release({ assets: [evil] }), "0.1.0")).toBeNull();
  });

  it("falls back to the releases page when html_url is not a releases link", () => {
    const result = updateFromRelease(release({ html_url: "https://example.com/x" }), "0.1.0");
    expect(result?.pageUrl).toBe("https://github.com/marcelohcortez/finance-app/releases/");
  });

  it("copes with unexpected shapes", () => {
    expect(updateFromRelease(null, "0.1.0")).toBeNull();
    expect(updateFromRelease("nope", "0.1.0")).toBeNull();
    expect(updateFromRelease({}, "0.1.0")).toBeNull();
    expect(updateFromRelease(release({ assets: [null, 3] }), "0.1.0")).toBeNull();
  });
});

describe("checkForUpdate", () => {
  const respond = (status: number, body: unknown) =>
    vi.fn().mockResolvedValue({ status, ok: status >= 200 && status < 300, json: async () => body }) as unknown as typeof fetch;

  it("returns the update when GitHub has a newer release", async () => {
    const update = await checkForUpdate("0.1.0", respond(200, release()));
    expect(update?.version).toBe("0.2");
  });

  it("returns null when up to date", async () => {
    expect(await checkForUpdate("0.2.0", respond(200, release()))).toBeNull();
  });

  it("returns null when no release exists yet (404)", async () => {
    expect(await checkForUpdate("0.1.0", respond(404, { message: "Not Found" }))).toBeNull();
  });

  it("rejects when GitHub fails, so the caller can say it could not check", async () => {
    await expect(checkForUpdate("0.1.0", respond(500, {}))).rejects.toThrow();
    await expect(checkForUpdate("0.1.0", vi.fn().mockRejectedValue(new Error("offline")) as unknown as typeof fetch)).rejects.toThrow("offline");
  });
});
