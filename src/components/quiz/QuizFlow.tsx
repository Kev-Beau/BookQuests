"use client";

import { useState } from "react";
import Link from "next/link";
import {
  CLASSES,
  GENRES,
  type GenreId,
} from "@/data/classes";
import { POOL } from "@/data/pool";
import {
  NAMING_OPTIONS,
  OPENING_NARRATION,
  QUIZ_JACKET_OVERRIDES,
  RATING_OPTIONS,
  SHELF_BOOKS,
  STYLE_QUESTIONS,
  TRACK_BY_OPTION,
  TRAIT_LABELS,
} from "@/data/quiz";
import { cleanJacket } from "@/lib/jackets";
import { scoreQuiz, familyScores, type QuizResult } from "@/lib/scoring";
import RadarChart from "@/components/profile/RadarChart";
import { cloudConfigured } from "@/lib/supabase";
import { getCurrentUser } from "@/lib/cloud";

const STORAGE_KEY = "bookquests.quiz.v1";
const QUIZ_QUESTIONS = 15;
const TOTAL_ANSWERS = QUIZ_QUESTIONS + STYLE_QUESTIONS.length + 1;

const FICTION_GENRES: GenreId[] = [
  "fantasy",
  "scifi",
  "folklore",
  "mystery",
  "thriller",
  "horror",
  "romance",
  "contemporary",
  "literary",
];
const NONFICTION_GENRES: GenreId[] = [
  "history",
  "science",
  "memoir",
  "self-improvement",
  "money",
  "health",
];

type Focus = "fiction" | "nonfiction" | "both";

function genresForFocus(focus: Focus): GenreId[] {
  return focus === "fiction"
    ? FICTION_GENRES
    : focus === "nonfiction"
      ? NONFICTION_GENRES
      : [...FICTION_GENRES, ...NONFICTION_GENRES];
}

// The quiz uses fictional jackets: original premises that measure pure
// pull without brand or recognition bias. Real books live in the pool
// for the front desk, where knowing a book exists matters.
interface QuizShelf {
  id: string;
  genre: GenreId;
  jacket: string;
}

function dealQuizShelves(focus: Focus): QuizShelf[] {
  const genreOrder = shuffle(genresForFocus(focus));
  const buckets = genreOrder.map((genre) => ({
    genre,
    books: shuffle(SHELF_BOOKS.filter((b) => b.genre === genre)),
  }));
  const shelves: QuizShelf[] = [];
  const seen = new Set<string>();
  let round = 0;
  while (shelves.length < QUIZ_QUESTIONS && round < 8) {
    for (const bucket of buckets) {
      if (shelves.length >= QUIZ_QUESTIONS) break;
      const book = bucket.books[round];
      if (!book || seen.has(book.id)) continue;
      seen.add(book.id);
      shelves.push({
        id: book.id,
        genre: book.genre,
        jacket: book.jacket,
      });
    }
    round++;
  }
  return shelves;
}

type Phase = "opening" | "focus" | "shelves" | "styles" | "naming" | "result";

function shuffle<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

const optionClasses =
  "w-full rounded-xl border border-line bg-surface px-5 py-4 text-left text-lg leading-7 text-ink transition-colors hover:border-gold active:bg-[#f3ecda]";

