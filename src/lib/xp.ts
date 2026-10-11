// XP and level math. Pure functions, no storage.
//
// Formulas are provisional (see docs/01-classes.md) and live here so they
// can be tuned in one place.

import { RANK_LADDER } from "@/data/classes";

// A finished book earns a base award plus one XP per ten pages. A 150-page
// afternoon read earns 40; a 600-page doorstop earns 85.
export function xpForBook(pages: number): number {
  return 25 + Math.round(pages / 10);
}

// Cumulative XP required to reach a level. Level 2 costs 100, level 3
// another 200, level 4 another 300: reading level 10 requires 4,500 XP,
// roughly ninety average books. Steady, not rushed.
export function xpForLevel(level: number): number {
  return 50 * level * (level - 1);
}

export function levelFromXp(xp: number): number {
  let level = 1;
  while (xpForLevel(level + 1) <= xp) level++;
  return level;
}

export interface RankStanding {
  current: (typeof RANK_LADDER)[number];
  index: number;
  next: (typeof RANK_LADDER)[number] | null;
  booksToNext: number | null;
}

export function rankFor(booksInGenre: number): RankStanding {
  let index = 0;
  for (let i = 0; i < RANK_LADDER.length; i++) {
    if (booksInGenre >= RANK_LADDER[i].books) index = i;
  }
  const current = RANK_LADDER[index];
  const next = RANK_LADDER[index + 1] ?? null;
  return {
    current,
    index,
    next,
    booksToNext: next ? next.books - booksInGenre : null,
  };
}
