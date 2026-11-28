// Quest evaluation. Pure reads of the ledger plus an idempotent award
// store, so evaluation can run from anywhere (log confirm, home mount)
// without double-paying XP.

import {
  ACHIEVEMENTS,
  DAILY_POOL,
  WEEKLY_POOL,
  type AchievementDef,
  type QuestDef,
} from "@/data/quests";
import { GENRES, type GenreId } from "@/data/classes";
import { loadLog, loadStack } from "@/lib/library";
import { loadSessions } from "@/lib/reading";
import { ensurePlayer, savePlayer } from "@/lib/player";
import { levelFromXp } from "@/lib/xp";

const STORE_KEY = "bookquests.quests.v1";

interface QuestStore {
  day: string;
  dailyDone: string[];
  week: string;
  weeklyDone: string[];
  achievements: string[];
}

function loadStore(): QuestStore {
  try {
    const raw = window.localStorage.getItem(STORE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as QuestStore;
      return {
        day: parsed.day ?? "",
        dailyDone: parsed.dailyDone ?? [],
        week: parsed.week ?? "",
        weeklyDone: parsed.weeklyDone ?? [],
        achievements: parsed.achievements ?? [],
      };
    }
  } catch {
    // Fresh store below.
  }
  return { day: "", dailyDone: [], week: "", weeklyDone: [], achievements: [] };
}

function saveStore(store: QuestStore): void {
  try {
    window.localStorage.setItem(STORE_KEY, JSON.stringify(store));
  } catch {
    // Storage refused; quests still evaluate for the session.
  }
}

function dayKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function weekStartKey(date: Date): string {
  // Weeks start Monday.
  const monday = new Date(date);
  const shift = (date.getDay() + 6) % 7;
  monday.setDate(date.getDate() - shift);
  return dayKey(monday);
}

function pickDailies(dayKey: string): QuestDef[] {
  const num = parseInt(dayKey.replace(/-/g, ""), 10);
  const a = num % DAILY_POOL.length;
  const b = (a + 1) % DAILY_POOL.length;
  return [DAILY_POOL[a], DAILY_POOL[b]];
}

export interface QuestState {
  quest: QuestDef;
  progress: number;
  goal: number;
  done: boolean;
}

export interface QuestBoard {
  dailies: QuestState[];
  weekly: QuestState;
  streak: number;
  earnedAchievements: AchievementDef[];
}

export function getQuestBoard(now = new Date()): QuestBoard {
  const store = loadStore();
  const today = dayKey(now);
  const week = weekStartKey(now);
  const log = loadLog();
  const stack = loadStack();
  const sessions = loadSessions();
  const dayLog = log.filter((e) => e.date.slice(0, 10) === today);
  const weekLog = log.filter((e) => e.date.slice(0, 10) >= week);
  const todaySessions = sessions.filter((s) => s.date.slice(0, 10) === today);
  const finishedBefore = new Set(
    log
      .filter((e) => e.status === "finished" && e.date.slice(0, 10) < week)
      .map((e) => e.genre)
  );
  const player = ensurePlayer();

  function progressFor(metric: QuestDef["metric"]): number {
    switch (metric) {
      case "log-any":
        return dayLog.length + todaySessions.length;
      case "stack-add":
        return stack.filter((s) => s.addedAt.slice(0, 10) === today).length;
      case "finish-book":
        return dayLog.filter((e) => e.status === "finished").length;
      case "finish-two":
        return weekLog.filter((e) => e.status === "finished").length;
      case "new-shelf":
        return new Set(
          weekLog
            .filter((e) => e.status === "finished" && !finishedBefore.has(e.genre))
            .map((e) => e.genre)
        ).size;
    }
  }

  const toState = (quest: QuestDef, awarded: boolean): QuestState => {
    const progress = progressFor(quest.metric);
    return { quest, progress, goal: quest.goal, done: progress >= quest.goal || awarded };
  };

  const dailyDefs = pickDailies(today);
  const dailies = dailyDefs.map((q) =>
    toState(q, store.day === today && store.dailyDone.includes(q.id))
  );
  const weeklyDef = WEEKLY_POOL[parseInt(week.replace(/-/g, ""), 10) % WEEKLY_POOL.length];
  const weekly = toState(
    weeklyDef,
    store.week === week && store.weeklyDone.includes(weeklyDef.id)
  );

  // Streak: consecutive days with any reading activity, ending today or
  // yesterday (today alone doesn't break yesterday's streak).
  const activeDays = new Set([
    ...log.map((e) => e.date.slice(0, 10)),
    ...sessions.map((s) => s.date.slice(0, 10)),
  ]);
  let streak = 0;
  const cursor = new Date(now);
  if (!activeDays.has(dayKey(cursor))) cursor.setDate(cursor.getDate() - 1);
  while (activeDays.has(dayKey(cursor))) {
    streak++;
    cursor.setDate(cursor.getDate() - 1);
  }

  const earned = ACHIEVEMENTS.filter((a) => store.achievements.includes(a.id));

  return { dailies, weekly, streak, earnedAchievements: earned };
}

