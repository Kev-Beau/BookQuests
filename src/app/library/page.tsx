"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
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
  type LogEntry,
  type StackEntry,
} from "@/lib/library";
import { loadReading, startReading } from "@/lib/reading";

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

export default function LibraryPage() {
  const [shelf, setShelf] = useState<Shelf>("read");
  const [read, setRead] = useState<LogEntry[]>([]);
  const [stack, setStack] = useState<StackEntry[]>([]);
  const [readingIds, setReadingIds] = useState<string[]>([]);
  const [covers, setCovers] = useState<Record<string, string | null>>({});
  const [editing, setEditing] = useState<LogEntry | null>(null);
  const [ready, setReady] = useState(false);

  function refreshRead() {
    setRead(loadLog());
    const books = loadBooks();
    const map: Record<string, string | null> = {};
    for (const entry of loadLog()) {
      map[entry.bookId] = books[entry.bookId]?.coverUrl ?? null;
    }
    setCovers(map);
  }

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
    // eslint-disable-next-line react-hooks/exhaustive-deps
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
        Your shelves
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
        <div className="mt-4 space-y-2">
          {results.slice(0, 8).map((r) => {
            const onStack = stack.some((s) => s.id === r.id);
            const onReading = readingIds.includes(r.id);
            return (
              <div
                key={r.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-line bg-surface p-3"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-ink">
                    {r.title}
                  </p>
                  {r.author && (
                    <p className="truncate text-xs text-muted">{r.author}</p>
                  )}
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  {onReading ? (
                    <span className="rounded-full border border-gold/50 px-3 py-1.5 text-xs text-gold">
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
                      className="rounded-full border border-gold px-3 py-1.5 text-xs font-semibold text-gold"
                    >
                      Start reading
                    </button>
                  )}
                  <button
                    onClick={() => add(r)}
                    disabled={onStack}
                    className="rounded-full border border-line px-3 py-1.5 text-xs text-ink hover:border-gold disabled:opacity-50"
                  >
                    {onStack ? "On the stack" : "Add to stack"}
                  </button>
                </div>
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
        <p className="mt-10 text-center text-muted">Fetching your shelves.</p>
      )}

      {ready && shelf === "read" && (
        <ReadShelf read={read} covers={covers} onOpen={setEditing} />
      )}

      {ready && shelf === "stack" && (
        <div>
          <p className="mt-6 text-sm text-muted">
            Not sure what you want?{" "}
            <Link
              href="/ask"
              className="text-gold underline-offset-4 hover:underline"
            >
              Ask the front desk
            </Link>
            .
          </p>
          <StackShelf stack={stack} onChange={refreshStack} />
        </div>
      )}

      {ready && shelf === "together" && (
        <div className="mt-10 rounded-2xl border border-dashed border-line p-8 text-center">
          <h2 className="font-display text-xl font-semibold text-ink">
            The shared shelf
          </h2>
          <p className="mt-2 text-sm leading-6 text-muted">
            Books you and a friend have both finished land here. Buddy reads
            arrive with accounts, and the shelf is already built and waiting
            for them.
          </p>
        </div>
      )}

      {editing && <EntryEditor entry={editing} onClose={handleEditorClose} />}

      <TabBar />
    </main>
  );
}

function ReadShelf({
  read,
  covers,
  onOpen,
}: {
  read: LogEntry[];
  covers: Record<string, string | null>;
  onOpen: (entry: LogEntry) => void;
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
          Nothing finished yet. Log a book and its cover lands here.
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
      label: "Set down",
      entries: list.filter((e) => e.status === "dnf"),
    });
  } else {
    groups.push({ label: null, entries: list });
  }

  return (
    <div className="mt-6">
      <div className="mb-3 flex items-center justify-between gap-3">
        <p className="text-xs text-muted">
          Hover a book to pull it from the shelf. Tap to open.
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
        const offset = groups
          .slice(0, gi)
          .reduce((sum, g) => sum + g.entries.length, 0);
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
                  const shelfIdx = offset + i;
                  return (
                    <div
                      key={entry.id}
                      onMouseEnter={() => setHoveredId(entry.id)}
                      onMouseLeave={() => setHoveredId(null)}
                      className={`group relative -mr-12 w-24 transition-transform duration-200 ${
                        hoveredId === entry.id
                          ? "z-30 -translate-y-3 scale-105"
                          : ""
                      }`}
                      style={{
                        zIndex:
                          hoveredId === entry.id
                            ? 30
                            : group.entries.length - i,
                      }}
                    >
                      <button
                        onClick={() => onOpen(entry)}
                        aria-label={`Open ${entry.title}`}
                        className="relative block w-full text-left"
                      >
                        {covers[entry.bookId] ? (
                          <Image
                            src={covers[entry.bookId] as string}
                            alt=""
                            width={96}
                            height={144}
                            className="aspect-[2/3] w-full rounded-md object-cover shadow-md group-hover:shadow-lg"
                          />
                        ) : (
                          <div className="aspect-[2/3] w-full rounded-md bg-line shadow-md" />
                        )}
                        {entry.status === "dnf" && (
                          <span className="absolute right-1 top-1 rounded bg-ink/80 px-1.5 py-0.5 text-[10px] text-surface">
                            set down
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
  onClose,
}: {
  entry: LogEntry;
  onClose: () => void;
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
          {book?.coverUrl ? (
            <Image
              src={book.coverUrl}
              alt=""
              width={48}
              height={72}
              className="h-[72px] w-[48px] rounded object-cover"
            />
          ) : (
            <div className="h-[72px] w-[48px] rounded bg-line" />
          )}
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
              Set it down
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
            Shelf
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
                Do you wish to permanently remove this entry from your shelf?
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

function StackShelf({
  stack,
  onChange,
}: {
  stack: StackEntry[];
  onChange: () => void;
}) {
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
        {stack.length} {stack.length === 1 ? "book" : "books"} waiting.
      </p>
      {stack.map((entry) => (
        <div
          key={entry.id}
          className="flex items-center gap-3 rounded-xl border border-line bg-surface p-3"
        >
          {entry.coverUrl ? (
            <Image
              src={entry.coverUrl}
              alt=""
              width={40}
              height={60}
              className="h-[60px] w-[40px] rounded object-cover"
            />
          ) : (
            <div className="h-[60px] w-[40px] rounded bg-line" />
          )}
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-ink">
              {entry.title}
            </p>
            {entry.author && (
              <p className="truncate text-xs text-muted">{entry.author}</p>
            )}
          </div>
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
            className="shrink-0 rounded-full border border-gold px-3 py-1.5 text-xs font-semibold text-gold hover:bg-[#f3ecda]"
          >
            Start reading
          </button>
          <Link
            href={`/log?stack=${entry.id}`}
            className="shrink-0 rounded-full border border-line px-3 py-1.5 text-xs text-ink hover:border-gold"
          >
            Log it
          </Link>
          <button
            onClick={() => {
              removeFromStack(entry.id);
              onChange();
            }}
            aria-label={`Remove ${entry.title} from the stack`}
            className="shrink-0 rounded-full px-2 py-1 text-xs text-muted hover:text-ink"
          >
            ✕
          </button>
        </div>
      ))}
    </div>
  );
}
