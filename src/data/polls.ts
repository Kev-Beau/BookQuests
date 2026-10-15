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
      { title: "Fourth Wing", author: "Rebecca Yarros" },
      { title: "It's overhyped — skip it", author: "" },
    ],
    seedVotes: [47, 23],
    createdAt: "2025-01-01",
  },
  {
    id: "poll-hobbit-vs-lotr",
    question: "The Hobbit or The Fellowship of the Ring — which is the better starting point?",
    books: [
      { title: "The Hobbit", author: "J. R. R. Tolkien" },
      { title: "The Fellowship of the Ring", author: "J. R. R. Tolkien" },
    ],
    seedVotes: [31, 42],
    createdAt: "2025-01-01",
  },
  {
    id: "poll-hype-atomic",
    question: "Does Atomic Habits actually change behavior, or is it just a habit-forming book about habits?",
    books: [
      { title: "It works — the system sticks", author: "James Clear" },
      { title: "Overhyped — a blog post stretched to 300 pages", author: "" },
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
