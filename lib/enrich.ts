import * as cheerio from "cheerio";
import { fetchHtml } from "./seo-scan";
import type { ContactInfo } from "./types";

const EMAIL_RE = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;
const PHONE_RE =
  /\(?\b\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}\b/g;
const SOCIAL_HOSTS = [
  "facebook.com",
  "instagram.com",
  "linkedin.com",
  "twitter.com",
  "x.com",
  "youtube.com",
];
const TITLE_RE =
  /\b(owner|founder|co-founder|president|ceo|principal|managing partner|operations manager)\b/i;

export async function enrich(homepageUrl: string): Promise<ContactInfo> {
  const base = new URL(homepageUrl);
  const targets = [
    homepageUrl,
    new URL("/contact", base).toString(),
    new URL("/contact-us", base).toString(),
    new URL("/about", base).toString(),
  ];

  const seenEmails = new Set<string>();
  const seenPhones = new Set<string>();
  const seenSocials = new Set<string>();
  let decisionMaker: string | undefined;

  for (const url of targets) {
    const html = await fetchHtml(url);
    if (!html) continue;
    const $ = cheerio.load(html);
    const text = $("body").text();

    for (const m of text.matchAll(EMAIL_RE)) {
      const email = m[0].toLowerCase();
      if (isJunkEmail(email)) continue;
      seenEmails.add(email);
    }

    for (const m of text.matchAll(PHONE_RE)) {
      seenPhones.add(normalizePhone(m[0]));
    }

    $("a[href]").each((_, el) => {
      const href = $(el).attr("href") ?? "";
      if (!/^https?:\/\//i.test(href)) return;
      try {
        const host = new URL(href).hostname.replace(/^www\./, "").toLowerCase();
        if (SOCIAL_HOSTS.some((s) => host === s || host.endsWith("." + s))) {
          seenSocials.add(href.split("?")[0]);
        }
      } catch {
        // skip bad urls
      }
    });

    if (!decisionMaker) {
      const found = findDecisionMaker(text);
      if (found) decisionMaker = found;
    }

    if (seenEmails.size && seenPhones.size && decisionMaker) break;
  }

  const out: ContactInfo = {};
  if (seenEmails.size) out.email = [...seenEmails][0];
  if (seenPhones.size) out.phone = [...seenPhones][0];
  if (seenSocials.size) out.socials = [...seenSocials].slice(0, 5);
  if (decisionMaker) out.decisionMaker = decisionMaker;
  return out;
}

function isJunkEmail(email: string): boolean {
  return (
    email.endsWith(".png") ||
    email.endsWith(".jpg") ||
    email.endsWith(".jpeg") ||
    email.endsWith(".gif") ||
    email.endsWith(".svg") ||
    email.includes("sentry.io") ||
    email.includes("wixpress.com") ||
    email.includes("example.com")
  );
}

function normalizePhone(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (digits.length === 10) {
    return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
  }
  return raw.trim();
}

function findDecisionMaker(text: string): string | undefined {
  const lines = text.split(/\n+/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed.length < 4 || trimmed.length > 120) continue;
    const m = trimmed.match(TITLE_RE);
    if (!m) continue;
    const nameMatch = trimmed.match(
      /([A-Z][a-z]+(?:\s+[A-Z]\.?)?(?:\s+[A-Z][a-z]+){1,2})/,
    );
    if (nameMatch) {
      return `${nameMatch[1]} (${m[0]})`;
    }
  }
  return undefined;
}
