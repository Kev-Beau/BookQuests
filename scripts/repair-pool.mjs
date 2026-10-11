// One-off repair: restores curated page counts that kept collapsing to
// wrong editions, and re-fetches the handful of entries whose stored
// descriptions came back in another language. Kept for reruns if the
// catalog drifts again.

import { readFileSync, writeFileSync } from "node:fs";

const FILE = new URL("../src/data/pool.ts", import.meta.url);
const ENV = new URL("../.env.local", import.meta.url);

const key = readFileSync(ENV, "utf8")
  .match(/GOOGLE_BOOKS_API_KEY=(.+)/)?.[1]
  ?.trim();

// Curated page counts for books whose catalog matches keep returning
// wrong editions (summaries, tie-ins, split volumes).
const PAGES_OVERRIDES = {
  "pool-sapiens": 443,
  "pool-four-thousand-weeks": 288,
  "pool-rich-dad": 336,
  "pool-intelligent-investor": 640,
  "pool-poppy-war": 544,
  "pool-penelopiad": 199,
  "pool-along-spider": 465,
  "pool-turn-screw": 276,
  "pool-notebook": 214,
  "pool-less": 272,
  "pool-random-walk": 416,
};

const REFETCH_IDS = [
  "pool-circe",
  "pool-daisy-jones",
  "pool-tomorrow-x3",
  "pool-kite-runner",
  "pool-defending-jacob",
];

function looksEnglish(text) {
  if (!text) return false;
  const words = (text.slice(0, 300).match(/\b(the|and|of|a|in|to|is|was|for)\b/gi) ?? [])
    .length;
  return words >= 3;
}

function normalize(text) {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9 ]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^(the|a|an) /, "");
}

async function fetchItems(book) {
  const q = encodeURIComponent(`${book.title} ${book.author}`);
  const res = await fetch(
    `https://www.googleapis.com/books/v1/volumes?q=${q}&maxResults=10&printType=books&langRestrict=en&country=US&key=${key}`
  );
  if (!res.ok) return [];
  const data = await res.json();
  return data.items ?? [];
}

let text = readFileSync(FILE, "utf8");

// 1. Restore page overrides.
let restored = 0;
for (const [id, pages] of Object.entries(PAGES_OVERRIDES)) {
  const re = new RegExp(`(id: "${id}"[^}]*pages: )(\\d+)`);
  const m = text.match(re);
  if (m && Number(m[2]) !== pages) {
    text = text.replace(re, `$1${pages}`);
    restored++;
  }
}
console.log(`page counts restored: ${restored}`);

// 2. Publisher-line descriptions carry no information; drop them to the
// vouch fallback.
let dropped = 0;
text = text.replace(
  /description: "Originally published[^"]*"/g,
  () => {
    dropped++;
    return "description: undefined";
  }
);
console.log(`publisher-line descriptions dropped: ${dropped}`);

// 3. Refetch non-English descriptions.
const entryRe =
  /\{ id: "(pool-[^"]+)", title: "((?:[^"\\]|\\.)*)", author: "((?:[^"\\]|\\.)*)", genre: "([^"]+)", pages: (\d+), intensity: (\d+), coverUrl: (null|"(?:[^"\\]|\\.)*"), description: ((?:null|"(?:[^"\\]|\\.)*")) \}/;

for (const id of REFETCH_IDS) {
  const m = text.match(new RegExp(entryRe.source.replace("pool-", id.slice(6)) + ""));
  const lineMatch = text.match(
    new RegExp(`\\{ id: "${id}"[^}]*\\}`)
  );
  if (!lineMatch) {
    console.log(`not found: ${id}`);
    continue;
  }
  const line = lineMatch[0];
  const title = line.match(/title: "((?:[^"\\]|\\.)*)"/)?.[1] ?? "";
  const author = line.match(/author: "((?:[^"\\]|\\.)*)"/)?.[1] ?? "";
  const items = await fetchItems({ title, author });

  let best = null;
  for (const item of items) {
    const info = item.volumeInfo ?? {};
    if (!info.description) continue;
    if (looksEnglish(info.description)) {
      best = info;
      break;
    }
  }

  if (best) {
    const newDescription = JSON.stringify(
      best.description.replace(/\s+/g, " ").trim().slice(0, 500)
    );
    text = text.replace(line, line.replace(/description: (?:"(?:[^"\\]|\\.)*"|null)/, `description: ${newDescription}`));
    console.log(`refetched: ${title} — English description found.`);
  } else {
    text = text.replace(line, line.replace(/description: (?:"(?:[^"\\]|\\.)*"|null)/, "description: undefined"));
    console.log(`refetched: ${title} — no English description; desk will vouch.`);
  }
  await new Promise((r) => setTimeout(r, 400));
}

writeFileSync(FILE, text);
console.log("repair done.");
