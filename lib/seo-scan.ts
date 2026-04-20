import * as cheerio from "cheerio";
import { request } from "undici";
import type { SeoFindings } from "./types";

const FETCH_TIMEOUT_MS = 5000;
const MAX_BYTES = 1_000_000;
const USER_AGENT =
  "Mozilla/5.0 (compatible; LeadFinderBot/0.1; +https://example.invalid/bot)";

export async function fetchHtml(url: string): Promise<string | null> {
  try {
    const res = await request(url, {
      method: "GET",
      headers: { "User-Agent": USER_AGENT, Accept: "text/html,*/*;q=0.8" },
      maxRedirections: 5,
      bodyTimeout: FETCH_TIMEOUT_MS,
      headersTimeout: FETCH_TIMEOUT_MS,
    });

    if (res.statusCode >= 400) return null;

    const contentType = String(res.headers["content-type"] ?? "");
    if (contentType && !contentType.includes("text/html")) return null;

    let received = 0;
    const chunks: Buffer[] = [];
    for await (const chunk of res.body) {
      const buf = chunk as Buffer;
      received += buf.length;
      if (received > MAX_BYTES) break;
      chunks.push(buf);
    }
    return Buffer.concat(chunks).toString("utf-8");
  } catch {
    return null;
  }
}

export function parseSeo(html: string): Omit<SeoFindings, "fetched" | "fetchError"> {
  const $ = cheerio.load(html);
  const title = ($("title").first().text() || "").trim() || null;
  const metaDescription =
    ($('meta[name="description"]').attr("content") ||
      $('meta[property="og:description"]').attr("content") ||
      "").trim() || null;
  const h1 = ($("h1").first().text() || "").trim() || null;

  let hasLocalBusinessSchema = false;
  $('script[type="application/ld+json"]').each((_, el) => {
    const raw = $(el).contents().text();
    if (!raw) return;
    if (/"@type"\s*:\s*"(LocalBusiness|.*Service|Organization|Restaurant)"/i.test(raw)) {
      hasLocalBusinessSchema = true;
    }
  });

  return { title, metaDescription, h1, hasLocalBusinessSchema };
}

export async function scanSite(url: string): Promise<SeoFindings> {
  const html = await fetchHtml(url);
  if (!html) {
    return {
      title: null,
      metaDescription: null,
      h1: null,
      hasLocalBusinessSchema: false,
      fetched: false,
      fetchError: "fetch failed",
    };
  }
  return { ...parseSeo(html), fetched: true };
}

export type GapDetection = {
  gaps: string[];
};

export function detectGaps(
  findings: SeoFindings,
  industry: string,
  location: string,
): GapDetection {
  const gaps: string[] = [];
  if (!findings.fetched) {
    gaps.push("Homepage failed to load");
    return { gaps };
  }

  const cityToken = location.split(",")[0].trim().toLowerCase();
  const industryToken = industry.trim().toLowerCase();
  const titleLower = (findings.title ?? "").toLowerCase();
  const metaLower = (findings.metaDescription ?? "").toLowerCase();
  const h1Lower = (findings.h1 ?? "").toLowerCase();

  const titleHasIndustry = containsAny(titleLower, industryToken);
  const titleHasCity = cityToken.length > 0 && titleLower.includes(cityToken);

  if (!findings.title) gaps.push("Missing <title>");
  else {
    if (!titleHasIndustry) gaps.push(`Title missing service keyword "${industry}"`);
    if (!titleHasCity) gaps.push(`Title missing city keyword "${cityToken}"`);
    const wordCount = findings.title.split(/\s+/).filter(Boolean).length;
    if (wordCount <= 3 && !titleHasIndustry) gaps.push("Brand-only title");
  }

  if (!findings.metaDescription) gaps.push("Missing meta description");
  else {
    if (findings.metaDescription.length < 60) gaps.push("Meta description too short");
    else if (!containsAny(metaLower, industryToken) && !metaLower.includes(cityToken)) {
      gaps.push("Meta description lacks service or city");
    }
  }

  if (!findings.h1) gaps.push("Missing H1");
  else if (!containsAny(h1Lower, industryToken) && !h1Lower.includes(cityToken)) {
    gaps.push("H1 lacks service or city");
  }

  if (!findings.hasLocalBusinessSchema) gaps.push("No LocalBusiness schema");

  return { gaps };
}

function containsAny(haystack: string, phrase: string): boolean {
  if (!phrase) return false;
  const tokens = phrase.split(/\s+/).filter((t) => t.length > 2);
  if (tokens.length === 0) return haystack.includes(phrase);
  return tokens.every((t) => haystack.includes(t));
}
