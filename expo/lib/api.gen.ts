// lovable-skill: expo-backend-api@14. Generated from src/routes/api/public/ by `bun run gen:api`; do not edit.
import { api, setTokenProvider } from "./lovable-api";
import { getAccessToken } from "./api-auth";

export { ApiError } from "./lovable-api";

setTokenProvider(getAccessToken);

// An enum value in a response that this build was not generated with reaches screens as this literal.
export const UNKNOWN_ENUM_VALUE = "__unknown__";

interface EnumShape {
  enum?: unknown[];
  props?: Record<string, EnumShape>;
  items?: EnumShape;
  anyOf?: Record<string, EnumShape>;
}

function _knownEnums(value: unknown, shape: EnumShape): unknown {
  if (shape.enum) return shape.enum.includes(value) ? value : UNKNOWN_ENUM_VALUE;
  if (shape.anyOf) {
    const branch = shape.anyOf[value === null ? "null" : Array.isArray(value) ? "array" : typeof value];
    return branch ? _knownEnums(value, branch) : value;
  }
  if (Array.isArray(value)) {
    const items = shape.items;
    return items ? value.map((item) => _knownEnums(item, items)) : value;
  }
  if (value !== null && typeof value === "object" && shape.props) {
    const record = value as Record<string, unknown>;
    for (const [key, prop] of Object.entries(shape.props)) {
      if (Object.prototype.hasOwnProperty.call(record, key)) record[key] = _knownEnums(record[key], prop);
    }
  }
  return value;
}

export interface BlockUserInput {
  userId: string;
}
export interface BlockUserOutput {
  blocked: boolean;
}
export function blockUser(input: BlockUserInput): Promise<BlockUserOutput> {
  return api.post<BlockUserOutput>(`/api/public/blocks`, input);
}

export interface ChangeAccountInput {
  userId: string;
  action: "role" | "suspend" | "lift";
  role?: "user" | "moderator" | "admin";
  duration?: "24h" | "1w" | "1m" | "2m" | "1y" | "permanent";
}
export interface ChangeAccountOutput {
  account: {
    userId: string;
    userCode: string;
    displayName: string;
    countryCode: string;
    role: "user" | "moderator" | "admin" | "__unknown__";
    isCreator: boolean;
    isMe: boolean;
    canSuspend: boolean;
    canSetRoles: ("user" | "moderator" | "admin" | "__unknown__")[];
    suspension: {
      until: string | null;
    } | null;
    stats: {
      catches: number;
      totalKg: number;
      tournaments: number;
    };
  };
}
export function changeAccount(input: ChangeAccountInput): Promise<ChangeAccountOutput> {
  return api.post<ChangeAccountOutput>(`/api/public/admin/accounts`, input).then((data) => _knownEnums(data, {"props":{"account":{"props":{"role":{"enum":["user","moderator","admin"]},"canSetRoles":{"items":{"enum":["user","moderator","admin"]}}}}}}) as ChangeAccountOutput);
}

export interface CreateEventInput {
  title: string;
  description: string;
  locationName: string;
  latitude: number;
  longitude: number;
  durationDays: number;
  anySpecies: boolean;
  /**
   * @maxItems 20
   */
  speciesIds: string[];
  hostName?: string;
  scope?: "global" | "country" | "region" | "spot";
  countryCode?: string;
  regionName?: string;
  water?: "any" | "freshwater" | "saltwater";
  acceptedHostRules: true;
}
export interface CreateEventOutput {
  id: string;
  title: string;
  description: string;
  locationName: string;
  latitude: number;
  longitude: number;
  startsAt: string;
  endsAt: string;
  anySpecies: boolean;
  hostId: string;
  hostName: string;
  participantCount: number;
  prizePool: number;
  joined: boolean;
  ended: boolean;
  species: {
    id: string;
    name: string;
  }[];
  scope: "global" | "country" | "region" | "spot" | "__unknown__";
  countryCode: string;
  regionName: string;
  water: "any" | "freshwater" | "saltwater" | "__unknown__";
  durationDays: number;
  started: boolean;
  anglersNeeded: number;
  settled: boolean;
}
export function createEvent(input: CreateEventInput): Promise<CreateEventOutput> {
  return api.post<CreateEventOutput>(`/api/public/events`, input).then((data) => _knownEnums(data, {"props":{"scope":{"enum":["global","country","region","spot"]},"water":{"enum":["any","freshwater","saltwater"]}}}) as CreateEventOutput);
}

