"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import TabBar from "@/components/nav/TabBar";
import PollCard from "@/components/home/PollCard";
import { SEED_POLLS } from "@/data/polls";
import { loadVotes, saveVote, type VoteStore } from "@/lib/polls";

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
    saveVote(pollId, choice);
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
          {SEED_POLLS.map((poll) => (
            <PollCard key={poll.id} poll={poll} votes={votes} onVote={vote} />
          ))}
        </div>
      )}

      <div className="mt-10 flex flex-col items-center gap-3">
        <Link href="/" className="text-muted underline-offset-4 hover:underline">
          Back to home
        </Link>
      </div>
      <TabBar />
    </main>
  );
}
