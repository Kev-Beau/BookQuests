"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  CLASSES,
  FAMILY_ORDER,
  GENRES,
  genresOf,
  type FamilyId,
  type GenreId,
} from "@/data/classes";
import { DESK_SCALE, POOL, type PoolBook } from "@/data/pool";
import { POOL_JACKETS } from "@/data/pool-jackets";
import { addToStack, loadLog, loadStack } from "@/lib/library";
import { loadReading, startReading } from "@/lib/reading";
import TabBar from "@/components/nav/TabBar";

// When the catalog has no jacket copy, the desk says so plainly and
// stands behind the pick. Per-book hand notes (a `note` field in the
// pool) will replace this over time.
const DESK_VOUCH =
  "No catalog description for this one, so the desk vouches for it.";

type Length = "short" | "average" | "long" | "any";
type Step = 1 | 2 | 3 | 4 | "result";

interface SearchItem {
  id: string;
  title: string;
  author: string;
  pages: number;
  description: string;
  coverUrl: string | null;
  categories: string[];
}

const BURIED_KEY = "bookquests.ask.buried.v1";

function getBuried(): string[] {
  try {
    const raw = window.localStorage.getItem(BURIED_KEY);
    return raw ? (JSON.parse(raw) as string[]) : [];
  } catch {
    return [];
  }
}

function buryMany(ids: string[]): void {
  if (ids.length === 0) return;
  try {
    const buried = getBuried();
    buried.push(...ids);
    window.localStorage.setItem(BURIED_KEY, JSON.stringify(buried.slice(0, 500)));
  } catch {
    // Storage refused; the picks will come back another night.
  }
}

// Exclusion matches on normalized title, so a book logged through catalog
// search (Google's ID) still counts as read when the pool carries its own
// local ID.
function normalizeTitle(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9 ]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^(the|a|an) /, "");
}

function lengthClass(pages: number): number {
  return pages < 300 ? 0 : pages <= 450 ? 1 : 2;
}

const READABLE_FAMILIES = FAMILY_ORDER.filter((f) => f !== "wayfarer");

// Question one speaks the reader's language: genre words first, the
// reason underneath.
const FAMILY_ASK: Record<FamilyId, { genres: string; sub: string }> = {
  dreamer: { genres: "Fantasy & Sci-Fi", sub: "to explore other worlds" },
  sleuth: {
    genres: "Mystery, Thriller & Horror",
    sub: "to chase the answer",
  },
  heartweaver: {
    genres: "Romance, Contemporary & Literary",
    sub: "to feel something deeply",
  },
  sage: {
    genres: "History, Science & Memoir",
    sub: "to understand the world",
  },
  cultivator: {
    genres: "Self-Help, Money & Health",
    sub: "to grow",
  },
  wayfarer: { genres: "A bit of everything", sub: "for the variety" },
};

