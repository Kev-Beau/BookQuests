// Auto-tagging stub, per docs/04. Score-based matching:
//   - Catalog category hits weigh 3 (reliable when present, often absent).
//   - Title and description keyword hits weigh 1.
// All rules score and the highest total wins, with roster order breaking
// ties. This is the "auto-mapped, marked as such" tier; curated books get
// hand tags later, and reader corrections train the map.

import type { GenreId } from "@/data/classes";

const CATEGORY_RULES: Array<{ genre: GenreId; keywords: string[] }> = [
  {
    genre: "scifi",
    keywords: ["science fiction", "space opera", "cyberpunk", "dystopian", "sci-fi", "scifi"],
  },
  { genre: "fantasy", keywords: ["fantasy", "dragons", "magic"] },
  {
    genre: "folklore",
    keywords: ["folklore", "mytholog", "fairy tale", "legends"],
  },
  { genre: "mystery", keywords: ["mystery", "detective", "noir"] },
  {
    genre: "thriller",
    keywords: ["thriller", "suspense", "espionage", "spy stories", "crime"],
  },
  { genre: "horror", keywords: ["horror", "ghost", "occult", "vampire"] },
  { genre: "romance", keywords: ["romance", "love stories", "romantic"] },
  {
    genre: "memoir",
    keywords: ["biography", "autobiography", "memoir"],
  },
  {
    genre: "money",
    keywords: ["finance", "investing", "money", "business", "economics"],
  },
  {
    genre: "self-improvement",
    keywords: ["self-help", "self improvement", "personal growth", "motivational", "habit"],
  },
  {
    genre: "health",
    keywords: ["health", "fitness", "wellness", "diet", "exercise"],
  },
  {
    genre: "science",
    keywords: ["science", "physics", "biology", "astronomy", "nature"],
  },
  // Historical fiction descriptions hit history TEXT words like
  // "century" and "roman", so the category entry sits before history's:
  // roster order breaks ties and historical must win them.
  { genre: "historical", keywords: ["historical", "historical fiction"] },
  {
    genre: "history",
    keywords: ["history", "ancient", "medieval", "military"],
  },
  { genre: "literary", keywords: ["literary", "classics", "poetry", "short stories"] },
  {
    genre: "contemporary",
    keywords: ["contemporary", "coming of age", "family life", "domestic"],
  },
];

// Distinctive words that survive jacket copy. Deliberately excludes mood
// adjectives ("creepy", "dark", "haunted") which marketing copy spends
// freely on thrillers and literary fiction alike.
const TEXT_RULES: Array<{ genre: GenreId; keywords: string[] }> = [
  {
    genre: "scifi",
    keywords: ["science fiction", "spaceship", "spacecraft", "alien", "galaxy", "interstellar", "cyborg", "android", "space colony", "generation ship", "dystopia", "time travel", "post-apocalyptic"],
  },
  {
    genre: "fantasy",
    keywords: ["wizard", "sorcer", "dragon", "elf", "elves", "prophecy", "kingdom", "magical", "dark lord", "epic fantasy", "litrpg", "dungeon crawler"],
  },
  { genre: "folklore", keywords: ["folklore", "myth", "fairy tale", "legend of"] },
  {
    genre: "mystery",
    keywords: ["murder", "murder mystery", "detective", "whodunit", "unsolved", "inspector", "missing person", "small-town secrets"],
  },
  {
    genre: "thriller",
    keywords: ["psychological thriller", "legal thriller", "spy", "assassin", "conspiracy", "fugitive", "kidnapp", "stalked", "on the run", "serial killer", "twist you"],
  },
  {
    genre: "horror",
    keywords: ["horror", "ghost story", "haunted house", "possessed", "exorcism", "supernatural", "zombie"],
  },
  {
    genre: "romance",
    keywords: ["romance novel", "love story", "falling in love", "second-chance", "wedding", "bride", "boyfriend", "girlfriend", "steam"],
  },
  {
    genre: "memoir",
    keywords: ["memoir", "autobiography", "true story", "her life", "his life", "remembered"],
  },
  {
    genre: "money",
    keywords: ["investing", "financial", "budget", "wealth", "retire", "stock market"],
  },
  {
    genre: "self-improvement",
    keywords: ["self-help", "habit", "productivity", "discipline", "transform your", "better version", "motivat"],
  },
  {
    genre: "health",
    keywords: ["fitness", "wellness", "exercise", "diet", "recipes", "sleep"],
  },
  {
    genre: "science",
    keywords: ["quantum", "evolution", "cosmos", "universe", "neuron", "scientist", "astronaut", "physics", "brain"],
  },
  {
    genre: "historical",
    keywords: ["historical fiction", "historical novel"],
  },
  {
    genre: "history",
    keywords: ["empire", "dynasty", "medieval", "ancient", "century", "revolution", "world war", "roman"],
  },
  {
    genre: "literary",
    keywords: ["pulitzer", "booker prize", "literary", "national book award"],
  },
  {
    genre: "contemporary",
    keywords: ["small town", "coming-of-age", "family secret", "modern life"],
  },
];

// Canonical tiebreak order: the category roster.
const ORDER: GenreId[] = CATEGORY_RULES.map((r) => r.genre);

function accumulate(
  haystack: string,
  rules: Array<{ genre: GenreId; keywords: string[] }>,
  weight: number,
  scores: Map<GenreId, number>
): void {
  for (const rule of rules) {
    for (const keyword of rule.keywords) {
      if (haystack.includes(keyword)) {
        scores.set(rule.genre, (scores.get(rule.genre) ?? 0) + weight);
      }
    }
  }
}

export function guessGenre(
  categories: string[],
  text?: string
): GenreId | null {
  const scores = new Map<GenreId, number>();
  accumulate(
    categories.map((c) => c.toLowerCase()).join(" | "),
    CATEGORY_RULES,
    3,
    scores
  );
  if (text) accumulate(text.toLowerCase(), TEXT_RULES, 1, scores);

  let best: GenreId | null = null;
  for (const genre of ORDER) {
    const score = scores.get(genre) ?? 0;
    if (score > 0 && (best === null || score > (scores.get(best) ?? 0))) {
      best = genre;
    }
  }
  return best;
}