export default function QuizFlow() {
  const [phase, setPhase] = useState<Phase>("opening");
  const [order, setOrder] = useState<QuizShelf[]>([]);
  const [shelfIndex, setShelfIndex] = useState(0);
  const [styleIndex, setStyleIndex] = useState(0);
  const [ratings, setRatings] = useState<Partial<Record<GenreId, number[]>>>({});
  const [answeredShelves, setAnsweredShelves] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [track, setTrack] = useState<QuizResult["track"] | null>(null);
  const [result, setResult] = useState<QuizResult | null>(null);
  const [signedOut, setSignedOut] = useState(false);

  const answered =
    answeredShelves + Object.keys(answers).length + (track !== null ? 1 : 0);
  const totalAnswers = TOTAL_ANSWERS;
  const progress = Math.min(100, Math.round((answered / totalAnswers) * 100));

  function start() {
    setPhase("focus");
  }

  function beginShelves(focus: Focus) {
    const shelves = dealQuizShelves(focus);
    setOrder(shelves);
    setShelfIndex(0);
    setPhase("shelves");
  }

  function reset() {
    setPhase("opening");
    setOrder([]);
    setShelfIndex(0);
    setStyleIndex(0);
    setRatings({});
    setAnswers({});
    setTrack(null);
    setResult(null);
  }

  function back() {
    if (phase === "shelves" && shelfIndex > 0) {
      setShelfIndex(shelfIndex - 1);
    } else if (phase === "styles") {
      if (styleIndex > 0) {
        setStyleIndex(styleIndex - 1);
      } else {
        setPhase("shelves");
        setShelfIndex(order.length - 1);
      }
    } else if (phase === "naming") {
      setPhase("styles");
      setStyleIndex(STYLE_QUESTIONS.length - 1);
    }
  }

  function rate(value: number) {
    const book = order[shelfIndex];
    if (!book) return;
    setRatings({
      ...ratings,
      [book.genre]: [...(ratings[book.genre] ?? []), value],
    });
    setAnsweredShelves(answeredShelves + 1);
    if (shelfIndex < order.length - 1) {
      setShelfIndex(shelfIndex + 1);
    } else {
      setPhase("styles");
    }
  }

  function answerStyle(option: number) {
    const question = STYLE_QUESTIONS[styleIndex];
    setAnswers({ ...answers, [question.id]: option });
    if (styleIndex < STYLE_QUESTIONS.length - 1) {
      setStyleIndex(styleIndex + 1);
    } else {
      setPhase("naming");
    }
  }

  function chooseTrack(option: number) {
    const chosen = TRACK_BY_OPTION[option];
    setTrack(chosen);
    // The result saves itself immediately: losing a finished quiz to a
    // closed tab or an unfinished signup is the worst outcome the flow
    // can have.
    const quizResult = scoreQuiz({ ratings, answers, track: chosen });
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(quizResult));
    } catch {
      // Private browsing: the result still shows for this session.
    }
    setResult(quizResult);
    if (cloudConfigured) {
      getCurrentUser().then((user) => setSignedOut(!user));
    }
    setPhase("result");
  }

  const showBar = phase !== "opening" && phase !== "result";

  return (
    <div className="mx-auto flex w-full max-w-md flex-1 flex-col px-6 pb-12">
      {showBar && (
        <div className="sticky top-0 -mx-6 mb-10 bg-background px-6 pb-3 pt-4">
          <div className="h-1 w-full overflow-hidden rounded-full bg-line">
            <div
              className="h-full rounded-full bg-gold transition-all duration-300"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      )}

      {phase === "opening" && (
        <div className="flex flex-1 flex-col items-center justify-center gap-8 py-12 text-center">
          <p className="font-display text-sm font-semibold uppercase tracking-[0.3em] text-gold">
            The Naming
          </p>
          <div className="space-y-5 text-left">
            {OPENING_NARRATION.map((paragraph) => (
              <p key={paragraph.slice(0, 24)} className="text-lg leading-8 text-ink">
                {paragraph}
              </p>
            ))}
          </div>
          <button onClick={start} className="btn-primary">
            Step inside
          </button>
          <Link href="/" className="text-muted underline-offset-4 hover:underline">
            Back to the door
          </Link>
        </div>
      )}

      {phase === "focus" && (
        <div className="mt-8">
          <p className="mb-4 text-lg leading-8 text-muted">
            First, so the shelves know which books to show you:
          </p>
          <div className="flex flex-col gap-3">
            <button onClick={() => beginShelves("fiction")} className={optionClasses}>
              <span className="font-semibold">Fiction</span>
              <span className="block text-sm text-muted">
                Stories first: fantasy, mystery, romance, and worlds that
                don't exist.
              </span>
            </button>
            <button onClick={() => beginShelves("nonfiction")} className={optionClasses}>
              <span className="font-semibold">Nonfiction</span>
              <span className="block text-sm text-muted">
                True shelves: history, science, memoir, and books about real
                life.
              </span>
            </button>
            <button onClick={() => beginShelves("both")} className={optionClasses}>
              <span className="font-semibold">Both</span>
              <span className="block text-sm text-muted">
                I roam. Show me everything.
              </span>
            </button>
          </div>
        </div>
      )}

      {phase === "shelves" && order.length > 0 && (
        <ShelfScreen
          book={order[shelfIndex]}
          index={shelfIndex}
          total={order.length}
          canGoBack={shelfIndex > 0}
          onRate={rate}
          onBack={back}
        />
      )}

      {phase === "styles" && (
        <StyleScreen
          question={STYLE_QUESTIONS[styleIndex]}
          canGoBack
          onAnswer={answerStyle}
          onBack={back}
        />
      )}

      {phase === "naming" && (
        <NamingScreen canGoBack onChoose={chooseTrack} onBack={back} />
      )}

      {phase === "result" && result && (
        <ResultScreen
          result={result}
          signedOut={signedOut}
          onRetake={reset}
        />
      )}
    </div>
  );
}

function Kicker({ children }: { children: React.ReactNode }) {
  return (
    <p className="mb-6 font-display text-sm font-semibold uppercase tracking-[0.3em] text-gold">
      {children}
    </p>
  );
}

function BackButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="mb-8 text-muted underline-offset-4 hover:underline"
    >
      Back
    </button>
  );
}

