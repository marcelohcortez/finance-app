import { beforeEach, describe, expect, it, vi } from "vitest";
import { createQueryBuilder } from "./testing/supabaseMock";

const supabaseMock = vi.hoisted(() => ({ from: vi.fn() }));
vi.mock("@/lib/supabase", () => ({ supabase: supabaseMock }));

import { getProfile, updateProfile } from "./profile";

describe("profile data layer", () => {
  beforeEach(() => {
    supabaseMock.from.mockReset();
  });

  it("fetches the signed-in user's profile", async () => {
    const row = { user_id: "u1", display_name: "Marcelo", currency: "SEK" };
    supabaseMock.from.mockReturnValue(createQueryBuilder({ data: row, error: null }));

    const result = await getProfile();

    expect(result).toBe(row);
    expect(supabaseMock.from).toHaveBeenCalledWith("profiles");
  });

  it("throws when fetching the profile errors", async () => {
    supabaseMock.from.mockReturnValue(createQueryBuilder({ data: null, error: new Error("boom") }));

    await expect(getProfile()).rejects.toThrow("boom");
  });

  it("updates the profile without needing an explicit filter (RLS scopes it)", async () => {
    const builder = createQueryBuilder({ error: null });
    supabaseMock.from.mockReturnValue(builder);

    await updateProfile({ currency: "BRL" });

    expect(builder.update).toHaveBeenCalledWith({ currency: "BRL" });
  });

  it("throws when updating the profile errors", async () => {
    supabaseMock.from.mockReturnValue(createQueryBuilder({ error: new Error("nope") }));

    await expect(updateProfile({ display_name: "X" })).rejects.toThrow("nope");
  });
});
