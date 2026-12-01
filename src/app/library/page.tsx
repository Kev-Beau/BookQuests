"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import TabBar from "@/components/nav/TabBar";
import { GENRES, type GenreId } from "@/data/classes";
import { ensurePlayer, savePlayer, weightFor } from "@/lib/player";
import {
  addToStack,
  loadBooks,
  loadLog,
  loadStack,
  removeFromStack,
  removeLogEntry,
  updateLogEntry,
  updateStackEntries,
  upsertBooks,
  type LogEntry,
  type StackEntry,
} from "@/lib/library";
import { loadReading, startReading } from "@/lib/reading";
import { authorKey, normalize, stripSeriesSuffix } from "@/lib/matching";

type Shelf = "read" | "stack" | "together";

interface SearchItem {
  id: string;
  title: string;
  author: string;
  pages: number;
  coverUrl: string | null;
}

const SHELVES: Array<{ id: Shelf; label: string }> = [
  { id: "read", label: "Read" },
  { id: "stack", label: "The Stack" },
  { id: "together", label: "Together" },
];

// Cover backfill for imported books. CSV imports carry no jacket, so the
// shelves would be gray blocks forever; this fetches one lazily the first
// time its placeholder scrolls into view. In-flight lookups are deduped,
// and three consecutive failures per source stop that source for the
// session (missing API key, dead network), mirroring the genre-lookup
// guards. Open Library covers backstop Google.
const coverCache = new Map<string, Promise<string | null>>();
let coverFailures = 0;
let coverOlFailures = 0;

async function fetchOlCover(
  title: string,
  author: string
): Promise<string | null> {
  if (coverOlFailures >= 3) return null;
  const qTitle = stripSeriesSuffix(title).split(":")[0].trim();
  if (!qTitle) return null;
  const params = new URLSearchParams({
    title: qTitle,
    fields: "title,author_name,cover_i",
    limit: "3",
  });
  if (author) params.set("author", author);
  const surname = authorKey(author);
  try {
    const res = await fetch(`https://openlibrary.org/search.json?${params}`);
    if (!res.ok) {
      coverOlFailures++;
      return null;
    }
    coverOlFailures = 0;
    const data = (await res.json()) as {
      docs?: Array<{ author_name?: string[]; cover_i?: number }>;
    };
    const doc = (data.docs ?? []).find(
      (d) =>
        surname === "" ||
        d.author_name?.some((a) => authorKey(a) === surname)
    );
    return doc?.cover_i && doc.cover_i > 0
      ? `https://covers.openlibrary.org/b/id/${doc.cover_i}-M.jpg`
      : null;
  } catch {
    coverOlFailures++;
    return null;
  }
}

function fetchCover(title: string, author: string): Promise<string | null> {
  if (coverFailures >= 3 && coverOlFailures >= 3) {
    return Promise.resolve(null);
  }
  const key = matchKeyOf(title, author);
  const cached = coverCache.get(key);
  if (cached) return cached;
  const lookup = (async () => {
    if (coverFailures < 3) {
      try {
        const res = await fetch(
          `/api/books/search?q=${encodeURIComponent(
            `${stripSeriesSuffix(title)} ${author}`.trim()
          )}`
        );
        if (!res.ok) {
          coverFailures++;
        } else {
          coverFailures = 0;
          const data = (await res.json()) as {
            results?: Array<{
              title: string;
              author: string;
              coverUrl: string | null;
            }>;
          };
          // Same verification the desk's jacket fetch uses: title head
          // containment, plus the lead author's surname when we have one.
          const needle = normalize(stripSeriesSuffix(title)).slice(0, 14);
          const surname = authorKey(author);
          const match = (data.results ?? []).find(
            (r) =>
              r.title &&
              normalize(stripSeriesSuffix(r.title)).includes(needle) &&
              (surname === "" || authorKey(r.author) === surname)
          );
          if (match?.coverUrl) return match.coverUrl;
        }
      } catch {
        coverFailures++;
      }
    }
    // Google had nothing (or is out for the session): Open Library.
    return fetchOlCover(title, author);
  })();
  coverCache.set(key, lookup);
  return lookup;
}

