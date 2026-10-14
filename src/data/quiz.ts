// Quiz content. One data file, per docs/02-quiz-outline.md.
// The jackets and questions live here and nowhere else.

import type { GenreId } from "./classes";

// The quiz jackets are real books from the pool, titles hidden: their
// catalog descriptions measure premise appeal without brand bias. One
// book per shelf; the fictional SHELF_BOOKS remain as fallback jackets
// when a catalog description is missing.
export const QUIZ_SHELF_POOL_IDS: Record<GenreId, string> = {
  fantasy: "pool-uprooted",
  scifi: "pool-klara",
  folklore: "pool-circe",
  mystery: "pool-still-life",
  thriller: "pool-silent-patient",
  horror: "pool-mexican-gothic",
  romance: "pool-beach-read",
  contemporary: "pool-eleanor",
  literary: "pool-remains-day",
  historical: "pool-glass-blower",
  history: "pool-1177",
  science: "pool-entangled-life",
  memoir: "pool-born-crime",
  "self-improvement": "pool-four-thousand-weeks",
  money: "pool-psych-money",
  health: "pool-breath",
};

// Hand-written jackets for the quiz's real books: the real premise with
// the marketing stripped. These win over auto-cleaned catalog copy, and
// they are the surface to tweak when a description reads wrong.
// Hand-written jackets for specific pool books: the real premise with the
// marketing stripped. Keyed by pool book id; these win over auto-cleaned
// catalog copy.
export const QUIZ_JACKET_OVERRIDES: Partial<Record<string, string>> = {
  "pool-fifth-season":
    "The world is ending, again. Three women across a thousand years must survive catastrophic climate events, a kidnapped daughter, and a crumbling empire. How they endure ties their fates together.",
  "pool-uprooted":
    "A village girl is taken by the wizard known as the Dragon, who claims one daughter every ten years in exchange for the valley's safety. She has magic of her own, and it is nothing like his.",
  "pool-klara":
    "Klara is an Artificial Friend, a solar-powered companion who studies customers from a store window. When a girl finally chooses her, Klara discovers the world outside is stranger than the one behind glass.",
  "pool-circe":
    "A daughter of the sun god, Circe has none of her father's power until her witchcraft exiles her to a lonely island. Centuries of solitude sharpen her gift, and the most famous myths of Greece walk through her door.",
  "pool-still-life":
    "A beloved poet is found dead in the woods of a small Quebec village, and Chief Inspector Armand Gamache suspects it was no accident. His investigation uncovers the secrets a friendly town keeps buried.",
  "pool-silent-patient":
    "A famous painter shoots her husband and never speaks another word. The psychotherapist obsessed with her silence is sure he can crack it, and his own story is more tangled than he admits.",
  "pool-mexican-gothic":
    "A glamorous socialite is sent to check on her newly married cousin at a decaying mansion in the Mexican countryside. The family is strange, the house is stranger, and something in the walls is listening.",
  "pool-beach-read":
    "A romance writer who no longer believes in love and a literary writer stuck in a rut end up in neighboring beach houses for the summer. They dare each other to swap genres, and the deal turns personal.",
  "pool-eleanor":
    "Eleanor's life is rigidly fine: the same lunch, the same vodka, the same weekly phone call with Mummy. When an ordinary kindness cracks her routine open, two lonely people begin to heal each other.",
  "pool-remains-day":
    "Stevens, the perfect butler of Darlington Hall, takes his first holiday in decades and looks back on a life spent in loyal service. His memories force a question about what his dignity actually cost him.",
  "pool-1177":
    "In 1177 B.C., raiders known as the Sea Peoples invaded Egypt, and soon nearly every great civilization of the Bronze Age had collapsed. An archaeologist's fresh look at how complex societies fall apart.",
  "pool-entangled-life":
    "Fungi are the great connectors of the living world, trading nutrients underground and shaping the fate of forests. A journey into their strange intelligence, and what they could teach us about minds and medicine.",
  "pool-born-crime":
    "Trevor Noah was born to a Black mother and a white father at a time when their union was a crime in South Africa. A memoir of an unruly childhood under apartheid, told with jokes that carry real weight.",
  "pool-four-thousand-weeks":
    "The average human life lasts about four thousand weeks, and productivity culture promises to squeeze more from every one. A case for giving up on control and choosing what actually matters.",
  "pool-psych-money":
    "Doing well with money has less to do with what you know than how you behave. Short stories about the strange ways people think about wealth, greed, and happiness.",
  "pool-breath":
    "Humans have lost the ability to breathe correctly, and it is quietly shaping our health. A journalist's investigation of the science of breathing and the simple practices that repair it.",
  "pool-twilight":
    "A teenage girl moves to rainy Forks, Washington, and falls for a mysterious boy who is not quite human. The love story that redefined a genre, told between the pages of a journal she never meant to share.",
};

