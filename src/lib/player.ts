// Player state and the book-finished event.
//
// Event-driven by design: applyFinishedBook returns the new state plus a
// list of events, which is the seam quests and achievements will subscribe
// to later (per docs/01 and docs/04).

import {
  CLASSES,
  FAMILY_ORDER,
  GENRES,
  type FamilyId,
  type GenreId,
} from "@/data/classes";
import type { ReadingTrack, TraitId } from "@/data/quiz";
import { loadLog, type LogEntry } from "@/lib/library";
import { familyScores, type QuizResult } from "@/lib/scoring";
import { levelFromXp, rankFor, xpForBook } from "@/lib/xp";

const STORAGE_KEY = "bookquests.player.v1";

export const QUIZ_RESULT_KEY = "bookquests.quiz.v1";

export interface PlayerState {
  version: 2;
  classId: FamilyId;
  lean: GenreId | null;
  // Shelf ratings from the naming, carried as affinity seeds. Behavior
  // outvotes them over time: a finished book votes its rating weight
  // (unrated books vote the default two points).
  quizRatings: Partial<Record<GenreId, number>>;
  traits: TraitId[];
  track: ReadingTrack;
  xp: number;
  booksByGenre: Record<GenreId, number>;
  // Rating-weighted affinity votes per genre, maintained alongside
  // booksByGenre. The counts stay pure — they drive ranks, Standing, and
  // the Wayfarer exit — while this aggregate drives the radar, lean, and
  // evolution, so a 1★ book counts for less than a 5★ one.
  affinityByGenre: Record<GenreId, number>;
}

export type PlayerEvent =
  | { type: "xp"; amount: number }
  | { type: "level-up"; level: number }
  | { type: "rank-up"; genre: GenreId; rank: string }
  | { type: "lean-shift"; lean: GenreId }
  | { type: "class-evolved"; classId: FamilyId };

// A challenger family must outscore the current class family by this many
// combined points before the class evolves. Wayfarers, having no dominant
// family, leave at eight books in any single family.
const EVOLUTION_MARGIN = 6;
const WAYFARIER_EXIT = 8;
// Unrated books keep the historical two-point vote; a star rating replaces
// it with rating minus one, so 1★ votes zero and 5★ votes four.
export const BOOK_AFFINITY_WEIGHT = 2;

// Single source of truth for how loudly one finished book votes on its
// shelf. Unrated → 2, 1★ → 0, 2★ → 1, 3★ → 2, 4★ → 3, 5★ → 4.
export function weightFor(rating?: number): number {
  return rating ? Math.max(0, Math.round(rating) - 1) : BOOK_AFFINITY_WEIGHT;
}

export function bootstrapPlayer(result: QuizResult): PlayerState {
  const booksByGenre = {} as Record<GenreId, number>;
  const affinityByGenre = {} as Record<GenreId, number>;
  for (const genre of Object.keys(GENRES) as GenreId[]) {
    booksByGenre[genre] = 0;
    affinityByGenre[genre] = 0;
  }
  return {
    version: 2,
    classId: result.classId,
    lean: result.lean,
    quizRatings: { ...(result.ratings ?? {}) },
    traits: result.traits,
    track: result.track,
    xp: 0,
    booksByGenre,
    affinityByGenre,
  };
}

// What's actually in storage: v2 sheets, or a pre-migration v1 one.
type StoredPlayer =
  | PlayerState
  | (Omit<PlayerState, "version" | "affinityByGenre"> & { version: 1 });

export function loadPlayer(): PlayerState | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredPlayer;
    if (parsed.version !== 1 && parsed.version !== 2) return null;
    return migratePlayer(parsed);
  } catch {
    return null;
  }
}

// v1 sheets predate the rating-weighted aggregate. Rebuild it in memory:
// finished ledger entries vote their rating weight, and any counted books
// the ledger no longer holds — entries past the cap, or erased — keep the
// default weight so an old radar survives the migration intact.
function migratePlayer(parsed: StoredPlayer): PlayerState {
  if (parsed.version === 2) return parsed;
  const affinityByGenre = {} as Record<GenreId, number>;
  for (const genre of Object.keys(GENRES) as GenreId[]) {
    affinityByGenre[genre] = 0;
  }
  const logged = {} as Record<GenreId, number>;
  try {
    for (const entry of loadLog()) {
      if (entry.status !== "finished") continue;
      logged[entry.genre] = (logged[entry.genre] ?? 0) + 1;
      affinityByGenre[entry.genre] += weightFor(entry.rating);
    }
  } catch {
    // Storage refused; the orphan term below still rebuilds the radar.
  }
  for (const genre of Object.keys(GENRES) as GenreId[]) {
    const orphans = Math.max(
      0,
      (parsed.booksByGenre[genre] ?? 0) - (logged[genre] ?? 0)
    );
    affinityByGenre[genre] += orphans * BOOK_AFFINITY_WEIGHT;
  }
  return { ...parsed, version: 2, affinityByGenre };
}

