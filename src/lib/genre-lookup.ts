// Genre lookup tiers shared by CSV import and the repair pass, per
// docs/04. Offline first: the hand-tagged pool is a curated fact. Online
// last: a Google Books catalog lookup through the search proxy, throttled,
// with a three-failure guard so a missing API key degrades in seconds
// instead of hanging a big import.

import type { GenreId } from "@/data/classes";
import { POOL } from "@/data/pool";
import { guessGenre } from "@/lib/genre-map";
import { authorKey, matchKey, normalize, stripSeriesSuffix } from "@/lib/matching";

export interface MatchProgress {
  done: number;
  total: number;
}

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// The curated tier: pool titles keyed the way editions match, with series
// suffixes stripped on both sides so "The Name of the Wind (The
// Kingkiller Chronicle, #1)" finds the hand-tagged book.
const POOL_INDEX = new Map<string, GenreId>();
for (const book of POOL) {
  POOL_INDEX.set(matchKey(stripSeriesSuffix(book.title), book.author), book.genre);
}

export function lookupPoolGenre(title: string, author: string): GenreId | null {
  return POOL_INDEX.get(matchKey(stripSeriesSuffix(title), author)) ?? null;
}

// Consecutive failed catalog calls (missing key, network down). Three in a
// row trips a circuit breaker: further lookups fast-fail null until one
// succeeds or a new run resets the counter.
let catalogFailures = 0;

export function resetCatalogFailures(): void {
  catalogFailures = 0;
}

export async function lookupCatalogGenre(
  title: string,
  author: string
): Promise<{ genre: GenreId; categories: string[] } | null> {
  if (catalogFailures >= 3) return null;
  // Same verification the desk's jacket fetch uses: the catalog title must
  // contain the query title's head, and the lead author's surname must
  // agree — Google's fuzzy index otherwise returns wrong books.
  const needle = normalize(stripSeriesSuffix(title)).slice(0, 14);
  const surname = authorKey(author);
  try {
    const res = await fetch(
      `/api/books/search?q=${encodeURIComponent(`${title} ${author}`)}`
    );
    if (!res.ok) {
      catalogFailures++;
      return null;
    }
    const data = (await res.json()) as {
      results?: Array<{
        title: string;
        author: string;
        categories: string[];
        description: string;
      }>;
    };
    catalogFailures = 0;
    const match = (data.results ?? []).find(
      (r) =>
        r.title &&
        normalize(stripSeriesSuffix(r.title)).includes(needle) &&
        authorKey(r.author) === surname
    );
    if (!match) return null;
    const genre = guessGenre(match.categories, `${title} ${match.description}`);
    if (!genre) return null;
    return { genre, categories: match.categories };
  } catch {
    catalogFailures++;
    return null;
  }
}
