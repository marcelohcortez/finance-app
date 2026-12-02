import { describe, expect, it } from "vitest";
import { apiUrl, isNativeApp } from "./native";

describe("apiUrl", () => {
  it("keeps a relative path on the web, where the API is on the same origin", () => {
    expect(apiUrl("/api/connections/sync", "")).toBe("/api/connections/sync");
  });

  it("puts the app's API address in front of the path", () => {
    expect(apiUrl("/api/connections/sync", "https://morrow.example.com")).toBe("https://morrow.example.com/api/connections/sync");
  });

  it("does not double up a trailing slash on the address", () => {
    expect(apiUrl("/api/admin/users", "https://morrow.example.com/")).toBe("https://morrow.example.com/api/admin/users");
  });
});

describe("isNativeApp", () => {
  it("is false in a browser or test run", () => {
    expect(isNativeApp()).toBe(false);
  });
});
