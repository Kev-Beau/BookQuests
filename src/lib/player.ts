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
import { familyScores, type QuizResult } from "@/lib/scoring";
import { levelFromXp, rankFor, xpForBook } from "@/lib/xp";

const STORAGE_KEY = "bookquests.player.v1";

export const QUIZ_RESULT_KEY = "bookquests.quiz.v1";

export interface PlayerState {
  version: 1;
  classId: FamilyId;
  lean: GenreId | null;
  // Shelf ratings from the naming, carried as affinity seeds. Behavior
  // outvotes them over time: every finished book is worth two rating points.
  quizRatings: Partial<Record<GenreId, number>>;
  traits: TraitId[];
  track: ReadingTrack;
  xp: number;
  booksByGenre: Record<GenreId, number>;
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
const BOOK_AFFINITY_WEIGHT = 2;

export function bootstrapPlayer(result: QuizResult): PlayerState {
  const booksByGenre = {} as Record<GenreId, number>;
  for (const genre of Object.keys(GENRES) as GenreId[]) {
    booksByGenre[genre] = 0;
  }
  return {
    version: 1,
    classId: result.classId,
    lean: result.lean,
    quizRatings: { ...(result.ratings ?? {}) },
    traits: result.traits,
    track: result.track,
    xp: 0,
    booksByGenre,
  };
}

export function loadPlayer(): PlayerState | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PlayerState;
    if (parsed.version !== 1) return null;
    return parsed;
  } catch {
    return null;
  }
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
      return `Your class evolved into ${CLASSES[event.classId].name}.`;
  }
}

// Combined affinity: quiz seeds plus finished-book votes. Used by the
// class-evolution check and by the profile's radar chart.
export function combinedAffinities(state: PlayerState): Record<FamilyId, number> {
  const scores = familyScores(state.quizRatings);
  for (const genre of Object.keys(GENRES) as GenreId[]) {
    const books = state.booksByGenre[genre] ?? 0;
    scores[GENRES[genre].family] += books * BOOK_AFFINITY_WEIGHT;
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
    const books = state.booksByGenre[genre] ?? 0;
    scores[GENRES[genre].family] += books * BOOK_AFFINITY_WEIGHT;
  }
  return scores;
}

// The lean is the strongest genre inside the current class family, where
// strength is quiz rating plus finished books. Books outvote the quiz as
// the shelf fills.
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
    const score = (state.quizRatings[genre] ?? 0) + BOOK_AFFINITY_WEIGHT * (state.booksByGenre[genre] ?? 0);
    if (score > bestScore) {
      best = genre;
      bestScore = score;
    }
  }
  return best;
}

export function applyFinishedBook(
  state: PlayerState,
  genre: GenreId,
  pages: number,
  xpPagesOverride?: number
): { state: PlayerState; events: PlayerEvent[] } {
  const events: PlayerEvent[] = [];
  const next: PlayerState = {
    ...state,
    booksByGenre: { ...state.booksByGenre },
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

  // Rank in the genre just read.
  const before = rankFor(state.booksByGenre[genre] ?? 0);
  next.booksByGenre[genre] = (state.booksByGenre[genre] ?? 0) + 1;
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

  return { state: next, events };
}