function buildCandidates(
  family: FamilyId,
  genre: GenreId | "librarian",
  intensity: number,
  length: Length
): PoolBook[] {
  const readTitles = new Set(loadLog().map((e) => normalizeTitle(e.title)));
  const stackTitles = new Set(loadStack().map((s) => normalizeTitle(s.title)));
  const readingTitles = new Set(
    loadReading().map((r) => normalizeTitle(r.title))
  );
  const buried = new Set(getBuried());
  const genres: GenreId[] =
    genre === "librarian" ? genresOf(family) : [genre];
  const lenIdx =
    length === "short" ? 0 : length === "average" ? 1 : length === "long" ? 2 : -1;

  return POOL.filter(
    (b) =>
      genres.includes(b.genre) &&
      !readTitles.has(normalizeTitle(b.title)) &&
      !stackTitles.has(normalizeTitle(b.title)) &&
      !readingTitles.has(normalizeTitle(b.title)) &&
      !buried.has(b.id)
  )
    .map((b) => {
      let score = 5 - Math.abs(b.intensity - intensity) * 2;
      if (lenIdx >= 0) {
        const d = Math.abs(lengthClass(b.pages) - lenIdx);
        score += d === 0 ? 3 : d === 1 ? 1 : 0;
      } else {
        score += 2;
      }
      return { book: b, score };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, 8)
    .map((x) => x.book);
}

export default function AskPage() {
  const [step, setStep] = useState<Step>(1);
  const [family, setFamily] = useState<FamilyId>("dreamer");
  const [genre, setGenre] = useState<GenreId | "librarian">("librarian");
  const [intensity, setIntensity] = useState(3);
  const [length, setLength] = useState<Length>("any");

  const [candidates, setCandidates] = useState<PoolBook[]>([]);
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [covers, setCovers] = useState<Record<string, string | null>>({});
  const [details, setDetails] = useState<Record<string, string>>({});
  const [exhausted, setExhausted] = useState(false);
  const [flash, setFlash] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [loading, setLoading] = useState(false);

  // Drag state for the front card of the deck.
  const [dragX, setDragX] = useState(0);
  const dragStart = useRef<number | null>(null);

  const selected = candidates[selectedIdx] ?? null;

  // Each new front card starts with its story folded.
  useEffect(() => {
    setExpanded(false);
  }, [selected?.id]);

  useEffect(() => {
    if (!flash) return;
    const timer = setTimeout(() => setFlash(null), 4000);
    return () => clearTimeout(timer);
  }, [flash]);

  // Catalog lookup for the front card: cover and description, best effort.
  useEffect(() => {
    if (step !== "result" || !selected) return;
    if (covers[selected.id] !== undefined && details[selected.id] !== undefined) return;
    let alive = true;
    fetch(
      `/api/books/search?q=${encodeURIComponent(
        `${selected.title} ${selected.author}`
      )}`
    )
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!alive || !data?.results?.length) return;
        const match =
          data.results.find((r: SearchItem) =>
            r.title
              ? normalizeTitle(r.title).includes(
                  normalizeTitle(selected.title).slice(0, 14)
                )
              : false
          ) ?? data.results[0];
        if (!match) return;
        setCovers((prev) => ({ ...prev, [selected.id]: match.coverUrl ?? null }));
        if (match.description) {
          setDetails((prev) => ({ ...prev, [selected.id]: match.description }));
        }
      })
      .catch(() => {
        // A plain spine on the table is fine.
      });
    return () => {
      alive = false;
    };
  }, [selected, step, covers, details]);

  function pickMatch(
    results: SearchItem[] | undefined,
    book: PoolBook
  ): SearchItem | null {
    if (!results?.length) return null;
    return (
      results.find(
        (r) =>
          r.title &&
          normalizeTitle(r.title).includes(
            normalizeTitle(book.title).slice(0, 14)
          )
      ) ?? results[0]
    );
  }

  async function prefetch(list: PoolBook[]): Promise<void> {
    await Promise.all(
      list.map(async (book) => {
        try {
          if (POOL_JACKETS[book.id]) {
            // Hand-written jacket exists; skip the live fetch for this one.
            return;
          }
          const res = await fetch(
            `/api/books/search?q=${encodeURIComponent(
              `${book.title} ${book.author}`
            )}`
          );
          if (!res.ok) return;
          const data = await res.json();
          const match = pickMatch(data?.results, book);
          if (!match) {
            setCovers((prev) => ({ ...prev, [book.id]: null }));
            return;
          }
          setCovers((prev) => ({ ...prev, [book.id]: match.coverUrl ?? null }));
          if (match.description) {
            setDetails((prev) => ({ ...prev, [book.id]: match.description }));
          }
        } catch {
          // Missing data falls back to spines and desk lines.
        }
      })
    );
  }

  // Deal a hand: seed everything the enriched pool already knows, then
  // fetch only what it lacks.
  async function deal(list: PoolBook[]) {
    setCandidates(list);
    setSelectedIdx(0);
    const seedCovers: Record<string, string | null> = {};
    const seedDetails: Record<string, string> = {};
    for (const book of list) {
      if (book.coverUrl) seedCovers[book.id] = book.coverUrl;
      if (book.description) seedDetails[book.id] = book.description;
    }
    setCovers((prev) => ({ ...seedCovers, ...prev }));
    setDetails((prev) => ({ ...seedDetails, ...prev }));
    if (list.length === 0) {
      setExhausted(true);
      setStep("result");
      return;
    }
    setExhausted(false);
    setStep("result");
    const need = list.filter(
      (b) => b.coverUrl === undefined || b.description === undefined
    );
    if (need.length > 0) {
      setLoading(true);
      await prefetch(need);
      setLoading(false);
    }
  }

  function start() {
    const list = buildCandidates(family, genre, intensity, length);
    return deal(list);
  }

  function resetQuiz() {
    setStep(1);
    setFamily("dreamer");
    setGenre("librarian");
    setIntensity(3);
    setLength("any");
    setCandidates([]);
    setSelectedIdx(0);
    setExhausted(false);
  }

  function addToStackAndConfirm() {
    if (!selected) return;
    addToStack({
      id: selected.id,
      title: selected.title,
      author: selected.author,
      pages: selected.pages,
      coverUrl: covers[selected.id] ?? null,
      addedAt: new Date().toISOString(),
    });
    // Stacked books leave the deck: they are owned now, not suggested.
    const rest = candidates.filter((c) => c.id !== selected.id);
    setCandidates(rest);
    setSelectedIdx((i) => Math.min(i, Math.max(0, rest.length - 1)));
    setFlash(`"${selected.title}" is on your stack.`);
    if (rest.length === 0) setExhausted(true);
  }

  function startReadingNow() {
    if (!selected) return;
    startReading({
      id: selected.id,
      title: selected.title,
      author: selected.author,
      pages: selected.pages,
      coverUrl: covers[selected.id] ?? null,
    });
    const rest = candidates.filter((c) => c.id !== selected.id);
    setCandidates(rest);
    setSelectedIdx((i) => Math.min(i, Math.max(0, rest.length - 1)));
    setFlash(`"${selected.title}" is now in progress. Find it on Home.`);
    if (rest.length === 0) setExhausted(true);
  }

  function notForMe() {
    if (!selected) return;
    buryMany([selected.id]);
    const rest = candidates.filter((c) => c.id !== selected.id);
    setCandidates(rest);
    setSelectedIdx((i) => Math.min(i, Math.max(0, rest.length - 1)));
    if (rest.length === 0) setExhausted(true);
  }

  async function ignoreAll() {
    buryMany(candidates.map((c) => c.id));
    const rest = buildCandidates(family, genre, intensity, length);
    await deal(rest);
  }

  function nextCard() {
    setSelectedIdx((i) => Math.min(i + 1, candidates.length - 1));
  }

  function prevCard() {
    setSelectedIdx((i) => Math.max(i - 1, 0));
  }

  const optionClasses =
    "w-full rounded-xl border border-line bg-surface px-5 py-4 text-left text-lg leading-7 text-ink transition-colors hover:border-gold active:bg-[#f3ecda]";

  if (typeof step === "number") {
    return (
      <main className="mx-auto w-full max-w-md px-4 pb-28 pt-10">
        <p className="mb-2 text-center font-display text-sm font-semibold uppercase tracking-[0.3em] text-gold">
          The front desk
        </p>
        <h1 className="text-center font-display text-3xl font-semibold text-ink">
          What are you looking for?
        </h1>

        {step === 1 && (
          <div className="mt-8">
            <p className="mb-4 text-lg leading-8 text-muted">
              One question at a time. First: what are you reading for?
            </p>
            <div className="flex flex-col gap-3">
              {READABLE_FAMILIES.map((f: FamilyId) => (
                <button
                  key={f}
                  onClick={() => {
                    setFamily(f);
                    setGenre("librarian");
                    setStep(2);
                  }}
                  className={optionClasses}
                >
                  <span className="font-semibold">{FAMILY_ASK[f].genres}</span>
                  <span className="block text-sm text-muted">
                    {FAMILY_ASK[f].sub}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="mt-8">
            <p className="mb-4 text-lg leading-8 text-muted">
              Which shelf on the {CLASSES[family].name} side?
            </p>
            <div className="flex flex-col gap-3">
              {genresOf(family).map((g: GenreId) => (
                <button
                  key={g}
                  onClick={() => {
                    setGenre(g);
                    setStep(3);
                  }}
                  className={optionClasses}
                >
                  {GENRES[g].name}
                </button>
              ))}
              <button
                onClick={() => {
                  setGenre("librarian");
                  setStep(3);
                }}
                className={optionClasses}
              >
                Librarian's choice
                <span className="block text-sm text-muted">
                  Any shelf in the family
                </span>
              </button>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="mt-8">
            <p className="mb-6 text-lg leading-8 text-muted">
              How intense do you want it?
            </p>
            <div className="flex justify-between px-1.5">
              {[1, 2, 3, 4, 5].map((n) => (
                <span key={n} className="w-4 text-center text-xs text-muted">
                  {n}
                </span>
              ))}
            </div>
            <input
              type="range"
              min={1}
              max={5}
              step={1}
              value={intensity}
              onChange={(e) => setIntensity(Number(e.target.value))}
              className="mt-2 w-full"
              style={{ accentColor: "var(--gold)" }}
            />
            <p className="mt-4 text-center font-display text-lg text-ink">
              {DESK_SCALE[intensity - 1]}
            </p>
            <div className="mt-8 flex flex-col items-center gap-3">
              <button onClick={() => setStep(4)} className="btn-primary">
                Next
              </button>
              <button
                onClick={() => setStep(2)}
                className="text-muted underline-offset-4 hover:underline"
              >
                Back
              </button>
            </div>
          </div>
        )}

        {step === 4 && (
          <div className="mt-8">
            <p className="mb-4 text-lg leading-8 text-muted">
              How long have you got?
            </p>
            <div className="flex flex-col gap-3">
              <button
                onClick={() => {
                  setLength("short");
                  start();
                }}
                className={optionClasses}
              >
                Short. Under 300 pages.
              </button>
              <button
                onClick={() => {
                  setLength("average");
                  start();
                }}
                className={optionClasses}
              >
                The usual. 300 to 450.
              </button>
              <button
                onClick={() => {
                  setLength("long");
                  start();
                }}
                className={optionClasses}
              >
                Long. 450 and up.
              </button>
              <button
                onClick={() => {
                  setLength("any");
                  start();
                }}
                className={optionClasses}
              >
                No preference. The story decides.
              </button>
            </div>
          </div>
        )}

        <div className="mt-10 flex flex-col items-center gap-3">
          {typeof step === "number" && step > 1 && (
            <button
              onClick={() => setStep((step - 1) as Step)}
              className="text-muted underline-offset-4 hover:underline"
            >
              Back
            </button>
          )}
          <Link href="/" className="text-muted underline-offset-4 hover:underline">
            Back to the door
          </Link>
        </div>
        <TabBar />
      </main>
    );
  }

  if (step === "result" && loading) {
    return (
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-6 px-6 pb-28 text-center">
        <div className="flex gap-2">
          <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-gold" />
          <span
            className="h-2.5 w-2.5 animate-pulse rounded-full bg-gold"
            style={{ animationDelay: "150ms" }}
          />
          <span
            className="h-2.5 w-2.5 animate-pulse rounded-full bg-gold"
            style={{ animationDelay: "300ms" }}
          />
        </div>
        <p className="text-lg text-muted">The desk is fetching the shelf.</p>
        <TabBar />
      </main>
    );
  }

  if (exhausted || candidates.length === 0) {
    return (
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-5 px-6 pb-28 pt-16 text-center">
        <p className="font-display text-sm font-semibold uppercase tracking-[0.3em] text-gold">
          The front desk
        </p>
        <h1 className="font-display text-3xl font-semibold leading-tight text-ink">
          That shelf is empty tonight.
        </h1>
        <p className="max-w-sm text-lg leading-8 text-muted">
          Everything matching your mood is already read, stacked, or set
          aside. Loosen a dial, or give the desk a wider shelf to work with.
        </p>
        <div className="mt-2 flex flex-col items-center gap-3">
          <button
            onClick={() => {
              setGenre("librarian");
              const list = buildCandidates(family, "librarian", intensity, "any");
              return deal(list);
            }}
            className="btn-primary"
          >
            Ask for the whole family
          </button>
          <button
            onClick={resetQuiz}
            className="text-muted underline-offset-4 hover:underline"
          >
            Take the quiz again
          </button>
          <Link href="/" className="text-muted underline-offset-4 hover:underline">
            Back to the door
          </Link>
        </div>
        <TabBar />
      </main>
    );
  }

  return (
    <main className="mx-auto w-full max-w-md px-4 pb-28 pt-10">
      <p className="mb-2 text-center font-display text-sm font-semibold uppercase tracking-[0.3em] text-gold">
        The front desk
      </p>
      <h1 className="text-center font-display text-3xl font-semibold text-ink">
        The desk lays out the shelf.
      </h1>
      <p className="mt-2 text-center text-sm text-muted">
        Swipe the deck or tap a card behind.
      </p>

      {flash && (
        <p className="mt-3 text-center text-sm font-semibold text-gold">
          {flash}
        </p>
      )}

      <div
        className="relative mx-auto mt-6 h-[280px] w-[260px] select-none"
        onTouchStart={(e) => {
          dragStart.current = e.touches[0].clientX;
        }}
        onTouchMove={(e) => {
          if (dragStart.current !== null) {
            setDragX(e.touches[0].clientX - dragStart.current);
          }
        }}
        onTouchEnd={() => {
          if (dragX < -50) nextCard();
          else if (dragX > 50) prevCard();
          setDragX(0);
          dragStart.current = null;
        }}
      >
        {candidates.map((book, i) => {
          const offset = i - selectedIdx;
          if (Math.abs(offset) > 3) return null;
          const d = Math.abs(offset);
          const isSelected = offset === 0;
          const base = `translate(-50%, 0)`;
          const stackTransform = isSelected
            ? `${base} translateX(${dragX}px) rotate(${dragX / 24}deg)`
            : `${base} translate(${18 * d}px, ${10 * d}px) rotate(${5 * d}deg) scale(${1 - 0.05 * d})`;
          const cover = covers[book.id];
          return (
            <button
              key={book.id}
              onClick={() => setSelectedIdx(i)}
              aria-label={book.title}
              className={`absolute left-1/2 top-2 h-60 w-40 transition-transform duration-200 ${
                isSelected ? "cursor-grab" : ""
              }`}
              style={{
                transform: stackTransform,
                zIndex: 100 - d,
                opacity: d >= 3 ? 0.9 : 1,
              }}
            >
              {cover ? (
                <Image
                  src={cover}
                  alt=""
                  width={160}
                  height={240}
                  className={`h-60 w-40 rounded-md object-cover shadow-md ${
                    isSelected ? "ring-2 ring-gold" : ""
                  }`}
                />
              ) : (
                <div
                  className={`flex h-60 w-40 items-center justify-center rounded-md bg-line p-2 shadow-md ${
                    isSelected ? "ring-2 ring-gold" : ""
                  }`}
                >
                  <span className="text-center text-xs leading-tight text-muted">
                    {book.title}
                  </span>
                </div>
              )}
            </button>
          );
        })}
      </div>

      <div className="mt-4 flex items-center justify-center gap-4">
        <button
          onClick={prevCard}
          disabled={selectedIdx === 0}
          className="rounded-full border border-line px-3 py-1.5 text-sm text-ink hover:border-gold disabled:opacity-40"
          aria-label="Previous book"
        >
          ‹
        </button>
        <span className="text-sm text-muted">
          {selectedIdx + 1} of {candidates.length}
          {selectedIdx === 0 && " · Desk's pick"}
        </span>
        <button
          onClick={nextCard}
          disabled={selectedIdx >= candidates.length - 1}
          className="rounded-full border border-line px-3 py-1.5 text-sm text-ink hover:border-gold disabled:opacity-40"
          aria-label="Next book"
        >
          ›
        </button>
      </div>

      {selected && (
        <div className="mt-6 rounded-xl border border-line bg-surface p-4">
          <h2 className="font-display text-2xl font-semibold leading-tight text-ink">
            {selected.title}
          </h2>
          <p className="mt-1 text-muted">by {selected.author}</p>
          <p className="mt-2 text-sm text-muted">
            {GENRES[selected.genre].name} · {selected.pages} pages · intensity{" "}
            {selected.intensity} of 5
          </p>
          {details[selected.id] ? (
            <p className="mt-3 text-sm leading-6 text-muted">
              {expanded || details[selected.id].length <= 320
                ? details[selected.id]
                : `${details[selected.id].slice(0, 320)}…`}
              {details[selected.id].length > 320 && (
                <button
                  onClick={() => setExpanded(!expanded)}
                  className="ml-1 text-gold underline-offset-4 hover:underline"
                >
                  {expanded ? "Show less" : "Read more"}
                </button>
              )}
            </p>
          ) : (
            <p className="mt-3 text-sm italic leading-6 text-muted">
              {DESK_VOUCH}
            </p>
          )}
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button onClick={addToStackAndConfirm} className="btn-primary">
              Add to the stack
            </button>
            <button
              onClick={startReadingNow}
              className="rounded-full border border-gold px-4 py-2 text-sm font-semibold text-gold"
            >
              Start reading
            </button>
            <button
              onClick={notForMe}
              className="text-sm text-muted underline-offset-4 hover:underline"
            >
              Not for me
            </button>
          </div>
        </div>
      )}

      <div className="mt-8 flex flex-col items-center gap-3">
        <button
          onClick={ignoreAll}
          className="text-sm text-muted underline-offset-4 hover:underline"
        >
          None of these. Ask for different ones.
        </button>
        <button
          onClick={resetQuiz}
          className="text-sm text-muted underline-offset-4 hover:underline"
        >
          Take the quiz again
        </button>
        <Link href="/" className="text-sm text-muted underline-offset-4 hover:underline">
          Back to the door
        </Link>
      </div>
      <TabBar />
    </main>
  );
}
