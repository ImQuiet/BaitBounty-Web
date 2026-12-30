import { countryName } from "./countries";
import { timeLeft } from "./format";
import { t } from "./i18n";

type Reach = { scope: "global" | "country" | "region" | "spot" | "__unknown__"; countryCode: string; regionName: string };
type Status = { endsAt: string; ended: boolean; started: boolean; anglersNeeded: number };

/** Who an event is for: "Global", "Portugal", "Porto, Portugal" or "Fishing spot". */
export function eventReach(event: Reach): string {
  const country = countryName(event.countryCode);
  if (event.scope === "global") return t("Global");
  if (event.scope === "country") return country || t("One country");
  if (event.scope === "region") return [event.regionName, country].filter(Boolean).join(", ") || t("State or city");
  return t("Fishing spot");
}

/** "Needs 2 more anglers", "21 days left", "Ended" or "Cancelled". */
export function eventStatus(event: Status, now: number = Date.now()): string {
  if (event.ended) return event.started ? t("Ended") : t("Cancelled");
  if (!event.started) {
    const n = Math.max(1, event.anglersNeeded);
    return t(n === 1 ? "Needs {n} more angler" : "Needs {n} more anglers", { n });
  }
  return timeLeft(event.endsAt, now);
}

/** Whether a fish from the guide lives in the kind of water an event is limited to. */
export function waterMatches(eventWater: string, speciesWater: string): boolean {
  if (eventWater === "freshwater") return /fresh/i.test(speciesWater);
  if (eventWater === "saltwater") return /salt/i.test(speciesWater);
  return true;
}

/** "1 angler" or "12 anglers". */
export const anglerCount = (n: number) => t(n === 1 ? "{n} angler" : "{n} anglers", { n });
