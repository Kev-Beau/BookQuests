"use client";

import { useState } from "react";
import Image from "next/image";
import {
  CLASSES,
  FAMILY_TINTS,
  GENRES,
  RANK_LADDER,
  type GenreId,
} from "@/data/classes";
import { TRAIT_LABELS } from "@/data/quiz";
import { bookAffinities, combinedAffinities, type PlayerState } from "@/lib/player";
import { familyScores, type QuizResult } from "@/lib/scoring";
import { levelFromXp, rankFor, xpForLevel, type RankStanding } from "@/lib/xp";
import RadarChart from "./RadarChart";

// The class card itself, extracted so the profile page and the preview
// route render the identical thing. Without a player it shows a fresh
// Level 1 sheet; with one, the badge, XP bar, and standing are real.
export default function ClassCard({
  result,
  player = null,
  favorites = [],
  onFavoritesClick,
}: {
  result: QuizResult;
  player?: PlayerState | null;
  favorites?: Array<{ title: string; author: string; coverUrl: string | null }>;
  onFavoritesClick?: () => void;
}) {
  const cls = CLASSES[player?.classId ?? result.classId];
  const quizScores = familyScores(player?.quizRatings ?? result.ratings ?? {});
  // The gold web starts from quiz answers and grows as books are logged.
  const combined = player ? combinedAffinities(player) : quizScores;
  const bookOnly = player ? bookAffinities(player) : { ...quizScores };
  // Any logged book counts as drift — even a shelf of 1★ votes, whose
  // zero-weight radar would otherwise hide that reading happened.
  const totalBooks = player
    ? Object.values(player.booksByGenre).reduce((sum, n) => sum + n, 0)
    : 0;
  const hasDrifted =
    totalBooks > 0 ||
    (Object.keys(combined) as Array<keyof typeof combined>).some(
      (f) => Math.abs((bookOnly[f] ?? 0) - (quizScores[f] ?? 0)) > 0
    );
  const [showStart, setShowStart] = useState(false);
  const level = player ? levelFromXp(player.xp) : 1;
  const xp = player?.xp ?? 0;
  const levelStart = xpForLevel(level);
  const nextStart = xpForLevel(level + 1);
  const xpPct = Math.round(((xp - levelStart) / (nextStart - levelStart)) * 100);
  const xpToNext = nextStart - xp;
  const standing = standingFor(player);
  const currentRung = RANK_LADDER[standing ? standing.rank.index : 0];

  return (
    <div
      className="rounded-[20px] border border-line p-1.5 shadow-sm"
      style={{ backgroundColor: FAMILY_TINTS[cls.id] }}
    >
      <div className="rounded-2xl border border-gold/25 px-5 pb-7 pt-6">
        <p className="text-center text-xs uppercase tracking-[0.25em] text-muted">
          Your reading profile
        </p>
        <div className="mt-3 flex items-center justify-center gap-3">
          <h2 className="font-display text-5xl font-semibold leading-none text-ink">
            {cls.name}
          </h2>
          <span
            title="Levels come from finished books."
            className="rounded-full bg-forest px-3 py-1 font-display text-sm font-semibold text-surface"
          >
            Level {level}
          </span>
        </div>
        <p className="mt-3 text-center text-sm text-muted">
          {cls.leans.length > 0
            ? cls.leans.map((g) => GENRES[g].name).join(", ")
            : "Every genre"}
        </p>
        <p className="mt-1 text-center text-gold">
          {player?.lean ?? result.lean
            ? `With a ${GENRES[(player?.lean ?? result.lean) as GenreId].name} lean.`
            : "No lean yet. Log books and one will show."}
        </p>

        {result.traits.length > 0 && (
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            {result.traits.map((trait) => (
              <span
                key={trait}
                className="rounded-full border border-line px-3 py-1 text-sm text-ink"
              >
                {TRAIT_LABELS[trait]}
              </span>
            ))}
          </div>
        )}

        <div className="mt-5 grid grid-cols-5 gap-2">
          {[0, 1, 2, 3, 4].map((i) => {
            const favorite = favorites[i];
            const slot = favorite ? (
              favorite.coverUrl ? (
                <Image
                  src={favorite.coverUrl}
                  alt={`${favorite.title} by ${favorite.author}`}
                  title={`${favorite.title} by ${favorite.author}`}
                  width={100}
                  height={150}
                  className="aspect-[2/3] w-full rounded-sm border border-line object-cover shadow-sm"
                />
              ) : (
                <span
                  title={`${favorite.title} by ${favorite.author}`}
                  className="flex aspect-[2/3] w-full items-center justify-center rounded-sm border border-line bg-background p-1"
                >
                  <span className="text-center text-[9px] leading-tight text-muted">
                    {favorite.title}
                  </span>
                </span>
              )
            ) : (
              <span
                aria-hidden
                className="flex aspect-[2/3] w-full items-center justify-center rounded-sm border border-dashed border-muted/40 text-xl text-muted/50"
              >
                +
              </span>
            );
            return onFavoritesClick ? (
              <button
                key={i}
                onClick={onFavoritesClick}
                aria-label="Choose your favorite books"
                className="transition-transform hover:-translate-y-0.5"
              >
                {slot}
              </button>
            ) : (
              <div key={i}>{slot}</div>
            );
          })}
        </div>

        <Divider />

        <CardLabel>Affinities</CardLabel>
        <div className="mt-2 flex justify-center">
          <RadarChart
            quiz={quizScores}
            combined={combined}
            size={210}
            showQuiz={showStart}
          />
        </div>
        <p className="mt-1 text-center text-xs leading-5 text-muted">
          {hasDrifted
            ? "Your chart has grown since the quiz. Reading and rating books keeps it evolving."
            : "This shape comes from your quiz answers. Log books and rate them to watch it evolve."}
        </p>
        {hasDrifted && (
          <p className="mt-1 text-center">
            <button
              onClick={() => setShowStart(!showStart)}
              className="text-xs text-gold underline-offset-4 hover:underline"
            >
              {showStart
                ? "Hide where you started"
                : "Show where you started"}
            </button>
          </p>
        )}

        <Divider />

        <CardLabel>Standing</CardLabel>
        <p className="mt-3 text-center">
          {standing ? (
            <>
              <span className="font-semibold text-gold">
                {standing.rank.current.name}
              </span>
              <span className="text-muted">
                {" "}
                in {GENRES[standing.genre].name}
              </span>
            </>
          ) : (
            <>
              <span className="font-semibold text-gold">
                {currentRung.name}
              </span>
              <span className="text-muted"> in every genre, for now</span>
            </>
          )}
        </p>
        <div className="mt-3 flex gap-1" aria-hidden>
          {RANK_LADDER.map((rung, i) => (
            <div
              key={rung.name}
              className={`h-1.5 flex-1 rounded-full ${
                i <= (standing ? standing.rank.index : 0) ? "bg-gold" : "bg-line"
              }`}
            />
          ))}
        </div>
        <p className="mt-3 text-center text-sm leading-6 text-muted">
          {standing && standing.rank.next
            ? `Next rank: ${standing.rank.next.name}, ${standing.rank.booksToNext} more ${
                standing.rank.booksToNext === 1 ? "book" : "books"
              } in ${GENRES[standing.genre].name}.`
            : standing
              ? "Top rank reached in this genre."
              : "Next rank: Bookworm at 5 finished books in one genre."}
        </p>

        <div className="mt-4">
          <div className="h-1 w-full overflow-hidden rounded-full bg-line">
            <div
              className="h-full rounded-full bg-forest"
              style={{ width: `${xpPct}%` }}
            />
          </div>
          <p className="mt-2 text-center text-sm text-muted">
            {xp === 0
              ? "0 XP so far. Finishing books earns more."
              : `${xp} XP · ${xpToNext} to Level ${level + 1}.`}
          </p>
        </div>
      </div>
    </div>
  );
}

function standingFor(
  player: PlayerState | null
): { genre: GenreId; rank: RankStanding } | null {
  if (!player) return null;
  let best: GenreId | null = null;
  let bestBooks = 0;
  for (const genre of Object.keys(GENRES) as GenreId[]) {
    const books = player.booksByGenre[genre] ?? 0;
    if (books > bestBooks) {
      best = genre;
      bestBooks = books;
    }
  }
  if (!best || bestBooks === 0) return null;
  return { genre: best, rank: rankFor(bestBooks) };
}

function Divider() {
  return (
    <div className="my-6 select-none text-center text-gold/60" aria-hidden>
      ✦
    </div>
  );
}

function CardLabel({ children }: { children: React.ReactNode }) {
  return (
    <p className="text-center text-xs font-semibold uppercase tracking-[0.25em] text-muted">
      {children}
    </p>
  );
}
