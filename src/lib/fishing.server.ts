import type { SupabaseClient } from "@supabase/supabase-js";

import { supabaseAdmin } from "@/integrations/supabase/client.server";
import type { Database } from "@/integrations/supabase/types";

import { apiError } from "./api-route";
import { anglersNeeded, diamondStickers, prizePool, waterStickers } from "./baitcoin";
import { imageKind } from "./photo-kind";

type Db = SupabaseClient<Database>;

// Direct reads of profiles, participants, catches, BaitBucks and photos are limited to their owner. What the app
// shows of other anglers (leaderboards, public profiles, photo links) is read here on the server, and only the
// fields each operation's output names leave it. Never return a raw row from this client.
export const publicRead: Db = supabaseAdmin;

const BUCKET = "catch-photos";
const MAX_BASE64 = 7_500_000;

/** Short-lived links for stored photos, keyed by their storage path. */
export async function signedUrls(
  _supabase: Db,
  paths: (string | null | undefined)[],
  seconds = 3600,
): Promise<Map<string, string>> {
  const wanted = [...new Set(paths.filter((p): p is string => !!p))];
  const out = new Map<string, string>();
  if (wanted.length === 0) return out;
  const { data, error } = await publicRead.storage.from(BUCKET).createSignedUrls(wanted, seconds);
  if (error) {
    console.error("Could not sign photo links", error);
    return out;
  }
  for (const item of data) if (item.path && item.signedUrl) out.set(item.path, item.signedUrl);
  return out;
}

export async function uploadPhoto(
  supabase: Db,
  userId: string,
  base64: string,
  label: string,
): Promise<string> {
  const clean = base64.replace(/^data:[^,]*,/, "");
  if (clean.length > MAX_BASE64) throw apiError(413, "That photo is too large");
  let bytes: Uint8Array;
  try {
    bytes = Uint8Array.from(atob(clean), (c) => c.charCodeAt(0));
  } catch {
    throw apiError(400, "That photo could not be read");
  }
  const kind = imageKind(bytes);
  if (!kind) throw apiError(400, "That file is not a photo");
  const path = `${userId}/${crypto.randomUUID()}-${label}.${kind.extension}`;
  const { error } = await supabase.storage
    .from(BUCKET)
    .upload(path, bytes, { contentType: kind.contentType });
  if (error) {
    console.error("Photo upload failed", error);
    throw apiError(500, "The photo could not be saved");
  }
  return path;
}

/** Makes sure the caller has a profile row, so their name shows on leaderboards. */
export async function ensureProfile(supabase: Db, userId: string, name?: string): Promise<void> {
  const { error } = await supabase
    .from("profiles")
    .upsert(
      { user_id: userId, display_name: name?.trim() || "Angler" },
      { onConflict: "user_id", ignoreDuplicates: true },
    );
  if (error) throw error;
}

export async function profileNames(
  _supabase: Db,
  userIds: string[],
): Promise<Map<string, { name: string; avatarPath: string | null }>> {
  const ids = [...new Set(userIds)];
  const out = new Map<string, { name: string; avatarPath: string | null }>();
  if (ids.length === 0) return out;
  const { data, error } = await publicRead
    .from("profiles")
    .select("user_id, display_name, avatar_path")
    .in("user_id", ids);
  if (error) throw error;
  for (const row of data)
    out.set(row.user_id, { name: row.display_name, avatarPath: row.avatar_path });
  return out;
}

/** The caller's running suspension, if any. Reads as the caller, who can see only their own. */
export async function activeBan(
  supabase: Db,
  userId: string,
): Promise<{ endsAt: string | null } | null> {
  const { data, error } = await supabase
    .from("bans")
    .select("ends_at")
    .eq("user_id", userId)
    .or(`ends_at.is.null,ends_at.gt.${new Date().toISOString()}`)
    .order("ends_at", { ascending: false, nullsFirst: true })
    .limit(1);
  if (error) throw error;
  const row = data[0];
  return row ? { endsAt: row.ends_at } : null;
}