export interface DecideReportInput {
  reportId: string;
  target: "host" | "angler" | "both" | "none";
  duration?: "24h" | "1w" | "1m" | "2m" | "1y" | "permanent";
}
export interface DecideReportOutput {
  bans: number;
}
export function decideReport(input: DecideReportInput): Promise<DecideReportOutput> {
  return api.post<DecideReportOutput>(`/api/public/moderation/reports`, input);
}

export interface FindAccountInput {
  code: string;
}
export interface FindAccountOutput {
  account: {
    userId: string;
    userCode: string;
    displayName: string;
    countryCode: string;
    role: "user" | "moderator" | "admin" | "__unknown__";
    isCreator: boolean;
    isMe: boolean;
    canSuspend: boolean;
    canSetRoles: ("user" | "moderator" | "admin" | "__unknown__")[];
    suspension: {
      until: string | null;
    } | null;
    stats: {
      catches: number;
      totalKg: number;
      tournaments: number;
    };
  } | null;
}
export function findAccount(input: FindAccountInput): Promise<FindAccountOutput> {
  return api.get<FindAccountOutput>(`/api/public/admin/accounts` + "?input=" + encodeURIComponent(JSON.stringify(input))).then((data) => _knownEnums(data, {"props":{"account":{"anyOf":{"object":{"props":{"role":{"enum":["user","moderator","admin"]},"canSetRoles":{"items":{"enum":["user","moderator","admin"]}}}}}}}}) as FindAccountOutput);
}

export interface GetAdminOverviewOutput {
  openReports: number;
  staff: {
    userId: string;
    userCode: string;
    displayName: string;
    countryCode: string;
    role: "user" | "moderator" | "admin" | "__unknown__";
    isCreator: boolean;
    isMe: boolean;
    canSuspend: boolean;
    canSetRoles: ("user" | "moderator" | "admin" | "__unknown__")[];
    suspension: {
      until: string | null;
    } | null;
    stats: {
      catches: number;
      totalKg: number;
      tournaments: number;
    };
  }[];
}
export function getAdminOverview(): Promise<GetAdminOverviewOutput> {
  return api.get<GetAdminOverviewOutput>(`/api/public/admin/overview`).then((data) => _knownEnums(data, {"props":{"staff":{"items":{"props":{"role":{"enum":["user","moderator","admin"]},"canSetRoles":{"items":{"enum":["user","moderator","admin"]}}}}}}}) as GetAdminOverviewOutput);
}

export interface GetEventInput {
  id: string;
}
export interface GetEventOutput {
  event: {
    id: string;
    title: string;
    description: string;
    locationName: string;
    latitude: number;
    longitude: number;
    startsAt: string;
    endsAt: string;
    anySpecies: boolean;
    hostId: string;
    hostName: string;
    participantCount: number;
    prizePool: number;
    joined: boolean;
    ended: boolean;
    species: {
      id: string;
      name: string;
    }[];
    scope: "global" | "country" | "region" | "spot" | "__unknown__";
    countryCode: string;
    regionName: string;
    water: "any" | "freshwater" | "saltwater" | "__unknown__";
    durationDays: number;
    started: boolean;
    anglersNeeded: number;
    settled: boolean;
  };
  longest: {
    catchId: string;
    userId: string;
    userName: string;
    avatarUrl: string | null;
    speciesName: string;
    lengthCm: number;
    weightKg: number;
    photoUrl: string | null;
    proofUrl: string | null;
    caughtAt: string;
    prize: number;
    mine: boolean;
  }[];
  heaviest: {
    catchId: string;
    userId: string;
    userName: string;
    avatarUrl: string | null;
    speciesName: string;
    lengthCm: number;
    weightKg: number;
    photoUrl: string | null;
    proofUrl: string | null;
    caughtAt: string;
    prize: number;
    mine: boolean;
  }[];
  catchCount: number;
  isHost: boolean;
  reviewQueue: {
    catchId: string;
    userId: string;
    userName: string;
    avatarUrl: string | null;
    speciesName: string;
    lengthCm: number;
    weightKg: number;
    photoUrl: string | null;
    proofUrl: string | null;
    caughtAt: string;
    prize: number;
    mine: boolean;
  }[];
  myWaiting: number;
  myRejected: number;
}
export function getEvent(input: GetEventInput): Promise<GetEventOutput> {
  const { id, ...rest } = input;
  return api.get<GetEventOutput>(`/api/public/events/${encodeURIComponent(String(id))}` + "?input=" + encodeURIComponent(JSON.stringify(rest))).then((data) => _knownEnums(data, {"props":{"event":{"props":{"scope":{"enum":["global","country","region","spot"]},"water":{"enum":["any","freshwater","saltwater"]}}}}}) as GetEventOutput);
}

