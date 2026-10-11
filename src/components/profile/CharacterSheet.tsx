"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import ClassCard from "@/components/profile/ClassCard";
import StatsSections from "@/components/profile/StatsSections";
import TabBar from "@/components/nav/TabBar";
import {
  bootstrapPlayer,
  loadPlayer,
  QUIZ_RESULT_KEY,
  savePlayer,
  type PlayerState,
} from "@/lib/player";
import type { QuizResult } from "@/lib/scoring";

const STORAGE_KEY = QUIZ_RESULT_KEY;

export default function CharacterSheet() {
  const [result, setResult] = useState<QuizResult | null>(null);
  const [player, setPlayer] = useState<PlayerState | null>(null);
  const [loaded, setLoaded] = useState(false);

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

      <ClassCard result={result} player={player} />

      <div className="mt-10">
        <StatsSections classId={player?.classId ?? result.classId} />
      </div>

      <div className="mt-8 flex flex-col items-center gap-3">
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
      <TabBar />
    </div>
  );
}
