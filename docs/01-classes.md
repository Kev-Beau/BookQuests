# Class Roster — writing pass, draft 1

Six classes, defined by why people read rather than by genre labels. Each class owns a family of genres (shelves) and two to three leans, which are the specific genres a reader drifts toward inside their family. Leans shift as the reader logs books. The class itself changes only when a different family takes over, which should be rare and should feel like an event.

Names live in one data file in the app, so none of them are expensive to change. Cultivator is the pick for the growth class.

Card copy is the text shown on the profile sheet under the class name. It follows the voice guide.

---

## Dreamer
**Reads for:** other worlds
**Shelves:** fantasy, science fiction, magical realism
**Leans:** Fantasy · Sci-fi · Myth & folklore

> You crave worlds with their own weather, their own laws, and their own maps. You see the door, and you open it.

## Sleuth
**Reads for:** the grip
**Shelves:** mystery, thriller, horror
**Leans:** Mystery · Thriller · Horror

> You need to know who did it, who's coming, and what's waiting at the end of the hall.

## Heartweaver
**Reads for:** people
**Shelves:** romance, contemporary, drama, literary fiction
**Leans:** Romance · Contemporary · Literary

> You read for people. What they want, what it costs to get it, and who they'll turn into if they get what they want.

## Sage
**Reads for:** understanding
**Shelves:** history, science, biography and memoir, narrative nonfiction
**Leans:** History · Science · Biography

> The world we live in is deeper and more interesting than any fictional universe could ever be. How we got here is the real story, and you want to read it all.

## Cultivator
**Reads for:** change
**Shelves:** self-improvement, money and finance, habits and productivity, health
**Leans:** Self-improvement · Money · Health & habits

> You read to become the best version of yourself. Money, habits, health, and work. You are the only one living this story, so how do you make it the best book on the shelf?

## Wayfarer
**Reads for:** variety
**Shelves:** none fixed; reads across families
**Leans:** none at first; leans form wherever the drift settles

> You read wide. A mystery this week, a history the next. No single shelf holds you, and none has to. The library is one room from where you stand. 

---

## Shared rank ladder (v1)

All genres share one ladder at launch. Ranks are earned per genre from logged, finished books. Thresholds are provisional and will be tuned once we see real data. The shape of the curve is deliberate: early ranks come fast so a new reader feels movement, and the top ranks take years, because a top title should mean something.

| Rank | Finished books in genre |
|---|---|
| Initiate | 1 |
| Adept | 5 |
| Keeper | 12 |
| Curator | 25 |
| Master | 50 |
| Librarian | 100 |

Per-class rank titles (a Sleuth's Keeper should sound different from a Sage's) are a later pass. Ship the shared ladder first.

## XP and levels

- A finished book earns 25 XP plus one XP per ten pages. A 150-page afternoon read earns 40; a 600-page doorstop earns 85.
- Cumulative XP to reach a level is 50 × level × (level − 1). Level 2 costs 100 XP, about two average books. Level 10 requires 4,500 XP, roughly ninety average books. Steady, not rushed.
- Formulas are provisional and live in one file (src/lib/xp.ts) so they tune in one place.

## Class evolution

- The quiz seeds affinities. Finished books outvote the quiz over time: every finished book counts for two rating points toward its genre's family.
- Affinity votes come from finishes only. Ratings never adjust affinity (decided; see docs/04): a disliked finish still says you walked to that shelf.
- The lean is the strongest genre inside the current family, and it can shift freely. Lean shifts are common and satisfying; class changes are rare and should feel like an event.
- The class evolves only when a challenger family outscores the current one by six or more combined points. A Wayfarer, having no dominant family, leaves when eight books pile up in one family.
- These margins live with the formulas in src/lib/player.ts.

## Bridge genres

Genres that sit between two families. These matter for branch-out quests and for leans forming in a neighboring class.

- Magical realism: Dreamer ↔ Heartweaver
- True crime: Sleuth ↔ Sage
- Narrative nonfiction: Sage ↔ Heartweaver
- Business memoir: Cultivator ↔ Sage

## Decisions folded in here

- Literary fiction lives in Heartweaver. Classics sort into families by content. Poetry sits with Wayfarer for now.
- YA is a cross-cutting lean available in every class, not a family of its own. A YA-lean Dreamer reads YA fantasy.
- Horror lives inside Sleuth as a lean.
- Everyone starts at Initiate in every genre. The quiz never assigns experience labels; ranks come from logged books only.
