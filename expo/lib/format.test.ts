import { expect, test } from "bun:test";

import { parseAmount, timeLeft } from "./format";

test("an event shows whole days left until it ends", () => {
  const now = Date.parse("2026-12-01T00:00:00Z");
  expect(timeLeft("2026-12-31T00:00:00Z", now)).toBe("30 days left");
  expect(timeLeft("2026-12-01T05:00:00Z", now)).toBe("5 hours left");
  expect(timeLeft("2026-11-30T00:00:00Z", now)).toBe("Ended");
});

test("lengths and weights are read with a comma or a dot", () => {
  expect(parseAmount("2,5")).toBe(2.5);
  expect(parseAmount(" 48.5 cm")).toBe(48.5);
  expect(parseAmount("big")).toBeNull();
});