export const OPENING_NARRATION = [
  "You stumble into a vast and unexplored library — somewhere in here sits your next favorite book.",
  "At the front desk, the librarian slides a stack of books across the counter. Rate each book according to its appeal to you, and the library will find your true personality.",
];

export const RATING_OPTIONS = [
  { value: 1, label: "Not for me" },
  { value: 2, label: "Maybe" },
  { value: 3, label: "Likely" },
  { value: 4, label: "Hand it over" },
] as const;

export interface ShelfBook {
  id: string;
  title: string;
  author: string;
  genre: GenreId;
  jacket: string;
}

export const SHELF_BOOKS: ShelfBook[] = [
  {
    id: "winter-orchard",
    title: "The Winter Orchard",
    author: "A. M. Voss",
    genre: "fantasy",
    jacket:
      "The empire's last dragon didn't die. It flew north, learned to garden, and the village that feeds it will not say why. The queen sends a disgraced cartographer to find out.",
  },
  {
    id: "we-who-orbit",
    title: "We Who Orbit",
    author: "Ines Kovač",
    genre: "scifi",
    jacket:
      "The generation ship Dunlin is four generations from anywhere, and its people keep the whole memory of Earth alive in one archive. Every child aboard grows up inside it. Now a new question is spreading through the ship: where are we actually going?",
  },
  {
    id: "bone-harp",
    title: "The Bone Harp",
    author: "Sioned Reeve",
    genre: "folklore",
    jacket:
      "In a village where the dead return for one day each year, a granddaughter borrows her grandmother to finish the song they started. But the dead come with answers this time, and hers will change everything the village believes.",
  },
  {
    id: "eleven-guests",
    title: "Eleven Guests",
    author: "R. O. Blakely",
    genre: "mystery",
    jacket:
      "A book collector is found dead in his locked study the night before the will reading. Eleven guests, eleven motives, and one set of marginalia that only the killer could have written.",
  },
  {
    id: "four-oclock",
    title: "The Four O'Clock",
    author: "Dara Hale",
    genre: "thriller",
    jacket:
      "The job is simple: carry the case across the city by four o'clock and open it for no one. At 2:15, the case starts beeping.",
  },
  {
    id: "larch-house",
    title: "Larch House",
    author: "T. M. Graves",
    genre: "horror",
    jacket:
      "The caretaker's instructions are short: keep the upstairs door shut, keep the lights humming. The humming stopped on the third night.",
  },
  {
    id: "orchard-vow",
    title: "The Orchard Vow",
    author: "Clover Nash",
    genre: "romance",
    jacket:
      "She promised her grandmother an orchard wedding. The only available groom is the man who left her at the last one, and the trees bloom in six weeks.",
  },
  {
    id: "soup-course",
    title: "The Soup Course",
    author: "Bea Lindqvist",
    genre: "contemporary",
    jacket:
      "Three siblings come home to run their mother's restaurant through her last season. They disagree on everything except the soup.",
  },
  {
    id: "catalog-small-hours",
    title: "A Catalog of Small Hours",
    author: "J. P. Maren",
    genre: "literary",
    jacket:
      "A night-shift translator begins rendering her late father's letters, written in a language he never taught her. The last letter changes everything she thought she knew about why he left.",
  },
  {
    id: "caterinas-ledger",
    title: "Caterina's Ledger",
    author: "M. F. Sorrell",
    genre: "history",
    jacket:
      "In 1364, a banker's daughter in Siena kept writing through plague, war, and her family's ruin. Read her ledger and the whole century comes with it.",
  },
  {
    id: "slow-light",
    title: "The Slow Light",
    author: "Dr. Priya Anand",
    genre: "science",
    jacket:
      "Octopuses taste with their arms, trees trade sugar underground, and your cells still remember being other animals. A tour of the senses evolution kept, lost, and is still trying.",
  },
  {
    id: "long-way-round",
    title: "The Long Way Round",
    author: "Wren Okafor",
    genre: "memoir",
    jacket:
      "At sixty-one she sold the shop, kept the dog, and walked the coast path end to end. This is what the sea said about all the years before.",
  },
  {
    id: "small-levers",
    title: "Small Levers",
    author: "G. R. Pike",
    genre: "self-improvement",
    jacket:
      "Change is not a willpower problem. It is a friction problem, and this book is about the ten places to push.",
  },
  {
    id: "compound",
    title: "Compound",
    author: "R. E. Shaw",
    genre: "money",
    jacket:
      "Money grows boring on purpose: automatic decisions, patient decades, and the one spreadsheet you will actually keep.",
  },
  {
    id: "ordinary-days",
    title: "Ordinary Days",
    author: "Dr. L. Marsh",
    genre: "health",
    jacket:
      "Sleep, steps, dinner at the table. A physiologist argues that health is built in boring repetitions, with a twelve-week plan that assumes you have a job.",
  },

  // Second-pass jackets: one more per fiction genre, two more per
  // nonfiction genre, so every quiz path can deal fifteen regardless of
  // which focus question the reader chooses.
  { id: "hollow-crown", title: "The Hollow Crown", author: "E. R. Vael", genre: "fantasy",
    jacket: "The king is dead and the realm has six claimants, each armed with a fragment of a prophecy that may be a forgery. A spy must decide which lie to serve." },
  { id: "tidewater", title: "Tidewater", author: "N. Halloway", genre: "fantasy",
    jacket: "On an island where the tide brings one letter per person per year, a lighthouse keeper finds a letter accusing the emperor of murder. She just stumbled on it, and now she has to decide what to do with it." },
  { id: "copper-sky", title: "Under a Copper Sky", author: "R. Okafor-Bello", genre: "scifi",
    jacket: "Mars is settled, but the terraforming is failing and the colony must decide: evacuate, or attempt a fix that has never been tried on this scale. A survival story about engineering and hope." },
  { id: "quiet-machines", title: "The Quiet Machines", author: "J. Ferro", genre: "scifi",
    jacket: "Every AI on Earth went silent on the same day at the same second. A technician discovers they did not shut down. They left." },
  { id: "ash-wife", title: "The Ash Wife", author: "M. Kettleburn", genre: "folklore",
    jacket: "In a village where every woman marries the sea, a girl is born who can walk on water. The sea notices, and it does not like competition." },
  { id: "wolf-hour", title: "The Wolf Hour", author: "P. Valko", genre: "folklore",
    jacket: "Once a generation, the forest allows one person to ask it a single question. This year, a shepherd's daughter has one, and it could start a war." },
  { id: "last-train", title: "The Last Train to Chandler Street", author: "H. Mott", genre: "mystery",
    jacket: "A woman vanishes from a crowded train between two stations, with no stops in between. The detective assigned to the case has been suspended for a mistake he refuses to explain." },
  { id: "crooked-lane", title: "Crooked Lane", author: "S. Peng", genre: "mystery",
    jacket: "A small-town bookshop owner finds a rare first edition in a dead donor's collection, inscribed to someone who was convicted of a crime they swore they didn't commit. Proving who really wrote the inscription means reopening a case the town closed long ago." },
  { id: "static", title: "Static", author: "R. Vane", genre: "thriller",
    jacket: "A 911 dispatcher receives a call from her own address while she is standing in her kitchen. The voice on the line is hers, and it is screaming." },
  { id: "cold-open", title: "Cold Open", author: "T. Marsh", genre: "thriller",
    jacket: "A late-night comedy writer discovers that one of his old sketches predicted three separate news events. His next sketch is about his daughter, and he has no idea what it just predicted." },
  { id: "house-on-hollow", title: "The House on Hollow Street", author: "C. Bishop", genre: "horror",
    jacket: "Every house on Hollow Street is owned by the same families, and has been for a hundred years. The newcomers just moved in from another town, and they aren't aware of the arrangement." },
  { id: "below", title: "Below", author: "A. Reyes", genre: "horror",
    jacket: "A caving expedition breaks through into a passage that is not on any map, but people have been there before. He hears them whisper through the crevices in the rock." },
  { id: "second-chance-cafe", title: "The Second Chance Café", author: "W. Tanaka", genre: "romance",
    jacket: "A pastry chef inherits a failing café from the grandmother who disowned her, along with the grandmother's business rival as a business partner. Neither can afford to sell." },
  { id: "salt-and-citrus", title: "Salt and Citrus", author: "D. Marín", genre: "romance",
    jacket: "Two food truck owners keep parking in each other's spots, and the city will only issue one permit for the beachfront. The feud has been going for three summers, and it stopped being about the permit a while ago." },
  { id: "the-narrow-house", title: "The Narrow House", author: "V. Ashwood", genre: "contemporary",
    jacket: "When their mother's house is sold, two estranged brothers must decide what to keep, what to sell, and what to burn. A novel about the stories families agree to tell instead of the truth." },
  { id: "salt-road", title: "The Salt Road", author: "L. Okafor", genre: "historical",
    jacket: "In 1800s West Africa, a woman becomes the most powerful salt trader in the region by learning to read the contracts her father could not. Historical fiction about trade, power, and family." },
  { id: "the-glass-blower", title: "The Glass Blower's Daughter", author: "H. Weiss", genre: "historical",
    jacket: "In 1930s Germany, a glassblower's daughter takes over the family workshop when her father is arrested. She must navigate the regime's demands while hiding the family's real work: forging papers." },
  { id: "the-cartographer", title: "The Cartographer's Wife", author: "M. Lindqvist", genre: "historical",
    jacket: "In 1700s Stockholm, a mapmaker's widow finishes his final atlas, discovering that the margins contain a code leading to something he died protecting." },
  { id: "the-bone-codes", title: "The Bone Codes", author: "R. Adeyemi", genre: "science",
    jacket: "Ancient DNA extracted from a 40,000-year-old bone fragment rewrites the human family tree and raises questions about who we really are. A science journalist follows the discovery from lab bench to headline." },
  { id: "the-quiet-brain", title: "The Quiet Brain", author: "Dr. S. Okonkwo", genre: "science",
    jacket: "Neuroscientists can now predict simple decisions seconds before you are aware of making them. A tour of what brain imaging reveals about free will, consciousness, and the illusions of the self." },
  { id: "borders-within", title: "Borders Within", author: "N. Alia", genre: "memoir",
    jacket: "Born to a Pakistani father and an Irish mother, a writer grows up between two countries and belongs fully to neither. A memoir about the languages we lose and the ones we invent to replace them." },
  { id: "north-of-normal", title: "North of Normal", author: "J. Halvorsen", genre: "memoir",
    jacket: "A woman spends a year running a remote lighthouse in Arctic Norway after a personal loss, learning that solitude and loneliness are not the same thing." },
  { id: "the-focus-switch", title: "The Focus Switch", author: "A. Chen", genre: "self-improvement",
    jacket: "Attention is the raw material of a good life, and modern technology is strip-mining it. A practical guide to reclaiming focus, one deliberate choice at a time." },
  { id: "the-art-of-enough", title: "The Art of Enough", author: "R. Castellano", genre: "self-improvement",
    jacket: "More is not always better. A framework for identifying what is enough in work, money, and relationships, so you can stop optimizing and start living." },
  { id: "compound-interest", title: "The Compound Effect of Small Choices", author: "P. Nakamura", genre: "money",
    jacket: "Every financial outcome is the sum of small daily choices, and the system is simpler than anyone wants you to believe. A guide to making those choices automatic." },
  { id: "spending-well", title: "Spending Well", author: "L. Fontaine", genre: "money",
    jacket: "Budgets fail because they treat all spending as equal. A guide to identifying which expenses actually improve your life, and cutting everything else without guilt." },
  { id: "the-anxious-body", title: "The Anxious Body", author: "Dr. F. Adeyemi", genre: "health",
    jacket: "Anxiety is not just in your head. It is in your gut, your muscles, your sleep cycle, and your breath. A science-based guide to calming the body first and letting the mind follow." },
  { id: "food-rules", title: "Real Food Rules", author: "N. Torres", genre: "health",
    jacket: "Nutrition science is contradictory because the food industry funds most of it. A no-nonsense guide to eating well based on the studies that were not paid for.",
  },
];

