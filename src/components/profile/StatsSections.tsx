"use client";

import { useEffect, useState } from "react";
import { FAMILY_TINTS, GENRES, type FamilyId, type GenreId } from "@/data/classes";
import { loadLog, type LogEntry } from "@/lib/library";
import { getQuestBoard } from "@/lib/quests";

// Reading statistics, rendered below the character card on the profile.
// All numbers come from the local log. Tiles wear the reader's class tint.

interface MonthBucket {
  key: string;
  label: string;
  count: number;
}

export default function StatsSections({
  classId,
}: {
  classId: FamilyId;
}) {
  const [ready, setReady] = useState(false);
  const [finished, setFinished] = useState<LogEntry[]>([]);
  const [dnfCount, setDnfCount] = useState(0);
  const [streak, setStreak] = useState(0);

  useEffect(() => {
    const log = loadLog();
    setFinished(log.filter((e) => e.status === "finished"));
    setDnfCount(log.filter((e) => e.status === "dnf").length);
    setStreak(getQuestBoard().streak);
    setReady(true);
  }, []);

  const totalPages = finished.reduce((sum, e) => sum + e.pages, 0);
  const rated = finished.filter((e) => typeof e.rating === "number");
  const avgRating =
    rated.length > 0
      ? rated.reduce((sum, e) => sum + (e.rating ?? 0), 0) / rated.length
      : null;
  const longest = finished.reduce<(typeof finished)[number] | null>(
    (best, e) => (!best || e.pages > best.pages ? e : best),
    null
  );

  const monthly: MonthBucket[] = [];
  const now = new Date();
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    monthly.push({
      key,
      label: d.toLocaleDateString("en-US", { month: "short" }),
      count: finished.filter((e) => e.date.slice(0, 7) === key).length,
    });
  }
  const maxMonth = Math.max(1, ...monthly.map((m) => m.count));

  const byGenre = new Map<GenreId, number>();
  for (const e of finished) {
    byGenre.set(e.genre, (byGenre.get(e.genre) ?? 0) + 1);
  }
  const shelves = [...byGenre.entries()].sort((a, b) => b[1] - a[1]);
  const maxShelf = Math.max(1, ...shelves.map(([, n]) => n));
  const ratingCounts = [1, 2, 3, 4, 5].map(
    (n) => rated.filter((e) => e.rating === n).length
  );
  const maxRatingCount = Math.max(1, ...ratingCounts);

  const tint = FAMILY_TINTS[classId];

  return (
    <div>
      <div className="grid grid-cols-3 gap-2 text-center">
        <Tile tint={tint} value={String(finished.length)} label="finished" />
        <Tile tint={tint} value={totalPages.toLocaleString()} label="pages" />
        <Tile tint={tint} value={String(streak)} label="day streak" />
      </div>
      <div className="mt-2 grid grid-cols-3 gap-2 text-center">
        <Tile tint={tint} value={avgRating ? avgRating.toFixed(1) : "–"} label="avg rating" />
        <Tile tint={tint} value={String(dnfCount)} label="set down" />
        <Tile tint={tint} value={longest ? String(longest.pages) : "–"} label="longest" />
      </div>
      {longest && (
        <p className="mt-2 text-center text-xs text-muted">
          Longest: {longest.title}
        </p>
      )}

      <section className="mt-10">
        <h2 className="font-display text-xl font-semibold text-ink">
          Finished by month
        </h2>
        <div className="mt-4 flex h-32 items-end gap-2">
          {monthly.map((m) => (
            <div
              key={m.key}
              className="flex h-full flex-1 flex-col items-center justify-end gap-1"
            >
              <span className="text-xs text-muted">{m.count || ""}</span>
              <div
                className={`w-full rounded-t-md ${m.count > 0 ? "bg-gold" : "bg-line"}`}
                style={{
                  height: `${m.count > 0 ? Math.max(8, (m.count / maxMonth) * 100) : 3}%`,
                }}
              />
              <span className="text-xs text-muted">{m.label}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="mt-10">
        <h2 className="font-display text-xl font-semibold text-ink">
          Finished by shelf
        </h2>
        <div className="mt-4 space-y-3">
          {shelves.map(([genre, count]) => (
            <div key={genre}>
              <div className="mb-1 flex items-baseline justify-between text-sm">
                <span className="text-ink">{GENRES[genre].name}</span>
                <span className="text-muted">{count}</span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-line">
                <div
                  className="h-full rounded-full bg-gold"
                  style={{ width: `${Math.round((count / maxShelf) * 100)}%` }}
                />
              </div>
            </div>
          ))}
        </div>
        {shelves.length > 0 && (
          <p className="mt-3 text-xs text-muted">
            You have finished on {shelves.length} of the 15 shelves.
          </p>
        )}
      </section>

      <section className="mt-10">
        <h2 className="font-display text-xl font-semibold text-ink">
          Ratings
        </h2>
        <div className="mt-4 space-y-2">
          {[5, 4, 3, 2, 1].map((n) => (
            <div key={n} className="flex items-center gap-3">
              <span className="w-14 text-sm text-gold">{"★".repeat(n)}</span>
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-line">
                <div
                  className="h-full rounded-full bg-forest"
                  style={{
                    width: `${Math.round((ratingCounts[n - 1] / maxRatingCount) * 100)}%`,
                  }}
                />
              </div>
              <span className="w-6 text-right text-sm text-muted">
                {ratingCounts[n - 1]}
              </span>
            </div>
          ))}
        </div>
        <p className="mt-3 text-xs text-muted">
          Ratings do not affect XP or your class. They feed future
          recommendations.
        </p>
      </section>
    </div>
  );
}

function Tile({
  tint,
  value,
  label,
}: {
  tint: string;
  value: string;
  label: string;
}) {
  return (
    <div
      className="border border-line px-1 py-3"
      style={{ backgroundColor: tint }}
    >
      <p className="font-display text-xl font-semibold leading-tight text-ink">
        {value}
      </p>
      <p className="mt-1 text-[11px] leading-tight text-muted">{label}</p>
    </div>
  );
}
