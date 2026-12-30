// BaitBucks rules. public.settle_event in the database pays out with the same numbers: change both together.
export const BAITCOIN_PER_PARTICIPANT = 5;
/** An event starts only once this many anglers have joined. */
export const MIN_PARTICIPANTS = 4;
export const PLACE_SHARES = [50, 30, 20] as const;
/** One diamond sticker for every this many 1st places. */
export const FIRST_PLACES_PER_DIAMOND = 5;

/** Total BaitBucks an event pays out: it grows with every angler who joins. */
export function prizePool(participants: number): number {
  return Math.max(0, Math.floor(participants)) * BAITCOIN_PER_PARTICIPANT;
}

/** BaitBucks for places 1 to 3 in each ranking: half the pool for longest fish, half for heaviest. */
export function payouts(participants: number): { longest: number[]; heaviest: number[] } {
  const half = Math.floor(prizePool(participants) / 2);
  const places = PLACE_SHARES.map((share) => Math.floor((half * share) / 100));
  return { longest: places, heaviest: [...places] };
}

/** How many more anglers an event needs before it starts. */
export function anglersNeeded(participants: number): number {
  return Math.max(0, MIN_PARTICIPANTS - Math.max(0, Math.floor(participants)));
}

export function diamondStickers(firstPlaces: number): number {
  return Math.floor(Math.max(0, firstPlaces) / FIRST_PLACES_PER_DIAMOND);
}

/** One saltwater or freshwater sticker for every this many finished tournaments of that kind, won or lost. */
export const TOURNAMENTS_PER_WATER_STICKER = 10;

export function waterStickers(tournaments: number): number {
  return Math.floor(Math.max(0, tournaments) / TOURNAMENTS_PER_WATER_STICKER);
}
