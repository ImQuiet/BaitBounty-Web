import { describe, expect, it } from "vitest";

import { accountChangeRefusal, canSeeWeightProof } from "@/lib/moderation";

describe("weight-proof privacy", () => {
  it("lets the submitting angler see their evidence", () => {
    expect(canSeeWeightProof("angler", "angler", "host")).toBe(true);
  });
  it("lets the reviewing host see evidence", () => {
    expect(canSeeWeightProof("host", "angler", "host")).toBe(true);
  });
  it("refuses another signed-in angler", () => {
    expect(canSeeWeightProof("other", "angler", "host")).toBe(false);
  });
  it("refuses a signed-out viewer", () => {
    expect(canSeeWeightProof(null, "angler", "host")).toBe(false);
  });
});

describe("who may change an account", () => {
  const user = { isSelf: false, rank: 0 as const };
  const moderator = { isSelf: false, rank: 1 as const };
  const admin = { isSelf: false, rank: 2 as const };
  const creator = { isSelf: false, rank: 3 as const };

  it("refuses people without a role", () => {
    expect(accountChangeRefusal(0, user)).toMatch("Only admins and moderators");
  });
  it("lets a moderator suspend a user but not change roles", () => {
    expect(accountChangeRefusal(1, user)).toBeNull();
    expect(accountChangeRefusal(1, user, "moderator")).toMatch("cannot give this role");
  });
  it("stops a moderator from suspending moderators and admins", () => {
    expect(accountChangeRefusal(1, moderator)).toMatch("same or a higher rank");
    expect(accountChangeRefusal(1, admin)).toMatch("same or a higher rank");
  });
  it("lets an admin suspend moderators and give or remove the moderator role", () => {
    expect(accountChangeRefusal(2, moderator)).toBeNull();
    expect(accountChangeRefusal(2, user, "moderator")).toBeNull();
    expect(accountChangeRefusal(2, moderator, "user")).toBeNull();
  });
  it("lets only the creator add or remove admins", () => {
    expect(accountChangeRefusal(2, user, "admin")).toMatch("cannot give this role");
    expect(accountChangeRefusal(2, admin, "user")).toMatch("same or a higher rank");
    expect(accountChangeRefusal(3, user, "admin")).toBeNull();
    expect(accountChangeRefusal(3, admin, "user")).toBeNull();
  });
  it("protects the creator and one's own account", () => {
    expect(accountChangeRefusal(2, creator)).toMatch("same or a higher rank");
    expect(accountChangeRefusal(3, { isSelf: true, rank: 3 })).toMatch("your own account");
  });
});
