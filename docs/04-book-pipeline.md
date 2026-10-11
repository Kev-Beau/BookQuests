# Book Pipeline — decisions

How books enter the app, get tagged, get recommended, and get rated.

## Catalog source

- Google Books API is the primary catalog: free key, strong covers, page counts, descriptions, coverage.
- Open Library is the fallback for gaps (small press, translations, older editions).
- When a book is logged, the app saves a local copy in our own database. Core flows never depend on a live API call. Our table grows as people read.
- Logging goes through search: type a title, pick the result from a cover list. Books that appear in no catalog get a manual entry form (title, author, page count) and are flagged as unverified.

## Genre tagging

Class, leans, ranks, and XP all depend on knowing a book's genre, and external catalogs are bad at it. Every book gets one of our fifteen genres, in three tiers:

1. **Hand-tagged:** everything on a curated shelf gets a human tag. A few hundred books at launch.
2. **Auto-mapped:** long-tail logged books run through a mapping table that translates catalog categories into our genres ("Fiction / Fantasy / Epic" to fantasy). Auto tags are marked as such so they can be audited later.
3. **User flags:** deferred. If wrong-tag complaints show up in practice, a flag control goes on the book page and feeds a review queue. Built only if the problem appears.

## Curated shelves

- **Class-level for v1:** six shelves, roughly twenty books each, ordered gateway to deep cuts. The same shelf recommends different books to a new reader and a Master. Each entry gets a one-line reason in the app's voice.
- **Lean-level comes later:** per-lean lists layer onto the same books once class shelves exist.
- **Bridge pools:** small curated pools (five to ten books) for each bridge genre, feeding branch-out quests.
- **Quiz mapping:** each of the fifteen fake jackets maps to three real books, so the result screen can say "you pulled The Winter Orchard off the shelf; start here."

## Recommendations

- **v1:** starter shelves, quiz mapping, and filters (length preference, quest track).
- **v1.5:** "more like this" from shared genre tags and accumulated user ratings.
- **v2:** history import from StoryGraph and Goodreads.
- **v3:** collaborative filtering ("readers like you") once the data supports it.

## Learned preferences

Intensity (how dark, how epic, how steamy, how rigorous) is not asked at onboarding. It is learned per genre from what a user finishes and how they rate it, starting with hand-tagged curated books and widening as tagging covers more of the catalog. Same principle as finisher-versus-abandoner and rereading: the profile is earned from behavior, never assigned by a questionnaire.

## Ratings

- Five stars with labels shown while picking: Not for me / It was fine / Liked it / Really liked it / New favorite.
- No half-stars at launch. They add precision without information at our data size.
- **Ratings never touch XP or affinity (decided).** XP rewards pages finished; affinity votes come from finishes alone. A "Not for me" romance counts on the profile exactly like a five-star one, because affinity measures which shelves you walk to, not how each visit felt. Ratings feed recommendations (v1.5 "more like this") and learned intensity later, and they do it with clean hands: nothing about XP or class is at stake in a rating, so there is no reason to give one dishonestly.
- **DNF is a separate action and does nothing to the ledger (decided).** No XP, no affinity vote. Finishing is the unit of progress, and abandoning is not a verdict, sometimes it is just the wrong week. DNF counts still stand in for the finisher-versus-abandoner trait, learned from behavior instead of self-report.

## Review pipeline

- Deferred. Curation lives as seed data files in the repository, reviewed through git. At launch the review department is one person.
- A small admin queue (tag flags, user shelf suggestions, untagged books) gets built when a real community produces real volume, not before.
