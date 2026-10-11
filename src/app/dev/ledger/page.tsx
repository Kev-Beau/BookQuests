"use client";

// Temporary dev harness for the XP ledger. Simulates finishing books so
// levels, ranks, lean shifts, and class evolution can be watched before
// real book logging exists. Visit /dev/ledger directly.

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  CLASSES,
  FAMILY_ORDER,
  GENRES,
  genresOf,
  type FamilyId,
  type GenreId,
} from "@/data/classes";
import {
  applyFinishedBook,
  describeEvent,
  ensurePlayer,
  clearPlayer,
  savePlayer,
  type PlayerState,
} from "@/lib/player";
import { levelFromXp } from "@/lib/xp";

const READABLE_FAMILIES = FAMILY_ORDER.filter((f) => f !== "wayfarer");

export default function DevLedgerPage() {
  const [player, setPlayer] = useState<PlayerState | null>(null);
  const [log, setLog] = useState<string[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setPlayer(ensurePlayer());
    setReady(true);
  }, []);

  function finish(genre: GenreId, pages: number) {
    if (!player) return;
    const { state, events } = applyFinishedBook(player, genre, pages);
    savePlayer(state);
    setPlayer(state);
    setLog((prev) => [...events.map(describeEvent).reverse(), ...prev].slice(0, 12));
  }

  function reset() {
    clearPlayer();
    const fresh = ensurePlayer();
    setPlayer(fresh);
    setLog([]);
  }

  if (!ready || !player) {
    return (
      <main className="flex flex-1 items-center justify-center">
        <p className="text-lg text-muted">Opening the ledger.</p>
      </main>
    );
  }

  const level = levelFromXp(player.xp);
  const totalBooks = Object.values(player.booksByGenre).reduce((a, b) => a + b, 0);

  return (
    <main className="mx-auto w-full max-w-md px-4 pb-12 pt-10">
      <div className="text-center">
        <p className="font-display text-sm font-semibold uppercase tracking-[0.3em] text-gold">
          Dev harness
        </p>
        <h1 className="mt-2 font-display text-3xl font-semibold text-ink">
          The ledger
        </h1>
        <p className="mt-2 text-sm leading-6 text-muted">
          Temporary. Simulates finishing books so the engine can be watched
          before real logging exists.
        </p>
      </div>

      <div className="mt-6 rounded-xl border border-line bg-surface p-4 text-center">
        <p className="text-lg">
          <span className="font-semibold text-ink">
            {CLASSES[player.classId].name}
          </span>{" "}
          <span className="text-muted">·</span>{" "}
          <span className="text-ink">Level {level}</span>{" "}
          <span className="text-muted">·</span>{" "}
          <span className="text-ink">{player.xp} XP</span>
        </p>
        <p className="mt-1 text-sm text-muted">
          {totalBooks} {totalBooks === 1 ? "book" : "books"} finished
          {player.lean ? ` · ${GENRES[player.lean].name} lean` : ""}
        </p>
      </div>

      <div className="mt-6 space-y-3">
        {READABLE_FAMILIES.map((family: FamilyId) => {
          const genre = genresOf(family)[0];
          return (
            <div
              key={family}
              className="flex items-center justify-between rounded-xl border border-line bg-surface px-4 py-3"
            >
              <span className="text-ink">{CLASSES[family].name}</span>
              <span className="flex gap-2">
                <button
                  onClick={() => finish(genre, 150)}
                  className="rounded-full border border-line px-3 py-1.5 text-sm text-ink hover:border-gold"
                >
                  + short (150p)
                </button>
                <button
                  onClick={() => finish(genre, 600)}
                  className="rounded-full border border-line px-3 py-1.5 text-sm text-ink hover:border-gold"
                >
                  + long (600p)
                </button>
              </span>
            </div>
          );
        })}
      </div>

      {log.length > 0 && (
        <div className="mt-6 rounded-xl border border-gold/30 bg-surface p-4">
          <p className="text-xs font-semibold uppercase tracking-[0.25em] text-muted">
            Ledger events
          </p>
          <ul className="mt-2 space-y-1.5">
            {log.map((line, i) => (
              <li key={i} className="text-sm leading-6 text-ink">
                {line}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="mt-8 flex flex-col items-center gap-3">
        <button
          onClick={reset}
          className="rounded-full border border-line px-5 py-2 text-sm text-muted hover:border-gold hover:text-ink"
        >
          Reset the ledger
        </button>
        <Link href="/profile" className="text-muted underline-offset-4 hover:underline">
          View your sheet
        </Link>
        <Link href="/" className="text-muted underline-offset-4 hover:underline">
          Back to the door
        </Link>
      </div>
    </main>
  );
}
