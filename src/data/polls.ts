// Community polls: head-to-head book comparisons and hype checks.
// Seeded by the developer via this data file; user-created polls arrive
// with auth and the community layer. Votes are stored per device until
// accounts allow per-user tracking.

export interface Poll {
  id: string;
  question: string;
  books: [PollBook, PollBook];
  // Pre-seeded vote counts so polls don't start at zero.
  seedVotes: [number, number];
  createdAt: string;
}

export interface PollBook {
  title: string;
  author: string;
}

export interface PollVote {
  pollId: string;
  choice: 0 | 1;
  votedAt: string;
}

export const SEED_POLLS: Poll[] = [
  {
    id: "poll-hype-fourth-wing",
    question: "Does Fourth Wing live up to the social media hype?",
    books: [
      { title: "Yes, it lives up to the hype", author: "" },
      { title: "No, it's overhyped", author: "" },
    ],
    seedVotes: [47, 23],
    createdAt: "2025-01-01",
  },
  {
    id: "poll-hobbit-vs-lotr",
    question: "Which is the better starting point for Tolkien?",
    books: [
      { title: "The Hobbit", author: "" },
      { title: "The Fellowship of the Ring", author: "" },
    ],
    seedVotes: [31, 42],
    createdAt: "2025-01-01",
  },
  {
    id: "poll-hype-atomic",
    question: "Does Atomic Habits actually change behavior?",
    books: [
      { title: "Yes, the system sticks", author: "" },
      { title: "Overhyped", author: "" },
    ],
    seedVotes: [38, 19],
    createdAt: "2025-01-01",
  },
  {
    id: "poll-court-thorns",
    question: "A Court of Thorns and Roses: romance first or fantasy first?",
    books: [
      { title: "Romance first — the fantasy is set dressing", author: "" },
      { title: "Fantasy first — the romance is a bonus", author: "" },
    ],
    seedVotes: [28, 35],
    createdAt: "2025-01-01",
  },
];
