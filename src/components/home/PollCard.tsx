"use client";

import type { Poll } from "@/data/polls";
import { pollCounts, type VoteStore } from "@/lib/polls";

// One poll card: vote buttons before voting, result bars after.
export default function PollCard({
  poll,
  votes,
  onVote,
}: {
  poll: Poll;
  votes: VoteStore;
  onVote: (pollId: string, choice: 0 | 1) => void;
}) {
  const voted = votes[poll.id] !== undefined;
  const myVote = votes[poll.id];
  const { counts, total, pcts } = pollCounts(poll, votes);

  return (
    <div className="rounded-2xl border border-line bg-surface p-5">
      <p className="text-center font-display text-lg font-semibold leading-snug text-ink">
        {poll.question}
      </p>

      {voted ? (
        <div className="mt-5">
          <div className="space-y-3">
            {poll.books.map((book, i) => {
              const pct = pcts[i];
              const isMine = myVote === i;
              return (
                <div key={i}>
                  <div className="flex items-baseline justify-between text-sm">
                    <span
                      className={
                        isMine ? "font-semibold text-ink" : "text-muted"
                      }
                    >
                      {book.title}
                      {isMine && (
                        <span className="ml-1.5 text-gold">✓ your vote</span>
                      )}
                    </span>
                    <span className="text-muted">{pct}%</span>
                  </div>
                  <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-line">
                    <div
                      className={`h-full rounded-full ${
                        i === 0 ? "bg-gold" : "bg-forest"
                      }`}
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
              onClick={() => onVote(poll.id, i as 0 | 1)}
              className="rounded-xl border border-line bg-background px-4 py-3 text-left text-sm font-semibold text-ink transition-colors hover:border-gold"
            >
              {book.title}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