export function savePlayer(state: PlayerState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Private browsing can refuse storage; the session still works.
  }
}

export function clearPlayer(): void {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Nothing to recover.
  }
}

// Load the player, bootstrapping one from the kept card when needed. A
// synthetic default covers visitors who have not done the naming.
export function ensurePlayer(): PlayerState {
  const existing = loadPlayer();
  if (existing) return existing;
  let storedResult: QuizResult | null = null;
  try {
    const raw = window.localStorage.getItem(QUIZ_RESULT_KEY);
    if (raw) storedResult = JSON.parse(raw) as QuizResult;
  } catch {
    // Fall through to the default.
  }
  const base: QuizResult =
    storedResult ??
    {
      classId: "dreamer",
      lean: "fantasy",
      traits: [],
      track: "steady",
      familyScores: { dreamer: 0, sleuth: 0, heartweaver: 0, sage: 0, cultivator: 0, wayfarer: 0 },
      ratings: {},
    };
  const player = bootstrapPlayer(base);
  savePlayer(player);
  return player;
}

export function describeEvent(event: PlayerEvent): string {
  switch (event.type) {
    case "xp":
      return `+${event.amount} XP`;
    case "level-up":
      return `Level ${event.level} reached.`;
    case "rank-up":
      return `${event.rank} reached in ${GENRES[event.genre].name}.`;
    case "lean-shift":
      return `Lean shifted to ${GENRES[event.lean].name}.`;
    case "class-evolved":
      return `Your reading profile is now ${CLASSES[event.classId].name}.`;
  }
}

// Combined affinity: quiz seeds plus finished-book votes. Used by the
// class-evolution check and by the profile's radar chart.
export function combinedAffinities(state: PlayerState): Record<FamilyId, number> {
  const scores = familyScores(state.quizRatings);
  for (const genre of Object.keys(GENRES) as GenreId[]) {
    scores[GENRES[genre].family] += state.affinityByGenre[genre] ?? 0;
  }
  return scores;
}

// The earned web: book votes only, no quiz seeds. A fresh account shows
// an empty radar that fills as real books are logged.
export function bookAffinities(state: PlayerState): Record<FamilyId, number> {
  const scores = Object.fromEntries(
    FAMILY_ORDER.map((f) => [f, 0])
  ) as Record<FamilyId, number>;
  for (const genre of Object.keys(GENRES) as GenreId[]) {
    scores[GENRES[genre].family] += state.affinityByGenre[genre] ?? 0;
  }
  return scores;
}

// The lean is the strongest genre inside the current class family, where
// strength is quiz rating plus weighted book votes. Books outvote the quiz
// as the shelf fills.
function strongestGenreIn(
  state: PlayerState,
  family: FamilyId
): GenreId | null {
  const genres = (Object.keys(GENRES) as GenreId[]).filter(
    (g) => GENRES[g].family === family
  );
  let best: GenreId | null = null;
  let bestScore = 0;
  for (const genre of genres) {
    const score =
      (state.quizRatings[genre] ?? 0) + (state.affinityByGenre[genre] ?? 0);
    if (score > bestScore) {
      best = genre;
      bestScore = score;
    }
  }
  return best;
}

// Class evolution, with hysteresis so it stays a rare, meaningful event.
// Mutates `next` in place and appends to `events`; shared by the live
// finished-book path and the log-rebuild repair pass.
function evolveClass(next: PlayerState, events: PlayerEvent[]): void {
  const scores = combinedAffinities(next);
  if (next.classId === "wayfarer") {
    let exit: FamilyId | null = null;
    let exitBooks = 0;
    for (const family of Object.keys(CLASSES) as FamilyId[]) {
      if (family === "wayfarer") continue;
      const books = Object.keys(GENRES)
        .map((g) => GENRES[g as GenreId])
        .filter((g) => g.family === family)
        .reduce((sum, g) => sum + (next.booksByGenre[g.id] ?? 0), 0);
      if (books >= WAYFARIER_EXIT && books > exitBooks) {
        exit = family;
        exitBooks = books;
      }
    }
    if (exit) {
      next.classId = exit;
      events.push({ type: "class-evolved", classId: exit });
    }
  } else {
    let challenger: FamilyId | null = null;
    let challengerScore = -1;
    for (const family of Object.keys(CLASSES) as FamilyId[]) {
      if (family === next.classId || family === "wayfarer") continue;
      if (scores[family] > challengerScore) {
        challenger = family;
        challengerScore = scores[family];
      }
    }
    if (
      challenger &&
      scores[challenger] >= scores[next.classId] + EVOLUTION_MARGIN
    ) {
      next.classId = challenger;
      events.push({ type: "class-evolved", classId: challenger });
    }
  }
}

