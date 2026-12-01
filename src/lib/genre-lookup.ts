// Genre lookup tiers shared by CSV import and the repair pass, per
// docs/04. Offline first: the hand-tagged pool is a curated fact. Online
// last, in two tiers — Google Books through the search proxy, then Open
// Library's subject tags, which resolve popular fiction Google indexes as
// bare ["Fiction"]. Each tier has a three-failure guard so a missing API
// key or a dead network degrades in seconds instead of hanging a big
// import.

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

// Consecutive failed lookups per source (missing key, network down).
// Three in a row trips a circuit breaker: further lookups fast-fail null
// until one succeeds or a new run resets the counters. A miss — the
// source answered but had nothing usable — is not a failure.
let catalogFailures = 0;
let olFailures = 0;

export function resetLookupGuards(): void {
  catalogFailures = 0;
  olFailures = 0;
}

// Exposed so callers can skip their throttling sleeps once a guard has
// tripped — after that, every lookup fast-fails and sleeping would just
// stall the run.
export function catalogGuardTripped(): boolean {
  return catalogFailures >= 3;
}

export function olGuardTripped(): boolean {
  return olFailures >= 3;
}

export interface CatalogHit {
  genre: GenreId;
  categories: string[];
  coverUrl: string | null;
}

export async function lookupCatalogGenre(
  title: string,
  author: string
): Promise<CatalogHit | null> {
  if (catalogGuardTripped()) return null;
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
        coverUrl: string | null;
      }>;
    };
    catalogFailures = 0;
    // Google labels popular fiction just ["Fiction"], so a single
    // edition's categories rarely carry the genre alone. Aggregate up to
    // five verified editions — union of categories, concatenated
    // descriptions — and make one guess over the combined haystack. A
    // verified volume's jacket rides along for imports.
    const verified = (data.results ?? []).filter(
      (r) =>
        r.title &&
        normalize(stripSeriesSuffix(r.title)).includes(needle) &&
        authorKey(r.author) === surname
    );
    const combined = verified.slice(0, 5);
    if (combined.length === 0) return null;
    const categories = [
      ...new Set(combined.flatMap((r) => r.categories ?? [])),
    ];
    const text = `${title} ${combined.map((r) => r.description ?? "").join(" ")}`;
    const genre = guessGenre(categories, text);
    if (!genre) return null;
    return {
      genre,
      categories,
      coverUrl: combined.find((r) => r.coverUrl)?.coverUrl ?? null,
    };
  } catch {
    catalogFailures++;
    return null;
  }
}

// Second online tier: Open Library's subject tags — "science fiction,
// thrillers, suspense" for books Google knows only as "Fiction". CORS is
// open, so the browser queries it directly, no proxy route needed. A
// search that answers with no agreeing doc is a miss (null), not a
// failure; only request trouble trips the guard.
export interface SubjectsHit {
  genre: GenreId;
  subjects: string[];
  coverUrl: string | null;
}

export async function lookupSubjects(
  title: string,
  author: string
): Promise<SubjectsHit | null> {
  if (olGuardTripped()) return null;
  // OL matches on stems, not containment, so the search wants the bare
  // head title — no series parenthetical, no subtitle.
  const qTitle = stripSeriesSuffix(title).split(":")[0].trim();
  if (!qTitle) return null;
  const params = new URLSearchParams({
    title: qTitle,
    fields: "title,author_name,subject,cover_i",
    limit: "3",
  });
  if (author) params.set("author", author);
  const surname = authorKey(author);
  try {
    const res = await fetch(`https://openlibrary.org/search.json?${params}`);
    if (!res.ok) {
      olFailures++;
      return null;
    }
    const data = (await res.json()) as {
      docs?: Array<{
        title?: string;
        author_name?: string[];
        subject?: string[];
        cover_i?: number;
      }>;
    };
    olFailures = 0;
    const doc = (data.docs ?? []).find(
      (d) =>
        surname === "" ||
        d.author_name?.some((a) => authorKey(a) === surname)
    );
    if (!doc || !doc.subject || doc.subject.length === 0) return null;
    const genre = guessGenre(doc.subject, title);
    if (!genre) return null;
    return {
      genre,
      subjects: doc.subject,
      coverUrl:
        doc.cover_i && doc.cover_i > 0
          ? `https://covers.openlibrary.org/b/id/${doc.cover_i}-M.jpg`
          : null,
    };
  } catch {
    olFailures++;
    return null;
  }
}
