// Poll votes, stored per device until accounts allow per-user tracking.
// Shared by the polls page and the Lobby's at-a-glance poll cards.

import type { Poll } from "@/data/polls";

const VOTES_KEY = "bookquests.poll-votes.v1";

export interface VoteStore {
  [pollId: string]: 0 | 1;
}

export function loadVotes(): VoteStore {
  try {
    const raw = window.localStorage.getItem(VOTES_KEY);
    return raw ? (JSON.parse(raw) as VoteStore) : {};
  } catch {
    return {};
  }
}

export function saveVote(pollId: string, choice: 0 | 1): void {
  try {
    const votes = loadVotes();
    votes[pollId] = choice;
    window.localStorage.setItem(VOTES_KEY, JSON.stringify(votes));
  } catch {
    // Storage refused; the vote stands for the session only.
  }
}

// Seeded counts plus the local vote, so polls never read as empty.
export function pollCounts(
  poll: Poll,
  votes: VoteStore
): { counts: [number, number]; total: number; pcts: [number, number] } {
  const mine = votes[poll.id];
  const a = poll.seedVotes[0] + (mine === 0 ? 1 : 0);
  const b = poll.seedVotes[1] + (mine === 1 ? 1 : 0);
  const total = a + b;
  const pctA = total > 0 ? Math.round((a / total) * 100) : 50;
  return { counts: [a, b], total, pcts: [pctA, 100 - pctA] };
}
