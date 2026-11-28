"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import TabBar from "@/components/nav/TabBar";
import RadarChart from "@/components/profile/RadarChart";
import { CLASSES } from "@/data/classes";
import type { MatchProgress } from "@/lib/genre-lookup";
import {
  applyImportPlan,
  buildImportPlan,
  ImportError,
  type ImportCounts,
  type ImportPlan,
  type ImportSummary,
} from "@/lib/import";

type View = "choose" | "matching" | "preview" | "importing" | "done";

const SOURCE_LABEL = {
  goodreads: "Goodreads",
  storygraph: "StoryGraph",
} as const;

export default function ImportPage() {
  const [view, setView] = useState<View>("choose");
  const [plan, setPlan] = useState<ImportPlan | null>(null);
  const [counts, setCounts] = useState<ImportCounts | null>(null);
  const [summary, setSummary] = useState<ImportSummary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [progress, setProgress] = useState(0);
  const [matchProgress, setMatchProgress] = useState<MatchProgress | null>(null);
  const [dragging, setDragging] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  async function handleFile(file: File | undefined | null) {
    if (!file) return;
    setError(null);
    setConfirm(false);
    if (!/\.csv$/i.test(file.name) && file.type !== "text/csv") {
      setError(
        "That file isn't a CSV. Goodreads and StoryGraph both export .csv files."
      );
      return;
    }
    try {
      const text = await file.text();
      setView("matching");
      setMatchProgress(null);
      const built = await buildImportPlan(text, setMatchProgress);
      if (built.plan.rows.length === 0) {
        setError(
          "Nothing new to bring in — every book in that file is already in your library."
        );
        setView("choose");
        return;
      }
      setMatchProgress(null);
      setPlan(built.plan);
      setCounts(built.counts);
      setView("preview");
    } catch (e) {
      setError(
        e instanceof ImportError
          ? e.message
          : "That file couldn't be read. Try re-exporting it from the site."
      );
      setView("choose");
    }
  }

  async function runImport() {
    if (!plan) return;
    setView("importing");
    setProgress(0);
    try {
      const result = await applyImportPlan(plan, setProgress);
      setSummary(result);
      setView("done");
    } catch {
      setError(
        "Something went wrong partway through. Your library is safe — try again and already-imported books will be skipped."
      );
      setView("choose");
    }
  }

  return (
    <main className="mx-auto w-full max-w-md px-4 pb-28 pt-10">
      <p className="mb-2 text-center font-display text-sm font-semibold uppercase tracking-[0.3em] text-gold">
        Settings
      </p>
      <h1 className="text-center font-display text-3xl font-semibold text-ink">
        Your history
      </h1>

      {view === "choose" && (
        <ChooseView
          error={error}
          dragging={dragging}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            handleFile(e.dataTransfer.files?.[0]);
          }}
          onPick={() => fileRef.current?.click()}
          fileRef={fileRef}
          onFile={handleFile}
        />
      )}

      {view === "matching" && (
        <div className="mt-12 flex flex-col items-center gap-4 text-center">
          <p
            aria-live="polite"
            className="font-display text-2xl font-semibold text-ink"
          >
            Matching your books…
          </p>
          <div className="h-2 w-full overflow-hidden rounded-full bg-line">
            <div
              className="h-full rounded-full bg-forest transition-all duration-200"
              style={{
                width: matchProgress
                  ? `${Math.round(
                      (matchProgress.done / matchProgress.total) * 100
                    )}%`
                  : "10%",
              }}
            />
          </div>
          <p className="text-sm text-muted">
            {matchProgress
              ? `Matching ${matchProgress.total} books against the catalog… ${matchProgress.done} of ${matchProgress.total}`
              : "Matching your books against the catalog…"}
          </p>
        </div>
      )}

      {view === "preview" && plan && counts && (
        <PreviewView
          plan={plan}
          counts={counts}
          error={error}
          confirm={confirm}
          onConfirmStep={() => setConfirm(true)}
          onCancel={() => setConfirm(false)}
          onRun={runImport}
        />
      )}

      {view === "importing" && plan && (
        <div className="mt-12 flex flex-col items-center gap-4 text-center">
          <p
            aria-live="polite"
            className="font-display text-2xl font-semibold text-ink"
          >
            Importing your history…
          </p>
          <div className="h-2 w-full overflow-hidden rounded-full bg-line">
            <div
              className="h-full rounded-full bg-forest transition-all duration-200"
              style={{ width: `${Math.round(progress * 100)}%` }}
            />
          </div>
          <p className="text-sm text-muted">
            {Math.round(progress * 100)}% · {SOURCE_LABEL[plan.source]} history
          </p>
        </div>
      )}

      {view === "done" && summary && <DoneView summary={summary} />}

      {view !== "done" && (
        <div className="mt-10 flex flex-col items-center gap-3">
          <Link
            href="/settings"
            className="text-muted underline-offset-4 hover:underline"
          >
            Back to settings
          </Link>
        </div>
      )}
      <TabBar />
    </main>
  );
}