export interface GetLeaderboardInput {
  countryCode?: string;
  board?: "wins" | "heaviest" | "catches";
}
export interface GetLeaderboardOutput {
  anglers: {
    rank: number;
    userId: string;
    userName: string;
    avatarUrl: string | null;
    countryCode: string;
    wins: number;
    bestWeightKg: number | null;
    catchCount: number;
    mine: boolean;
  }[];
}
export function getLeaderboard(input: GetLeaderboardInput = {}): Promise<GetLeaderboardOutput> {
  return api.get<GetLeaderboardOutput>(`/api/public/leaderboard` + "?input=" + encodeURIComponent(JSON.stringify(input)));
}

export interface GetMyProfileInput {
  fallbackName?: string;
}
export interface GetMyProfileOutput {
  userId: string;
  displayName: string;
  avatarUrl: string | null;
  about: string;
  favoriteSpots: string;
  favoriteFish: string;
  equipment: string;
  sponsors: string;
  eventsJoined: number;
  isMe: boolean;
  isAdmin: boolean;
  staffRole: "admin" | "moderator" | "__unknown__" | null;
  userCode: string | null;
  suspension: {
    until: string | null;
  } | null;
  stats: {
    catches: number;
    totalKg: number;
    tournaments: number;
  };
  blocked: boolean;
  countryCode: string;
  stickers: {
    gold: number;
    silver: number;
    bronze: number;
    diamond: number;
    saltwater: number;
    freshwater: number;
  };
  bestCatch: {
    speciesName: string;
    lengthCm: number;
    weightKg: number;
    photoUrl: string | null;
    eventTitle: string;
  } | null;
}
export function getMyProfile(input: GetMyProfileInput = {}): Promise<GetMyProfileOutput> {
  return api.get<GetMyProfileOutput>(`/api/public/profile` + "?input=" + encodeURIComponent(JSON.stringify(input))).then((data) => _knownEnums(data, {"props":{"staffRole":{"anyOf":{"string":{"enum":["admin","moderator"]}}}}}) as GetMyProfileOutput);
}

export interface GetProfileInput {
  id: string;
}
export interface GetProfileOutput {
  userId: string;
  displayName: string;
  avatarUrl: string | null;
  about: string;
  favoriteSpots: string;
  favoriteFish: string;
  equipment: string;
  sponsors: string;
  eventsJoined: number;
  isMe: boolean;
  isAdmin: boolean;
  staffRole: "admin" | "moderator" | "__unknown__" | null;
  userCode: string | null;
  suspension: {
    until: string | null;
  } | null;
  stats: {
    catches: number;
    totalKg: number;
    tournaments: number;
  };
  blocked: boolean;
  countryCode: string;
  stickers: {
    gold: number;
    silver: number;
    bronze: number;
    diamond: number;
    saltwater: number;
    freshwater: number;
  };
  bestCatch: {
    speciesName: string;
    lengthCm: number;
    weightKg: number;
    photoUrl: string | null;
    eventTitle: string;
  } | null;
}
export function getProfile(input: GetProfileInput): Promise<GetProfileOutput> {
  const { id, ...rest } = input;
  return api.get<GetProfileOutput>(`/api/public/profiles/${encodeURIComponent(String(id))}` + "?input=" + encodeURIComponent(JSON.stringify(rest))).then((data) => _knownEnums(data, {"props":{"staffRole":{"anyOf":{"string":{"enum":["admin","moderator"]}}}}}) as GetProfileOutput);
}

