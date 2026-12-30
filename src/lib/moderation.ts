// The punishments the owner can choose for a fake catch. public.decide_report in the database accepts the same
// values and turns them into an end date: change both together.
export const BAN_DURATIONS = ["24h", "1w", "1m", "2m", "1y", "permanent"] as const;
export type BanDuration = (typeof BAN_DURATIONS)[number];

export const BAN_LABELS: Record<BanDuration, string> = {
  "24h": "24 hours",
  "1w": "1 week",
  "1m": "1 month",
  "2m": "2 months",
  "1y": "1 year",
  permanent: "Permanent",
};

/** Who a ban applies to: the host who approved the catch, the angler who posted it, or both. */
export const BAN_TARGETS = ["host", "angler", "both"] as const;

/** Weight evidence is private to its submitting angler and the reviewing host. */
export function canSeeWeightProof(viewerId: string | null, anglerId: string, hostId: string): boolean {
  return viewerId !== null && (viewerId === anglerId || viewerId === hostId);
}

/** The roles an admin can give an account; "user" removes moderator and admin. */
export const ACCOUNT_ROLES = ["user", "moderator", "admin"] as const;
export type AccountRole = (typeof ACCOUNT_ROLES)[number];

/** 3 the creator, 2 an admin, 1 a moderator, 0 everyone else. */
export type StaffRank = 0 | 1 | 2 | 3;
export const ROLE_RANK: Record<AccountRole, StaffRank> = { user: 0, moderator: 1, admin: 2 };

/**
 * Why a member of staff may not change an account, or null when they may. Moderators suspend people without a
 * role; admins also suspend moderators and give or remove the moderator role; only the creator touches admins.
 * public.staff_guard in the database applies the same rules: change both together.
 */
export function accountChangeRefusal(
  actorRank: StaffRank,
  target: { isSelf: boolean; rank: StaffRank },
  newRole?: AccountRole,
): string | null {
  if (actorRank < 1) return "Only admins and moderators can do this";
  if (target.isSelf) return "You cannot change your own account here";
  if (target.rank >= actorRank) return "You cannot change an account of the same or a higher rank";
  if (newRole !== undefined && (actorRank < 2 || ROLE_RANK[newRole] >= actorRank))
    return "You cannot give this role";
  return null;
}
