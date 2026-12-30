import { t } from "./i18n";

/** "21 days left", "5 hours left" or "Ended", from an event's end time. */
export function timeLeft(endsAt: string, now: number = Date.now()): string {
  const ms = new Date(endsAt).getTime() - now;
  if (ms <= 0) return t("Ended");
  const days = Math.floor(ms / 86_400_000);
  if (days >= 1) return t(days === 1 ? "{n} day left" : "{n} days left", { n: days });
  const hours = Math.max(1, Math.floor(ms / 3_600_000));
  return t(hours === 1 ? "{n} hour left" : "{n} hours left", { n: hours });
}

const trim = (value: number) => (Math.round(value * 10) / 10).toString();

export const formatLength = (cm: number) => `${trim(cm)} cm`;
export const formatWeight = (kg: number) => `${trim(kg)} kg`;

/** Reads "2,5", " 48.5 cm" or "3" as a number; null when it is not one. */
export function parseAmount(text: string): number | null {
  const match = /-?\d+(?:[.,]\d+)?/.exec(text.replace(/\s/g, ""));
  if (!match) return null;
  const value = Number(match[0].replace(",", "."));
  return Number.isFinite(value) ? value : null;
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const first = parts[0]?.[0] ?? "A";
  const last = parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? "") : "";
  return (first + last).toUpperCase();
}