export interface GetWalletOutput {
  balance: number;
  entries: {
    id: string;
    amount: number;
    reason: string;
    eventId: string | null;
    eventTitle: string;
    createdAt: string;
  }[];
}
export function getWallet(): Promise<GetWalletOutput> {
  return api.get<GetWalletOutput>(`/api/public/wallet`);
}

export interface JoinEventInput {
  id: string;
  name?: string;
}
export interface JoinEventOutput {
  id: string;
  title: string;
  description: string;
  locationName: string;
  latitude: number;
  longitude: number;
  startsAt: string;
  endsAt: string;
  anySpecies: boolean;
  hostId: string;
  hostName: string;
  participantCount: number;
  prizePool: number;
  joined: boolean;
  ended: boolean;
  species: {
    id: string;
    name: string;
  }[];
  scope: "global" | "country" | "region" | "spot" | "__unknown__";
  countryCode: string;
  regionName: string;
  water: "any" | "freshwater" | "saltwater" | "__unknown__";
  durationDays: number;
  started: boolean;
  anglersNeeded: number;
  settled: boolean;
}
export function joinEvent(input: JoinEventInput): Promise<JoinEventOutput> {
  const { id, ...rest } = input;
  return api.post<JoinEventOutput>(`/api/public/events/${encodeURIComponent(String(id))}/join`, rest).then((data) => _knownEnums(data, {"props":{"scope":{"enum":["global","country","region","spot"]},"water":{"enum":["any","freshwater","saltwater"]}}}) as JoinEventOutput);
}

export interface LeaveEventInput {
  id: string;
}
export interface LeaveEventOutput {
  id: string;
  title: string;
  description: string;
  locationName: string;
  latitude: number;
  longitude: number;
  startsAt: string;
  endsAt: string;
  anySpecies: boolean;
  hostId: string;
  hostName: string;
  participantCount: number;
  prizePool: number;
  joined: boolean;
  ended: boolean;
  species: {
    id: string;
    name: string;
  }[];
  scope: "global" | "country" | "region" | "spot" | "__unknown__";
  countryCode: string;
  regionName: string;
  water: "any" | "freshwater" | "saltwater" | "__unknown__";
  durationDays: number;
  started: boolean;
  anglersNeeded: number;
  settled: boolean;
}
export function leaveEvent(input: LeaveEventInput): Promise<LeaveEventOutput> {
  const { id, ...rest } = input;
  return api.delete<LeaveEventOutput>(`/api/public/events/${encodeURIComponent(String(id))}/join` + "?input=" + encodeURIComponent(JSON.stringify(rest))).then((data) => _knownEnums(data, {"props":{"scope":{"enum":["global","country","region","spot"]},"water":{"enum":["any","freshwater","saltwater"]}}}) as LeaveEventOutput);
}

export interface ListEventsOutput {
  events: {
    id: string;
    title: string;
    description: string;
    locationName: string;
    latitude: number;
    longitude: number;
    startsAt: string;
    endsAt: string;
    anySpecies: boolean;
    hostId: string;
    hostName: string;
    participantCount: number;
    prizePool: number;
    joined: boolean;
    ended: boolean;
    species: {
      id: string;
      name: string;
    }[];
    scope: "global" | "country" | "region" | "spot" | "__unknown__";
    countryCode: string;
    regionName: string;
    water: "any" | "freshwater" | "saltwater" | "__unknown__";
    durationDays: number;
    started: boolean;
    anglersNeeded: number;
    settled: boolean;
  }[];
}
export function listEvents(): Promise<ListEventsOutput> {
  return api.get<ListEventsOutput>(`/api/public/events`).then((data) => _knownEnums(data, {"props":{"events":{"items":{"props":{"scope":{"enum":["global","country","region","spot"]},"water":{"enum":["any","freshwater","saltwater"]}}}}}}) as ListEventsOutput);
}