function matchKeyOf(title: string, author: string): string {
  return `${normalize(stripSeriesSuffix(title))}::${authorKey(author)}`;
}

// Persistence is batched: one read-modify-write per store per idle second,
// never one per cover — imported libraries can have thousands of records.
const pendingBookCovers = new Map<string, string>();
const pendingStackCovers = new Map<string, string>();
let coverFlushTimer: ReturnType<typeof setTimeout> | null = null;

function queueCoverSave(store: "books" | "stack", id: string, url: string): void {
  (store === "books" ? pendingBookCovers : pendingStackCovers).set(id, url);
  if (coverFlushTimer) clearTimeout(coverFlushTimer);
  coverFlushTimer = setTimeout(() => {
    coverFlushTimer = null;
    if (pendingBookCovers.size > 0) {
      const books = loadBooks();
      const changed = [...pendingBookCovers]
        .map(([id, url]) =>
          books[id] ? { ...books[id], coverUrl: url } : null
        )
        .filter((b): b is NonNullable<typeof b> => b !== null);
      pendingBookCovers.clear();
      upsertBooks(changed);
    }
    if (pendingStackCovers.size > 0) {
      updateStackEntries([...pendingStackCovers].map(([id, coverUrl]) => ({ id, coverUrl })));
      pendingStackCovers.clear();
    }
  }, 1000);
}

