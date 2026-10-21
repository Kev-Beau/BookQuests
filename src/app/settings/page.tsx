"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import TabBar from "@/components/nav/TabBar";
import {
  loadProgressMode,
  saveProgressMode,
  type ProgressMode,
} from "@/lib/reading";
import { cloudConfigured, supabase } from "@/lib/supabase";

const STORAGE_KEYS = [
  "bookquests.quiz.v1",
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
  "bookquests.last-sync.v1",
  "bookquests.onboarding.v1",
];

export default function SettingsPage() {
  const [progressMode, setProgressMode] = useState<ProgressMode>("pages");
  const [authEmail, setAuthEmail] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [cleared, setCleared] = useState(false);

  useEffect(() => {
    setProgressMode(loadProgressMode());
    if (supabase) {
      supabase.auth.getUser().then(({ data }) => {
        setAuthEmail(data?.user?.email ?? null);
      });
    }
    setReady(true);
  }, []);

  function setMode(mode: ProgressMode) {
    setProgressMode(mode);
    saveProgressMode(mode);
  }

  function saveProgressMode(mode: ProgressMode): void {
    try {
      window.localStorage.setItem(
        "bookquests.progress-display.v1",
        JSON.stringify(mode)
      );
    } catch {}
  }

  function clearAllData() {
    for (const key of STORAGE_KEYS) {
      try {
        window.localStorage.removeItem(key);
      } catch {}
    }
    setCleared(true);
    setTimeout(() => {
      window.location.href = "/";
    }, 1500);
  }

  async function signOut() {
    if (supabase) await supabase.auth.signOut();
    window.location.href = "/";
  }

  return (
    <main className="mx-auto w-full max-w-md px-4 pb-28 pt-10">
      <p className="mb-2 text-center font-display text-sm font-semibold uppercase tracking-[0.3em] text-gold">
        Settings
      </p>
      <h1 className="text-center font-display text-3xl font-semibold text-ink">
        Your preferences
      </h1>

      {!ready && (
        <p className="mt-10 text-center text-muted">Loading settings.</p>
      )}

      {ready && (
        <div className="mt-8 space-y-6">
          <Section title="Progress tracking">
            <p className="text-sm leading-6 text-muted">
              Track by page number or by percent complete, for audiobook
              listeners.
            </p>
            <div className="mt-3 flex rounded-full border border-line bg-surface p-0.5">
              {(["pages", "percent"] as ProgressMode[]).map((mode) => (
                <button
                  key={mode}
                  onClick={() => setMode(mode)}
                  className={`flex-1 rounded-full px-3 py-1.5 text-sm ${
                    progressMode === mode
                      ? "bg-forest font-semibold text-surface"
                      : "text-muted"
                  }`}
                >
                  {mode === "pages" ? "Pages" : "Percent"}
                </button>
              ))}
            </div>
          </Section>

          <Section title="Your history">
            <p className="text-sm leading-6 text-muted">
              Bring your Goodreads or StoryGraph shelf home. One CSV file,
              and your years of reading count on the shelves, the ledger,
              and the web.
            </p>
            <Link
              href="/settings/import"
              className="mt-2 inline-block text-sm text-gold underline-offset-4 hover:underline"
            >
              Import a CSV export
            </Link>
          </Section>

          <Section title="Account">
            {authEmail ? (
              <div>
                <p className="text-sm text-muted">{authEmail}</p>
                <button
                  onClick={signOut}
                  className="mt-2 text-sm text-muted underline-offset-4 hover:underline"
                >
                  Sign out
                </button>
              </div>
            ) : (
              <div>
                <p className="text-sm leading-6 text-muted">
                  Not signed in. An account keeps your data on every device.
                </p>
                <Link
                  href="/auth"
                  className="mt-2 inline-block text-sm text-gold underline-offset-4 hover:underline"
                >
                  Sign in or create an account
                </Link>
              </div>
            )}
          </Section>

          <Section title="Danger zone">
            <p className="text-sm leading-6 text-muted">
              This erases your card, shelves, ledger, and reading history
              from this device. Your Supabase account (if you have one) is
              not deleted.
            </p>
            {cleared ? (
              <p className="mt-3 text-sm text-gold">
                Cleared. Redirecting to the door.
              </p>
            ) : confirmClear ? (
              <div className="mt-3">
                <p className="text-sm font-semibold text-gold">
                  Are you sure? This cannot be undone.
                </p>
                <div className="mt-2 flex gap-3">
                  <button
                    onClick={clearAllData}
                    className="rounded-lg border border-gold px-4 py-2 text-sm font-semibold text-gold"
                  >
                    Yes, erase everything
                  </button>
                  <button
                    onClick={() => setConfirmClear(false)}
                    className="text-sm text-muted underline-offset-4 hover:underline"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <button
                onClick={() => setConfirmClear(true)}
                className="mt-3 rounded-lg border border-line px-4 py-2 text-sm text-muted hover:border-gold hover:text-ink"
              >
                Clear all data
              </button>
            )}
          </Section>

          <Section title="About">
            <p className="text-sm leading-6 text-muted">
              Bookquests · v0.1 · Built with Next.js and Supabase
            </p>
            <p className="mt-2 text-xs leading-5 text-muted">
              Book data from the Google Books API. Pool jackets curated by
              hand. 180 books across 15 shelves.
            </p>
          </Section>
        </div>
      )}

      <div className="mt-10 flex flex-col items-center gap-3">
        <Link href="/" className="text-muted underline-offset-4 hover:underline">
          Back to the door
        </Link>
      </div>
      <TabBar />
    </main>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-line bg-surface p-4">
      <h2 className="font-display text-lg font-semibold text-ink">{title}</h2>
      {children}
    </div>
  );
}