export interface ListReportsOutput {
  reports: {
    reportId: string;
    reportCount: number;
    reason: string;
    reportedAt: string;
    eventId: string | null;
    eventTitle: string;
    anglerId: string;
    anglerName: string;
    hostId: string | null;
    hostName: string;
    speciesName: string;
    lengthCm: number | null;
    weightKg: number | null;
    photoUrl: string | null;
    proofUrl: string | null;
  }[];
}
export function listReports(): Promise<ListReportsOutput> {
  return api.get<ListReportsOutput>(`/api/public/moderation/reports`);
}

export interface ListSpeciesOutput {
  species: {
    id: string;
    name: string;
    scientificName: string;
    water: string;
    habitat: string;
    description: string;
    typicalLengthCm: number | null;
    typicalWeightKg: number | null;
    baitTips: string;
    imageUrl: string | null;
  }[];
}
export function listSpecies(): Promise<ListSpeciesOutput> {
  return api.get<ListSpeciesOutput>(`/api/public/species`);
}

export interface ReportCatchInput {
  catchId: string;
  reason: string;
}
export interface ReportCatchOutput {
  reported: boolean;
}
export function reportCatch(input: ReportCatchInput): Promise<ReportCatchOutput> {
  return api.post<ReportCatchOutput>(`/api/public/reports`, input);
}

export interface ReviewCatchInput {
  id: string;
  approve: boolean;
}
export interface ReviewCatchOutput {
  status: "approved" | "rejected" | "__unknown__";
}
export function reviewCatch(input: ReviewCatchInput): Promise<ReviewCatchOutput> {
  const { id, ...rest } = input;
  return api.post<ReviewCatchOutput>(`/api/public/catches/${encodeURIComponent(String(id))}/review`, rest).then((data) => _knownEnums(data, {"props":{"status":{"enum":["approved","rejected"]}}}) as ReviewCatchOutput);
}

export interface SubmitCatchInput {
  id: string;
  speciesId: string | null;
  speciesName: string;
  lengthCm: number;
  weightKg: number;
  photoBase64: string;
  proofBase64: string;
}
export interface SubmitCatchOutput {
  catchId: string;
}
export function submitCatch(input: SubmitCatchInput): Promise<SubmitCatchOutput> {
  const { id, ...rest } = input;
  return api.post<SubmitCatchOutput>(`/api/public/events/${encodeURIComponent(String(id))}/catches`, rest);
}

export interface UnblockUserInput {
  userId: string;
}
export interface UnblockUserOutput {
  blocked: boolean;
}
export function unblockUser(input: UnblockUserInput): Promise<UnblockUserOutput> {
  return api.delete<UnblockUserOutput>(`/api/public/blocks` + "?input=" + encodeURIComponent(JSON.stringify(input)));
}

export interface UpdateMyProfileInput {
  displayName: string;
  about: string;
  favoriteSpots: string;
  favoriteFish: string;
  equipment: string;
  sponsors: string;
  avatarBase64?: string;
  countryCode?: string;
}
export interface UpdateMyProfileOutput {
  userId: string;
  displayName: string;
  avatarUrl: string | null;
  about: string;
  favoriteSpots: string;
  favoriteFish: string;
  equipment: string;
  sponsors: string;
  eventsJoined: number;
  isMe: boolean;
  isAdmin: boolean;
  staffRole: "admin" | "moderator" | "__unknown__" | null;
  userCode: string | null;
  suspension: {
    until: string | null;
  } | null;
  stats: {
    catches: number;
    totalKg: number;
    tournaments: number;
  };
  blocked: boolean;
  countryCode: string;
  stickers: {
    gold: number;
    silver: number;
    bronze: number;
    diamond: number;
    saltwater: number;
    freshwater: number;
  };
  bestCatch: {
    speciesName: string;
    lengthCm: number;
    weightKg: number;
    photoUrl: string | null;
    eventTitle: string;
  } | null;
}
export function updateMyProfile(input: UpdateMyProfileInput): Promise<UpdateMyProfileOutput> {
  return api.put<UpdateMyProfileOutput>(`/api/public/profile`, input).then((data) => _knownEnums(data, {"props":{"staffRole":{"anyOf":{"string":{"enum":["admin","moderator"]}}}}}) as UpdateMyProfileOutput);
}
