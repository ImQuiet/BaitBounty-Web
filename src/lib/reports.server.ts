import { notifyOwner } from "@lovable.dev/email-js";

import { apiError } from "./api-route";
import { assertNotBanned, profileNames, publicRead, signedUrls } from "./fishing.server";
import {
  ACCOUNT_ROLES,
  type AccountRole,
  accountChangeRefusal,
  BAN_LABELS,
  ROLE_RANK,
  type StaffRank,
} from "./moderation";

type Db = Parameters<typeof profileNames>[0];

/** The caller's rank among staff, read as the caller: 0 for everyone else and for suspended staff. */
export async function staffRank(supabase: Db, userId: string): Promise<StaffRank> {
  await assertNotBanned(supabase, userId);
  const { data, error } = await supabase.rpc("my_staff_rank");
  if (error) throw error;
  const rank = Number(data ?? 0);
  return rank === 3 ? 3 : rank === 2 ? 2 : rank === 1 ? 1 : 0;
}

/** Admins and moderators only. Checked as the caller, before any privileged read. */
export async function requireStaff(supabase: Db, userId: string): Promise<StaffRank> {
  const rank = await staffRank(supabase, userId);
  if (rank < 1) throw apiError(403, "Only admins and moderators can do this");
  return rank;
}

/** Accounts as the Admin tab shows them. Call only after requireStaff, with the rank it returned. */
export async function loadAccounts(
  filter: { code: string } | { userId: string } | { staff: true },
  viewerId: string,
  viewerRank: StaffRank,
) {
  let ids: string[] | null = null;
  if ("staff" in filter) {
    const { data, error } = await publicRead.from("user_roles").select("user_id").limit(500);
    if (error) throw error;
    ids = [...new Set(data.map((r) => r.user_id))];
    if (ids.length === 0) return [];
  }
  const query = publicRead.from("profiles").select("user_id, user_code, display_name, country_code");
  const { data: profiles, error } = await (ids
    ? query.in("user_id", ids)
    : "userId" in filter
      ? query.eq("user_id", filter.userId)
      : query.eq("user_code", "code" in filter ? filter.code : "")
  )
    .order("display_name")
    .order("user_id")
    .limit(500);
  if (error) throw error;
  if (profiles.length === 0) return [];
  const userIds = profiles.map((p) => p.user_id);
  const [roles, bans, stats] = await Promise.all([
    publicRead.from("user_roles").select("user_id, role, is_creator").in("user_id", userIds),
    publicRead
      .from("bans")
      .select("user_id, ends_at")
      .in("user_id", userIds)
      .or(`ends_at.is.null,ends_at.gt.${new Date().toISOString()}`)
      .order("ends_at", { ascending: false, nullsFirst: true }),
    Promise.all(userIds.map((id) => publicRead.rpc("angler_stats", { p_user_id: id }))),
  ]);
  if (roles.error) throw roles.error;
  if (bans.error) throw bans.error;
  return profiles.map((profile, index) => {
    const mine = roles.data.filter((r) => r.user_id === profile.user_id);
    const role: AccountRole = mine.some((r) => r.role === "admin")
      ? "admin"
      : mine.some((r) => r.role === "moderator")
        ? "moderator"
        : "user";
    // Permanent suspensions sort first, then the one that ends last.
    const ban = bans.data.find((b) => b.user_id === profile.user_id);
    const totals = stats[index]?.data?.[0];
    const isCreator = mine.some((r) => r.is_creator && r.role === "admin");
    const isMe = profile.user_id === viewerId;
    const target = { isSelf: isMe, rank: isCreator ? (3 as const) : ROLE_RANK[role] };
    return {
      canSuspend: accountChangeRefusal(viewerRank, target) === null,
      canSetRoles: ACCOUNT_ROLES.filter(
        (option) => option !== role && accountChangeRefusal(viewerRank, target, option) === null,
      ),
      userId: profile.user_id,
      userCode: profile.user_code ?? "",
      displayName: profile.display_name,
      countryCode: profile.country_code,
      role,
      isCreator,
      isMe,
      suspension: ban ? { until: ban.ends_at } : null,
      stats: {
        catches: Number(totals?.catch_count ?? 0),
        totalKg: Number(totals?.total_kg ?? 0),
        tournaments: Number(totals?.tournaments ?? 0),
      },
    };
  });
}

