"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import TabBar from "@/components/nav/TabBar";
import { SEED_POLLS, type Poll, type PollVote } from "@/data/polls";

const VOTES_KEY = "bookquests.poll-votes.v1";

interface VoteStore {
  [pollId: string]: 0 | 1;
}

function loadVotes(): VoteStore {
  try {
    const raw = window.localStorage.getItem(VOTES_KEY);
    return raw ? (JSON.parse(raw) as VoteStore) : {};
  } catch {
    return {};
  }
}

function saveVote(pollId: string, choice: 0 | 1): void {
  try {
    const votes = loadVotes();
    votes[pollId] = choice;
    window.localStorage.setItem(VOTES_KEY, JSON.stringify(votes));
  } catch {}
}

export default function PollsPage() {
  const [votes, setVotes] = useState<VoteStore>({});
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setVotes(loadVotes());
    setReady(true);
  }, []);

  function vote(pollId: string, choice: 0 | 1) {
    const updated = { ...votes, [pollId]: choice };
    setVotes(updated);
    try {
      window.localStorage.setItem(VOTES_KEY, JSON.stringify(updated));
    } catch {}
  }

  function totalVotes(poll: Poll, choice: 0 | 1): number {
    const base = poll.seedVotes[choice];
    const local = votes[poll.id] === choice ? 1 : 0;
    return base + local;
  }

  function hasVoted(pollId: string): boolean {
    return votes[pollId] !== undefined;
  }

  return (
    <main className="mx-auto w-full max-w-md px-4 pb-28 pt-10">
      <p className="mb-2 text-center font-display text-sm font-semibold uppercase tracking-[0.3em] text-gold">
        The community
      </p>
      <h1 className="text-center font-display text-3xl font-semibold text-ink">
        Book polls
      </h1>
      <p className="mt-2 text-center text-sm leading-6 text-muted">
        The reading community weighs in. One vote per poll, and the results
        update live.
      </p>

      {!ready && (
        <p className="mt-10 text-center text-muted">Loading polls.</p>
      )}

      {ready && (
        <div className="mt-8 space-y-6">
          {SEED_POLLS.map((poll) => {
            const voted = hasVoted(poll.id);
            const myVote = votes[poll.id];
            const a = totalVotes(poll, 0);
            const b = totalVotes(poll, 1);
            const total = a + b;
            const pctA = total > 0 ? Math.round((a / total) * 100) : 50;
            const pctB = total > 0 ? 100 - pctA : 50;
            return (
              <div
                key={poll.id}
                className="rounded-2xl border border-line bg-surface p-5"
              >
                <p className="text-center font-display text-lg font-semibold leading-snug text-ink">
                  {poll.question}
                </p>

                {voted ? (
                  <div className="mt-5">
                    <div className="space-y-3">
                      {poll.books.map((book, i) => {
                        const count = i === 0 ? a : b;
                        const pct = i === 0 ? pctA : pctB;
                        const isMine = myVote === i;
                        return (
                          <div key={i}>
                            <div className="flex items-baseline justify-between text-sm">
                              <span className={isMine ? "font-semibold text-ink" : "text-muted"}>
                                {book.title}
                                {isMine && <span className="ml-1.5 text-gold">✓ your vote</span>}
                              </span>
                              <span className="text-muted">{pct}%</span>
                            </div>
                            <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-line">
                              <div
                                className={`h-full rounded-full ${i === 0 ? "bg-gold" : "bg-forest"}`}
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                    <p className="mt-3 text-center text-xs text-muted">
                      {total} readers have voted.
                    </p>
                  </div>
                ) : (
                  <div className="mt-5 flex flex-col gap-3">
                    {poll.books.map((book, i) => (
                      <button
                        key={i}
                        onClick={() => vote(poll.id, i as 0 | 1)}
                        className="rounded-xl border border-line bg-background px-4 py-3 text-left text-sm font-semibold text-ink transition-colors hover:border-gold"
                      >
                        {book.title}
                        {book.author && (
                          <span className="block text-xs font-normal text-muted">
                            {book.author}
                          </span>
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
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