function checkAchievements(): { earned: string[] } {
  const log = loadLog();
  const finished = log.filter((e) => e.status === "finished");
  const player = ensurePlayer();
  const byGenre = new Map<GenreId, number>();
  const families = new Set<string>();
  for (const entry of finished) {
    byGenre.set(entry.genre, (byGenre.get(entry.genre) ?? 0) + 1);
    families.add(GENRES[entry.genre].family);
  }
  const earned: string[] = [];
  if (finished.length >= 1) earned.push("first-light");
  if (byGenre.size >= 5) earned.push("five-shelves");
  if (Math.max(0, ...byGenre.values()) >= 5) earned.push("shelf-devotee");
  if (families.size >= 5) earned.push("the-long-road");
  if (levelFromXp(player.xp) >= 5) earned.push("seasoned");
  return { earned };
}

// Structured payout events, so callers can toast, animate, or list them.
export interface QuestEvent {
  kind: "quest" | "achievement";
  title: string;
  detail: string;
}

// Evaluate once per trigger (log confirm, home mount). Pays out each quest
// and achievement exactly once, awards XP, and returns the payout events.
export function evaluateQuests(): QuestEvent[] {
  const lines: QuestEvent[] = [];
  const store = loadStore();
  const now = new Date();
  const today = dayKey(now);
  const week = weekStartKey(now);
  if (store.day !== today) {
    store.day = today;
    store.dailyDone = [];
  }
  if (store.week !== week) {
    store.week = week;
    store.weeklyDone = [];
  }

  const board = getQuestBoard();
  let xpGain = 0;
  for (const state of board.dailies) {
    if (state.done && !store.dailyDone.includes(state.quest.id)) {
      store.dailyDone.push(state.quest.id);
      xpGain += state.quest.xp;
      lines.push({
        kind: "quest",
        title: state.quest.title,
        detail: `+${state.quest.xp} XP`,
      });
    }
  }
  if (board.weekly.done && !store.weeklyDone.includes(board.weekly.quest.id)) {
    store.weeklyDone.push(board.weekly.quest.id);
    xpGain += board.weekly.quest.xp;
    lines.push({
      kind: "quest",
      title: board.weekly.quest.title,
      detail: `+${board.weekly.quest.xp} XP`,
    });
  }

  const { earned } = checkAchievements();
  for (const id of earned) {
    if (!store.achievements.includes(id)) {
      store.achievements.push(id);
      const def = ACHIEVEMENTS.find((a) => a.id === id);
      if (def)
        lines.push({ kind: "achievement", title: def.title, detail: def.copy });
    }
  }

  if (xpGain > 0) {
    const player = ensurePlayer();
    player.xp += xpGain;
    savePlayer(player);
  }
  saveStore(store);
  return lines;
}
