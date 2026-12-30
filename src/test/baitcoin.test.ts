import { describe, expect, it } from "vitest";

import {
  anglersNeeded,
  diamondStickers,
  MIN_PARTICIPANTS,
  payouts,
  prizePool,
} from "@/lib/baitcoin";

describe("BaitBucks", () => {
  it("gives 5 BaitBucks per participant", () => {
    expect(prizePool(0)).toBe(0);
    expect(prizePool(1)).toBe(5);
    expect(prizePool(4)).toBe(20);
    expect(prizePool(42)).toBe(210);
  });

  it("splits the pot between the top three of each ranking, 50/30/20", () => {
    expect(payouts(4)).toEqual({ longest: [5, 3, 2], heaviest: [5, 3, 2] });
    expect(payouts(40)).toEqual({ longest: [50, 30, 20], heaviest: [50, 30, 20] });
  });

  it("never pays out more than the pool", () => {
    for (const n of [1, 3, 4, 7, 13]) {
      const { longest, heaviest } = payouts(n);
      const total = [...longest, ...heaviest].reduce((a, b) => a + b, 0);
      expect(total).toBeLessThanOrEqual(prizePool(n));
    }
  });
});

describe("Starting an event", () => {
  it("always needs 4 people", () => {
    expect(MIN_PARTICIPANTS).toBe(4);
    expect(anglersNeeded(0)).toBe(4);
    expect(anglersNeeded(1)).toBe(3);
    expect(anglersNeeded(3)).toBe(1);
    expect(anglersNeeded(4)).toBe(0);
    expect(anglersNeeded(9)).toBe(0);
  });
});

describe("Diamond sticker", () => {
  it("is earned once for every five 1st places", () => {
    expect(diamondStickers(0)).toBe(0);
    expect(diamondStickers(4)).toBe(0);
    expect(diamondStickers(5)).toBe(1);
    expect(diamondStickers(9)).toBe(1);
    expect(diamondStickers(10)).toBe(2);
  });
});

describe("Moderation and stickers", () => {
  it("offers the owner bans of 24h, 1 week, 1 month, 2 months, 1 year or permanent", async () => {
    const { BAN_DURATIONS, BAN_LABELS } = await import("@/lib/moderation");
    expect(BAN_DURATIONS.map((d) => BAN_LABELS[d])).toEqual([
      "24 hours",
      "1 week",
      "1 month",
      "2 months",
      "1 year",
      "Permanent",
    ]);
  });

  it("gives a saltwater or freshwater sticker for every 10 tournaments of that kind", async () => {
    const { waterStickers } = await import("@/lib/baitcoin");
    expect(waterStickers(9)).toBe(0);
    expect(waterStickers(10)).toBe(1);
    expect(waterStickers(25)).toBe(2);
  });
});
