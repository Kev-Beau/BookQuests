// Shared title/author matching, per docs/04. Two records are "the same
// edition" when their normalized title and lead author's surname agree.
// Used by the search route's edition collapsing and by CSV import's
// duplicate detection.

export function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9 ]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^(the|a|an) /, "");
}

export function authorKey(author: string): string {
  const first = author.split(",")[0].trim();
  const parts = first.split(" ").filter(Boolean);
  return parts.length ? parts[parts.length - 1].toLowerCase() : "";
}

export function matchKey(title: string, author: string): string {
  return `${normalize(title)}::${authorKey(author)}`;
}

// Goodreads titles carry series suffixes — "Dune (Dune, #1)" — that block
// pool, catalog, and dedupe matching against bare-title records. Stripping
// the trailing parenthetical recovers the bare title; a title that is only
// a parenthetical keeps its original form.
export function stripSeriesSuffix(title: string): string {
  return title.replace(/\s*\([^)]*\)\s*$/, "").trim() || title.trim();
}

// 32-bit FNV-1a, rendered as eight hex digits. Deterministic, so an
// import without source ids produces stable book ids that collide safely
// on re-import.
export function fnv1a(text: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}