/** Suspended anglers cannot host, join, post or review. The database write rules refuse them too. */
export async function assertNotBanned(supabase: Db, userId: string): Promise<void> {
  const ban = await activeBan(supabase, userId);
  if (!ban) return;
  const until = ban.endsAt
    ? `until ${new Date(ban.endsAt).toUTCString().slice(5, 16)}`
    : "permanently";
  throw apiError(403, `Your account is suspended ${until}`);
}

const SCOPES = ["global", "country", "region", "spot"] as const;
const WATERS = ["any", "freshwater", "saltwater"] as const;

/** Whether a fish from the guide lives in the kind of water an event is limited to. */
export function waterMatches(eventWater: string, speciesWater: string): boolean {
  if (eventWater === "freshwater") return /fresh/i.test(speciesWater);
  if (eventWater === "saltwater") return /salt/i.test(speciesWater);
  return true;
}

interface EventRow {
  id: string;
  host_id: string;
  title: string;
  description: string;
  location_name: string;
  latitude: number;
  longitude: number;
  starts_at: string;
  ends_at: string;
  any_species: boolean;
  scope: string;
  country_code: string;
  region_name: string;
  water: string;
  duration_days: number;
  started_at: string | null;
  settled_at: string | null;
  event_participants: { count: number }[];
  event_species: { species: { id: string; common_name: string } | null }[];
}

const EVENT_SELECT =
  "id, host_id, title, description, location_name, latitude, longitude, starts_at, ends_at, any_species, scope, country_code, region_name, water, duration_days, started_at, settled_at, event_participants(count), event_species(species(id, common_name))";

export async function loadEvents(supabase: Db, userId: string | null, only?: { id: string }) {
  let query = publicRead.from("events").select(EVENT_SELECT);
  query = only
    ? query.eq("id", only.id)
    : query.gt("ends_at", new Date(Date.now() - 14 * 86_400_000).toISOString());
  const { data, error } = await query.order("ends_at", { ascending: true }).order("id").limit(300);
  if (error) throw error;
  const rows = data as unknown as EventRow[];
  const ids = rows.map((r) => r.id);

  const names = await profileNames(
    supabase,
    rows.map((r) => r.host_id),
  );
  const joined = new Set<string>();
  if (userId && ids.length > 0) {
    const mine = await supabase
      .from("event_participants")
      .select("event_id")
      .eq("user_id", userId)
      .in("event_id", ids);
    if (mine.error) throw mine.error;
    for (const row of mine.data) joined.add(row.event_id);
  }

  const now = Date.now();
  return rows.map((r) => {
    const participantCount = r.event_participants[0]?.count ?? 0;
    return {
      id: r.id,
      title: r.title,
      description: r.description,
      locationName: r.location_name,
      latitude: r.latitude,
      longitude: r.longitude,
      startsAt: r.starts_at,
      endsAt: r.ends_at,
      anySpecies: r.any_species,
      hostId: r.host_id,
      hostName: names.get(r.host_id)?.name ?? "Angler",
      participantCount,
      prizePool: prizePool(participantCount),
      joined: joined.has(r.id),
      ended: new Date(r.ends_at).getTime() <= now,
      species: r.event_species.flatMap((s) =>
        s.species ? [{ id: s.species.id, name: s.species.common_name }] : [],
      ),
      scope: SCOPES.find((s) => s === r.scope) ?? "spot",
      countryCode: r.country_code,
      regionName: r.region_name,
      water: WATERS.find((w) => w === r.water) ?? "any",
      durationDays: r.duration_days,
      started: r.started_at !== null,
      settled: r.settled_at !== null,
      anglersNeeded: r.started_at !== null ? 0 : anglersNeeded(participantCount),
    };
  });
}

export async function loadEvent(supabase: Db, userId: string | null, id: string) {
  const [event] = await loadEvents(supabase, userId, { id });
  if (!event) throw apiError(404, "Event not found");
  return event;
}