// A jacket that fetches itself the first time it is on screen. Renders the
// real cover once known; the placeholder div doubles as the observe target.
function LazyCover({
  id,
  title,
  author,
  coverUrl,
  className,
  onCover,
}: {
  id: string;
  title: string;
  author: string;
  coverUrl: string | null | undefined;
  className: string;
  onCover: (id: string, url: string) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [fetched, setFetched] = useState<string | null>(null);
  const tried = useRef(false);
  const known = coverUrl || fetched;

  useEffect(() => {
    if (known || tried.current || !ref.current) return;
    const el = ref.current;
    const io = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        tried.current = true;
        io.disconnect();
        fetchCover(title, author).then((url) => {
          if (url) {
            setFetched(url);
            onCover(id, url);
          }
        });
      },
      { rootMargin: "200px" }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [known, title, author, id, onCover]);

  if (known) {
    return <Image src={known} alt="" width={96} height={144} className={className} />;
  }
  return <div ref={ref} className={className} />;
}

export default function LibraryPage() {
  const router = useRouter();
  const [shelf, setShelf] = useState<Shelf>("read");
  const [read, setRead] = useState<LogEntry[]>([]);
  const [stack, setStack] = useState<StackEntry[]>([]);
  const [readingIds, setReadingIds] = useState<string[]>([]);
  const [covers, setCovers] = useState<Record<string, string | null>>({});
  const [authors, setAuthors] = useState<Record<string, string>>({});
  const [editing, setEditing] = useState<LogEntry | null>(null);
  const [openResultId, setOpenResultId] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  function refreshRead() {
    setRead(loadLog());
    const books = loadBooks();
    const map: Record<string, string | null> = {};
    const authorsMap: Record<string, string> = {};
    for (const entry of loadLog()) {
      map[entry.bookId] = books[entry.bookId]?.coverUrl ?? null;
      authorsMap[entry.bookId] = books[entry.bookId]?.author ?? "";
    }
    setCovers(map);
    setAuthors(authorsMap);
  }

  // Fetched covers land in the ledger (and the stack) so they persist;
  // state updates make the jacket show without a reload.
  const handleBookCover = useCallback((id: string, url: string) => {
    setCovers((prev) => (prev[id] ? prev : { ...prev, [id]: url }));
    queueCoverSave("books", id, url);
  }, []);

  const handleStackCover = useCallback((id: string, url: string) => {
    setStack((prev) =>
      prev.map((e) => (e.id === id && !e.coverUrl ? { ...e, coverUrl: url } : e))
    );
    queueCoverSave("stack", id, url);
  }, []);

  function handleEditorClose() {
    setEditing(null);
    refreshRead();
  }

  // Stack search.
  const [query, setQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [results, setResults] = useState<SearchItem[]>([]);

  useEffect(() => {
    setStack(loadStack());
    setReadingIds(loadReading().map((r) => r.id));
    refreshRead();
    setReady(true);
  }, []);

  function refreshStack() {
    setStack(loadStack());
  }

  function add(entry: SearchItem) {
    addToStack({
      id: entry.id,
      title: entry.title,
      author: entry.author,
      pages: entry.pages,
      coverUrl: entry.coverUrl,
      addedAt: new Date().toISOString(),
    });
    refreshStack();
  }

  async function search(e: React.FormEvent) {
    e.preventDefault();
    const q = query.trim();
    if (!q) return;
    setSearching(true);
    try {
      const res = await fetch(`/api/books/search?q=${encodeURIComponent(q)}`);
      const data = await res.json();
      if (res.ok) setResults(data.results ?? []);
    } catch {
      setResults([]);
    } finally {
      setSearching(false);
    }
  }

  return (
    <main className="mx-auto w-full max-w-md px-4 pb-28 pt-10">
      <p className="text-center font-display text-sm font-semibold uppercase tracking-[0.3em] text-gold">
        The Library
      </p>
      <h1 className="mt-2 text-center font-display text-3xl font-semibold text-ink">
        Your library
      </h1>

      <form onSubmit={search} autoComplete="off" className="mt-6 flex gap-2">
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search books by title or author"
          autoComplete="off"
          className="flex-1 rounded-xl border border-line bg-surface px-4 py-3 text-ink outline-none placeholder:text-muted/60 focus:border-gold"
        />
        <button
          type="submit"
          disabled={searching}
          className="rounded-xl bg-forest px-4 font-display font-semibold text-surface disabled:opacity-60"
        >
          {searching ? "..." : "Find"}
        </button>
      </form>

      {results.length > 0 && (
        <div className="mt-4 space-y-3">
          {results.slice(0, 8).map((r) => {
            const onStack = stack.some((s) => s.id === r.id);
            const onReading = readingIds.includes(r.id);
            const open = openResultId === r.id;
            return (
              <div
                key={r.id}
                className="rounded-xl border border-line bg-surface"
              >
                <button
                  onClick={() => setOpenResultId(open ? null : r.id)}
                  aria-expanded={open}
                  className="flex w-full items-center gap-3 p-3 text-left"
                >
                  {r.coverUrl ? (
                    <Image
                      src={r.coverUrl}
                      alt=""
                      width={40}
                      height={60}
                      className="h-[60px] w-[40px] shrink-0 rounded object-cover"
                    />
                  ) : (
                    <div className="h-[60px] w-[40px] shrink-0 rounded bg-line" />
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="font-display text-lg font-semibold leading-snug text-ink">
                      {r.title}
                    </p>
                    {r.author && (
                      <p className="mt-0.5 truncate text-sm text-muted">
                        {r.author}
                      </p>
                    )}
                  </div>
                  <Chevron open={open} />
                </button>
                {open && (
                  <div className="space-y-2 border-t border-line p-3">
                    {onReading ? (
                      <span className="block rounded-full border border-gold/50 px-3 py-2.5 text-center text-sm text-gold">
                        Reading
                      </span>
                    ) : (
                      <button
                        onClick={() => {
                          startReading({
                            id: r.id,
                            title: r.title,
                            author: r.author,
                            pages: r.pages,
                            coverUrl: r.coverUrl,
                          });
                          setReadingIds((prev) => [...prev, r.id]);
                        }}
                        className="w-full rounded-full border border-gold px-3 py-2.5 text-sm font-semibold text-gold hover:bg-[#f3ecda]"
                      >
                        Start reading
                      </button>
                    )}
                    <button
                      onClick={() => {
                        // The log flow reads stack entries by id, so seat
                        // the book on the stack first, then log it there.
                        addToStack({
                          id: r.id,
                          title: r.title,
                          author: r.author,
                          pages: r.pages,
                          coverUrl: r.coverUrl,
                          addedAt: new Date().toISOString(),
                        });
                        router.push(`/log?stack=${r.id}`);
                      }}
                      className="w-full rounded-full border border-line px-3 py-2.5 text-sm text-ink hover:border-gold"
                    >
                      Log it
                    </button>
                    <button
                      onClick={() => add(r)}
                      disabled={onStack}
                      className="w-full rounded-full border border-line px-3 py-2.5 text-sm text-ink hover:border-gold disabled:opacity-50"
                    >
                      {onStack ? "On the stack" : "Add to stack"}
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <div className="mt-6 flex rounded-full border border-line bg-surface p-1">
        {SHELVES.map((s) => (
          <button
            key={s.id}
            onClick={() => setShelf(s.id)}
            className={`flex-1 rounded-full px-3 py-2 text-sm transition-colors ${
              shelf === s.id ? "bg-forest font-semibold text-surface" : "text-muted"
            }`}
          >
            {s.label}
          </button>
        ))}
      </div>

      {!ready && (
        <p className="mt-10 text-center text-muted">Loading your library.</p>
      )}

      {ready && shelf === "read" && (
        <ReadShelf
          read={read}
          covers={covers}
          authors={authors}
          onOpen={setEditing}
          onCover={handleBookCover}
        />
      )}

      {ready && shelf === "stack" && (
        <div>
          <Link
            href="/ask"
            className="mt-6 block rounded-full border border-gold bg-surface px-4 py-2.5 text-center text-sm font-semibold text-gold hover:bg-[#f3ecda]"
          >
            Get a recommendation
          </Link>
          <StackShelf stack={stack} onChange={refreshStack} onCover={handleStackCover} />
        </div>
      )}

      {ready && shelf === "together" && (
        <div className="mt-10 rounded-2xl border border-dashed border-line p-8 text-center">
          <h2 className="font-display text-2xl font-semibold text-ink">
            Shared reads
          </h2>
          <p className="mt-2 text-sm leading-6 text-muted">
            Books you and a friend have both finished land here. Buddy reads
            arrive with accounts; the space is built and waiting for them.
          </p>
        </div>
      )}

      {editing && (
        <EntryEditor
          entry={editing}
          author={authors[editing.bookId] ?? ""}
          onClose={handleEditorClose}
          onCover={handleBookCover}
        />
      )}

      <TabBar />
    </main>
  );
}

function ReadShelf({
  read,
  covers,
  authors,
  onOpen,
  onCover,
}: {
  read: LogEntry[];
  covers: Record<string, string | null>;
  authors: Record<string, string>;
  onOpen: (entry: LogEntry) => void;
  onCover: (id: string, url: string) => void;
}) {
  const [view, setView] = useState<"recent" | "genre" | "rating" | "length">(
    "recent"
  );
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const ROW_SIZE = 6;

  const RATING_SHELF_LABELS = [
    "Not for me",
    "It was fine",
    "Liked it",
    "Really liked it",
    "New favorite",
  ];

  if (read.length === 0) {
    return (
      <div className="mt-10 rounded-2xl border border-dashed border-line p-8 text-center">
        <p className="text-sm leading-6 text-muted">
          Nothing finished yet. Log a book and it shows up here.
        </p>
        <Link
          href="/log"
          className="mt-3 inline-block text-sm text-gold underline-offset-4 hover:underline"
        >
          Log your first
        </Link>
      </div>
    );
  }

  const list = [...read];
  if (view === "length") {
    list.sort((a, b) => b.pages - a.pages);
  }

  interface ShelfGroup {
    label: string | null;
    entries: LogEntry[];
  }
  const groups: ShelfGroup[] = [];

  if (view === "genre") {
    const byGenre = new Map<GenreId, LogEntry[]>();
    for (const entry of list) {
      const bucket = byGenre.get(entry.genre) ?? [];
      bucket.push(entry);
      byGenre.set(entry.genre, bucket);
    }
    const rosterOrder = Object.keys(GENRES) as GenreId[];
    const ordered = [...byGenre.entries()].sort((a, b) => {
      const diff = b[1].length - a[1].length;
      if (diff !== 0) return diff;
      return rosterOrder.indexOf(a[0]) - rosterOrder.indexOf(b[0]);
    });
    for (const [genre, entries] of ordered) {
      groups.push({ label: GENRES[genre].name, entries });
    }
  } else if (view === "rating") {
    const finished = list.filter((e) => e.status === "finished");
    for (let n = 5; n >= 1; n--) {
      groups.push({
        label: `${n} star${n > 1 ? "s" : ""} · ${RATING_SHELF_LABELS[n - 1]}`,
        entries: finished.filter((e) => e.rating === n),
      });
    }
    groups.push({
      label: "Unrated",
      entries: finished.filter((e) => typeof e.rating !== "number"),
    });
    groups.push({
      label: "Didn't finish",
      entries: list.filter((e) => e.status === "dnf"),
    });
  } else {
    groups.push({ label: null, entries: list });
  }

  return (
    <div className="mt-6">
      <div className="mb-3 flex items-center justify-between gap-3">
        <p className="text-xs text-muted">
          Hover a book to see options. Tap to open.
        </p>
        <select
          value={view}
          onChange={(e) => setView(e.target.value as typeof view)}
          aria-label="Organize shelves"
          className="shrink-0 rounded-lg border border-line bg-surface px-2 py-1 text-xs text-ink outline-none focus:border-gold"
        >
          <option value="recent">Recently read</option>
          <option value="genre">By genre</option>
          <option value="rating">By rating</option>
          <option value="length">By length</option>
        </select>
      </div>

      {groups.map((group, gi) => {
        if (group.entries.length === 0) return null;
        const rows: LogEntry[][] = [];
        for (let i = 0; i < group.entries.length; i += ROW_SIZE) {
          rows.push(group.entries.slice(i, i + ROW_SIZE));
        }
        return (
          <div key={gi} className="mb-10">
            {group.label && (
              <div className="mb-3 flex items-baseline justify-between">
                <h3 className="font-display text-lg font-semibold text-ink">
                  {group.label}
                </h3>
                <span className="text-xs text-muted">
                  {group.entries.length}
                </span>
              </div>
            )}
            {rows.map((row, rowIdx) => (
              <div key={rowIdx} className={`flex ${rowIdx > 0 ? "mt-6" : ""}`}>
                {row.map((entry, i) => {
                  return (
                    <div
                      key={entry.id}
                      onMouseEnter={() => setHoveredId(entry.id)}
                      onMouseLeave={() => setHoveredId(null)}
                      className={`group relative -mr-12 w-24 transition-transform duration-200 ${
                        hoveredId === entry.id
                          ? "-translate-y-3 scale-105"
                          : ""
                      }`}
                      style={{
                        // Row-scoped stacking: the hovered book (30) rises
                        // above its overlapped neighbors (row.length at
                        // most) yet stays under the fixed tab bar (40) and
                        // the entry editor (50) no matter how large the
                        // shelf group is.
                        zIndex:
                          hoveredId === entry.id ? 30 : row.length - i,
                      }}
                    >
                      <button
                        onClick={() => onOpen(entry)}
                        aria-label={`Open ${entry.title}`}
                        className="relative block w-full text-left"
                      >
                        <LazyCover
                          id={entry.bookId}
                          title={entry.title}
                          author={authors[entry.bookId] ?? ""}
                          coverUrl={covers[entry.bookId]}
                          onCover={onCover}
                          className="aspect-[2/3] w-full rounded-md object-cover shadow-md group-hover:shadow-lg"
                        />
                        {entry.status === "dnf" && (
                          <span className="absolute right-1 top-1 rounded bg-ink/80 px-1.5 py-0.5 text-[10px] text-surface">
                            didn&apos;t finish
                          </span>
                        )}
                      </button>
                      <p className="mt-1 truncate text-xs text-ink opacity-0 group-hover:opacity-100">
                        {entry.title}
                      </p>
                      {entry.status === "finished" && entry.rating ? (
                        <p className="text-xs text-gold opacity-0 group-hover:opacity-100">
                          {"★".repeat(entry.rating)}
                        </p>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            ))}
            <div className="h-1.5 w-full rounded-full bg-line" />
          </div>
        );
      })}
    </div>
  );
}

function EntryEditor({
  entry,
  author,
  onClose,
  onCover,
}: {
  entry: LogEntry;
  author: string;
  onClose: () => void;
  onCover: (id: string, url: string) => void;
}) {
  const [status, setStatus] = useState(entry.status);
  const [rating, setRating] = useState(entry.rating ?? 3);
  const [pages, setPages] = useState(String(entry.pages));
  const [genre, setGenre] = useState<GenreId>(entry.genre);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [review, setReview] = useState(entry.review ?? "");

  const book = loadBooks()[entry.bookId];

  // Book counts and affinity votes both track the edit. Counts stay pure
  // (ranks, Standing, Wayfarer); affinity absorbs the rating weight.
  function applyCountChanges(
    before: LogEntry,
    after: LogEntry
  ): void {
    const b = before.status === "finished" ? 1 : 0;
    const a = after.status === "finished" ? 1 : 0;
    const beforeVote = b ? weightFor(before.rating) : 0;
    const afterVote = a ? weightFor(after.rating) : 0;
    const player = ensurePlayer();
    if (before.genre === after.genre) {
      if (b !== a) {
        player.booksByGenre[after.genre] = Math.max(
          0,
          (player.booksByGenre[after.genre] ?? 0) + (a - b)
        );
      }
      if (beforeVote !== afterVote) {
        player.affinityByGenre[after.genre] = Math.max(
          0,
          (player.affinityByGenre[after.genre] ?? 0) +
            (afterVote - beforeVote)
        );
      }
    } else {
      if (b > 0) {
        player.booksByGenre[before.genre] = Math.max(
          0,
          (player.booksByGenre[before.genre] ?? 0) - 1
        );
      }
      if (a > 0) {
        player.booksByGenre[after.genre] =
          (player.booksByGenre[after.genre] ?? 0) + 1;
      }
      if (beforeVote > 0) {
        player.affinityByGenre[before.genre] = Math.max(
          0,
          (player.affinityByGenre[before.genre] ?? 0) - beforeVote
        );
      }
      if (afterVote > 0) {
        player.affinityByGenre[after.genre] =
          (player.affinityByGenre[after.genre] ?? 0) + afterVote;
      }
    }
    savePlayer(player);
  }

  function save() {
    const pagesNum = parseInt(pages, 10) || entry.pages;
    const after: LogEntry = {
      ...entry,
      status,
      genre,
      pages: pagesNum,
      rating: status === "finished" ? rating : undefined,
      review: review.trim() || undefined,
    };
    updateLogEntry(entry.id, {
      status: after.status,
      rating: after.rating,
      pages: after.pages,
      genre: after.genre,
      review: review.trim() || undefined,
    });
    applyCountChanges(entry, after);
    onClose();
  }

  function remove() {
    const removed = removeLogEntry(entry.id);
    if (removed) {
      applyCountChanges(removed, { ...removed, status: "dnf" });
    }
    onClose();
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-ink/50 sm:items-center"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-t-2xl border border-line bg-surface p-5 sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start gap-3">
          <LazyCover
            id={entry.bookId}
            title={entry.title}
            author={author || book?.author || ""}
            coverUrl={book?.coverUrl}
            onCover={onCover}
            className="h-[72px] w-[48px] rounded object-cover"
          />
          <div className="min-w-0 flex-1">
            <h2 className="font-display text-xl font-semibold leading-tight text-ink">
              {entry.title}
            </h2>
            {book?.author && (
              <p className="truncate text-xs text-muted">{book.author}</p>
            )}
          </div>
          <button
            onClick={onClose}
            aria-label="Close"
            className="text-muted hover:text-ink"
          >
            ✕
          </button>
        </div>

        <div className="mt-5">
          <label className="mb-2 block text-sm font-semibold uppercase tracking-wide text-muted">
            Status
          </label>
          <div className="flex gap-2">
            <button
              onClick={() => setStatus("finished")}
              className={`flex-1 rounded-lg border px-3 py-2 text-sm text-ink ${
                status === "finished"
                  ? "border-gold bg-surface font-semibold"
                  : "border-line bg-surface"
              }`}
            >
              Finished
            </button>
            <button
              onClick={() => setStatus("dnf")}
              className={`flex-1 rounded-lg border px-3 py-2 text-sm text-ink ${
                status === "dnf"
                  ? "border-gold bg-surface font-semibold"
                  : "border-line bg-surface"
              }`}
            >
              Didn&apos;t finish
            </button>
          </div>
        </div>

        {status === "finished" && (
          <div className="mt-4">
            <label className="mb-2 block text-sm font-semibold uppercase tracking-wide text-muted">
              Rating
            </label>
            <div className="flex gap-1.5">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  onClick={() => setRating(n)}
                  aria-label={`${n} stars`}
                  className={`text-2xl leading-none ${
                    n <= rating ? "text-gold" : "text-line"
                  }`}
                >
                  ★
                </button>
              ))}
            </div>
          </div>
        )}

        {status === "finished" && (
          <div className="mt-4">
            <label className="mb-2 block text-sm font-semibold uppercase tracking-wide text-muted">
              Your review
            </label>
            <textarea
              value={review}
              onChange={(e) => setReview(e.target.value)}
              placeholder="What did you think?"
              rows={3}
              maxLength={1000}
              className="w-full rounded-lg border border-line bg-background px-3 py-2 text-sm leading-6 text-ink outline-none resize-none placeholder:text-muted/50 focus:border-gold"
            />
            <p className="mt-1 text-xs text-muted">
              Optional. Reviews stay on your profile and will be visible to
              other readers when the community launches.
            </p>
          </div>
        )}

        <div className="mt-4">
          <label className="mb-2 block text-sm font-semibold uppercase tracking-wide text-muted">
            Pages
          </label>
          <input
            type="number"
            min={1}
            value={pages}
            onChange={(e) => setPages(e.target.value)}
            className="w-full rounded-lg border border-line bg-background px-3 py-2 text-ink outline-none focus:border-gold"
          />
        </div>

        <div className="mt-4">
          <label className="mb-2 block text-sm font-semibold uppercase tracking-wide text-muted">
            Genre
          </label>
          <select
            value={genre}
            onChange={(e) => setGenre(e.target.value as GenreId)}
            className="w-full rounded-lg border border-line bg-background px-3 py-2 text-ink outline-none focus:border-gold"
          >
            {Object.values(GENRES).map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </select>
        </div>

        <div className="mt-6">
          {confirmRemove ? (
            <div>
              <p className="text-sm leading-6 text-muted">
                Do you wish to permanently remove this entry from your library?
              </p>
              <div className="mt-2 flex items-center gap-4">
                <button
                  onClick={remove}
                  className="text-sm font-semibold text-gold underline-offset-4 hover:underline"
                >
                  Yes, remove it
                </button>
                <button
                  onClick={() => setConfirmRemove(false)}
                  className="text-sm text-muted underline-offset-4 hover:underline"
                >
                  Keep it
                </button>
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-between gap-3">
              <button
                onClick={() => setConfirmRemove(true)}
                className="text-sm text-muted underline-offset-4 hover:underline"
              >
                Remove entry
              </button>
              <button onClick={save} className="btn-primary">
                Save
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function Chevron({ open }: { open: boolean }) {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="currentColor"
      aria-hidden
      className={`h-4 w-4 shrink-0 text-muted transition-transform ${
        open ? "rotate-180" : ""
      }`}
    >
      <path
        fillRule="evenodd"
        d="M5.23 7.21a.75.75 0 0 1 1.06.02L10 11.168l3.71-3.938a.75.75 0 1 1 1.08 1.04l-4.25 4.5a.75.75 0 0 1-1.08 0l-4.25-4.5a.75.75 0 0 1 .02-1.06Z"
        clipRule="evenodd"
      />
    </svg>
  );
}

function StackShelf({
  stack,
  onChange,
  onCover,
}: {
  stack: StackEntry[];
  onChange: () => void;
  onCover: (id: string, url: string) => void;
}) {
  const [openId, setOpenId] = useState<string | null>(null);
  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null);

  if (stack.length === 0) {
    return (
      <div className="mt-6 rounded-2xl border border-dashed border-line p-8 text-center">
        <p className="text-sm leading-6 text-muted">
          The stack is empty. Find a book above, or add one while logging.
        </p>
      </div>
    );
  }
  return (
    <div className="mt-6 space-y-3">
      <p className="text-sm text-muted">
        {stack.length} {stack.length === 1 ? "book" : "books"} waiting. Tap a
        book to see what you can do with it.
      </p>
      {stack.map((entry) => {
        const open = openId === entry.id;
        return (
          <div
            key={entry.id}
            className="rounded-xl border border-line bg-surface"
          >
            <button
              onClick={() => {
                setOpenId(open ? null : entry.id);
                setConfirmRemoveId(null);
              }}
              aria-expanded={open}
              className="flex w-full items-center gap-3 p-3 text-left"
            >
              <LazyCover
                id={entry.id}
                title={entry.title}
                author={entry.author}
                coverUrl={entry.coverUrl}
                onCover={onCover}
                className="h-[60px] w-[40px] shrink-0 rounded object-cover"
              />
              <div className="min-w-0 flex-1">
                <p className="font-display text-lg font-semibold leading-snug text-ink">
                  {entry.title}
                </p>
                {entry.author && (
                  <p className="mt-0.5 truncate text-sm text-muted">
                    {entry.author}
                  </p>
                )}
              </div>
              <Chevron open={open} />
            </button>
            {open && (
              <div className="space-y-2 border-t border-line p-3">
                <button
                  onClick={() => {
                    startReading({
                      id: entry.id,
                      title: entry.title,
                      author: entry.author,
                      pages: entry.pages,
                      coverUrl: entry.coverUrl,
                    });
                    removeFromStack(entry.id);
                    onChange();
                  }}
                  className="w-full rounded-full border border-gold px-3 py-2.5 text-sm font-semibold text-gold hover:bg-[#f3ecda]"
                >
                  Start reading
                </button>
                <Link
                  href={`/log?stack=${entry.id}`}
                  className="block w-full rounded-full border border-line px-3 py-2.5 text-center text-sm text-ink hover:border-gold"
                >
                  Log it
                </Link>
                {confirmRemoveId === entry.id ? (
                  <div className="pt-1">
                    <p className="text-sm text-muted">
                      Remove from your list?
                    </p>
                    <div className="mt-2 flex items-center gap-4">
                      <button
                        onClick={() => {
                          removeFromStack(entry.id);
                          onChange();
                        }}
                        className="text-sm font-semibold text-gold underline-offset-4 hover:underline"
                      >
                        Yes, remove it
                      </button>
                      <button
                        onClick={() => setConfirmRemoveId(null)}
                        className="text-sm text-muted underline-offset-4 hover:underline"
                      >
                        Keep it
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    onClick={() => setConfirmRemoveId(entry.id)}
                    className="w-full rounded-full px-3 py-2.5 text-sm text-muted hover:text-ink"
                  >
                    Remove from list
                  </button>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
