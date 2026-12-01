// CSV history import from Goodreads and StoryGraph exports.
//
// Pipeline: parse → plan → apply. parse detects the source and maps every
// row to a shelf/rating/date; plan dedupes against what the reader already
// has and prices the XP; apply writes in chunks with paints between, then
// evaluates quests once and syncs if signed in. Imports are additive:
// duplicates are skipped, never merged.

import Papa from "papaparse";
import type { FamilyId, GenreId } from "@/data/classes";
import {
  catalogGuardTripped,
  lookupCatalogGenre,
  lookupPoolGenre,
  lookupSubjects,
  olGuardTripped,
  resetLookupGuards,
  sleep,
  type MatchProgress,
} from "@/lib/genre-lookup";
import { guessGenre } from "@/lib/genre-map";
import {
  addToStackBulk,
  appendLogEntries,
  loadBooks,
  loadLog,
  loadStack,
  upsertBooks,
  type BookRecord,
  type LogEntry,
  type StackEntry,
} from "@/lib/library";
import { fnv1a, matchKey, stripSeriesSuffix } from "@/lib/matching";
import {
  applyFinishedBook,
  combinedAffinities,
  ensurePlayer,
  loadPlayer,
  savePlayer,
  type PlayerState,
} from "@/lib/player";
import { loadReading, startReading } from "@/lib/reading";
import { evaluateQuests, type QuestEvent } from "@/lib/quests";
import { syncNow } from "@/lib/cloud";
import { levelFromXp, xpForBook } from "@/lib/xp";

export type ImportSource = "goodreads" | "storygraph";

// The four shelves an import understands; anything else is counted and
// skipped.
const SHELF_TOKENS = [
  "read",
  "did-not-finish",
  "currently-reading",
  "to-read",
] as const;
type ShelfToken = (typeof SHELF_TOKENS)[number];

export class ImportError extends Error {}

interface ParsedRow {
  id: string; // "" when the file has no usable id
  title: string;
  author: string;
  pages: number;
  rating: number | null;
  dateRead: string; // ISO, or "" to use the import day
  shelf: string; // normalized token, may be unknown
  genres: string[];
  shelves: string[]; // reader-made shelf tags; genre hints on Goodreads
}

type RowAction = "finished" | "dnf" | "reading" | "stack";

interface RowPlan {
  action: RowAction;
  book?: BookRecord; // read/dnf/reading only
  rating?: number;
  pages: number;
  dateRead: string;
  stack?: StackEntry; // stack only
  unshelved?: boolean; // no genre found offline; catalog may resolve it
}

export interface ImportPlan {
  source: ImportSource;
  rows: RowPlan[];
}

export interface ImportCounts {
  total: number; // data rows in the file
  finished: number;
  dnf: number;
  toRead: number;
  reading: number;
  duplicates: number; // in-file repeats + books already owned/logged/shelved
  unrated: number; // finished rows with no rating
  unknownShelf: number; // rows on shelves other than the four
  unshelved: number; // finished/dnf rows where no genre could be guessed
  xpEstimate: number;
  overCap: boolean; // more rows than the ledger's 2000-entry cap
}

export interface ImportSummary {
  source: ImportSource;
  applied: number;
  xpGained: number; // book XP only; quest lines carry their own awards
  levelBefore: number;
  levelAfter: number;
  evolvedTo: FamilyId | null;
  affinityBefore: Record<FamilyId, number>;
  affinityAfter: Record<FamilyId, number>;
  questLines: QuestEvent[];
}

// ---------------------------------------------------------------- parsing

function normalizeHeader(header: string): string {
  return header.replace(/^\uFEFF/, "").toLowerCase().replace(/\s+/g, " ").trim();
}

// StoryGraph read-status tokens are spaced ("Did Not Finish"); both
// exports' shelf vocabulary collapses to the hyphenated tokens.
function shelfToken(raw: string): string {
  return (raw ?? "").trim().toLowerCase().replace(/\s+/g, "-");
}

