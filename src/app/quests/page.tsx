"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import TabBar from "@/components/nav/TabBar";
import QuestCard from "@/components/home/QuestCard";
import { ACHIEVEMENTS } from "@/data/quests";
import {
  evaluateQuests,
  getQuestBoard,
  type QuestBoard,
} from "@/lib/quests";

export default function QuestsPage() {
  const [board, setBoard] = useState<QuestBoard | null>(null);

  useEffect(() => {
    // Viewing the board pays out anything pending, same as the lobby.
    evaluateQuests();
    setBoard(getQuestBoard());
  }, []);

  if (!board) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <p className="text-lg text-muted">Loading quests.</p>
      </div>
    );
  }

  const states = [...board.dailies, board.weekly];
  const open = states.filter((s) => !s.done);
  const done = states.filter((s) => s.done);
  const doneCount = done.length;

  return (
    <main className="mx-auto w-full max-w-md px-4 pb-28 pt-10">
      <p className="text-center font-display text-sm font-semibold uppercase tracking-[0.3em] text-gold">
        Your progress
      </p>
      <h1 className="mt-2 text-center font-display text-3xl font-semibold text-ink">
        Quests
      </h1>

      <div className="mt-6 flex items-center gap-3">
        <span
          aria-hidden
          className="h-1.5 flex-1 overflow-hidden rounded-full bg-line"
        >
          <span
            className="block h-full rounded-full bg-gold"
            style={{ width: `${(doneCount / states.length) * 100}%` }}
          />
        </span>
        <span className="shrink-0 text-xs text-muted">
          {doneCount}/{states.length}
        </span>
      </div>

      <h2 className="mt-8 font-display text-2xl font-semibold text-ink">
        In progress
      </h2>
      <div className="mt-3 space-y-2.5">
        {open.length > 0 ? (
          open.map((state) => (
            <QuestCard
              key={state.quest.id}
              state={state}
              periodLabel={state === board.weekly ? "Weekly" : "Daily"}
            />
          ))
        ) : (
          <p className="text-sm leading-6 text-muted">
            All clear. New quests arrive tomorrow.
          </p>
        )}
      </div>

      <h2 className="mt-8 font-display text-2xl font-semibold text-ink">
        Complete
      </h2>
      <div className="mt-3 space-y-2.5">
        {done.length > 0 ? (
          done.map((state) => (
            <QuestCard
              key={state.quest.id}
              state={state}
              periodLabel={state === board.weekly ? "Weekly" : "Daily"}
            />
          ))
        ) : (
          <p className="text-sm leading-6 text-muted">
            Nothing yet today. Log reading to move a quest along.
          </p>
        )}
      </div>

      <h2 className="mt-8 font-display text-2xl font-semibold text-ink">
        Achievements
      </h2>
      <div className="mt-3 flex flex-wrap gap-2">
        {ACHIEVEMENTS.map((a) => {
          const earned = board.earnedAchievements.some((e) => e.id === a.id);
          return (
            <span
              key={a.id}
              title={a.copy}
              className={`rounded-full border px-3 py-1.5 text-xs font-semibold ${
                earned
                  ? "border-gold/40 bg-surface text-ink"
                  : "border-line bg-surface text-muted opacity-60"
              }`}
            >
              {earned ? `✓ ${a.title}` : a.title}
            </span>
          );
        })}
      </div>

      <div className="mt-10 flex flex-col items-center gap-3">
        <Link href="/" className="text-muted underline-offset-4 hover:underline">
          Back to home
        </Link>
      </div>
      <TabBar />
    </main>
  );
}
