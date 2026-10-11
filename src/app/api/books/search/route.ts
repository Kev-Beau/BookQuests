// Book search proxy. The Google Books key stays server-side; the client
// only ever talks to this route.
//
// Google's index returns every edition ever published with no popularity
// signal, so this route adds a ranking layer: English editions, exact or
// prefix title matches, covers, and complete records all score higher;
// near-duplicate editions collapse to their best representative. Heuristic
// by design (docs/04); a curated popularity layer arrives with the starter
// shelves.

interface MappedVolume {
  id: string;
  title: string;
  author: string;
  pages: number;
  description: string;
  coverUrl: string | null;
  categories: string[];
  language: string;
  score: number;
}

function mapVolume(item: unknown): MappedVolume | null {
  const volume = item as {
    id?: unknown;
    volumeInfo?: {
      title?: unknown;
      authors?: unknown;
      pageCount?: unknown;
      description?: unknown;
      imageLinks?: { thumbnail?: unknown; smallThumbnail?: unknown };
      categories?: unknown;
      language?: unknown;
    };
  };
  const id = volume?.id;
  const info = volume?.volumeInfo;
  if (typeof id !== "string" || typeof info?.title !== "string") return null;
  const cover =
    typeof info.imageLinks?.thumbnail === "string"
      ? info.imageLinks.thumbnail
      : typeof info.imageLinks?.smallThumbnail === "string"
        ? info.imageLinks.smallThumbnail
        : null;
  return {
    id,
    title: info.title,
    author: Array.isArray(info.authors)
      ? info.authors.filter((a): a is string => typeof a === "string").join(", ")
      : "",
    pages: typeof info.pageCount === "number" ? info.pageCount : 0,
    description: typeof info.description === "string" ? info.description : "",
    coverUrl: cover ? cover.replace("http://", "https://") : null,
    categories: Array.isArray(info.categories)
      ? info.categories.filter((c): c is string => typeof c === "string")
      : [],
    language: typeof info.language === "string" ? info.language : "en",
    score: 0,
  };
}

function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9 ]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^(the|a|an) /, "");
}

function authorKey(author: string): string {
  const first = author.split(",")[0].trim();
  const parts = first.split(" ").filter(Boolean);
  return parts.length ? parts[parts.length - 1].toLowerCase() : "";
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const q = (searchParams.get("q") ?? "").trim();
  if (!q) return Response.json({ results: [] });

  const key = process.env.GOOGLE_BOOKS_API_KEY;
  if (!key) {
    return Response.json(
      { error: "The catalog key is missing from the shelf." },
      { status: 500 }
    );
  }

  const url = `https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(
    q
  )}&maxResults=24&printType=books&langRestrict=en&country=US&key=${key}`;

  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch(url);
      if (res.ok) {
        const data = (await res.json()) as { items?: unknown[] };
        const results = rank(
          (data.items ?? [])
            .map(mapVolume)
            .filter((v): v is MappedVolume => v !== null),
          q
        );
        return Response.json({ results });
      }
      // 4xx will not improve with a retry.
      if (res.status < 500) {
        return Response.json(
          { error: "The catalog refused the request. Check the API key." },
          { status: 502 }
        );
      }
    } catch {
      // Network hiccup; fall through to the retry.
    }
    await new Promise((resolve) => setTimeout(resolve, 400));
  }

  return Response.json(
    { error: "The catalog did not answer. Give it a moment and try again." },
    { status: 502 }
  );
}

function rank(volumes: MappedVolume[], query: string): MappedVolume[] {
  const nq = normalize(query);

  for (const v of volumes) {
    const nt = normalize(v.title);
    if (nq && nt === nq) v.score += 6;
    else if (nq && nt.startsWith(nq)) v.score += 3;
    if (v.coverUrl) v.score += 2;
    if (v.language === "en") v.score += 2;
    if (v.author) v.score += 1;
    if (v.description) v.score += 1;
    if (v.categories.length > 0) v.score += 1;
    if (v.pages > 0) v.score += 1;
  }

  // Collapse editions: same normalized title plus same lead author's
  // surname keeps only the best-scoring representative.
  const best = new Map<string, MappedVolume>();
  for (const v of volumes) {
    const editionKey = `${normalize(v.title)}::${authorKey(v.author)}`;
    const incumbent = best.get(editionKey);
    if (!incumbent || v.score > incumbent.score) best.set(editionKey, v);
  }

  return [...best.values()].sort((a, b) => b.score - a.score);
}
