import { describe, expect, it } from "vitest";
// @ts-expect-error plain JavaScript module shared with the Node scripts
import { compareVersions, formatVersion, parseVersion, shortVersion, tagFor, tagMatchesVersion, versionCode } from "./version.mjs";

describe("version rules", () => {
  it("reads short and full versions, with or without a leading v", () => {
    expect(parseVersion("0.1")).toEqual({ major: 0, minor: 1, patch: 0 });
    expect(parseVersion("v0.2.1")).toEqual({ major: 0, minor: 2, patch: 1 });
    expect(parseVersion("1.0.0")).toEqual({ major: 1, minor: 0, patch: 0 });
  });

  it("rejects text that is not a version", () => {
    expect(() => parseVersion("latest")).toThrow();
    expect(() => parseVersion("0.1.2.3")).toThrow();
    expect(() => parseVersion("0.100")).toThrow();
  });

  it("writes the version for package.json and the short form for tags", () => {
    const version = parseVersion("0.1");
    expect(formatVersion(version)).toBe("0.1.0");
    expect(shortVersion(version)).toBe("0.1");
    expect(tagFor(version)).toBe("v0.1");
    expect(tagFor(parseVersion("0.2.1"))).toBe("v0.2.1");
  });

  it("builds an Android version code that always goes up", () => {
    const codes = ["0.1", "0.2", "0.2.1", "0.10", "1.0"].map((text) => versionCode(parseVersion(text)));
    expect(codes).toEqual([100, 200, 201, 1000, 10000]);
    expect([...codes].sort((a, b) => a - b)).toEqual(codes);
  });

  it("compares versions", () => {
    expect(compareVersions(parseVersion("0.2"), parseVersion("0.1"))).toBeGreaterThan(0);
    expect(compareVersions(parseVersion("0.1.1"), parseVersion("0.1.0"))).toBeGreaterThan(0);
    expect(compareVersions(parseVersion("0.1"), parseVersion("0.1.0"))).toBe(0);
  });

  it("checks a tag against package.json", () => {
    expect(tagMatchesVersion("v0.1", "0.1.0")).toBe(true);
    expect(tagMatchesVersion("v0.2", "0.1.0")).toBe(false);
  });
});
