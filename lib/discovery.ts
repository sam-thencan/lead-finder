import { fetchSerpPage } from "./serper";
import type { SerpHit } from "./types";

const DIRECTORY_DOMAINS = new Set([
  "yelp.com",
  "yellowpages.com",
  "angi.com",
  "angieslist.com",
  "thumbtack.com",
  "homeadvisor.com",
  "bbb.org",
  "mapquest.com",
  "nextdoor.com",
  "facebook.com",
  "instagram.com",
  "linkedin.com",
  "twitter.com",
  "x.com",
  "youtube.com",
  "pinterest.com",
  "tiktok.com",
  "reddit.com",
  "quora.com",
  "google.com",
  "bing.com",
  "duckduckgo.com",
  "wikipedia.org",
  "tripadvisor.com",
  "manta.com",
  "houzz.com",
  "porch.com",
  "expertise.com",
  "chamberofcommerce.com",
  "buildzoom.com",
  "indeed.com",
  "glassdoor.com",
  "ziprecruiter.com",
  "yellowbot.com",
  "merchantcircle.com",
  "citysearch.com",
  "superpages.com",
  "alignable.com",
  "trustpilot.com",
]);

const LISTICLE_PATTERNS = [
  /\/best-/i,
  /\/top-/i,
  /\/top\d+/i,
  /\/\d+-best/i,
  /best-of-/i,
];

export function getRegistrableDomain(url: string): string | null {
  try {
    const u = new URL(url);
    const host = u.hostname.replace(/^www\./, "").toLowerCase();
    const parts = host.split(".");
    if (parts.length <= 2) return host;
    // Heuristic for compound TLDs like .co.uk, .com.au
    const tld2 = parts.slice(-2).join(".");
    if (/^(co|com|org|net|gov|ac)\.[a-z]{2}$/.test(tld2)) {
      return parts.slice(-3).join(".");
    }
    return parts.slice(-2).join(".");
  } catch {
    return null;
  }
}

export function isLikelyBusinessSite(hit: SerpHit): boolean {
  const domain = getRegistrableDomain(hit.link);
  if (!domain) return false;
  if (DIRECTORY_DOMAINS.has(domain)) return false;
  if (LISTICLE_PATTERNS.some((re) => re.test(hit.link))) return false;
  if (LISTICLE_PATTERNS.some((re) => re.test(hit.title))) return false;
  return true;
}

export async function collectBusinessHits(
  industry: string,
  location: string,
  pages: number[] = [2, 3, 4, 5],
  onPageFetched?: (page: number, count: number) => void,
): Promise<SerpHit[]> {
  const query = `${industry} ${location}`;
  const all: SerpHit[] = [];

  for (const page of pages) {
    const hits = await fetchSerpPage(query, page);
    onPageFetched?.(page, hits.length);
    all.push(...hits);
  }
  return all;
}

export function dedupeByDomain(hits: SerpHit[]): SerpHit[] {
  const seen = new Set<string>();
  const out: SerpHit[] = [];
  for (const hit of hits) {
    const domain = getRegistrableDomain(hit.link);
    if (!domain || seen.has(domain)) continue;
    seen.add(domain);
    out.push(hit);
  }
  return out;
}

export function filterAndDedupe(hits: SerpHit[]): SerpHit[] {
  return dedupeByDomain(hits.filter(isLikelyBusinessSite));
}
