// Quest and achievement definitions. One data file; copy follows the voice
// guide. Metrics are computed from the ledger (log entries and the stack).

export type QuestMetric =
  | "log-any"
  | "stack-add"
  | "finish-book"
  | "finish-two"
  | "new-shelf";

export interface QuestDef {
  id: string;
  title: string;
  copy: string;
  xp: number;
  metric: QuestMetric;
  goal: number;
}

export const DAILY_POOL: QuestDef[] = [
  {
    id: "daily-log",
    title: "Turn a page",
    copy: "Log any reading activity today, a finish or a set-down.",
    xp: 25,
    metric: "log-any",
    goal: 1,
  },
  {
    id: "daily-stack",
    title: "Add to your stack",
    copy: "Add one book to your stack today.",
    xp: 25,
    metric: "stack-add",
    goal: 1,
  },
  {
    id: "daily-finish",
    title: "Finish a book",
    copy: "Finish a book today.",
    xp: 40,
    metric: "finish-book",
    goal: 1,
  },
];

export const WEEKLY_POOL: QuestDef[] = [
  {
    id: "weekly-two",
    title: "Finish two books",
    copy: "Finish two books this week.",
    xp: 75,
    metric: "finish-two",
    goal: 2,
  },
  {
    id: "weekly-new-shelf",
    title: "An unvisited shelf",
    copy: "Finish a book from a shelf you had never finished on before this week.",
    xp: 75,
    metric: "new-shelf",
    goal: 1,
  },
];

export interface AchievementDef {
  id: string;
  title: string;
  copy: string;
}

export const ACHIEVEMENTS: AchievementDef[] = [
  {
    id: "first-light",
    title: "First Book",
    copy: "Log your first finished book.",
  },
  {
    id: "five-shelves",
    title: "Five Shelves",
    copy: "Finish books on five different shelves.",
  },
  {
    id: "shelf-devotee",
    title: "Shelf Devotee",
    copy: "Finish five books from a single shelf.",
  },
  {
    id: "the-long-road",
    title: "Well Rounded",
    copy: "Finish a book in all five families.",
  },
  {
    id: "seasoned",
    title: "Seasoned",
    copy: "Reach level 5.",
  },
];