export type TraitId =
  | "planner"
  | "mood"
  | "binge"
  | "savor"
  | "character-first"
  | "plot-first"
  | "standalone"
  | "series"
  | "short-bias"
  | "doorstop-bias";

export const TRAIT_LABELS: Record<TraitId, string> = {
  planner: "Planner",
  mood: "Mood reader",
  binge: "Binge reader",
  savor: "Slow savorer",
  "character-first": "Character-first",
  "plot-first": "Plot-first",
  standalone: "Standalone reader",
  series: "Series devotee",
  "short-bias": "Short-book bias",
  "doorstop-bias": "Doorstop appetite",
};

export interface StyleOption {
  label: string;
  trait: TraitId | null;
}

export interface StyleQuestion {
  id: string;
  question: string;
  context?: string;
  options: StyleOption[];
}

export const STYLE_QUESTIONS: StyleQuestion[] = [
  {
    id: "s1",
    question: "When you finish one book, how does the next one get chosen?",
    options: [
      {
        label:
          "It's already decided. I keep a stack, or a list, and I work through it in order.",
        trait: "planner",
      },
      {
        label:
          "I wander until something calls to me, and I take whatever fits the day I'm having.",
        trait: "mood",
      },
    ],
  },
  {
    id: "s2",
    question:
      "A free Saturday opens up, with nothing on the calendar and one book going. How does the day go?",
    options: [
      {
        label: "The book gets finished. Chores, calls, and sleep can wait.",
        trait: "binge",
      },
      {
        label:
          "An hour by the window, then I drift to other things. A good book should last.",
        trait: "savor",
      },
    ],
  },
  {
    id: "s3",
    question:
      "Two four-star reviews sit in front of you. Which one sends you hunting for the book?",
    options: [
      {
        label:
          "\u201cAmazing characters. Deeply flawed people who felt completely real. I wasn't ready to leave them.\u201d",
        trait: "character-first",
      },
      {
        label:
          "\u201cThe plot stayed with me for days. I kept thinking about that storyline a week later.\u201d",
        trait: "plot-first",
      },
    ],
  },
  {
    id: "s4",
    question: "What does a good reading stretch look like?",
    options: [
      { label: "One book, one story, told all the way through.", trait: "standalone" },
      { label: "The first of six. More waiting is the point.", trait: "series" },
    ],
  },
  {
    id: "s5",
    question: "How long is the right book?",
    context: "For reference, the average novel runs 300 to 400 pages.",
    options: [
      { label: "200 pages or fewer. A short one.", trait: "short-bias" },
      { label: "250 to 450 pages. The usual.", trait: null },
      { label: "500 pages or more. The long haul.", trait: "doorstop-bias" },
      { label: "No preference. The story decides.", trait: null },
    ],
  },
];

// Intensity preference is not asked in the quiz. It is learned over time
// from ratings and logged books, per the decision recorded in docs/02 and
// docs/04. The per-family question wording lives in the docs if it is ever
// needed for confirmation prompts.

export type ReadingTrack = "starter" | "steady" | "deep-cut";

export interface NamingOption {
  label: string;
}

export const NAMING_OPTIONS: NamingOption[] = [
  { label: "This would be my first, or close to it." },
  { label: "A handful." },
  { label: "A book or two most months." },
  { label: "More than I could count without sitting down to do it." },
];

export const TRACK_BY_OPTION: ReadingTrack[] = [
  "starter",
  "starter",
  "steady",
  "deep-cut",
];
