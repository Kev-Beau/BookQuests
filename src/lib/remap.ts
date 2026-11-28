// One-click repair: re-run genre matching over every auto-guessed import
// (Goodreads and StoryGraph rows), push new shelves into the book ledger
// and the log, then rebuild the player's genre counts and votes from the
// finished log. Google-sourced, manual, and reader-corrected books are
// never churned. XP is untouched. All writes happen at the very end, so a
// mid-run throw leaves the data exactly as it was.

import type { FamilyId, GenreId } from "@/data/classes";
import { syncNow } from "@/lib/cloud";
import {
  lookupCatalogGenre,
  lookupPoolGenre,
  resetCatalogFailures,
  sleep,
  type MatchProgress,
} from "@/lib/genre-lookup";
import { guessGenre } from "@/lib/genre-map";
import {
  loadBooks,
  loadLog,
  updateLogEntries,
  upsertBooks,
  type BookRecord,
} from "@/lib/library";
import {
  combinedAffinities,
  ensurePlayer,
  rebuildFromLog,
  savePlayer,
} from "@/lib/player";
import { evaluateQuests } from "@/lib/quests";

export interface RepairSummary {
  checked: number;
  changed: number;
  unresolved: number; // offline chain missed and the catalog had nothing
  evolvedTo: FamilyId | null;
  affinityBefore: Record<FamilyId, number>;
  affinityAfter: Record<FamilyId, number>;
}

export async function remapAutoGenres(
  onProgress?: (p: MatchProgress) => void
): Promise<RepairSummary> {
  const before = ensurePlayer();
  const affinityBefore = combinedAffinities(before);

  const targets = Object.values(loadBooks()).filter(
    (b) => (b.source === "goodreads" || b.source === "storygraph") && b.guessed
  );

  resetCatalogFailures();
  const changedRecords: BookRecord[] = [];
  const genreByBookId = new Map<string, GenreId>();
  let unresolved = 0;
  const total = targets.length;

  for (let i = 0; i < targets.length; i++) {
    const book = targets[i];
    // Offline chain first: curated pool, then keyword rules over the
    // categories kept on the record. The catalog is the online last
    // resort, throttled after each real network attempt.
    let genre = lookupPoolGenre(book.title, book.author);
    if (!genre) genre = guessGenre(book.categories ?? [], book.title);
    let catalogCategories: string[] | null = null;
    if (!genre) {
      const hit = await lookupCatalogGenre(book.title, book.author);
      await sleep(130);
      if (hit) {
        genre = hit.genre;
        catalogCategories = hit.categories;
      }
    }
    if (!genre) {
      unresolved++;
    } else if (genre !== book.genre) {
      changedRecords.push({
        ...book,
        genre,
        categories: catalogCategories
          ? [...new Set([...(book.categories ?? []), ...catalogCategories])]
          : book.categories,
      });
      genreByBookId.set(book.id, genre);
    }
    onProgress?.({ done: i + 1, total });
  }

  const changed = changedRecords.length;
  if (changed > 0) {
    upsertBooks(changedRecords);
    updateLogEntries(
      loadLog()
        .filter((e) => genreByBookId.has(e.bookId))
        .map((e) => ({
          id: e.id,
          genre: genreByBookId.get(e.bookId) as GenreId,
        }))
    );
  }

  const { state, events } = rebuildFromLog(
    before,
    loadLog().filter((e) => e.status === "finished")
  );
  savePlayer(state);
  let evolvedTo: FamilyId | null = null;
  for (const event of events) {
    if (event.type === "class-evolved") evolvedTo = event.classId;
  }

  // Both idempotent; a failure here must not mask the finished repair.
  try {
    evaluateQuests();
  } catch {
    // Quest state stays as it was.
  }
  try {
    await syncNow();
  } catch {
    // Offline or signed out; local data is already saved.
  }

  return {
    checked: total,
    changed,
    unresolved,
    evolvedTo,
    affinityBefore,
    affinityAfter: combinedAffinities(state),
  };
}
