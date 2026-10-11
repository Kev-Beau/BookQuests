"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import ClassCard from "@/components/profile/ClassCard";
import StatsSections from "@/components/profile/StatsSections";
import TabBar from "@/components/nav/TabBar";
import {
  loadBooks,
  loadFavorites,
  loadLog,
  saveFavorites,
  type BookRecord,
  type LogEntry,
} from "@/lib/library";
import {
  bootstrapPlayer,
  loadPlayer,
  QUIZ_RESULT_KEY,
  savePlayer,
  type PlayerState,
} from "@/lib/player";
import type { QuizResult } from "@/lib/scoring";

const STORAGE_KEY = QUIZ_RESULT_KEY;
const FAVORITE_MAX = 3;

export default function CharacterSheet() {
  const [result, setResult] = useState<QuizResult | null>(null);
  const [player, setPlayer] = useState<PlayerState | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [favIds, setFavIds] = useState<string[]>([]);
  const [favPickerOpen, setFavPickerOpen] = useState(false);
  const [books, setBooks] = useState<Record<string, BookRecord>>({});
  const [finished, setFinished] = useState<LogEntry[]>([]);

  useEffect(() => {
    let storedResult: QuizResult | null = null;
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) storedResult = JSON.parse(raw) as QuizResult;
    } catch {
      // A corrupt or blocked store counts as unnamed.
    }
    let p = loadPlayer();
    if (!p && storedResult) {
      p = bootstrapPlayer(storedResult);
      savePlayer(p);
    }
    setBooks(loadBooks());
    setFinished(loadLog().filter((e) => e.status === "finished"));
    setFavIds(loadFavorites());
    setResult(storedResult);
    setPlayer(p);
    setLoaded(true);
  }, []);

  if (!loaded) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <p className="text-lg text-muted">Opening the sheet.</p>
      </div>
    );
  }

  if (!result) {
    return (
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-5 px-6 py-16 text-center">
        <p className="font-display text-sm font-semibold uppercase tracking-[0.3em] text-gold">
          Character sheet
        </p>
        <h1 className="font-display text-5xl font-semibold text-ink">
          The sheet is blank.
        </h1>
        <p className="max-w-sm text-lg leading-8 text-muted">
          The library has not named you yet. The naming takes about three
          minutes, and every answer stays yours.
        </p>
        <Link href="/quiz" className="btn-primary mt-2">
          Begin the naming
        </Link>
        <Link href="/" className="text-muted underline-offset-4 hover:underline">
          Back to the door
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-md flex-1 flex-col px-4 pb-28 pt-10">
      <p className="mb-4 text-center font-display text-sm font-semibold uppercase tracking-[0.3em] text-gold">
        Character sheet
      </p>

      <ClassCard
        result={result}
        player={player}
        favorites={favIds
          .map((id) => books[id])
          .filter((b) => b !== undefined)
          .map((b) => ({ title: b.title, author: b.author, coverUrl: b.coverUrl }))}
      />

      <div className="mt-10">
        <StatsSections classId={player?.classId ?? result.classId} />
      </div>

      <div className="mt-8 flex flex-col items-center gap-3">
        <button
          onClick={() => setFavPickerOpen(true)}
          className="text-muted underline-offset-4 hover:underline"
        >
          Choose favorites
        </button>
        <Link href="/library" className="text-muted underline-offset-4 hover:underline">
          Your library
        </Link>
        <Link href="/log" className="text-muted underline-offset-4 hover:underline">
          Log a finished book
        </Link>
        <Link href="/quiz" className="text-muted underline-offset-4 hover:underline">
          Walk the shelves again
        </Link>
      </div>
      {favPickerOpen && (
        <FavoritePicker
          finished={finished}
          books={books}
          initial={favIds}
          onClose={() => setFavPickerOpen(false)}
          onSave={(ids) => {
            saveFavorites(ids);
            setFavIds(ids);
          }}
        />
      )}
      <TabBar />
    </div>
  );
}

function FavoritePicker({
  finished,
  books,
  initial,
  onClose,
  onSave,
}: {
  finished: LogEntry[];
  books: Record<string, BookRecord>;
  initial: string[];
  onClose: () => void;
  onSave: (ids: string[]) => void;
}) {
  const [draft, setDraft] = useState<string[]>(initial);

  function toggle(id: string) {
    setDraft((prev) =>
      prev.includes(id)
        ? prev.filter((x) => x !== id)
        : prev.length < FAVORITE_MAX
          ? [...prev, id]
          : prev
    );
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-ink/50 sm:items-center"
      onClick={onClose}
    >
      <div
        className="max-h-[85vh] w-full max-w-md overflow-y-auto rounded-t-2xl border border-line bg-surface p-5 sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-baseline justify-between">
          <h2 className="font-display text-xl font-semibold text-ink">
            Choose your favorites
          </h2>
          <button
            onClick={onClose}
            aria-label="Close"
            className="text-muted hover:text-ink"
          >
            ✕
          </button>
        </div>
        <p className="mt-1 text-sm text-muted">
          Pick up to three finished books for your card. {draft.length} of{" "}
          {FAVORITE_MAX} chosen.
        </p>

        {finished.length === 0 ? (
          <p className="mt-6 text-sm leading-6 text-muted">
            No finished books yet. Favorites come from books you have logged.
          </p>
        ) : (
          <div className="mt-4 grid grid-cols-3 gap-3">
            {finished.map((entry) => {
              const chosen = draft.indexOf(entry.bookId);
              const cover = books[entry.bookId]?.coverUrl;
              return (
                <button
                  key={entry.id}
                  onClick={() => toggle(entry.bookId)}
                  className={`relative rounded-md ${chosen >= 0 ? "ring-2 ring-gold" : ""}`}
                >
                  {cover ? (
                    <Image
                      src={cover}
                      alt=""
                      width={96}
                      height={144}
                      className="aspect-[2/3] w-full rounded-md object-cover"
                    />
                  ) : (
                    <div className="flex aspect-[2/3] w-full items-center justify-center rounded-md bg-line p-1">
                      <span className="text-center text-[10px] leading-tight text-muted">
                        {entry.title}
                      </span>
                    </div>
                  )}
                  {chosen >= 0 && (
                    <span className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-gold text-[10px] font-bold text-surface">
                      {chosen + 1}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}

        <div className="mt-6 flex justify-end gap-4">
          <button
            onClick={onClose}
            className="text-sm text-muted underline-offset-4 hover:underline"
          >
            Cancel
          </button>
          <button
            onClick={() => {
              onSave(draft);
              onClose();
            }}
            className="btn-primary"
          >
            Save favorites
          </button>
        </div>
      </div>
    </div>
  );
}
