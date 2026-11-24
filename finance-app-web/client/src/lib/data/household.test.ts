import { beforeEach, describe, expect, it, vi } from "vitest";
import { createQueryBuilder } from "./testing/supabaseMock";

const supabaseMock = vi.hoisted(() => ({ from: vi.fn(), rpc: vi.fn() }));
vi.mock("@/lib/supabase", () => ({ supabase: supabaseMock }));

import {
  acceptInvite,
  declineInvite,
  inviteUserByEmail,
  listHouseholdMembers,
  listMyInvites,
  listOtherUsers,
} from "./household";

describe("household data layer", () => {
  beforeEach(() => {
    supabaseMock.from.mockReset();
    supabaseMock.rpc.mockReset();
  });

  it("lists household members from the household_members table", async () => {
    const rows = [{ household_id: "h1", user_id: "u1", role: "owner" }];
    supabaseMock.from.mockReturnValue(createQueryBuilder({ data: rows, error: null }));

    const result = await listHouseholdMembers();

    expect(result).toBe(rows);
    expect(supabaseMock.from).toHaveBeenCalledWith("household_members");
  });

  it("lists other users via the list_other_users RPC", async () => {
    const rows = [{ id: "u2", email: "b@example.com" }];
    supabaseMock.rpc.mockResolvedValue({ data: rows, error: null });

    const result = await listOtherUsers();

    expect(result).toBe(rows);
    expect(supabaseMock.rpc).toHaveBeenCalledWith("list_other_users");
  });

  it("lists invites visible to the caller (RLS already scopes this)", async () => {
    const rows = [{ id: "inv1", status: "pending" }];
    supabaseMock.from.mockReturnValue(createQueryBuilder({ data: rows, error: null }));

    const result = await listMyInvites();

    expect(result).toBe(rows);
    expect(supabaseMock.from).toHaveBeenCalledWith("household_invites");
  });

  it("creates an invite via RPC with the invitee's email", async () => {
    const invite = { id: "inv1", status: "pending" };
    supabaseMock.rpc.mockResolvedValue({ data: invite, error: null });

    const result = await inviteUserByEmail("b@example.com");

    expect(result).toBe(invite);
    expect(supabaseMock.rpc).toHaveBeenCalledWith("create_household_invite", { invitee_email: "b@example.com" });
  });

  it("throws when the invite RPC errors", async () => {
    supabaseMock.rpc.mockResolvedValue({ data: null, error: new Error("already in your household") });

    await expect(inviteUserByEmail("b@example.com")).rejects.toThrow("already in your household");
  });

  it("accepts an invite via RPC", async () => {
    supabaseMock.rpc.mockResolvedValue({ data: null, error: null });

    await acceptInvite("inv1");

    expect(supabaseMock.rpc).toHaveBeenCalledWith("accept_household_invite", { invite_id: "inv1" });
  });

  it("declines an invite via RPC", async () => {
    supabaseMock.rpc.mockResolvedValue({ data: null, error: null });

    await declineInvite("inv1");

    expect(supabaseMock.rpc).toHaveBeenCalledWith("decline_household_invite", { invite_id: "inv1" });
  });
});
