"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import TabBar from "@/components/nav/TabBar";
import {
  addToStack,
  loadBooks,
  loadLog,
  loadStack,
  removeFromStack,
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
  const [ready, setReady] = useState(false);

  // Stack search.
  const [query, setQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [results, setResults] = useState<SearchItem[]>([]);

  useEffect(() => {
    setRead(loadLog());
    setStack(loadStack());
    setReadingIds(loadReading().map((r) => r.id));
    const books = loadBooks();
    const map: Record<string, string | null> = {};
    for (const entry of loadLog()) {
      map[entry.bookId] = books[entry.bookId]?.coverUrl ?? null;
    }
    setCovers(map);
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
        Your shelves
      </h1>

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
        <ReadShelf read={read} covers={covers} />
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
          <form onSubmit={search} autoComplete="off" className="mt-4 flex gap-2">
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Find a book for the stack"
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
                          Reading now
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
                          Reading
                        </button>
                      )}
                      <button
                        onClick={() => add(r)}
                        disabled={onStack}
                        className="rounded-full border border-line px-3 py-1.5 text-xs text-ink hover:border-gold disabled:opacity-50"
                      >
                        {onStack ? "On the stack" : "Add"}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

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

      <TabBar />
    </main>
  );
}

function ReadShelf({
  read,
  covers,
}: {
  read: LogEntry[];
  covers: Record<string, string | null>;
}) {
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
  return (
    <div className="mt-6 grid grid-cols-3 gap-3">
      {read.map((entry) => (
        <div key={entry.id}>
          <div className="relative">
            {covers[entry.bookId] ? (
              <Image
                src={covers[entry.bookId] as string}
                alt=""
                width={96}
                height={144}
                className="aspect-[2/3] w-full rounded-md object-cover"
              />
            ) : (
              <div className="aspect-[2/3] w-full rounded-md bg-line" />
            )}
            {entry.status === "dnf" && (
              <span className="absolute right-1 top-1 rounded bg-ink/80 px-1.5 py-0.5 text-[10px] text-surface">
                set down
              </span>
            )}
          </div>
          <p className="mt-1 truncate text-xs text-ink">{entry.title}</p>
          {entry.status === "finished" && entry.rating ? (
            <p className="text-xs text-gold">{"★".repeat(entry.rating)}</p>
          ) : null}
        </div>
      ))}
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