function parsePages(raw: string): number {
  const n = parseInt((raw ?? "").replace(/[^0-9]/g, ""), 10);
  return Number.isNaN(n) ? 0 : n;
}

function clampRating(n: number): number | null {
  if (!Number.isFinite(n) || n < 0.5) return null;
  return Math.min(5, Math.max(1, Math.round(n)));
}

function parseRating(source: ImportSource, row: Record<string, string>): number | null {
  const raw = (row[source === "goodreads" ? "my rating" : "star rating"] ?? "").trim();
  if (!raw) return null;
  const head = raw.split("/")[0];
  return clampRating(parseFloat(head));
}

// Goodreads writes yyyy/mm/dd; blanks are common. Anything unparseable
// falls through to the import day at plan time.
function parseCsvDate(raw: string): string {
  const s = (raw ?? "").trim();
  if (!s) return "";
  const m = s.match(/^(\d{4})[/\-.](\d{1,2})[/\-.](\d{1,2})/);
  if (m) {
    const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
    if (!Number.isNaN(d.getTime())) return d.toISOString();
  }
  const t = Date.parse(s);
  return Number.isNaN(t) ? "" : new Date(t).toISOString();
}

// Spreadsheet-mangled ISBNs arrive as ="9780132350884" or bare digits.
function cleanIsbn(raw: string): string {
  return (raw ?? "").replace(/[="\"\s]/g, "").replace(/[^0-9Xx]/g, "");
}

function detectSource(text: string, fields: string[]): ImportSource {
  const set = new Set(fields.map(normalizeHeader));
  if (set.has("bookshelves") && set.has("my rating")) return "goodreads";
  if (set.has("read status")) return "storygraph";
  throw new ImportError(
    "That file isn't a Goodreads or StoryGraph export. Export your library as a CSV from either site and try again."
  );
}

function parseCsv(text: string): { source: ImportSource; rows: ParsedRow[] } {
  const result = Papa.parse<Record<string, string>>(text.replace(/^\uFEFF/, ""), {
    header: true,
    skipEmptyLines: "greedy",
  });
  const fields = (result.meta.fields ?? []).filter(
    (f): f is string => typeof f === "string"
  );
  if (fields.length === 0) {
    throw new ImportError(
      "That file looks empty. Export your library as a CSV and try again."
    );
  }
  const source = detectSource(text, fields);
  // Exports differ in casing ("Exclusive Shelf" vs "Read Status"), so
  // every row is re-keyed once through the normalizer.
  const col = (row: Record<string, string>, name: string): string =>
    row[name] ?? "";

  const rows: ParsedRow[] = [];
  for (const rawRow of result.data) {
    const row: Record<string, string> = {};
    for (const [k, v] of Object.entries(rawRow)) {
      row[normalizeHeader(k)] = v ?? "";
    }
    if (source === "goodreads") {
      const title = col(row, "title").trim();
      if (!title) continue;
      const author = col(row, "author").trim();
      // The exclusive shelf is authoritative; a whole-token scan of the
      // full shelf list rescues rows where it is blank or custom.
      const shelfTokens = shelfToken(col(row, "bookshelves"))
        .split(/[\s,]+/)
        .filter(Boolean);
      let shelf = shelfToken(col(row, "exclusive shelf"));
      if (!SHELF_TOKENS.includes(shelf as ShelfToken)) {
        const priority: ShelfToken[] = [
          "read",
          "did-not-finish",
          "currently-reading",
          "to-read",
        ];
        shelf = priority.find((t) => shelfTokens.includes(t)) ?? shelf;
      }
      // Reader-made shelves double as genre hints ("sci-fi", "fantasy");
      // the four status shelves carry no genre and are dropped.
      const shelves = [
        ...new Set(
          shelfTokens.filter((t) => !SHELF_TOKENS.includes(t as ShelfToken))
        ),
      ];
      const bookId = col(row, "book id").trim();
      rows.push({
        id: bookId ? `gr-${bookId}` : "",
        title,
        author,
        pages: parsePages(col(row, "number of pages")),
        rating: parseRating(source, row),
        dateRead:
          parseCsvDate(col(row, "date read")) ||
          parseCsvDate(col(row, "date added")),
        shelf,
        genres: [],
        shelves,
      });
    } else {
      const title = col(row, "title").trim();
      if (!title) continue;
      const author = col(row, "authors").trim();
      const isbn = cleanIsbn(col(row, "isbn")) || cleanIsbn(col(row, "isbn13"));
      const genres = col(row, "genres")
        .split(",")
        .map((g) => g.trim())
        .filter(Boolean);
      rows.push({
        id: isbn ? `sg-${isbn}` : "",
        title,
        author,
        pages: parsePages(col(row, "number of pages")),
        rating: parseRating(source, row),
        dateRead: parseCsvDate(col(row, "date read")),
        shelf: shelfToken(col(row, "read status")),
        genres,
        shelves: [],
      });
    }
  }
  return { source, rows };
}

// ------------------------------------------------------------------ plan

// Everything that can carry a genre keyword for one row: StoryGraph
// genres, raw Goodreads shelf tokens, and their de-hyphenated forms
// (shelf "science-fiction" also matches the phrase "science fiction").
function categoryHaystack(row: ParsedRow): string[] {
  return [
    ...row.genres,
    ...row.shelves,
    ...row.shelves.map((t) => t.replace(/-/g, " ")),
  ];
}

// A finished/dnf/reading row lands in the book ledger, so it needs a
// shelf. The chain runs curated pool first (a hand-tagged fact), then
// keyword rules over genres/shelf tags/title text, then the online
// catalog at plan time; Literary is the disclosed last resort, always
// correctable by hand later.
function genreFor(row: ParsedRow): { genre: GenreId; guessed: boolean; unshelved: boolean } {
  const pool = lookupPoolGenre(row.title, row.author);
  if (pool) return { genre: pool, guessed: false, unshelved: false };
  const guess = guessGenre(categoryHaystack(row), row.title);
  if (guess) return { genre: guess, guessed: true, unshelved: false };
  return { genre: "literary", guessed: true, unshelved: true };
}

// Caps on online lookups per import; beyond them the offline guess
// stands, disclosed as unshelved in the preview. Open Library gets the
// larger budget: it needs no key and carries the subject tags that
// resolve popular fiction.
const MAX_CATALOG_LOOKUPS = 200;
const MAX_SUBJECT_LOOKUPS = 600;

export async function buildImportPlan(
  text: string,
  onProgress?: (p: MatchProgress) => void
): Promise<{ plan: ImportPlan; counts: ImportCounts }> {
  const { source, rows: parsedRows } = parseCsv(text);

  // Everything the reader already has, keyed the way editions match.
  // Series suffixes are stripped so suffix-variant editions dedupe.
  const books = loadBooks();
  const existingKeys = new Set<string>();
  for (const book of Object.values(books)) {
    existingKeys.add(matchKey(stripSeriesSuffix(book.title), book.author));
  }
  for (const entry of loadLog()) {
    existingKeys.add(
      matchKey(stripSeriesSuffix(entry.title), books[entry.bookId]?.author ?? "")
    );
  }
  for (const entry of loadStack()) {
    existingKeys.add(matchKey(stripSeriesSuffix(entry.title), entry.author));
  }
  for (const entry of loadReading()) {
    existingKeys.add(matchKey(stripSeriesSuffix(entry.title), entry.author));
  }

  const seenIds = new Set<string>();
  const seenKeys = new Set<string>();
  const rows: RowPlan[] = [];
  const counts: ImportCounts = {
    total: parsedRows.length,
    finished: 0,
    dnf: 0,
    toRead: 0,
    reading: 0,
    duplicates: 0,
    unrated: 0,
    unknownShelf: 0,
    unshelved: 0,
    xpEstimate: 0,
    overCap: parsedRows.length > 2000,
  };
  const now = new Date().toISOString();

  for (const row of parsedRows) {
    const key = matchKey(stripSeriesSuffix(row.title), row.author);
    const id = row.id || `imp-${fnv1a(key)}`;
    if (!SHELF_TOKENS.includes(row.shelf as ShelfToken)) {
      counts.unknownShelf++;
      continue;
    }
    // Duplicates are skipped, never merged: within this file (by id and
    // by edition) and against books, ledger, stack, and reading.
    if (
      seenIds.has(id) ||
      seenKeys.has(key) ||
      existingKeys.has(key)
    ) {
      counts.duplicates++;
      continue;
    }
    seenIds.add(id);
    seenKeys.add(key);

    const pages = Math.max(1, row.pages);
    const dateRead = row.dateRead || now;

    if (row.shelf === "to-read") {
      counts.toRead++;
      rows.push({
        action: "stack",
        pages,
        dateRead,
        stack: {
          id,
          title: row.title,
          author: row.author,
          pages,
          coverUrl: null,
          addedAt: dateRead,
        },
      });
      continue;
    }

    const shelfInfo = genreFor(row);
    // Unshelved is disclosed for read/dnf rows — those vote on a shelf
    // today. A currently-reading row just carries its best guess until
    // the reader finishes it. The catalog pass below may still resolve
    // these, so the count is taken once, after it runs.
    const unshelved = row.shelf !== "currently-reading" && shelfInfo.unshelved;
    const book: BookRecord = {
      id,
      title: row.title,
      author: row.author,
      pages,
      coverUrl: null,
      genre: shelfInfo.genre,
      guessed: shelfInfo.guessed,
      source,
      // Always kept on the record, even when the genre came from the pool
      // or a catalog hit — repair passes re-guess offline from these tags.
      categories: categoryHaystack(row),
    };

    if (row.shelf === "currently-reading") {
      counts.reading++;
      rows.push({ action: "reading", book, pages, dateRead, unshelved });
    } else if (row.shelf === "did-not-finish") {
      counts.dnf++;
      rows.push({ action: "dnf", book, pages, dateRead, unshelved });
    } else {
      counts.finished++;
      counts.xpEstimate += xpForBook(pages);
      if (row.rating === null) counts.unrated++;
      rows.push({
        action: "finished",
        book,
        rating: row.rating ?? undefined,
        pages,
        dateRead,
        unshelved,
      });
    }
  }

  // Online tiers for books the offline chain couldn't shelve: Google
  // Books first, then Open Library subjects for whatever is still
  // unresolved. Each tier is capped and throttled, and the throttle sleep
  // is skipped once that tier's failure guard has tripped so offline runs
  // fast-fail. A hit fills the genre, merges the fetched tags into the
  // record's categories (so future repair passes re-judge offline), and
  // grabs a jacket when missing.
  const pending = rows.filter((r) => r.unshelved && r.book);
  resetLookupGuards();

  const googleBatch = pending.slice(0, MAX_CATALOG_LOOKUPS);
  for (let i = 0; i < googleBatch.length; i++) {
    const row = googleBatch[i];
    const book = row.book as BookRecord;
    const hit = await lookupCatalogGenre(book.title, book.author);
    if (!catalogGuardTripped()) await sleep(130);
    if (hit) {
      book.genre = hit.genre;
      book.categories = [
        ...new Set([...(book.categories ?? []), ...hit.categories]),
      ];
      if (!book.coverUrl && hit.coverUrl) book.coverUrl = hit.coverUrl;
      row.unshelved = false;
    }
    onProgress?.({ done: i + 1, total: pending.length });
  }

  const olBatch = pending
    .filter((r) => r.unshelved)
    .slice(0, MAX_SUBJECT_LOOKUPS);
  for (let i = 0; i < olBatch.length; i++) {
    const row = olBatch[i];
    const book = row.book as BookRecord;
    const hit = await lookupSubjects(book.title, book.author);
    if (!olGuardTripped()) await sleep(350);
    if (hit) {
      book.genre = hit.genre;
      book.categories = [
        ...new Set([...(book.categories ?? []), ...hit.subjects]),
      ];
      if (!book.coverUrl && hit.coverUrl) book.coverUrl = hit.coverUrl;
      row.unshelved = false;
    }
    onProgress?.({ done: googleBatch.length + i + 1, total: pending.length });
  }
  counts.unshelved = rows.filter((r) => r.unshelved).length;

  return { plan: { source, rows }, counts };
}

// ----------------------------------------------------------------- apply

export async function applyImportPlan(
  plan: ImportPlan,
  onProgress: (fraction: number) => void
): Promise<ImportSummary> {
  const before = loadPlayer() ?? ensurePlayer();
  const affinityBefore = combinedAffinities(before);
  const levelBefore = levelFromXp(before.xp);
  const classBefore = before.classId;

  let player: PlayerState = before;
  let xpGained = 0;
  let evolvedTo: FamilyId | null = null;
  let applied = 0;

  const bookBatch: BookRecord[] = [];
  const logBatch: LogEntry[] = [];
  const stackBatch: StackEntry[] = [];

  const flush = () => {
    upsertBooks(bookBatch);
    bookBatch.length = 0;
    appendLogEntries(logBatch);
    logBatch.length = 0;
    addToStackBulk(stackBatch);
    stackBatch.length = 0;
    savePlayer(player);
  };
  const paint = () =>
    new Promise<void>((resolve) => setTimeout(resolve, 0));

  const total = plan.rows.length;
  for (const row of plan.rows) {
    if (row.action === "stack") {
      stackBatch.push(row.stack as StackEntry);
    } else {
      const book = row.book as BookRecord;
      bookBatch.push(book);
      if (row.action === "finished") {
        const result = applyFinishedBook(
          player,
          book.genre,
          row.pages,
          undefined,
          row.rating
        );
        player = result.state;
        for (const event of result.events) {
          if (event.type === "xp") xpGained += event.amount;
          if (event.type === "class-evolved") evolvedTo = event.classId;
        }
        logBatch.push({
          id: crypto.randomUUID(),
          bookId: book.id,
          title: book.title,
          status: "finished",
          rating: row.rating,
          pages: row.pages,
          genre: book.genre,
          date: row.dateRead,
        });
      } else if (row.action === "dnf") {
        logBatch.push({
          id: crypto.randomUUID(),
          bookId: book.id,
          title: book.title,
          status: "dnf",
          pages: row.pages,
          genre: book.genre,
          date: row.dateRead,
        });
      } else {
        // Currently-reading: startedAt = now is correct — the reader is
        // reading it today, wherever the export first heard about it.
        startReading({
          id: book.id,
          title: book.title,
          author: book.author,
          pages: row.pages,
          coverUrl: null,
        });
      }
    }
    applied++;
    if (applied % 25 === 0 || applied === total) {
      flush();
      onProgress(applied / total);
      await paint();
    }
  }
  if (applied % 25 !== 0) {
    flush();
    onProgress(1);
  }

  // Quests evaluate exactly once over the whole import. Day and week
  // windows filter the ledger by date, so backdated history never feeds
  // dailies or weeklies; whole-history achievements fire here, once, and
  // are shown in the summary.
  const questLines = evaluateQuests();
  const finalPlayer = loadPlayer() ?? player;
  await syncNow();

  return {
    source: plan.source,
    applied,
    xpGained,
    levelBefore,
    levelAfter: levelFromXp(finalPlayer.xp),
    evolvedTo: finalPlayer.classId !== classBefore ? finalPlayer.classId : evolvedTo,
    affinityBefore,
    affinityAfter: combinedAffinities(finalPlayer),
    questLines,
  };
}
