// Quiz scoring, per the Scoring section of docs/02-quiz-outline.md.

import { FAMILY_ORDER, GENRES, genresOf, type FamilyId, type GenreId } from "@/data/classes";
import {
  STYLE_QUESTIONS,
  type ReadingTrack,
  type TraitId,
} from "@/data/quiz";

export interface QuizResult {
  classId: FamilyId;
  lean: GenreId | null;
  traits: TraitId[];
  track: ReadingTrack;
  familyScores: Record<FamilyId, number>;
  // Shelf ratings, carried so the player ledger can seed affinities from them.
  ratings?: Partial<Record<GenreId, number>>;
}

export function familyScores(
  ratings: Partial<Record<GenreId, number>>
): Record<FamilyId, number> {
  const scores = Object.fromEntries(FAMILY_ORDER.map((f) => [f, 0])) as Record<
    FamilyId,
    number
  >;
  for (const [genreId, value] of Object.entries(ratings)) {
    const genre = GENRES[genreId as GenreId];
    scores[genre.family] += value ?? 0;
  }
  return scores;
}

export function scoreQuiz(input: {
  ratings: Partial<Record<GenreId, number[]>>;
  answers: Record<string, number>;
  track: ReadingTrack;
}): QuizResult {
  // Multiple books can represent the same genre: their ratings average
  // into one honest seed for that genre.
  const avg: Partial<Record<GenreId, number>> = {};
  for (const [genreId, values] of Object.entries(input.ratings)) {
    if (values && values.length > 0) {
      avg[genreId as GenreId] =
        values.reduce((sum, v) => sum + v, 0) / values.length;
    }
  }

  const scores = familyScores(avg);
  const sorted = [...FAMILY_ORDER].sort((a, b) => scores[b] - scores[a]);
  const top = scores[sorted[0]];
  const third = scores[sorted[2]];

  // Wayfarer rule: if the top three families land within about ten percent
  // of each other, no family dominates. With an all-zero board the reader
  // is a Wayfarer too, which is the rule and not a fallback.
  const spread = top - third;
  const wayfarer = spread <= Math.max(1, Math.round(top * 0.1));
  const classId: FamilyId = wayfarer ? "wayfarer" : sorted[0];

  let lean: GenreId | null = null;
  if (classId !== "wayfarer") {
    const rated = genresOf(classId).filter((g) => (avg[g] ?? 0) > 0);
    rated.sort((a, b) => (avg[b] ?? 0) - (avg[a] ?? 0));
    lean = rated[0] ?? null;
  }

  const traits: TraitId[] = [];
  for (const question of STYLE_QUESTIONS) {
    const choice = input.answers[question.id];
    if (choice === undefined) continue;
    const trait = question.options[choice]?.trait;
    if (trait) traits.push(trait);
  }

  return {
    classId,
    lean,
    traits,
    track: input.track,
    familyScores: scores,
    ratings: avg,
  };
}
