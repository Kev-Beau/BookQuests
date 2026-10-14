// Enriches src/data/pool.ts with catalog data: cover URL, description,
// and the catalog's page count in place of our estimates.
//
// Run: node scripts/enrich-pool.mjs
// Reads the API key from .env.local. Safe to re-run: entries already
// carrying a coverUrl are skipped unless --force is passed.

import { readFileSync, writeFileSync } from "node:fs";

const FILE = new URL("../src/data/pool.ts", import.meta.url);
const ENV = new URL("../.env.local", import.meta.url);
const FORCE = process.argv.includes("--force");
const DELAY_MS = 120;

const key = readFileSync(ENV, "utf8")
  .match(/GOOGLE_BOOKS_API_KEY=(.+)/)?.[1]
  ?.trim();
if (!key) {
  console.error("No GOOGLE_BOOKS_API_KEY found in .env.local");
  process.exit(1);
}

const text = readFileSync(FILE, "utf8");
const lines = text.split("\n");

const entryRe =
  /^\s*\{ id: "(pool-[^"]+)", title: "((?:[^"\\]|\\.)*)", author: "((?:[^"\\]|\\.)*)", genre: "([^"]+)", pages: (\d+), intensity: (\d+)(.*)\},?\s*$/;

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

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

function pickMatch(items, book) {
  if (!items?.length) return null;
  const want = normalize(book.title);
  const scored = items.map((item) => {
    const info = item.volumeInfo ?? {};
    let score = 0;
    const title = normalize(info.title ?? "");
    if (title === want) score += 6;
    else if (want && title.startsWith(want)) score += 3;
    const author = (info.authors ?? []).join(", ").toLowerCase();
    const surname = book.author.split(" ").pop()?.toLowerCase() ?? "";
    if (surname && author.includes(surname)) score += 2;
    if (info.imageLinks?.thumbnail || info.imageLinks?.smallThumbnail)
      score += 2;
    if (info.description) score += 1;
    if (typeof info.pageCount === "number" && info.pageCount > 0) {
      score += 1;
      // Reject obviously wrong editions: a summary or audio tie-in whose
      // length is nowhere near the book we curated.
      const ratio = info.pageCount / book.pages;
      if (ratio < 0.6 || ratio > 1.8) score -= 3;
    }
    return { info, score };
  });
  scored.sort((a, b) => b.score - a.score);
  return scored[0].score > 0 ? scored[0].info : null;
}

async function fetchBook(book) {
  const q = encodeURIComponent(`${book.title} ${book.author}`);
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch(
        `https://www.googleapis.com/books/v1/volumes?q=${q}&maxResults=10&printType=books&langRestrict=en&country=US&key=${key}`
      );
      if (res.ok) {
        const data = await res.json();
        return pickMatch(data.items, book);
      }
      if (res.status === 429) {
        console.log(`  rate limited on "${book.title}", waiting 10s...`);
        await sleep(10000);
      }
    } catch {
      // Network hiccup; retry below.
    }
    await sleep(600);
  }
  return null;
}

const enriched = [];

async function main() {
  let matched = 0;
  const missed = [];

  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(entryRe);
    if (!m) continue;
    const [, id, title, author, genre, pages, intensity, tail] = m;
    if (!FORCE && tail.includes("coverUrl")) {
      matched++;
      continue;
    }

    const info = await fetchBook({ title, author });
    if (!info) {
      missed.push(`${title} (${author})`);
      console.log(`  miss: ${title}`);
      continue;
    }

    const pageCount =
      typeof info.pageCount === "number" && info.pageCount > 0
        ? info.pageCount
        : Number(pages);
    const cover =
      info.imageLinks?.thumbnail ?? info.imageLinks?.smallThumbnail ?? null;
    const rawDescription = info.description
      ? info.description.replace(/\s+/g, " ").trim()
      : null;
    // Trim at a sentence boundary, never mid-clause.
    let description = null;
    if (rawDescription) {
      if (rawDescription.length <= 500) {
        description = rawDescription;
      } else {
        const slice = rawDescription.slice(0, 500);
        const lastPeriod = Math.max(
          slice.lastIndexOf(". "),
          slice.lastIndexOf("! "),
          slice.lastIndexOf("? ")
        );
        description =
          lastPeriod > 40 ? slice.slice(0, lastPeriod + 1) : slice + "...";
      }
    }

    const parts = [
      `id: ${JSON.stringify(id)}`,
      `title: ${JSON.stringify(title)}`,
      `author: ${JSON.stringify(author)}`,
      `genre: ${JSON.stringify(genre)}`,
      `pages: ${pageCount}`,
      `intensity: ${intensity}`,
      `coverUrl: ${cover ? JSON.stringify(cover.replace("http://", "https://")) : "undefined"}`,
      `description: ${description ? JSON.stringify(description) : "undefined"}`,
    ];
    lines[i] = lines[i].replace(
      entryRe,
      `  { ${parts.join(", ")} },`
    );
    matched++;
    console.log(`  ok: ${title} (${pageCount}p)`);
    await sleep(DELAY_MS);
  }

  writeFileSync(FILE, lines.join("\n"));
  console.log(`\nDone. ${matched} entries enriched, ${missed.length} missed.`);
  if (missed.length) {
    console.log("Missed (untouched):");
    for (const title of missed) console.log(`  - ${title}`);
  }
}

main();
