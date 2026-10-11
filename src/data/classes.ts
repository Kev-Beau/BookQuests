// Class definitions. One data file, per docs/01-classes.md.
// Names and copy live here and nowhere else.

export type FamilyId =
  | "dreamer"
  | "sleuth"
  | "heartweaver"
  | "sage"
  | "cultivator"
  | "wayfarer";

export type GenreId =
  | "fantasy"
  | "scifi"
  | "folklore"
  | "mystery"
  | "thriller"
  | "horror"
  | "romance"
  | "contemporary"
  | "literary"
  | "history"
  | "science"
  | "memoir"
  | "self-improvement"
  | "money"
  | "health";

export interface GenreDef {
  id: GenreId;
  name: string;
  family: FamilyId;
}

export const GENRES: Record<GenreId, GenreDef> = {
  fantasy: { id: "fantasy", name: "Fantasy", family: "dreamer" },
  scifi: { id: "scifi", name: "Sci-fi", family: "dreamer" },
  folklore: { id: "folklore", name: "Myth & folklore", family: "dreamer" },
  mystery: { id: "mystery", name: "Mystery", family: "sleuth" },
  thriller: { id: "thriller", name: "Thriller", family: "sleuth" },
  horror: { id: "horror", name: "Horror", family: "sleuth" },
  romance: { id: "romance", name: "Romance", family: "heartweaver" },
  contemporary: { id: "contemporary", name: "Contemporary", family: "heartweaver" },
  literary: { id: "literary", name: "Literary", family: "heartweaver" },
  history: { id: "history", name: "History", family: "sage" },
  science: { id: "science", name: "Science", family: "sage" },
  memoir: { id: "memoir", name: "Biography & memoir", family: "sage" },
  "self-improvement": {
    id: "self-improvement",
    name: "Self-improvement",
    family: "cultivator",
  },
  money: { id: "money", name: "Money", family: "cultivator" },
  health: { id: "health", name: "Health & habits", family: "cultivator" },
};

export interface ClassDef {
  id: FamilyId;
  name: string;
  readsFor: string;
  description: string;
  cardCopy: string;
  leans: GenreId[];
}

export const CLASSES: Record<FamilyId, ClassDef> = {
  dreamer: {
    id: "dreamer",
    name: "Dreamer",
    readsFor: "other worlds",
    description: "A reader who explores fantasy and science fiction.",
    cardCopy:
      "You crave worlds with their own weather, their own laws, and their own maps. You see the door, and you open it.",
    leans: ["fantasy", "scifi", "folklore"],
  },
  sleuth: {
    id: "sleuth",
    name: "Sleuth",
    readsFor: "the grip",
    description: "A reader who chases mystery, thriller, and horror.",
    cardCopy:
      "You need to know who did it, who's coming, and what's waiting at the end of the hall.",
    leans: ["mystery", "thriller", "horror"],
  },
  heartweaver: {
    id: "heartweaver",
    name: "Heartweaver",
    readsFor: "people",
    description:
      "A reader who follows romance, contemporary, and literary stories.",
    cardCopy:
      "You read for people. What they want, what it costs to get it, and who they'll turn into if they get what they want.",
    leans: ["romance", "contemporary", "literary"],
  },
  sage: {
    id: "sage",
    name: "Sage",
    readsFor: "understanding",
    description: "A reader who learns from history, science, and memoir.",
    cardCopy:
      "The world we live in is deeper and more interesting than any fictional universe could ever be. How we got here is the real story, and you want to read it all.",
    leans: ["history", "science", "memoir"],
  },
  cultivator: {
    id: "cultivator",
    name: "Cultivator",
    readsFor: "change",
    description:
      "A reader who works on themselves through self-improvement, money, and health books.",
    cardCopy:
      "You read to become the best version of yourself. Money, habits, health, and work. You are the only one living this story, so how do you make it the best book on the shelf?",
    leans: ["self-improvement", "money", "health"],
  },
  wayfarer: {
    id: "wayfarer",
    name: "Wayfarer",
    readsFor: "variety",
    description: "A reader who wanders every shelf and every subject.",
    cardCopy:
      "You read wide. A mystery this week, a history the next. No single shelf holds you, and none has to. The library is one room from where you stand.",
    leans: [],
  },
};

export const FAMILY_ORDER: FamilyId[] = [
  "dreamer",
  "sleuth",
  "heartweaver",
  "sage",
  "cultivator",
  "wayfarer",
];

// Shared rank ladder (v1), per docs/01-classes.md.
// Ranks are earned per genre from logged, finished books. Thresholds are provisional.
export const RANK_LADDER = [
  { name: "Initiate", books: 1 },
  { name: "Adept", books: 5 },
  { name: "Keeper", books: 12 },
  { name: "Curator", books: 25 },
  { name: "Master", books: 50 },
  { name: "Librarian", books: 100 },
] as const;

// Gentle pastel wash per class, applied to the card background. Gold
// accents, badges, and text stay the same across the set so the cards
// still read as one family. Color is garnish; the name and lean line
// carry the meaning.
export const FAMILY_TINTS: Record<FamilyId, string> = {
  dreamer: "#e1dcf3",
  sleuth: "#d8e1e7",
  heartweaver: "#f6dee2",
  sage: "#e0e8d5",
  cultivator: "#f5e6c8",
  wayfarer: "#efe6d3",
};

export function genresOf(family: FamilyId): GenreId[] {
  return Object.values(GENRES)
    .filter((g) => g.family === family)
    .map((g) => g.id);
}
