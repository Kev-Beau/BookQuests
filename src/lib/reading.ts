// Currently-reading tracking: books started but not yet finished, with a
// page position, plus the sessions of pages read along the way.

export interface ReadingEntry {
  id: string;
  title: string;
  author: string;
  pages: number;
  coverUrl: string | null;
  currentPage: number;
  startedAt: string;
}

export interface ReadingSession {
  bookId: string;
  pages: number;
  date: string;
}

const READING_KEY = "bookquests.reading.v1";
const SESSIONS_KEY = "bookquests.sessions.v1";

export function loadReading(): ReadingEntry[] {
  try {
    const raw = window.localStorage.getItem(READING_KEY);
    if (!raw) return [];
    return JSON.parse(raw) as ReadingEntry[];
  } catch {
    return [];
  }
}

export function startReading(entry: {
  id: string;
  title: string;
  author: string;
  pages: number;
  coverUrl: string | null;
}): void {
  try {
    const reading = loadReading();
    if (reading.some((r) => r.id === entry.id)) return;
    reading.unshift({
      ...entry,
      // The catalog occasionally reports zero pages; progress math needs a
      // real total, so unknown lengths start at one and get corrected on
      // finish.
      pages: Math.max(1, entry.pages || 1),
      currentPage: 0,
      startedAt: new Date().toISOString(),
    });
    window.localStorage.setItem(READING_KEY, JSON.stringify(reading));
  } catch {
    // Storage refused; the session still works.
  }
}

export function updateProgress(id: string, currentPage: number): void {
  try {
    const reading = loadReading().map((r) =>
      r.id === id
        ? { ...r, currentPage: Math.max(0, Math.min(r.pages, currentPage)) }
        : r
    );
    window.localStorage.setItem(READING_KEY, JSON.stringify(reading));
  } catch {
    // Storage refused; the session still works.
  }
}

export function removeReading(id: string): void {
  try {
    const reading = loadReading().filter((r) => r.id !== id);
    window.localStorage.setItem(READING_KEY, JSON.stringify(reading));
  } catch {
    // Nothing to recover.
  }
}

export function loadSessions(): ReadingSession[] {
  try {
    const raw = window.localStorage.getItem(SESSIONS_KEY);
    if (!raw) return [];
    return JSON.parse(raw) as ReadingSession[];
  } catch {
    return [];
  }
}

export function addSession(session: ReadingSession): void {
  try {
    const sessions = loadSessions();
    sessions.unshift(session);
    window.localStorage.setItem(
      SESSIONS_KEY,
      JSON.stringify(sessions.slice(0, 1000))
    );
  } catch {
    // Storage refused; the session still works.
  }
}

// Pages or percent: audiobook listeners track by position, not page count.
export type ProgressMode = "pages" | "percent";

const MODE_KEY = "bookquests.progress-display.v1";

export function loadProgressMode(): ProgressMode {
  try {
    const raw = window.localStorage.getItem(MODE_KEY);
    return raw === "percent" ? "percent" : "pages";
  } catch {
    return "pages";
  }
}

export function saveProgressMode(mode: ProgressMode): void {
  try {
    window.localStorage.setItem(MODE_KEY, JSON.stringify(mode));
  } catch {
    // Storage refused; the toggle still works for the session.
  }
}
