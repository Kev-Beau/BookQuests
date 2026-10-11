import Link from "next/link";
import ClassCard from "@/components/profile/ClassCard";
import { FAMILY_ORDER, type FamilyId, type GenreId } from "@/data/classes";
import type { TraitId } from "@/data/quiz";
import type { QuizResult } from "@/lib/scoring";

// Temporary preview route: renders one card per class with plausible sample
// data so the whole set can be compared in one scroll. Not linked from the
// app; visit /cards directly. Remove or keep behind a flag later.

function preview(
  classId: FamilyId,
  lean: GenreId | null,
  traits: TraitId[],
  scores: [number, number, number, number, number]
): QuizResult {
  const [dreamer, sleuth, heartweaver, sage, cultivator] = scores;
  return {
    classId,
    lean,
    traits,
    track: "steady",
    familyScores: { dreamer, sleuth, heartweaver, sage, cultivator, wayfarer: 0 },
  };
}

const SAMPLE_RESULTS: QuizResult[] = [
  preview("dreamer", "fantasy", ["binge", "series", "character-first"], [11, 4, 6, 3, 2]),
  preview("sleuth", "horror", ["binge", "plot-first"], [4, 11, 3, 5, 2]),
  preview("heartweaver", "romance", ["savor", "character-first"], [5, 3, 10, 4, 4]),
  preview("sage", "history", ["planner", "savor"], [3, 6, 4, 11, 5]),
  preview("cultivator", "money", ["planner", "doorstop-bias"], [3, 2, 3, 6, 11]),
  preview("wayfarer", null, ["mood", "plot-first"], [6, 6, 6, 5, 5]),
];

export default function CardsPreviewPage() {
  return (
    <main className="mx-auto w-full max-w-md space-y-10 px-4 pb-12 pt-10">
      <div className="text-center">
        <p className="font-display text-sm font-semibold uppercase tracking-[0.3em] text-gold">
          Preview
        </p>
        <h1 className="mt-2 font-display text-3xl font-semibold text-ink">
          All six cards
        </h1>
        <p className="mt-2 text-sm leading-6 text-muted">
          Sample answers on every card, one per class. The naming hands out
          exactly one of these.
        </p>
      </div>

      {SAMPLE_RESULTS.map((result) => (
        <ClassCard key={result.classId} result={result} />
      ))}

      <div className="flex flex-col items-center gap-3 pt-2">
        <Link href="/profile" className="text-muted underline-offset-4 hover:underline">
          Your sheet
        </Link>
        <Link href="/" className="text-muted underline-offset-4 hover:underline">
          Back to the door
        </Link>
      </div>
    </main>
  );
}
