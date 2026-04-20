const GAP_WEIGHTS: Array<{ match: RegExp; weight: number }> = [
  { match: /title missing service/i, weight: 25 },
  { match: /title missing city/i, weight: 20 },
  { match: /brand-only title/i, weight: 15 },
  { match: /missing <title>/i, weight: 25 },
  { match: /missing meta description/i, weight: 12 },
  { match: /meta description too short/i, weight: 8 },
  { match: /meta description lacks/i, weight: 10 },
  { match: /missing h1/i, weight: 10 },
  { match: /h1 lacks/i, weight: 8 },
  { match: /no localbusiness schema/i, weight: 5 },
];

const PAGE_BONUS: Record<number, number> = { 2: 15, 3: 10, 4: 5, 5: 0 };

export function scoreOpportunity(args: {
  gaps: string[];
  page: number;
  fetched: boolean;
}): number {
  const { gaps, page, fetched } = args;
  let score = 0;

  for (const gap of gaps) {
    const rule = GAP_WEIGHTS.find((r) => r.match.test(gap));
    if (rule) score += rule.weight;
  }

  score += PAGE_BONUS[page] ?? 0;

  if (!fetched) score = Math.max(0, score - 30);

  return Math.min(100, Math.round(score));
}

export function deriveBusinessName(title: string, fallbackDomain: string): string {
  if (!title) return fallbackDomain;
  const cleaned = title.split(/[\|\u2013\u2014\-:•·\u00b7]/)[0].trim();
  return cleaned.length >= 3 ? cleaned : fallbackDomain;
}
