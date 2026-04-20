import { eq } from "drizzle-orm";
import { db } from "./db";
import { serpCache } from "./db/schema";
import type { SerpHit } from "./types";

const CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const SERPER_URL = "https://google.serper.dev/search";

type SerperOrganic = {
  title?: string;
  link?: string;
  snippet?: string;
  position?: number;
};

type SerperResponse = {
  organic?: SerperOrganic[];
};

export async function fetchSerpPage(
  query: string,
  page: number,
): Promise<SerpHit[]> {
  const cacheKey = `${query.toLowerCase()}|${page}`;
  const cached = db
    .select()
    .from(serpCache)
    .where(eq(serpCache.cacheKey, cacheKey))
    .get();

  if (cached && Date.now() - cached.fetchedAt.getTime() < CACHE_TTL_MS) {
    console.log(`[serper] cache hit query=${query} page=${page}`);
    return cached.results as SerpHit[];
  }

  const apiKey = process.env.SERPER_API_KEY;
  if (!apiKey) {
    throw new Error("SERPER_API_KEY is not set");
  }

  const res = await fetch(SERPER_URL, {
    method: "POST",
    headers: {
      "X-API-KEY": apiKey,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ q: query, page, num: 10, gl: "us", hl: "en" }),
  });

  if (!res.ok) {
    throw new Error(`Serper request failed: ${res.status} ${res.statusText}`);
  }

  const data = (await res.json()) as SerperResponse;
  const hits: SerpHit[] = (data.organic ?? [])
    .filter((o) => o.link && o.title)
    .map((o, idx) => ({
      title: o.title!,
      link: o.link!,
      snippet: o.snippet,
      position: o.position ?? idx + 1,
      page,
    }));

  db.insert(serpCache)
    .values({
      cacheKey,
      query,
      page,
      results: hits,
      fetchedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: serpCache.cacheKey,
      set: { results: hits, fetchedAt: new Date() },
    })
    .run();

  return hits;
}
