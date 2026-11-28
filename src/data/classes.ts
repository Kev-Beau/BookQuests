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
  | "historical"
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
  historical: { id: "historical", name: "Historical fiction", family: "heartweaver" },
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
  shortName: string;
  readsFor: string;
  cardCopy: string;
  leans: GenreId[];
}

export const CLASSES: Record<FamilyId, ClassDef> = {
  dreamer: {
    id: "dreamer",
    name: "Fantasy & Sci-Fi",
    shortName: "Fantasy",
    readsFor: "fantasy, sci-fi, and folklore",
    cardCopy:
      "You read fantasy and science fiction: invented worlds, magic systems, far futures, and retold myths.",
    leans: ["fantasy", "scifi", "folklore"],
  },
  sleuth: {
    id: "sleuth",
    name: "Mystery & Thriller",
    shortName: "Mystery",
    readsFor: "mystery, thriller, and horror",
    cardCopy:
      "You read mystery, thriller, and horror: whodunits, page-turners, and books that keep you up at night.",
    leans: ["mystery", "thriller", "horror"],
  },
  heartweaver: {
    id: "heartweaver",
    name: "Romance & Literary",
    shortName: "Romance",
    readsFor: "romance, contemporary, literary, and historical fiction",
    cardCopy:
      "You read for people: romance, contemporary stories, literary fiction, and historical drama.",
    leans: ["romance", "contemporary", "literary", "historical"],
  },
  sage: {
    id: "sage",
    name: "Nonfiction",
    shortName: "Nonfiction",
    readsFor: "history, science, and biography",
    cardCopy:
      "You read nonfiction: history, science, and biography. The real world is the most interesting story there is.",
    leans: ["history", "science", "memoir"],
  },
  cultivator: {
    id: "cultivator",
    name: "Self-Help",
    shortName: "Self-Help",
    readsFor: "self-improvement, money, and health",
    cardCopy:
      "You read to improve your life: self-improvement, money, health, and habits.",
    leans: ["self-improvement", "money", "health"],
  },
  wayfarer: {
    id: "wayfarer",
    name: "Wayfarer",
    shortName: "Wayfarer",
    readsFor: "a bit of everything",
    cardCopy:
      "You read widely across every genre. One week a mystery, the next a history — no single genre holds you.",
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
  { name: "Reader", books: 1 },
  { name: "Bookworm", books: 5 },
  { name: "Avid Reader", books: 12 },
  { name: "Devoted Reader", books: 25 },
  { name: "Power Reader", books: 50 },
  { name: "Super Reader", books: 100 },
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
