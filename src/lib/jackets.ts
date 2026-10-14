// Catalog jacket copy arrives wrapped in marketing: award banners,
// celebrity blurbs, bestseller claims, "now available" notes. The quiz
// wants the story underneath. cleanJacket strips the noise and keeps
// concrete narrative sentences, trimmed to quiz length.

const NOISE =
  /bestseller|bestselling|winner of|award|prize|new york times|sunday times|author of|now available|now in paperback|originally published|anniversary edition|introduction by|afterword by|foreword by/i;

// More than half the letters uppercase = edition banner or award
// listing, even when celebrity names break the streak.
function isBanner(sentence: string): boolean {
  const letters = sentence.replace(/[^A-Za-z]/g, "");
  if (letters.length < 8) return false;
  const upper = letters.replace(/[^A-Z]/g, "").length;
  return upper / letters.length > 0.7;
}

function tidy(text: string): string {
  return text
    .replace(/\*+/g, " ")
    .replace(/•/g, ". ")
    .replace(/\s\.\s\.\s\./g, " ... ")
    .replace(/\s+/g, " ")
    .trim();
}

export function cleanJacket(description: string, maxChars = 200): string {
  const text = tidy(description);
  // Split into rough sentences, keeping fragments together around
  // ellipses and quote marks.
  const sentences = text.split(/(?<=[.!?])\s+(?=[^"])/);
  const kept: string[] = [];
  let length = 0;
  for (const sentence of sentences) {
    const trimmed = sentence.trim();
    if (!trimmed) continue;
    // Drop marketing noise: banners, award lines, attributed blurbs.
    if (NOISE.test(trimmed)) continue;
    // Drop sentences that lead with or carry attributed quote fragments.
    if (/^["“”'—]/.test(trimmed)) continue;
    if (/["“”'].{1,60}—\s*[A-Z]/.test(trimmed)) continue;
    if (/\((?:starred )?review\)/i.test(trimmed)) continue;
    // Drop edition banners and all-caps noise.
    if (isBanner(trimmed)) continue;
    kept.push(trimmed);
    length += trimmed.length;
    if (length > maxChars) break;
  }
  const result = kept.join(" ");
  if (result.length < 60) {
    // The cleaner starved the jacket; fall back to a trimmed original
    // that still ends on a sentence boundary.
    return trimToSentence(text, maxChars);
  }
  return trimToSentence(result, maxChars + 60);
}

// Trims to the last complete sentence within the character budget, so a
// jacket never ends mid-word or mid-clause.
function trimToSentence(text: string, maxChars: number): string {
  if (text.length <= maxChars) return text;
  const slice = text.slice(0, maxChars);
  const lastBreak = Math.max(
    slice.lastIndexOf(". "),
    slice.lastIndexOf("! "),
    slice.lastIndexOf("? ")
  );
  return lastBreak > 20 ? slice.slice(0, lastBreak + 1) : slice.trim();
}