/** Open reports, one entry per reported catch, oldest first. Call only after requireAdmin, or for the owner's email. */
export async function loadOpenReports(linkSeconds = 3600) {
  const { data: reports, error } = await publicRead
    .from("reports")
    .select("id, catch_id, reported_user_id, host_id, event_id, reason, created_at")
    .eq("status", "open")
    .order("created_at", { ascending: true })
    .order("id")
    .limit(500);
  if (error) throw error;

  const groups = new Map<string, { first: (typeof reports)[number]; ids: string[] }>();
  for (const report of reports) {
    const key = report.catch_id ?? report.id;
    const group = groups.get(key);
    if (group) group.ids.push(report.id);
    else groups.set(key, { first: report, ids: [report.id] });
  }
  const firsts = [...groups.values()];
  const catchIds = firsts.flatMap((g) => (g.first.catch_id ? [g.first.catch_id] : []));
  const eventIds = [
    ...new Set(firsts.flatMap((g) => (g.first.event_id ? [g.first.event_id] : []))),
  ];

  const [catches, events, names] = await Promise.all([
    catchIds.length
      ? publicRead
          .from("catches")
          .select("id, species_name, length_cm, weight_kg, photo_path, proof_path")
          .in("id", catchIds)
      : Promise.resolve({ data: [], error: null }),
    eventIds.length
      ? publicRead.from("events").select("id, title").in("id", eventIds)
      : Promise.resolve({ data: [], error: null }),
    profileNames(
      publicRead,
      firsts.flatMap((g) => [
        g.first.reported_user_id,
        ...(g.first.host_id ? [g.first.host_id] : []),
      ]),
    ),
  ]);
  if (catches.error) throw catches.error;
  if (events.error) throw events.error;
  const catchById = new Map(catches.data.map((c) => [c.id, c]));
  const titleById = new Map(events.data.map((e) => [e.id, e.title]));
  const urls = await signedUrls(
    publicRead,
    catches.data.flatMap((c) => [c.photo_path, c.proof_path]),
    linkSeconds,
  );
  const link = (path: string | null | undefined) => (path ? (urls.get(path) ?? null) : null);

  return firsts.map(({ first, ids }) => {
    const fish = first.catch_id ? catchById.get(first.catch_id) : undefined;
    return {
      reportId: first.id,
      reportIds: ids,
      reportCount: ids.length,
      reason: first.reason,
      reportedAt: first.created_at,
      eventId: first.event_id,
      eventTitle: first.event_id ? (titleById.get(first.event_id) ?? "") : "",
      anglerId: first.reported_user_id,
      anglerName: names.get(first.reported_user_id)?.name ?? "Angler",
      hostId: first.host_id,
      hostName: first.host_id ? (names.get(first.host_id)?.name ?? "Angler") : "",
      speciesName: fish?.species_name ?? "",
      lengthCm: fish ? Number(fish.length_cm) : null,
      weightKg: fish ? Number(fish.weight_kg) : null,
      photoUrl: link(fish?.photo_path),
      proofUrl: link(fish?.proof_path),
    };
  });
}

/** Emails the project's owner about a newly reported catch. One email per catch, however many people report it. */
export async function emailOwnerAboutReport(reportId: string): Promise<void> {
  try {
    const reports = await loadOpenReports(7 * 86_400);
    const report = reports.find((r) => r.reportIds.includes(reportId));
    if (!report) return;
    const lines = [
      "A catch that its host approved was reported as fake.",
      "",
      `Event: ${report.eventTitle || "unknown"}`,
      `Host who approved it: ${report.hostName || "unknown"} (${report.hostId ?? "no id"})`,
      `Angler who posted it: ${report.anglerName} (${report.anglerId})`,
      `Catch: ${report.speciesName || "unknown fish"}, ${report.lengthCm ?? "?"} cm, ${report.weightKg ?? "?"} kg`,
      `Reporter's note: ${report.reason || "none"}`,
      "",
      `Photo of the catch (link works for 7 days): ${report.photoUrl ?? "no photo"}`,
      `Proof of weight (link works for 7 days): ${report.proofUrl ?? "no photo"}`,
      "",
      "To decide: open BaitBounty, go to the Admin tab, then Reports to review.",
      `Ban options: ${Object.values(BAN_LABELS).join(", ")} - for the host, the angler or both.`,
    ];
    await notifyOwner(
      { subject: "BaitBounty: a catch was reported as fake", text: lines.join("\n") },
      {
        apiKey: process.env["LOVABLE_API_KEY"],
        idempotencyKey: `fake-catch-${report.reportIds[0]}`,
      },
    );
  } catch (error) {
    // The report is stored either way; the owner still finds it in the app.
    console.error("Could not email the owner about a report", error);
  }
}
