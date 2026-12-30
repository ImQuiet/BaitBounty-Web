import { describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: {} }));

import { assertNotBanned } from "@/lib/fishing.server";
import { requireStaff } from "@/lib/reports.server";

function caller(endsAt: string | null | undefined, role = 2) {
  const query = {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    or: vi.fn().mockReturnThis(),
    order: vi.fn().mockReturnThis(),
    limit: vi
      .fn()
      .mockResolvedValue({ data: endsAt === undefined ? [] : [{ ends_at: endsAt }], error: null }),
  };
  const rpc = vi.fn().mockResolvedValue({ data: role, error: null });
  const db = { from: vi.fn().mockReturnValue(query), rpc };
  return { db: db as unknown as Parameters<typeof assertNotBanned>[0], rpc, query };
}

describe("suspended accounts", () => {
  it("refuses a permanent suspension", async () => {
    const { db } = caller(null);
    await expect(assertNotBanned(db, "angler")).rejects.toThrow("suspended permanently");
  });
  it("refuses an active temporary suspension", async () => {
    const { db } = caller("2099-01-01T00:00:00Z");
    await expect(assertNotBanned(db, "angler")).rejects.toThrow("suspended until");
  });
  it("allows an account without an active suspension", async () => {
    const { db, query } = caller(undefined);
    await expect(assertNotBanned(db, "angler")).resolves.toBeUndefined();
    expect(query.eq).toHaveBeenCalledWith("user_id", "angler");
    expect(query.or).toHaveBeenCalledWith(expect.stringContaining("ends_at.is.null,ends_at.gt."));
  });
  it("refuses suspended staff before checking the rank", async () => {
    const { db, rpc } = caller(null);
    await expect(requireStaff(db, "owner")).rejects.toThrow("suspended");
    expect(rpc).not.toHaveBeenCalled();
  });
  it("reads the active caller's own rank", async () => {
    const { db, rpc } = caller(undefined, 2);
    await expect(requireStaff(db, "owner")).resolves.toBe(2);
    expect(rpc).toHaveBeenCalledWith("my_staff_rank");
  });
  it("lets a moderator in", async () => {
    const { db } = caller(undefined, 1);
    await expect(requireStaff(db, "mod")).resolves.toBe(1);
  });
  it("refuses someone without a role", async () => {
    const { db } = caller(undefined, 0);
    await expect(requireStaff(db, "angler")).rejects.toThrow("Only admins and moderators");
  });
});
