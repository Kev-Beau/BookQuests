// Cloud sync: local-first with whole-state mirror. localStorage stays the
// live working copy; the app_state row holds the same keys for the signed-in
// reader. Login rule: empty cloud pulls a copy of local, non-empty cloud
// downloads to local. Real-time merging between devices comes later.

import { supabase } from "@/lib/supabase";
import { ensurePlayer, QUIZ_RESULT_KEY } from "@/lib/player";
import { loadFavorites } from "@/lib/library";

// Every localStorage key the app owns. The whole-state mirror covers all
// of them; add new keys here.
export const SYNC_KEYS = [
  QUIZ_RESULT_KEY,
  "bookquests.player.v1",
  "bookquests.books.v1",
  "bookquests.log.v1",
  "bookquests.stack.v1",
  "bookquests.reading.v1",
  "bookquests.sessions.v1",
  "bookquests.favorites.v1",
  "bookquests.quests.v1",
  "bookquests.ask.buried.v1",
  "bookquests.progress-display.v1",
];

const LAST_SYNC_KEY = "bookquests.last-sync.v1";

export type CloudState = Record<string, string | null>;

export function exportLocalState(): CloudState {
  const out: CloudState = {};
  for (const key of SYNC_KEYS) {
    out[key] = window.localStorage.getItem(key);
  }
  return out;
}

export function importLocalState(state: CloudState): void {
  for (const [key, value] of Object.entries(state)) {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
  }
}

export function getLastSync(): string | null {
  try {
    return window.localStorage.getItem(LAST_SYNC_KEY);
  } catch {
    return null;
  }
}

export async function getCurrentUser() {
  if (!supabase) return null;
  const { data } = await supabase.auth.getUser();
  return data?.user ?? null;
}

async function upsertProfile(userId: string): Promise<void> {
  if (!supabase) return;
  const player = ensurePlayer();
  const { data: userData } = await supabase.auth.getUser();
  const meta = (userData?.user?.user_metadata ?? {}) as {
    display_name?: string;
    gender?: string;
  };
  await supabase.from("profiles").upsert({
    id: userId,
    display_name: meta.display_name ?? null,
    gender: meta.gender ?? null,
    class_id: player.classId,
    lean: player.lean,
    xp: player.xp,
    favorites: loadFavorites(),
  });
}

async function pushState(userId: string, state: CloudState): Promise<void> {
  if (!supabase) return;
  await supabase.from("app_state").upsert({
    user_id: userId,
    state,
    updated_at: new Date().toISOString(),
  });
  await upsertProfile(userId);
  try {
    window.localStorage.setItem(LAST_SYNC_KEY, new Date().toISOString());
  } catch {
    // Storage refused; sync already happened.
  }
}

// Called on login: empty cloud pulls a copy of local; non-empty cloud
// downloads to local. Returns which direction the data moved.
export async function syncOnLogin(): Promise<"uploaded" | "downloaded"> {
  const user = await getCurrentUser();
  if (!user || !supabase) return "uploaded";
  const { data } = await supabase
    .from("app_state")
    .select("state")
    .eq("user_id", user.id)
    .maybeSingle();
  const cloud = (data?.state ?? null) as CloudState | null;
  const hasCloud =
    cloud !== null && Object.values(cloud).some((v) => v !== null);
  if (hasCloud && cloud) {
    importLocalState(cloud);
    await upsertProfile(user.id);
    try {
      window.localStorage.setItem(LAST_SYNC_KEY, new Date().toISOString());
    } catch {}
    return "downloaded";
  }
  await pushState(user.id, exportLocalState());
  return "uploaded";
}

// Manual sync from the lobby: local state pushes over the cloud mirror.
export async function syncNow(): Promise<void> {
  const user = await getCurrentUser();
  if (!user || !supabase) return;
  await pushState(user.id, exportLocalState());
}
