"use client";

import { useEffect, useState } from "react";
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
  const [authEmail, setAuthEmail] = useState<string | null>(null);
  const [lastSync, setLastSync] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);

  useEffect(() => {
    evaluateQuests();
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

  function logPages(entry: ReadingEntry) {
    const raw = pageInputs[entry.id];
    const n = parseInt(raw ?? "", 10);
    if (isNaN(n) || n < 0) return;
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
      setBoard(getQuestBoard());
    }
    setReading(loadReading());
    setPageInputs((prev) => ({ ...prev, [entry.id]: "" }));
  }

  if (!player || !board) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <p className="text-lg text-muted">Opening the library.</p>
      </div>
    );
  }

  const cls = CLASSES[player.classId];
  const level = levelFromXp(player.xp);
  const levelStart = xpForLevel(level);
  const nextStart = xpForLevel(level + 1);
  const xpPct = Math.round(((player.xp - levelStart) / (nextStart - levelStart)) * 100);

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
          Your sheet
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
            <h2 className="font-display text-xl font-semibold text-ink">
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

      {cloudConfigured && (
        <section className="mt-8 rounded-2xl border border-line bg-surface p-4">
          <h2 className="font-display text-xl font-semibold text-ink">
            Account
          </h2>
          {authEmail ? (
            <div className="mt-2">
              <p className="text-sm text-muted">Signed in as {authEmail}</p>
              {lastSync && (
                <p className="mt-1 text-xs text-muted">
                  Last synced{" "}
                  {new Date(lastSync).toLocaleString("en-US", {
                    month: "short",
                    day: "numeric",
                    hour: "numeric",
                    minute: "2-digit",
                  })}
                </p>
              )}
              <div className="mt-3 flex items-center gap-3">
                <button
                  onClick={handleSyncNow}
                  disabled={syncing}
                  className="rounded-full border border-line px-3 py-1.5 text-xs text-ink hover:border-gold disabled:opacity-50"
                >
                  {syncing ? "Syncing..." : "Sync now"}
                </button>
                <button
                  onClick={handleSignOut}
                  className="text-xs text-muted underline-offset-4 hover:underline"
                >
                  Sign out
                </button>
              </div>
            </div>
          ) : (
            <div className="mt-2">
              <p className="text-sm leading-6 text-muted">
                Your shelves live on this device. An account keeps them on
                every device you sign in from.
              </p>
              <Link href="/auth" className="btn-primary mt-3 inline-block">
                Sign in
              </Link>
            </div>
          )}
        </section>
      )}

      <section className="mt-8 rounded-2xl border border-gold/30 bg-surface p-4">
        <h2 className="font-display text-xl font-semibold text-ink">
          Looking for something?
        </h2>
        <p className="mt-1 text-sm leading-6 text-muted">
          Tell the front desk what you're in the mood for, and it picks a
          book for your stack.
        </p>
        <Link href="/ask" className="btn-primary mt-3 inline-block">
          Ask the front desk
        </Link>
      </section>

      <section className="mt-8">
        <h2 className="font-display text-xl font-semibold text-ink">Quests</h2>
        <div className="mt-3 space-y-2.5">
          {[...board.dailies, board.weekly]
            .sort((a, b) => Number(a.done) - Number(b.done))
            .map((state) => (
              <div
                key={state.quest.id}
                className={`relative rounded-xl border p-4 transition-colors ${
                  state.done
                    ? "border-gold/50 bg-surface opacity-60"
                    : "border-line bg-surface"
                }`}
              >
                {state.done && (
                  <span
                    aria-label="Quest complete"
                    className="absolute -right-2 -top-2 flex h-6 w-6 items-center justify-center rounded-full bg-gold text-sm font-bold text-surface"
                  >
                    ✓
                  </span>
                )}
                <div className="flex items-baseline justify-between gap-3 pr-4">
                  <p
                    className={`font-semibold ${
                      state.done ? "text-muted" : "text-ink"
                    }`}
                  >
                    {state.quest.title}
                  </p>
                  <span className="shrink-0 text-xs uppercase tracking-wide text-muted">
                    {state === board.weekly ? "Weekly" : "Daily"}
                  </span>
                </div>
                <p className="mt-1 text-sm leading-6 text-muted">
                  {state.quest.copy}
                </p>
                <p className="mt-2 text-sm">
                  {state.done ? (
                    <span className="font-semibold text-gold">
                      ✓ Complete · +{state.quest.xp} XP earned
                    </span>
                  ) : (
                    <span className="text-muted">
                      {Math.min(state.progress, state.goal)} of {state.goal} ·{" "}
                      {state.quest.xp} XP
                    </span>
                  )}
                </p>
              </div>
            ))}
        </div>
      </section>

      {board.earnedAchievements.length > 0 && (
        <section className="mt-8">
          <h2 className="font-display text-xl font-semibold text-ink">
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
            <h2 className="font-display text-xl font-semibold text-ink">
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

      <TabBar />
    </main>
  );
}
