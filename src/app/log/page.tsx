"use client";

import { Suspense, useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { GENRES, type GenreId } from "@/data/classes";
import { guessGenre } from "@/lib/genre-map";
import {
  addLogEntry,
  loadBooks,
  loadStack,
  removeFromStack,
  saveBook,
  type BookRecord,
} from "@/lib/library";
import { loadReading, removeReading } from "@/lib/reading";
import {
  applyFinishedBook,
  describeEvent,
  ensurePlayer,
  savePlayer,
} from "@/lib/player";
import { evaluateQuests, type QuestEvent } from "@/lib/quests";
import QuestToasts from "@/components/home/QuestToasts";
import TabBar from "@/components/nav/TabBar";

interface SearchResult {
  id: string;
  title: string;
  author: string;
  pages: number;
  description: string;
  coverUrl: string | null;
  categories: string[];
}

const RATING_LABELS = [
  "Not for me",
  "It was fine",
  "Liked it",
  "Really liked it",
  "New favorite",
];

// The done screen lists player XP lines alongside quest/achievement
// payouts, so they ride the same shape with their own kind.
type OutcomeEvent = QuestEvent | { kind: "xp"; title: string; detail: string };

// The session key forces a full remount when the reader starts over, so
// "Log another" always lands on a pristine search screen. The route
// template remounts on every navigation entry as well.
export default function LogPage() {
  return (
    <Suspense
      fallback={
        <div className="flex flex-1 items-center justify-center">
          <p className="text-lg text-muted">Loading.</p>
        </div>
      }
    >
      <LogSession />
    </Suspense>
  );
}

function LogSession() {
  const [session, setSession] = useState(0);
  return <LogFlow key={session} onLogAnother={() => setSession((s) => s + 1)} />;
}

function LogFlow({ onLogAnother }: { onLogAnother: () => void }) {
  const params = useSearchParams();
  const [view, setView] = useState<"search" | "logging" | "done">("search");
  const [query, setQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [results, setResults] = useState<SearchResult[]>([]);
  const [selected, setSelected] = useState<SearchResult | null>(null);
  const [fromStack, setFromStack] = useState(false);
  const [fromReading, setFromReading] = useState(false);

  // The logging form.
  const [pages, setPages] = useState("");
  const [pagesError, setPagesError] = useState<string | null>(null);
  const [status, setStatus] = useState<"finished" | "dnf">("finished");
  const [rating, setRating] = useState(3);
  const [genre, setGenre] = useState<GenreId | "">("");
  const [guessed, setGuessed] = useState(false);
  const [outcome, setOutcome] = useState<{ events: OutcomeEvent[]; dnf: boolean } | null>(null);

  // Arriving from the stack: open the logging screen for that book.
  useEffect(() => {
    const stackId = params.get("stack");
    if (stackId) {
      const entry = loadStack().find((s) => s.id === stackId);
      if (entry) {
        setSelected({
          id: entry.id,
          title: entry.title,
          author: entry.author,
          pages: entry.pages,
          description: "",
          coverUrl: entry.coverUrl,
          categories: [],
        });
        setPages(entry.pages > 0 ? String(entry.pages) : "");
        setFromStack(true);
        setView("logging");
        return;
      }
    }
    // Arriving from Home's currently-reading section: finish it.
    const finishId = params.get("finish");
    if (finishId) {
      const entry = loadReading().find((r) => r.id === finishId);
      if (entry) {
        const book = loadBooks()[entry.id];
        setSelected({
          id: entry.id,
          title: entry.title,
          author: entry.author,
          pages: entry.pages,
          description: "",
          coverUrl: entry.coverUrl,
          categories: book?.categories ?? [],
        });
        setPages(entry.pages > 0 ? String(entry.pages) : "");
        setGenre(book?.genre ?? "");
        setGuessed(Boolean(book?.guessed));
        setFromReading(true);
        setView("logging");
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function search(e: React.FormEvent) {
    e.preventDefault();
    const q = query.trim();
    if (!q) return;
    setSearching(true);
    setError(null);
    try {
      const res = await fetch(`/api/books/search?q=${encodeURIComponent(q)}`);
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "The catalog did not answer. Try again.");
        setResults([]);
      } else {
        setResults(data.results ?? []);
        if ((data.results ?? []).length === 0) {
          setError("No results. Try another spelling or a shorter title.");
        }
      }
    } catch {
      setError("The catalog did not answer. Try again.");
    } finally {
      setSearching(false);
    }
  }

  function pick(result: SearchResult) {
    setSelected(result);
    setPages(result.pages > 0 ? String(result.pages) : "");
    setPagesError(null);
    setStatus("finished");
    setRating(3);
    const guess = guessGenre(
      result.categories,
      `${result.title} ${result.description}`
    );
    setGenre(guess ?? "");
    setGuessed(guess !== null);
    setFromStack(false);
    setView("logging");
  }

  function confirm() {
    if (!selected) return;
    const pagesNum =
      parseInt(pages, 10) || selected.pages || 0;
    if (pagesNum < 1) {
      setPagesError("How many pages does it run? An estimate is fine.");
      return;
    }
    if (!genre) {
      setError(null);
      setPagesError("Pick the closest genre for it.");
      return;
    }
    const book: BookRecord = {
      id: selected.id,
      title: selected.title,
      author: selected.author,
      pages: pagesNum,
      coverUrl: selected.coverUrl,
      genre,
      guessed,
      source: "google",
      categories: selected.categories,
    };
    saveBook(book);
    const date = new Date().toISOString();
    let events: OutcomeEvent[] = [];
    if (status === "finished") {
      const player = ensurePlayer();
      // Books tracked through reading sessions already earned their pages
      // XP a session at a time, so finishing pays the flat base only.
      const result = applyFinishedBook(
        player,
        genre,
        pagesNum,
        fromReading ? 0 : undefined,
        rating
      );
      savePlayer(result.state);
      events = result.events.map((e) => ({
        kind: "xp" as const,
        title: describeEvent(e),
        detail: "",
      }));
      addLogEntry({
        id: crypto.randomUUID(),
        bookId: book.id,
        title: book.title,
        status: "finished",
        rating,
        pages: pagesNum,
        genre,
        date,
      });
    } else {
      addLogEntry({
        id: crypto.randomUUID(),
        bookId: book.id,
        title: book.title,
        status: "dnf",
        pages: pagesNum,
        genre,
        date,
      });
    }
    if (fromStack) removeFromStack(selected.id);
    if (fromReading) removeReading(selected.id);
    // Quests evaluate on every recorded activity, whatever the status.
    const questLines = evaluateQuests();
    setOutcome({
      events: status === "finished" ? [...events, ...questLines] : questLines,
      dnf: status !== "finished",
    });
    setView("done");
  }

  if (view === "logging" && selected) {
    return (
      <main className="mx-auto w-full max-w-md px-4 pb-28 pt-10">
        <p className="mb-6 text-center font-display text-sm font-semibold uppercase tracking-[0.3em] text-gold">
          The log
        </p>
        <div className="flex gap-4">
          {selected.coverUrl ? (
            <Image
              src={selected.coverUrl}
              alt=""
              width={72}
              height={108}
              className="rounded-md"
            />
          ) : (
            <div className="h-[108px] w-[72px] rounded-md bg-line" />
          )}
          <div>
            <h1 className="font-display text-2xl font-semibold leading-tight text-ink">
              {selected.title}
            </h1>
            {selected.author && (
              <p className="mt-1 text-muted">by {selected.author}</p>
            )}
          </div>
        </div>

        <div className="mt-8">
          <label className="mb-2 block text-sm font-semibold uppercase tracking-wide text-muted">
            Status
          </label>
          <div className="flex gap-3">
            <button
              onClick={() => setStatus("finished")}
              className={`flex-1 rounded-xl border px-4 py-3 text-ink transition-colors ${
                status === "finished" ? "border-gold bg-surface font-semibold" : "border-line bg-surface"
              }`}
            >
              Finished
            </button>
            <button
              onClick={() => setStatus("dnf")}
              className={`flex-1 rounded-xl border px-4 py-3 text-ink transition-colors ${
                status === "dnf" ? "border-gold bg-surface font-semibold" : "border-line bg-surface"
              }`}
            >
              Didn&apos;t finish
            </button>
          </div>
          <p className="mt-2 text-sm leading-6 text-muted">
            {status === "finished"
              ? "A finish earns XP and counts toward your genre stats."
              : "Not finishing earns nothing and votes nothing. The book just goes on your tried list."}
          </p>
        </div>

        {status === "finished" && (
          <div className="mt-8">
            <label className="mb-2 block text-sm font-semibold uppercase tracking-wide text-muted">
              Your rating
            </label>
            <div className="flex justify-center gap-2">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  onClick={() => setRating(n)}
                  aria-label={RATING_LABELS[n - 1]}
                  className={`text-3xl leading-none transition-colors ${
                    n <= rating ? "text-gold" : "text-line"
                  }`}
                >
                  ★
                </button>
              ))}
            </div>
            <p className="mt-2 text-center text-sm text-muted">
              {RATING_LABELS[rating - 1]}
            </p>
            <p className="mt-1 text-center text-xs text-muted">
              Ratings shape recommendations later, never the log.
            </p>
          </div>
        )}

        <div className="mt-8">
          <label className="mb-2 block text-sm font-semibold uppercase tracking-wide text-muted">
            Pages
          </label>
          <input
            type="number"
            min={1}
            value={pages}
            onChange={(e) => setPages(e.target.value)}
            className="w-full rounded-xl border border-line bg-surface px-4 py-3 text-lg text-ink outline-none focus:border-gold"
          />
          {pagesError && <p className="mt-2 text-sm text-gold">{pagesError}</p>}
        </div>

        <div className="mt-6">
          <label className="mb-2 block text-sm font-semibold uppercase tracking-wide text-muted">
            Genre
          </label>
          <select
            value={genre}
            onChange={(e) => {
              setGenre(e.target.value as GenreId | "");
              setGuessed(false);
            }}
            className="w-full rounded-xl border border-line bg-surface px-4 py-3 text-lg text-ink outline-none focus:border-gold"
          >
            <option value="">Pick the closest genre</option>
            {Object.values(GENRES).map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </select>
          {genre && (
            <p className="mt-2 text-sm text-muted">
              {guessed
                ? "Guessed from the catalog. Correct it if it is wrong."
                : "Sets which genre gets your vote."}
            </p>
          )}
        </div>

        <div className="mt-10 flex flex-col items-center gap-3">
          <button onClick={confirm} className="btn-primary">
            Record it
          </button>
          <button
            onClick={() => {
              setView("search");
              setSelected(null);
            }}
            className="text-muted underline-offset-4 hover:underline"
          >
            Back to the search
          </button>
        </div>
        <TabBar />
      </main>
    );
  }

  if (view === "done" && outcome) {
    return (
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-5 px-6 pb-32 pt-16 text-center">
        <p className="font-display text-sm font-semibold uppercase tracking-[0.3em] text-gold">
          The log
        </p>
        <h1 className="font-display text-4xl font-semibold leading-tight text-ink">
          {outcome.dnf ? "Marked as didn't finish." : "Recorded."}
        </h1>
        {outcome.dnf ? (
          <p className="max-w-sm text-lg leading-8 text-muted">
            No XP and no vote. The book stays on your tried list.
          </p>
        ) : (
          <div className="w-full max-w-sm rounded-xl border border-gold/30 bg-surface p-4">
            <ul className="space-y-1.5">
              {outcome.events.map((event, i) => (
                <li key={i} className="text-sm leading-6 text-ink">
                  {event.kind === "quest"
                    ? `Quest complete: ${event.title}. ${event.detail}.`
                    : event.kind === "achievement"
                      ? `Achievement earned: ${event.title}. ${event.detail}`
                      : event.title}
                </li>
              ))}
            </ul>
          </div>
        )}
        {outcome.events.some((e) => e.kind !== "xp") && (
          <QuestToasts
            events={outcome.events.filter(
              (e): e is QuestEvent => e.kind !== "xp"
            )}
          />
        )}
        <div className="mt-2 flex flex-col items-center gap-3">
          <button onClick={onLogAnother} className="btn-primary">
            Log another
          </button>
          <Link
            href="/profile"
            onClick={() => {
              setView("search");
              setOutcome(null);
            }}
            className="text-muted underline-offset-4 hover:underline"
          >
            View your profile
          </Link>
          <Link
            href="/"
            onClick={() => {
              setView("search");
              setOutcome(null);
            }}
            className="text-muted underline-offset-4 hover:underline"
          >
            Back to home
          </Link>
        </div>
        <TabBar />
      </main>
    );
  }

  return (
    <main className="mx-auto w-full max-w-md px-4 pb-28 pt-10">
      <p className="mb-2 text-center font-display text-sm font-semibold uppercase tracking-[0.3em] text-gold">
        The log
      </p>
      <h1 className="text-center font-display text-3xl font-semibold text-ink">
        What did you finish?
      </h1>

      <form onSubmit={search} autoComplete="off" className="mt-8 flex gap-2">
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Title or author"
          autoComplete="off"
          className="flex-1 rounded-xl border border-line bg-surface px-4 py-3 text-lg text-ink outline-none placeholder:text-muted/60 focus:border-gold"
        />
        <button
          type="submit"
          disabled={searching}
          className="rounded-xl bg-forest px-5 font-display text-lg font-semibold text-surface disabled:opacity-60"
        >
          {searching ? "..." : "Find"}
        </button>
      </form>

      {error && <p className="mt-4 text-center text-sm text-gold">{error}</p>}

      <div className="mt-6 space-y-3">
        {results.map((result) => (
          <button
            key={result.id}
            onClick={() => pick(result)}
            className="flex w-full items-center gap-4 rounded-xl border border-line bg-surface p-3 text-left transition-colors hover:border-gold"
          >
            {result.coverUrl ? (
              <Image
                src={result.coverUrl}
                alt=""
                width={48}
                height={72}
                className="rounded"
              />
            ) : (
              <div className="h-[72px] w-[48px] rounded bg-line" />
            )}
            <div className="min-w-0">
              <p className="truncate font-semibold text-ink">{result.title}</p>
              {result.author && (
                <p className="truncate text-sm text-muted">{result.author}</p>
              )}
              {result.pages > 0 && (
                <p className="text-sm text-muted">{result.pages} pages</p>
              )}
            </div>
          </button>
        ))}
      </div>

      <TabBar />
    </main>
  );
}