function ShelfScreen({
  book,
  index,
  total,
  canGoBack,
  onRate,
  onBack,
}: {
  book: QuizShelf;
  index: number;
  total: number;
  canGoBack: boolean;
  onRate: (value: number) => void;
  onBack: () => void;
}) {
  return (
    <div className="flex flex-col">
      <Kicker>The shelves · {index + 1} of {total}</Kicker>
      {canGoBack && <BackButton onClick={onBack} />}
      <p className="mt-6 text-lg leading-8 text-ink">{book.jacket}</p>
      <p className="mt-8 mb-3 text-sm uppercase tracking-wide text-muted">
        How likely are you to pull this off the shelf?
      </p>
      <div className="flex flex-col gap-3">
        {RATING_OPTIONS.map((option) => (
          <button key={option.value} onClick={() => onRate(option.value)} className={optionClasses}>
            {option.label}
          </button>
        ))}
      </div>
    </div>
  );
}

function StyleScreen({
  question,
  canGoBack,
  onAnswer,
  onBack,
}: {
  question: (typeof STYLE_QUESTIONS)[number];
  canGoBack: boolean;
  onAnswer: (option: number) => void;
  onBack: () => void;
}) {
  return (
    <div className="flex flex-col">
      <Kicker>The front desk</Kicker>
      {canGoBack && <BackButton onClick={onBack} />}
      <h2 className="font-display text-3xl font-semibold leading-tight text-ink">
        {question.question}
      </h2>
      {question.context && (
        <p className="mt-3 text-lg leading-8 text-muted">{question.context}</p>
      )}
      <div className="mt-8 flex flex-col gap-3">
        {question.options.map((option, i) => (
          <button key={i} onClick={() => onAnswer(i)} className={optionClasses}>
            {option.label}
          </button>
        ))}
      </div>
    </div>
  );
}

function NamingScreen({
  canGoBack,
  onChoose,
  onBack,
}: {
  canGoBack: boolean;
  onChoose: (option: number) => void;
  onBack: () => void;
}) {
  return (
    <div className="flex flex-col">
      <Kicker>The naming</Kicker>
      {canGoBack && <BackButton onClick={onBack} />}
      <h2 className="font-display text-3xl font-semibold leading-tight text-ink">
        One last question.
      </h2>
      <p className="mt-3 text-lg leading-8 text-muted">
        How many books did you finish last year?
      </p>
      <div className="mt-8 flex flex-col gap-3">
        {NAMING_OPTIONS.map((option, i) => (
          <button key={i} onClick={() => onChoose(i)} className={optionClasses}>
            {option.label}
          </button>
        ))}
      </div>
    </div>
  );
}

function ResultScreen({
  result,
  signedOut,
  onRetake,
}: {
  result: QuizResult;
  signedOut: boolean;
  onRetake: () => void;
}) {
  const cls = CLASSES[result.classId];
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-5 py-12 text-center">
      <p className="font-display text-sm font-semibold uppercase tracking-[0.3em] text-gold">
        The naming
      </p>
      <p className="text-lg text-muted">The library names you</p>
      <h1 className="font-display text-6xl font-semibold text-ink">
        {cls.name}
      </h1>
      <p className="text-lg text-gold">
        {result.lean
          ? `With a ${GENRES[result.lean].name} lean.`
          : "No lean yet. Log books and one will show."}
      </p>

      <div className="mt-3">
        <RadarChart
          quiz={result.familyScores}
          combined={result.familyScores}
          size={190}
        />
        <p className="mt-1 text-center text-xs leading-5 text-muted">
          This web grows with every book you read and rate.
        </p>
      </div>

      {result.traits.length > 0 && (
        <div className="flex flex-wrap justify-center gap-2">
          {result.traits.map((trait) => (
            <span
              key={trait}
              className="rounded-full border border-line bg-surface px-4 py-1.5 text-sm text-ink"
            >
              {TRAIT_LABELS[trait]}
            </span>
          ))}
        </div>
      )}
      <blockquote className="mt-2 max-w-sm border-l-2 border-gold/40 pl-4 text-left text-lg italic leading-8 text-muted">
        {cls.cardCopy}
      </blockquote>

      {signedOut && (
        <div className="mt-2 w-full max-w-sm rounded-xl border border-gold/30 bg-surface p-4">
          <p className="text-sm leading-6 text-muted">
            Create an account to keep this card safe, unlock the front desk's
            picks, and turn on quests.
          </p>
          <Link href="/auth?mode=signup" className="btn-primary mt-3 inline-block">
            Save my card
          </Link>
        </div>
      )}
      <div className="mt-6 flex flex-col items-center gap-3">
        <Link href="/profile" className="btn-primary">
          Open your character sheet
        </Link>
        <button
          onClick={onRetake}
          className="text-muted underline-offset-4 hover:underline"
        >
          Walk the shelves again
        </button>
        <Link href="/" className="text-muted underline-offset-4 hover:underline">
          Back to the door
        </Link>
      </div>
    </div>
  );
}