function ChooseView({
  error,
  dragging,
  onDragOver,
  onDragLeave,
  onDrop,
  onPick,
  fileRef,
  onFile,
}: {
  error: string | null;
  dragging: boolean;
  onDragOver: (e: React.DragEvent) => void;
  onDragLeave: () => void;
  onDrop: (e: React.DragEvent) => void;
  onPick: () => void;
  fileRef: React.RefObject<HTMLInputElement | null>;
  onFile: (file: File | undefined | null) => void;
}) {
  return (
    <div className="mt-8">
      <p className="text-center text-sm leading-6 text-muted">
        Your reading life didn&apos;t start here. Export your library from
        Goodreads or StoryGraph, drop the file below, and every finished
        book, rating, and DNF counts toward your stats, XP, and genre
        affinities.
      </p>
      <div
        role="button"
        tabIndex={0}
        aria-label="Choose a CSV file to import"
        onClick={onPick}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") onPick();
        }}
        onDragOver={onDragOver}
        onDragLeave={onDragLeave}
        onDrop={onDrop}
        className={`mt-8 cursor-pointer rounded-2xl border-2 border-dashed p-10 text-center transition-colors ${
          dragging ? "border-gold bg-surface" : "border-line hover:border-gold"
        }`}
      >
        <p className="font-display text-lg font-semibold text-ink">
          Drop your export here
        </p>
        <p className="mt-1 text-sm text-muted">or tap to choose a .csv file</p>
      </div>
      <input
        ref={fileRef}
        type="file"
        accept=".csv,text/csv"
        className="hidden"
        onChange={(e) => {
          onFile(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      {error && (
        <p className="mt-4 text-center text-sm leading-6 text-gold">{error}</p>
      )}
      <p className="mt-6 text-center text-xs leading-5 text-muted">
        Nothing is written until you approve the preview. Books you already
        have are skipped, never doubled.
      </p>
    </div>
  );
}

function PreviewView({
  plan,
  counts,
  error,
  confirm,
  onConfirmStep,
  onCancel,
  onRun,
}: {
  plan: ImportPlan;
  counts: ImportCounts;
  error: string | null;
  confirm: boolean;
  onConfirmStep: () => void;
  onCancel: () => void;
  onRun: () => void;
}) {
  const n = (count: number, word: string) =>
    `${count} ${word}${count === 1 ? "" : "s"}`;
  return (
    <div className="mt-8">
      <div className="rounded-2xl border border-line bg-surface p-4">
        <h2 className="font-display text-lg font-semibold text-ink">
          {n(counts.total, "row")} from {SOURCE_LABEL[plan.source]}
        </h2>
        <ul className="mt-3 space-y-1.5 text-sm leading-6">
          <li className="text-ink">
            <span className="font-semibold">{counts.finished}</span> finished
            {counts.unrated > 0 && (
              <span className="text-muted"> · {counts.unrated} unrated</span>
            )}
          </li>
          <li className="text-ink">
            <span className="font-semibold">{counts.dnf}</span> didn&apos;t finish
          </li>
          <li className="text-ink">
            <span className="font-semibold">{counts.toRead}</span> to the stack
          </li>
          <li className="text-ink">
            <span className="font-semibold">{counts.reading}</span> reading now
          </li>
          {counts.duplicates > 0 && (
            <li className="text-muted">
              {n(counts.duplicates, "duplicate")} skipped — already in your
              library
            </li>
          )}
          {counts.unknownShelf > 0 && (
            <li className="text-muted">
              {n(counts.unknownShelf, "row")} on unknown shelves, skipped
            </li>
          )}
        </ul>
        {counts.unshelved > 0 && (
          <p className="mt-3 text-xs leading-5 text-muted">
            {n(counts.unshelved, "book")} couldn&apos;t be matched to a genre
            and defaults to Literary for now — move them later from the
            Library.
          </p>
        )}
        {counts.overCap && (
          <p className="mt-3 text-xs leading-5 text-gold">
            This export is larger than the log&apos;s 2000 entries, so
            only the newest books will land.
          </p>
        )}
      </div>

      <div className="mt-4 rounded-2xl border border-gold/30 bg-surface p-4">
        <p className="text-sm leading-6 text-ink">
          Adds roughly{" "}
          <span className="font-semibold text-gold">
            {counts.xpEstimate} XP
          </span>{" "}
          from finished books. Ratings shape your affinities: a 5★ votes
          louder than a 3★.
        </p>
        <p className="mt-2 text-xs leading-5 text-muted">
          Whole-history achievements may unlock at once. Backdated books
          never count toward today&apos;s quests.
        </p>
      </div>

      {error && (
        <p className="mt-4 text-center text-sm leading-6 text-gold">{error}</p>
      )}

      <div className="mt-8 flex flex-col items-center gap-3">
        {confirm ? (
          <>
            <p className="text-center text-sm font-semibold text-gold">
              Import everything? Your library, XP, and genre affinities will
              change.
            </p>
            <button onClick={onRun} className="btn-primary">
              Yes, import my history
            </button>
            <button
              onClick={onCancel}
              className="text-sm text-muted underline-offset-4 hover:underline"
            >
              Cancel
            </button>
          </>
        ) : (
          <>
            <button onClick={onConfirmStep} className="btn-primary">
              Import {counts.finished + counts.dnf + counts.toRead + counts.reading}{" "}
              books
            </button>
            <Link
              href="/settings/import"
              className="text-sm text-muted underline-offset-4 hover:underline"
            >
              Pick a different file
            </Link>
          </>
        )}
      </div>
    </div>
  );
}

function DoneView({ summary }: { summary: ImportSummary }) {
  return (
    <div className="mt-10 flex flex-col items-center gap-5 text-center">
      <p className="font-display text-sm font-semibold uppercase tracking-[0.3em] text-gold">
        {SOURCE_LABEL[summary.source]}
      </p>
      <h2 className="font-display text-4xl font-semibold leading-tight text-ink">
        Import complete.
      </h2>
      <div className="w-full max-w-sm rounded-xl border border-gold/30 bg-surface p-4">
        <ul className="space-y-1.5">
          {summary.xpGained > 0 && (
            <li className="text-sm leading-6 text-ink">
              +{summary.xpGained} XP from {summary.applied} books
            </li>
          )}
          <li className="text-sm leading-6 text-ink">
            Level {summary.levelBefore}
            {summary.levelAfter > summary.levelBefore
              ? ` → Level ${summary.levelAfter}`
              : ` — Level ${summary.levelAfter}`}
          </li>
          {summary.evolvedTo && (
            <li className="text-sm font-semibold leading-6 text-gold">
              Your reading profile is now {CLASSES[summary.evolvedTo].name}.
            </li>
          )}
          {summary.questLines.map((event, i) => (
            <li key={i} className="text-sm leading-6 text-ink">
              {event.kind === "quest"
                ? `Quest complete: ${event.title}. ${event.detail}.`
                : `Achievement earned: ${event.title}. ${event.detail}`}
            </li>
          ))}
        </ul>
      </div>
      <div>
        <RadarChart
          quiz={summary.affinityBefore}
          combined={summary.affinityAfter}
          showQuiz
          size={210}
        />
        <p className="mt-1 text-xs text-muted">
          Dashed: before the import. Gold: after.
        </p>
      </div>
      <div className="mt-2 flex flex-col items-center gap-3">
        <Link href="/profile" className="btn-primary">
          View your profile
        </Link>
        <Link
          href="/settings"
          className="text-muted underline-offset-4 hover:underline"
        >
          Back to settings
        </Link>
      </div>
    </div>
  );
}