export async function loadProfile(supabase: Db, targetId: string, viewerId: string | null) {
  const { data: row, error } = await publicRead
    .from("profiles")
    .select(
      "user_id, user_code, display_name, avatar_path, about, favorite_spots, favorite_fish, equipment, sponsors, country_code",
    )
    .eq("user_id", targetId)
    .maybeSingle();
  if (error) throw error;
  if (!row) throw apiError(404, "Angler not found");

  const own = viewerId === targetId;
  const [stats, joined, best, block, badges, admin, bans] = await Promise.all([
    publicRead.rpc("angler_stats", { p_user_id: targetId }),
    publicRead
      .from("event_participants")
      .select("event_id", { count: "exact", head: true })
      .eq("user_id", targetId),
    publicRead
      .from("catches")
      .select("species_name, length_cm, weight_kg, photo_path, events(title)")
      .eq("user_id", targetId)
      .eq("status", "approved")
      .order("weight_kg", { ascending: false })
      .order("id")
      .limit(1)
      .maybeSingle(),
    viewerId && viewerId !== targetId
      ? supabase
          .from("blocks")
          .select("blocked_id")
          .eq("blocker_id", viewerId)
          .eq("blocked_id", targetId)
          .maybeSingle()
      : Promise.resolve({ data: null, error: null }),
    publicRead.from("badges").select("place").eq("user_id", targetId).limit(1000),
    // Both run as the caller: only their own role and their own suspension can come back.
    own && viewerId
      ? supabase.rpc("my_staff_rank")
      : Promise.resolve({ data: 0, error: null }),
    own && viewerId ? activeBan(supabase, viewerId) : Promise.resolve(null),
  ]);
  if (stats.error) throw stats.error;
  if (admin.error) throw admin.error;
  const totals = stats.data[0];
  if (badges.error) throw badges.error;
  const placed = (place: number) => badges.data.filter((b) => b.place === place).length;
  if (joined.error) throw joined.error;
  if (best.error) throw best.error;
  if (block.error) throw block.error;

  const bestRow = best.data as unknown as {
    species_name: string;
    length_cm: number;
    weight_kg: number;
    photo_path: string | null;
    events: { title: string } | null;
  } | null;
  const urls = await signedUrls(supabase, [row.avatar_path, bestRow?.photo_path]);

  return {
    userId: row.user_id,
    displayName: row.display_name,
    avatarUrl: row.avatar_path ? (urls.get(row.avatar_path) ?? null) : null,
    about: row.about,
    favoriteSpots: row.favorite_spots,
    favoriteFish: row.favorite_fish,
    equipment: row.equipment,
    sponsors: row.sponsors,
    eventsJoined: joined.count ?? 0,
    isMe: own,
    isAdmin: Number(admin.data ?? 0) >= 2,
    staffRole: Number(admin.data ?? 0) >= 2 ? ("admin" as const) : Number(admin.data ?? 0) === 1 ? ("moderator" as const) : null,
    userCode: own ? row.user_code : null,
    suspension: bans ? { until: bans.endsAt } : null,
    stats: {
      catches: Number(totals?.catch_count ?? 0),
      totalKg: Number(totals?.total_kg ?? 0),
      tournaments: Number(totals?.tournaments ?? 0),
    },
    blocked: !!block.data,
    countryCode: row.country_code,
    stickers: {
      gold: placed(1),
      silver: placed(2),
      bronze: placed(3),
      diamond: diamondStickers(placed(1)),
      saltwater: waterStickers(Number(totals?.saltwater ?? 0)),
      freshwater: waterStickers(Number(totals?.freshwater ?? 0)),
    },
    bestCatch: bestRow
      ? {
          speciesName: bestRow.species_name,
          lengthCm: Number(bestRow.length_cm),
          weightKg: Number(bestRow.weight_kg),
          photoUrl: bestRow.photo_path ? (urls.get(bestRow.photo_path) ?? null) : null,
          eventTitle: bestRow.events?.title ?? "",
        }
      : null,
  };
}
