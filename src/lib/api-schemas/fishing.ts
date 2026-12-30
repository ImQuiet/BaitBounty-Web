import { z } from "zod/v4";

import { ACCOUNT_ROLES, BAN_DURATIONS, BAN_TARGETS } from "@/lib/moderation";

const When = z.iso.datetime({ offset: true });

export const SpeciesRef = z.object({ id: z.uuid(), name: z.string() });

export const EventScope = z.enum(["global", "country", "region", "spot"]);
export const EventWater = z.enum(["any", "freshwater", "saltwater"]);
export const CountryCode = z.string().regex(/^([A-Z]{2})?$/);

export const Event = z.object({
  id: z.uuid(),
  title: z.string(),
  description: z.string(),
  locationName: z.string(),
  latitude: z.number(),
  longitude: z.number(),
  startsAt: When,
  endsAt: When,
  anySpecies: z.boolean(),
  hostId: z.uuid(),
  hostName: z.string(),
  participantCount: z.number(),
  prizePool: z.number(),
  joined: z.boolean(),
  ended: z.boolean(),
  species: z.array(SpeciesRef),
  scope: EventScope,
  countryCode: z.string(),
  regionName: z.string(),
  water: EventWater,
  durationDays: z.number(),
  /** False while the event waits for its 4th angler. */
  started: z.boolean(),
  anglersNeeded: z.number(),
  /** True once prizes and stickers have been handed out. */
  settled: z.boolean(),
});

export const LeaderboardEntry = z.object({
  catchId: z.uuid(),
  userId: z.uuid(),
  userName: z.string(),
  avatarUrl: z.string().nullable(),
  speciesName: z.string(),
  lengthCm: z.number(),
  weightKg: z.number(),
  photoUrl: z.string().nullable(),
  proofUrl: z.string().nullable(),
  caughtAt: When,
  prize: z.number(),
  mine: z.boolean(),
});

export const EventDetail = z.object({
  event: Event,
  longest: z.array(LeaderboardEntry),
  heaviest: z.array(LeaderboardEntry),
  catchCount: z.number(),
  isHost: z.boolean(),
  /** Catches waiting for the host's decision; filled for the host only. */
  reviewQueue: z.array(LeaderboardEntry),
  /** The caller's own catches that still wait for the host, and that the host turned down. */
  myWaiting: z.number(),
  myRejected: z.number(),
});

export const Species = z.object({
  id: z.uuid(),
  name: z.string(),
  scientificName: z.string(),
  water: z.string(),
  habitat: z.string(),
  description: z.string(),
  typicalLengthCm: z.number().nullable(),
  typicalWeightKg: z.number().nullable(),
  baitTips: z.string(),
  imageUrl: z.string().nullable(),
});

export const Profile = z.object({
  userId: z.uuid(),
  displayName: z.string(),
  avatarUrl: z.string().nullable(),
  about: z.string(),
  favoriteSpots: z.string(),
  favoriteFish: z.string(),
  equipment: z.string(),
  sponsors: z.string(),
  eventsJoined: z.number(),
  isMe: z.boolean(),
  /** Only ever true on the caller's own profile. */
  isAdmin: z.boolean(),
  /** "admin" or "moderator" on the caller's own profile when they are staff and not suspended; null otherwise. */
  staffRole: z.enum(["admin", "moderator"]).nullable(),
  /** The account's short ID. Only ever filled on the caller's own profile. */
  userCode: z.string().nullable(),
  /** The caller's own running suspension; `until` is null when it is permanent. */
  suspension: z.object({ until: When.nullable() }).nullable(),
  stats: z.object({ catches: z.number(), totalKg: z.number(), tournaments: z.number() }),
  blocked: z.boolean(),
  countryCode: z.string(),
  stickers: z.object({
    gold: z.number(),
    silver: z.number(),
    bronze: z.number(),
    diamond: z.number(),
    saltwater: z.number(),
    freshwater: z.number(),
  }),
  bestCatch: z
    .object({
      speciesName: z.string(),
      lengthCm: z.number(),
      weightKg: z.number(),
      photoUrl: z.string().nullable(),
      eventTitle: z.string(),
    })
    .nullable(),
});

export const RankedAngler = z.object({
  rank: z.number(),
  userId: z.uuid(),
  userName: z.string(),
  avatarUrl: z.string().nullable(),
  countryCode: z.string(),
  wins: z.number(),
  bestWeightKg: z.number().nullable(),
  catchCount: z.number(),
  mine: z.boolean(),
});

export const WalletEntry = z.object({
  id: z.uuid(),
  amount: z.number(),
  reason: z.string(),
  eventId: z.uuid().nullable(),
  eventTitle: z.string(),
  createdAt: When,
});

export const LeaderboardKind = z.enum(["wins", "heaviest", "catches"]);
export const BanDuration = z.enum(BAN_DURATIONS);
export const BanTarget = z.enum(BAN_TARGETS);

/** A reported catch, as the owner reviews it. */
export const ReportedCatch = z.object({
  reportId: z.uuid(),
  reportCount: z.number(),
  reason: z.string(),
  reportedAt: When,
  eventId: z.uuid().nullable(),
  eventTitle: z.string(),
  anglerId: z.uuid(),
  anglerName: z.string(),
  hostId: z.uuid().nullable(),
  hostName: z.string(),
  speciesName: z.string(),
  lengthCm: z.number().nullable(),
  weightKg: z.number().nullable(),
  photoUrl: z.string().nullable(),
  proofUrl: z.string().nullable(),
});

export const AccountRole = z.enum(ACCOUNT_ROLES);

/** An account as an admin sees it in the Admin tab. */
export const AdminAccount = z.object({
  userId: z.uuid(),
  userCode: z.string(),
  displayName: z.string(),
  countryCode: z.string(),
  role: AccountRole,
  isCreator: z.boolean(),
  isMe: z.boolean(),
  /** What the caller may do with this account. */
  canSuspend: z.boolean(),
  canSetRoles: z.array(AccountRole),
  /** The running suspension; `until` is null when it is permanent. */
  suspension: z.object({ until: When.nullable() }).nullable(),
  stats: z.object({ catches: z.number(), totalKg: z.number(), tournaments: z.number() }),
});
