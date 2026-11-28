// Local book cache and log entries, per docs/04. Books live in localStorage
// until a real database arrives; the shape here is the shape the table will
// take.

import type { GenreId } from "@/data/classes";

export interface BookRecord {
  id: string; // google volume id, or manual-<timestamp>
  title: string;
  author: string;
  pages: number;
  coverUrl: string | null;
  genre: GenreId; // decided at log time: auto-guess or the reader's pick
  guessed: boolean; // true when the genre came from the auto-map
  source: "google" | "manual" | "goodreads" | "storygraph";
  // Raw catalog categories, kept so reader corrections can train the map.
  categories?: string[];
}

export interface LogEntry {
  id: string;
  bookId: string;
  title: string;
  status: "finished" | "dnf";
  rating?: number; // 1-5, finished only, never touches the ledger
  review?: string; // free-text review, finished only, social later
  pages: number;
  genre: GenreId;
  date: string;
}

const BOOKS_KEY = "bookquests.books.v1";
const LOG_KEY = "bookquests.log.v1";

export function loadBooks(): Record<string, BookRecord> {
  try {
    const raw = window.localStorage.getItem(BOOKS_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Record<string, BookRecord>;
  } catch {
    return {};
  }
}

export function saveBook(book: BookRecord): void {
  try {
    const books = loadBooks();
    books[book.id] = book;
    window.localStorage.setItem(BOOKS_KEY, JSON.stringify(books));
  } catch {
    // Storage refused; the session still works.
  }
}

export function loadLog(): LogEntry[] {
  try {
    const raw = window.localStorage.getItem(LOG_KEY);
    if (!raw) return [];
    return JSON.parse(raw) as LogEntry[];
  } catch {
    return [];
  }
}

export function addLogEntry(entry: LogEntry): void {
  try {
    const log = loadLog();
    log.unshift(entry);
    window.localStorage.setItem(LOG_KEY, JSON.stringify(log.slice(0, 2000)));
  } catch {
    // Storage refused; the session still works.
  }
}

// Editing past entries, so mistakes are correctable. Returns the updated
// entry, or null if the id was not found.
export function updateLogEntry(
  id: string,
  changes: Partial<Pick<LogEntry, "status" | "rating" | "pages" | "genre" | "review">>
): LogEntry | null {
  try {
    const log = loadLog();
    let updated: LogEntry | null = null;
    const next = log.map((e) => {
      if (e.id !== id) return e;
      updated = { ...e, ...changes };
      return updated;
    });
    if (!updated) return null;
    window.localStorage.setItem(LOG_KEY, JSON.stringify(next));
    return updated;
  } catch {
    return null;
  }
}

// Bulk edit for the repair pass: one read-modify-write of the log, never
// one per row. Returns how many entries actually changed genre.
export function updateLogEntries(
  changes: Array<{ id: string; genre: GenreId }>
): number {
  if (changes.length === 0) return 0;
  try {
    const genreById = new Map(changes.map((c) => [c.id, c.genre]));
    const log = loadLog();
    let changed = 0;
    const next = log.map((e) => {
      const genre = genreById.get(e.id);
      if (genre === undefined || e.genre === genre) return e;
      changed++;
      return { ...e, genre };
    });
    if (changed === 0) return 0;
    window.localStorage.setItem(LOG_KEY, JSON.stringify(next));
    return changed;
  } catch {
    return 0;
  }
}

// Returns the removed entry so the caller can adjust player counts.
export function removeLogEntry(id: string): LogEntry | null {
  try {
    const log = loadLog();
    const removed = log.find((e) => e.id === id) ?? null;
    if (!removed) return null;
    window.localStorage.setItem(
      LOG_KEY,
      JSON.stringify(log.filter((e) => e.id !== id))
    );
    return removed;
  } catch {
    return null;
  }
}

// The reader's chosen favorite books, by book id, in the order chosen.
const FAVORITES_KEY = "bookquests.favorites.v1";

export function loadFavorites(): string[] {
  try {
    const raw = window.localStorage.getItem(FAVORITES_KEY);
    if (!raw) return [];
    return JSON.parse(raw) as string[];
  } catch {
    return [];
  }
}

export function saveFavorites(ids: string[]): void {
  try {
    window.localStorage.setItem(FAVORITES_KEY, JSON.stringify(ids.slice(0, 5)));
  } catch {
    // Storage refused; the session still works.
  }
}

// The stack: books the reader wants to read. Lighter than a BookRecord,
// because shelf (genre) and ratings are decided at log time, not wish time.
export interface StackEntry {
  id: string;
  title: string;
  author: string;
  pages: number;
  coverUrl: string | null;
  addedAt: string;
}

const STACK_KEY = "bookquests.stack.v1";

export function loadStack(): StackEntry[] {
  try {
    const raw = window.localStorage.getItem(STACK_KEY);
    if (!raw) return [];
    return JSON.parse(raw) as StackEntry[];
  } catch {
    return [];
  }
}

export function addToStack(entry: StackEntry): void {
  try {
    const stack = loadStack();
    if (stack.some((e) => e.id === entry.id)) return;
    stack.unshift(entry);
    window.localStorage.setItem(
      STACK_KEY,
      JSON.stringify(stack.slice(0, 1000))
    );
  } catch {
    // Storage refused; the session still works.
  }
}

// Bulk paths for CSV import: one read-modify-write per store, never one
// per row.

export function upsertBooks(books: BookRecord[]): void {
  if (books.length === 0) return;
  try {
    const all = loadBooks();
    for (const book of books) all[book.id] = book;
    window.localStorage.setItem(BOOKS_KEY, JSON.stringify(all));
  } catch {
    // Storage refused; the session still works.
  }
}

// Newest first: stable-sorted by date descending, then trimmed to the cap.
// Sort stability keeps same-date entries in the order they were staged.
export function appendLogEntries(entries: LogEntry[]): void {
  if (entries.length === 0) return;
  try {
    const log = [...entries, ...loadLog()];
    log.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
    window.localStorage.setItem(LOG_KEY, JSON.stringify(log.slice(0, 2000)));
  } catch {
    // Storage refused; the session still works.
  }
}

export function addToStackBulk(entries: StackEntry[]): void {
  if (entries.length === 0) return;
  try {
    const stack = loadStack();
    const seen = new Set(stack.map((e) => e.id));
    const fresh: StackEntry[] = [];
    for (const entry of entries) {
      if (seen.has(entry.id)) continue;
      seen.add(entry.id);
      fresh.push(entry);
    }
    if (fresh.length === 0) return;
    window.localStorage.setItem(
      STACK_KEY,
      JSON.stringify([...fresh, ...stack].slice(0, 1000))
    );
  } catch {
    // Storage refused; the session still works.
  }
}

export function removeFromStack(id: string): void {
  try {
    const stack = loadStack().filter((e) => e.id !== id);
    window.localStorage.setItem(STACK_KEY, JSON.stringify(stack));
  } catch {
    // Storage refused; the session still works.
  }
}

// Cover backfill for imported entries: one read-modify-write per flush.
export function updateStackEntries(
  changes: Array<{ id: string; coverUrl: string | null }>
): void {
  if (changes.length === 0) return;
  try {
    const coverById = new Map(changes.map((c) => [c.id, c.coverUrl]));
    const stack = loadStack().map((e) => {
      const coverUrl = coverById.get(e.id);
      return coverUrl === undefined ? e : { ...e, coverUrl };
    });
    window.localStorage.setItem(STACK_KEY, JSON.stringify(stack));
  } catch {
    // Storage refused; the session still works.
  }
}
