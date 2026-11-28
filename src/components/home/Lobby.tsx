"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import TabBar from "@/components/nav/TabBar";
import { CLASSES } from "@/data/classes";
import {
  evaluateQuests,
  getQuestBoard,
  type QuestBoard,
} from "@/lib/quests";
import { ensurePlayer, savePlayer, type PlayerState } from "@/lib/player";
import { levelFromXp, xpForLevel } from "@/lib/xp";
import { loadBooks, loadLog } from "@/lib/library";
import { cloudConfigured, supabase } from "@/lib/supabase";
import { getCurrentUser, getLastSync, syncNow } from "@/lib/cloud";
import Onboarding, { hasSeenOnboarding } from "@/components/home/Onboarding";
import QuestCard from "@/components/home/QuestCard";
import QuestToasts, { type ToastEvent } from "@/components/home/QuestToasts";
import PollCard from "@/components/home/PollCard";
import { SEED_POLLS } from "@/data/polls";
import { loadVotes, saveVote, type VoteStore } from "@/lib/polls";
import {
  addSession,
  loadProgressMode,
  loadReading,
  saveProgressMode,
  updateProgress,
  type ProgressMode,
  type ReadingEntry,
} from "@/lib/reading";

export default function Lobby() {
  const [player, setPlayer] = useState<PlayerState | null>(null);
  const [board, setBoard] = useState<QuestBoard | null>(null);
  const [recent, setRecent] = useState<
    Array<{ id: string; title: string; coverUrl: string | null }>
  >([]);
  const [reading, setReading] = useState<ReadingEntry[]>([]);
  const [pageInputs, setPageInputs] = useState<Record<string, string>>({});
  const [progressMode, setProgressMode] = useState<ProgressMode>("pages");
  const [authEmail, setAuthEmail] = useState<string | null | undefined>(
    undefined
  );
  const [lastSync, setLastSync] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [showTour, setShowTour] = useState(false);
  const [questsOpen, setQuestsOpen] = useState(false);
  const [pollsOpen, setPollsOpen] = useState(false);
  const [votes, setVotes] = useState<VoteStore>({});
  const [questEvents, setQuestEvents] = useState<ToastEvent[]>([]);
  const questsHeaderRef = useRef<HTMLButtonElement | null>(null);
  const pollsHeaderRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    // Catch up on pending payouts quietly; celebrations belong to the
    // action that earned them (logging pages, finishing a book), not to
    // landing on the page.
    evaluateQuests();
    setVotes(loadVotes());
    setPlayer(ensurePlayer());
    setBoard(getQuestBoard());
    setReading(loadReading());
    setProgressMode(loadProgressMode());
    const books = loadBooks();
    setRecent(
      loadLog()
        .filter((e) => e.status === "finished")
        .slice(0, 5)
        .map((e) => ({
          id: e.id,
          title: e.title,
          coverUrl: books[e.bookId]?.coverUrl ?? null,
        }))
    );
    if (cloudConfigured) {
      getCurrentUser().then((user) => {
        setAuthEmail(user?.email ?? null);
        setLastSync(getLastSync());
        if (user && !hasSeenOnboarding()) setShowTour(true);
      });
    }
  }, []);

  async function handleSyncNow() {
    setSyncing(true);
    await syncNow();
    setLastSync(getLastSync());
    setSyncing(false);
  }

  async function handleSignOut() {
    if (supabase) await supabase.auth.signOut();
    window.location.href = "/";
  }

  function vote(pollId: string, choice: 0 | 1) {
    const updated = { ...votes, [pollId]: choice };
    setVotes(updated);
    saveVote(pollId, choice);
  }

  // Collapsing shrinks the page by the panel's height, which can push the
  // reader past the new bottom and fling them to the top. Anchor the
  // section header where it was instead.
  function collapseAnchored(
    ref: React.RefObject<HTMLButtonElement | null>,
    setOpen: (open: boolean) => void
  ) {
    const el = ref.current;
    if (!el) {
      setOpen(false);
      return;
    }
    const beforeTop = el.getBoundingClientRect().top;
    setOpen(false);
    requestAnimationFrame(() => {
      const afterTop = el.getBoundingClientRect().top;
      if (afterTop > beforeTop) {
        window.scrollBy(0, afterTop - Math.max(beforeTop, 8));
      }
    });
  }

  function toggleQuests() {
    if (questsOpen) collapseAnchored(questsHeaderRef, setQuestsOpen);
    else setQuestsOpen(true);
  }

  function togglePolls() {
    if (pollsOpen) collapseAnchored(pollsHeaderRef, setPollsOpen);
    else setPollsOpen(true);
  }

  function logPages(entry: ReadingEntry) {
    const raw = pageInputs[entry.id];
    const n = parseInt(raw ?? "", 10);
    if (isNaN(n) || n < 0) return;
    const before = getQuestBoard();
    const safePages = Math.max(1, entry.pages);
    // The input marks the position you are on now, not a delta, so a
    // mistyped entry can be corrected by simply logging the truth.
    const target =
      progressMode === "percent"
        ? Math.round((Math.min(100, n) / 100) * safePages)
        : n;
    const after = Math.max(0, Math.min(safePages, target));
    const gained = Math.max(0, after - entry.currentPage);
    updateProgress(entry.id, after);
    if (gained > 0) {
      addSession({
        bookId: entry.id,
        pages: gained,
        date: new Date().toISOString(),
      });
      const player = ensurePlayer();
      player.xp += Math.max(1, Math.floor(gained / 10));
      savePlayer(player);
    }
    setReading(loadReading());
    setPageInputs((prev) => ({ ...prev, [entry.id]: "" }));
    // Pages may have moved a quest: completions pay out here so the
    // celebration fires the moment the pages are logged, and unfinished
    // quests that gained ground get a quiet progress ping.
    const completions = evaluateQuests();
    const nextBoard = getQuestBoard();
    setBoard(nextBoard);
    const beforeStates = [...before.dailies, before.weekly];
    const progress: ToastEvent[] = [];
    for (const s of [...nextBoard.dailies, nextBoard.weekly]) {
      const was = beforeStates.find((b) => b.quest.id === s.quest.id);
      if (was && !s.done && s.progress > was.progress) {
        progress.push({
          kind: "progress",
          title: s.quest.title,
          detail: `${Math.min(s.progress, s.goal)} of ${s.goal}`,
        });
      }
    }
    if (completions.length > 0 || progress.length > 0) {
      setQuestEvents([...completions, ...progress]);
    }
  }

  if (!player || !board) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <p className="text-lg text-muted">Loading.</p>
      </div>
    );
  }

  const cls = CLASSES[player.classId];
  const level = levelFromXp(player.xp);
  const levelStart = xpForLevel(level);
  const nextStart = xpForLevel(level + 1);
  const xpPct = Math.round(((player.xp - levelStart) / (nextStart - levelStart)) * 100);
  const questStates = [...board.dailies, board.weekly];
  const questsDone = questStates.filter((s) => s.done).length;

  return (
    <main className="mx-auto w-full max-w-md px-4 pb-28 pt-10">
      <div className="flex items-center justify-between">
        <div>
          <p className="font-display text-sm font-semibold uppercase tracking-[0.3em] text-gold">
            The library
          </p>
          <h1 className="mt-1 font-display text-3xl font-semibold text-ink">
            {cls.name}, Level {level}
          </h1>
        </div>
        <Link
          href="/profile"
          className="rounded-full border border-line bg-surface px-3 py-1.5 text-xs text-muted hover:border-gold"
        >
          Your profile
        </Link>
      </div>

      <div className="mt-4">
        <div className="h-1 w-full overflow-hidden rounded-full bg-line">
          <div className="h-full rounded-full bg-gold" style={{ width: `${xpPct}%` }} />
        </div>
        <p className="mt-1.5 text-xs text-muted">
          {player.xp} XP · {nextStart - player.xp} to Level {level + 1}
          {board.streak > 0 && ` · ${board.streak}-day streak`}
        </p>
      </div>

      {reading.length > 0 && (
        <section className="mt-8">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-2xl font-semibold text-ink">
              Currently reading
            </h2>
            <div className="flex rounded-full border border-line bg-surface p-0.5">
              {(["pages", "percent"] as ProgressMode[]).map((mode) => (
                <button
                  key={mode}
                  onClick={() => {
                    setProgressMode(mode);
                    saveProgressMode(mode);
                  }}
                  className={`rounded-full px-2.5 py-0.5 text-[11px] ${
                    progressMode === mode
                      ? "bg-forest font-semibold text-surface"
                      : "text-muted"
                  }`}
                >
                  {mode === "pages" ? "pages" : "%"}
                </button>
              ))}
            </div>
          </div>
          <div className="mt-3 space-y-3">
            {reading.map((entry) => {
              const safePages = Math.max(1, entry.pages);
              const pct = Math.round((entry.currentPage / safePages) * 100);
              const done = entry.pages > 0 && entry.currentPage >= entry.pages;
              return (
                <div
                  key={entry.id}
                  className="rounded-xl border border-line bg-surface p-3"
                >
                  <div className="flex items-center gap-3">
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
                        <p className="truncate text-xs text-muted">
                          {entry.author}
                        </p>
                      )}
                      <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-line">
                        <div
                          className="h-full rounded-full bg-gold"
                          style={{ width: `${Math.min(100, pct)}%` }}
                        />
                      </div>
                      <p className="mt-1 text-xs text-muted">
                        {progressMode === "pages"
                          ? `page ${entry.currentPage} of ${entry.pages}`
                          : `${pct}% complete`}
                      </p>
                    </div>
                  </div>
                  <div className="mt-3 flex items-center gap-2">
                    {done ? (
                      <Link
                        href={`/log?finish=${entry.id}`}
                        className="rounded-full border border-gold px-3 py-1.5 text-xs font-semibold text-gold"
                      >
                        Finish it
                      </Link>
                    ) : (
                      <>
                        <input
                          type="number"
                          min={1}
                          value={pageInputs[entry.id] ?? ""}
                          onChange={(e) =>
                            setPageInputs((prev) => ({
                              ...prev,
                              [entry.id]: e.target.value,
                            }))
                          }
                          onKeyDown={(e) => {
                            if (e.key === "Enter") logPages(entry);
                          }}
                          placeholder={
                            progressMode === "pages"
                              ? "page you're on"
                              : "% you're on"
                          }
                          className="w-28 rounded-lg border border-line bg-background px-3 py-1.5 text-sm text-ink outline-none focus:border-gold"
                        />
                        <button
                          onClick={() => logPages(entry)}
                          className="rounded-full border border-line px-3 py-1.5 text-xs text-ink hover:border-gold"
                        >
                          {progressMode === "pages" ? "Log pages" : "Log"}
                        </button>
                      </>
                    )}
                    {!done && (
                      <Link
                        href={`/log?finish=${entry.id}`}
                        className="ml-auto text-xs text-muted underline-offset-4 hover:underline"
                      >
                        Finish
                      </Link>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {cloudConfigured && authEmail === null && (
        <section className="mt-8 rounded-2xl border border-gold/30 bg-surface p-4">
          <h2 className="font-display text-2xl font-semibold text-ink">
            Save your progress
          </h2>
          <p className="mt-1 text-sm leading-6 text-muted">
            Your data lives on this device right now. An account keeps it on
            every device, unlocks personalized picks, and turns on quests.
          </p>
          <Link href="/auth" className="btn-primary mt-3 inline-block">
            Create an account
          </Link>
        </section>
      )}

      <section className="mt-8">
        <button
          ref={pollsHeaderRef}
          onClick={togglePolls}
          aria-expanded={pollsOpen}
          className="flex w-full items-center gap-3 text-left"
        >
          <span className="font-display text-2xl font-semibold text-ink">
            Book polls
          </span>
          <span className="shrink-0 text-xs text-muted">
            {SEED_POLLS.length} active
          </span>
          <svg
            viewBox="0 0 20 20"
            fill="currentColor"
            aria-hidden
            className={`ml-auto h-4 w-4 shrink-0 text-muted transition-transform ${
              pollsOpen ? "rotate-180" : ""
            }`}
          >
            <path
              fillRule="evenodd"
              d="M5.23 7.21a.75.75 0 0 1 1.06.02L10 11.168l3.71-3.938a.75.75 0 1 1 1.08 1.04l-4.25 4.5a.75.75 0 0 1-1.08 0l-4.25-4.5a.75.75 0 0 1 .02-1.06Z"
              clipRule="evenodd"
            />
          </svg>
        </button>
        {pollsOpen && (
          <div className="mt-3 space-y-4">
            {SEED_POLLS.slice(0, 2).map((poll) => (
              <PollCard key={poll.id} poll={poll} votes={votes} onVote={vote} />
            ))}
            <Link
              href="/polls"
              className="inline-block text-sm text-gold underline-offset-4 hover:underline"
            >
              See more polls
            </Link>
          </div>
        )}
      </section>

      {(!cloudConfigured || authEmail !== null) && (
        <section className="mt-8">
          <button
            ref={questsHeaderRef}
            onClick={toggleQuests}
            aria-expanded={questsOpen}
            className="flex w-full items-center gap-3 text-left"
          >
            <span className="font-display text-2xl font-semibold text-ink">
              Quests
            </span>
            <span
              aria-hidden
              className="h-1.5 flex-1 overflow-hidden rounded-full bg-line"
            >
              <span
                className="block h-full rounded-full bg-gold"
                style={{
                  width: `${(questsDone / questStates.length) * 100}%`,
                }}
              />
            </span>
            <span className="shrink-0 text-xs text-muted">
              {questsDone}/{questStates.length}
            </span>
            <svg
              viewBox="0 0 20 20"
              fill="currentColor"
              aria-hidden
              className={`h-4 w-4 shrink-0 text-muted transition-transform ${
                questsOpen ? "rotate-180" : ""
              }`}
            >
              <path
                fillRule="evenodd"
                d="M5.23 7.21a.75.75 0 0 1 1.06.02L10 11.168l3.71-3.938a.75.75 0 1 1 1.08 1.04l-4.25 4.5a.75.75 0 0 1-1.08 0l-4.25-4.5a.75.75 0 0 1 .02-1.06Z"
                clipRule="evenodd"
              />
            </svg>
          </button>
          {questsOpen && (
            <div className="mt-3 space-y-2.5">
              {questStates
                .sort((a, b) => Number(a.done) - Number(b.done))
                .map((state) => (
                  <QuestCard
                    key={state.quest.id}
                    state={state}
                    periodLabel={state === board.weekly ? "Weekly" : "Daily"}
                  />
                ))}
              <Link
                href="/quests"
                className="block pt-1 text-sm text-gold underline-offset-4 hover:underline"
              >
                See all quests
              </Link>
            </div>
          )}
        </section>
      )}

      {(!cloudConfigured || authEmail !== null) &&
        board.earnedAchievements.length > 0 && (
        <section className="mt-8">
          <h2 className="font-display text-2xl font-semibold text-ink">
            Achievements
          </h2>
          <div className="mt-3 flex flex-wrap gap-2">
            {board.earnedAchievements.map((a) => (
              <span
                key={a.id}
                title={a.copy}
                className="rounded-full border border-gold/40 bg-surface px-3 py-1.5 text-xs font-semibold text-ink"
              >
                {a.title}
              </span>
            ))}
          </div>
        </section>
        )}

      {recent.length > 0 && (
        <section className="mt-8">
          <div className="flex items-baseline justify-between">
            <h2 className="font-display text-2xl font-semibold text-ink">
              Recently finished
            </h2>
            <Link
              href="/library"
              className="text-xs text-muted underline-offset-4 hover:underline"
            >
              Library
            </Link>
          </div>
          <div className="mt-3 flex gap-3 overflow-x-auto pb-2">
            {recent.map((r) => (
              <div key={r.id} className="w-16 shrink-0">
                {r.coverUrl ? (
                  <Image
                    src={r.coverUrl}
                    alt=""
                    width={64}
                    height={96}
                    className="aspect-[2/3] w-16 rounded object-cover"
                  />
                ) : (
                  <div className="aspect-[2/3] w-16 rounded bg-line" />
                )}
                <p className="mt-1 truncate text-[10px] text-muted">{r.title}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="mt-8 rounded-2xl border border-line bg-surface p-4">
        <p className="text-sm leading-6 text-muted">
          {board.streak > 0
            ? `You're on a ${board.streak}-day streak. Log again today to keep it going.`
            : "Log a book today to start a streak."}
        </p>
        <div className="mt-3 flex items-center gap-4">
          <Link href="/log" className="btn-primary">
            Log a book
          </Link>
          <Link
            href="/library"
            className="text-sm text-muted underline-offset-4 hover:underline"
          >
            The stack
          </Link>
        </div>
      </section>

      {showTour && <Onboarding onDone={() => setShowTour(false)} />}
      <QuestToasts
        events={questEvents}
        onDismiss={() => setQuestEvents([])}
      />
      <TabBar />
    </main>
  );
}
