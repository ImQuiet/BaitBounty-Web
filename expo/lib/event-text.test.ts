import { describe, expect, it } from "bun:test";

import { eventReach, eventStatus, waterMatches } from "./event-text";

const soon = new Date(Date.now() + 3 * 86_400_000 + 60_000).toISOString();

describe("eventStatus", () => {
  it("waits for 4 anglers before the clock starts", () => {
    expect(eventStatus({ endsAt: soon, ended: false, started: false, anglersNeeded: 3 })).toBe("Needs 3 more anglers");
    expect(eventStatus({ endsAt: soon, ended: false, started: false, anglersNeeded: 1 })).toBe("Needs 1 more angler");
  });
  it("shows the time left once started", () => {
    expect(eventStatus({ endsAt: soon, ended: false, started: true, anglersNeeded: 0 })).toBe("3 days left");
  });
  it("is cancelled when it ends without 4 anglers", () => {
    expect(eventStatus({ endsAt: soon, ended: true, started: false, anglersNeeded: 2 })).toBe("Cancelled");
    expect(eventStatus({ endsAt: soon, ended: true, started: true, anglersNeeded: 0 })).toBe("Ended");
  });
});

describe("eventReach", () => {
  it("names global, country, state or city, and spot events", () => {
    expect(eventReach({ scope: "global", countryCode: "", regionName: "" })).toBe("Global");
    expect(eventReach({ scope: "country", countryCode: "PT", regionName: "" })).toBe("Portugal");
    expect(eventReach({ scope: "region", countryCode: "PT", regionName: "Porto" })).toBe("Porto, Portugal");
    expect(eventReach({ scope: "spot", countryCode: "PT", regionName: "" })).toBe("Fishing spot");
  });
});

describe("waterMatches", () => {
  it("keeps saltwater and freshwater fish apart, and lets salmon into both", () => {
    expect(waterMatches("saltwater", "Freshwater")).toBe(false);
    expect(waterMatches("freshwater", "Freshwater")).toBe(true);
    expect(waterMatches("saltwater", "Fresh and salt water")).toBe(true);
    expect(waterMatches("freshwater", "Fresh and salt water")).toBe(true);
    expect(waterMatches("any", "Saltwater")).toBe(true);
  });
});
