# Ask the Front Desk — recommendations

The recommendation flow: a small quiz, then the library picks a book and
slides it across. Results land in the stack. Friend recommendations are
deferred until accounts exist (the passed-note mechanic is designed in
docs/05 discussions when needed).

## The quiz (four taps of intent)

1. **What are you reading for?** Five options, one per family:
   - To leave. Another world. (Dreamer)
   - For the grip. (Sleuth)
   - For the people. (Heartweaver)
   - To understand. (Sage)
   - To change something. (Cultivator)
2. **Which shelf?** The three genres of the chosen family, plus "Librarian's choice," which lets the desk pick within the family.
3. **How intense?** One shared five-step slider, plain wording: lighthearted and easy to digest, calm and comfortable, balanced, fairly intense, intense and wild.
4. **How long?** Short (under 300), average (300 to 450), long (450 and up), or no preference. Prefilled intent from the naming answer in a later pass; manual for now.

## Selection

From the pool: filter to the chosen shelf, remove anything already
finished, stacked, or buried, then score:

- Intensity closeness: up to 5 points (2 per step of distance, inverted).
- Length match: exact class 3 points, adjacent class 1 point, no
  preference flattens to 2 for all.
- Highest score slides across. "Ask again" serves the next candidate;
  "Not tonight" buries the pick for good.

If the shelf has no unburied candidates: the desk says so and offers the
whole family instead.

## The pool (first drafts, awaiting veto)

One hundred eighty real books, twelve per genre, each with page count and
an intensity rating on the shared scale (1 lighthearted, 5 wild). The list
lives in src/data/pool.ts. Every entry is a draft for a veto-and-swap
session; the pool deepens over time and, eventually, reader ratings
promote the well-loved.

Covers come from the catalog at ask time, best effort. No cover just
means a plain spine on the table.