export function applyFinishedBook(
  state: PlayerState,
  genre: GenreId,
  pages: number,
  xpPagesOverride?: number,
  rating?: number
): { state: PlayerState; events: PlayerEvent[] } {
  const events: PlayerEvent[] = [];
  const next: PlayerState = {
    ...state,
    booksByGenre: { ...state.booksByGenre },
    affinityByGenre: { ...state.affinityByGenre },
  };

  // XP and level. Books tracked through reading sessions already earned
  // their pages XP a session at a time, so they finish with the flat base
  // only (xpPagesOverride of 0).
  const gain = xpForBook(xpPagesOverride ?? pages);
  const oldLevel = levelFromXp(state.xp);
  next.xp = state.xp + gain;
  events.push({ type: "xp", amount: gain });
  const newLevel = levelFromXp(next.xp);
  if (newLevel > oldLevel) {
    events.push({ type: "level-up", level: newLevel });
  }

  // Rank in the genre just read, plus its rating-weighted vote.
  const before = rankFor(state.booksByGenre[genre] ?? 0);
  next.booksByGenre[genre] = (state.booksByGenre[genre] ?? 0) + 1;
  next.affinityByGenre[genre] =
    (state.affinityByGenre[genre] ?? 0) + weightFor(rating);
  const after = rankFor(next.booksByGenre[genre]);
  if (after.index > before.index) {
    events.push({ type: "rank-up", genre, rank: after.current.name });
  }

  // Lean shift inside the current family.
  const lean = strongestGenreIn(next, next.classId);
  if (lean && lean !== next.lean) {
    next.lean = lean;
    events.push({ type: "lean-shift", lean });
  }

  // Class evolution, with hysteresis so it stays a rare, meaningful event.
  evolveClass(next, events);

  return { state: next, events };
}

// Repair pass: rebuild genre counts and votes from the finished log, as
// though every book had been shelved correctly from the start. XP is
// untouched; only the lean and the class can move. Entries the log lost to
// the 2000-entry cap or erasure keep their counted books, voting the
// default weight — the same orphan rule as the v1 migration.
export function rebuildFromLog(
  state: PlayerState,
  finished: LogEntry[]
): { state: PlayerState; events: PlayerEvent[] } {
  const events: PlayerEvent[] = [];
  const next: PlayerState = {
    ...state,
    booksByGenre: { ...state.booksByGenre },
    affinityByGenre: { ...state.affinityByGenre },
  };

  const rebuilt = {} as Record<GenreId, number>;
  for (const genre of Object.keys(GENRES) as GenreId[]) {
    rebuilt[genre] = 0;
    next.booksByGenre[genre] = 0;
    next.affinityByGenre[genre] = 0;
  }
  for (const entry of finished) {
    rebuilt[entry.genre] = (rebuilt[entry.genre] ?? 0) + 1;
    next.booksByGenre[entry.genre] = (next.booksByGenre[entry.genre] ?? 0) + 1;
    next.affinityByGenre[entry.genre] =
      (next.affinityByGenre[entry.genre] ?? 0) + weightFor(entry.rating);
  }

  for (const genre of Object.keys(GENRES) as GenreId[]) {
    const orphans = Math.max(0, (state.booksByGenre[genre] ?? 0) - rebuilt[genre]);
    next.booksByGenre[genre] += orphans;
    next.affinityByGenre[genre] += orphans * BOOK_AFFINITY_WEIGHT;
  }

  // Same lean rule as applyFinishedBook; a wayfarer has no lean to shift.
  const lean = strongestGenreIn(next, next.classId);
  if (lean && lean !== next.lean) {
    next.lean = lean;
    events.push({ type: "lean-shift", lean });
  }

  evolveClass(next, events);
  return { state: next, events };
}
