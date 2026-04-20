import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { db } from "./db";
import { leads, searches } from "./db/schema";
import { collectBusinessHits, filterAndDedupe, getRegistrableDomain } from "./discovery";
import { enrich } from "./enrich";
import { emit } from "./events";
import { qualifyCandidates } from "./qualify";
import { deriveBusinessName, scoreOpportunity } from "./scoring";
import { detectGaps, scanSite } from "./seo-scan";
import type { Candidate } from "./types";

const QUALIFY_TOP_N = 10;
const SCAN_CONCURRENCY = 6;

export async function runPipeline(searchId: string) {
  const search = db.select().from(searches).where(eq(searches.id, searchId)).get();
  if (!search) return;

  db.update(searches).set({ status: "running" }).where(eq(searches.id, searchId)).run();

  try {
    await runStages(search);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error("[pipeline] error", err);
    db.update(searches)
      .set({ status: "error", errorMessage: message, completedAt: new Date() })
      .where(eq(searches.id, searchId))
      .run();
    emit(searchId, { stage: "error", message, at: Date.now() });
  }
}

async function runStages(search: {
  id: string;
  industry: string;
  location: string;
  leadCount: number;
}) {
  const { id: searchId, industry, location, leadCount } = search;

  // 1. Collecting
  emit(searchId, {
    stage: "collecting",
    message: `Searching pages 2–5 for "${industry} ${location}"`,
    at: Date.now(),
  });

  const rawHits = await collectBusinessHits(
    industry,
    location,
    [2, 3, 4, 5],
    (page, count) => {
      emit(searchId, {
        stage: "collecting",
        message: `Page ${page}: ${count} results`,
        current: page,
        total: 5,
        at: Date.now(),
      });
    },
  );

  // 2. Filtering
  emit(searchId, {
    stage: "filtering",
    message: `Filtering ${rawHits.length} results`,
    at: Date.now(),
  });
  const filtered = filterAndDedupe(rawHits);
  emit(searchId, {
    stage: "filtering",
    message: `${filtered.length} likely business sites`,
    current: filtered.length,
    total: rawHits.length,
    at: Date.now(),
  });

  if (filtered.length === 0) {
    emit(searchId, {
      stage: "done",
      message: "No business sites found on pages 2–5",
      at: Date.now(),
    });
    finalize(searchId);
    return;
  }

  // 3. Scanning
  emit(searchId, {
    stage: "scanning",
    message: `Scanning ${filtered.length} sites`,
    current: 0,
    total: filtered.length,
    at: Date.now(),
  });

  const candidates: Candidate[] = [];
  let scanned = 0;
  await mapWithConcurrency(filtered, SCAN_CONCURRENCY, async (hit) => {
    const findings = await scanSite(hit.link);
    const { gaps } = detectGaps(findings, industry, location);
    const opportunityScore = scoreOpportunity({
      gaps,
      page: hit.page,
      fetched: findings.fetched,
    });
    const domain = getRegistrableDomain(hit.link) ?? hit.link;
    const businessName = deriveBusinessName(hit.title, domain);
    candidates.push({
      hit,
      domain,
      businessName,
      findings,
      gaps,
      opportunityScore,
    });
    scanned++;
    emit(searchId, {
      stage: "scanning",
      message: `Scanned ${scanned}/${filtered.length}`,
      current: scanned,
      total: filtered.length,
      at: Date.now(),
    });
  });

  candidates.sort((a, b) => b.opportunityScore - a.opportunityScore);

  // 4. Qualifying (LLM on top N)
  const shortlist = candidates.slice(0, QUALIFY_TOP_N);
  emit(searchId, {
    stage: "qualifying",
    message: `Qualifying top ${shortlist.length} candidates`,
    current: 0,
    total: shortlist.length,
    at: Date.now(),
  });

  const qualified = await qualifyCandidates({
    candidates: shortlist,
    industry,
    location,
    onProgress: (current, total) => {
      emit(searchId, {
        stage: "qualifying",
        message: `Qualified ${current}/${total}`,
        current,
        total,
        at: Date.now(),
      });
    },
  });

  const ranked = qualified
    .filter((c) => !c.qualification || c.qualification.isRealBusiness)
    .sort((a, b) => {
      const aFit = a.qualification?.fitScore ?? a.opportunityScore;
      const bFit = b.qualification?.fitScore ?? b.opportunityScore;
      return bFit - aFit;
    });

  const finalists = ranked.slice(0, leadCount);

  // 5. Enriching
  emit(searchId, {
    stage: "enriching",
    message: `Pulling contact info for ${finalists.length} finalists`,
    current: 0,
    total: finalists.length,
    at: Date.now(),
  });

  let enriched = 0;
  const enrichedLeads = await Promise.all(
    finalists.map(async (c) => {
      let contact = {};
      try {
        contact = await enrich(c.hit.link);
      } catch (err) {
        console.warn("[enrich] failed", c.hit.link, err);
      }
      enriched++;
      emit(searchId, {
        stage: "enriching",
        message: `Enriched ${enriched}/${finalists.length}`,
        current: enriched,
        total: finalists.length,
        at: Date.now(),
      });
      return { candidate: c, contact };
    }),
  );

  // Persist
  db.delete(leads).where(eq(leads.searchId, searchId)).run();
  for (const { candidate, contact } of enrichedLeads) {
    db.insert(leads)
      .values({
        id: randomUUID(),
        searchId,
        businessName: candidate.businessName,
        website: candidate.hit.link,
        rankingPage: candidate.hit.page,
        rankingPosition: candidate.hit.position,
        opportunityScore: candidate.opportunityScore,
        fitScore: candidate.qualification?.fitScore ?? null,
        seoGaps: candidate.gaps,
        businessNotes: candidate.qualification?.notes ?? null,
        maturityEstimate: candidate.qualification?.maturity ?? null,
        contactInfo: contact,
        status: "new",
      })
      .run();
  }

  emit(searchId, {
    stage: "done",
    message: `Found ${enrichedLeads.length} leads`,
    at: Date.now(),
  });
  finalize(searchId);
}

function finalize(searchId: string) {
  db.update(searches)
    .set({ status: "done", completedAt: new Date() })
    .where(eq(searches.id, searchId))
    .run();
}

async function mapWithConcurrency<T>(
  items: T[],
  limit: number,
  worker: (item: T) => Promise<void>,
): Promise<void> {
  let cursor = 0;
  const runners = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (cursor < items.length) {
      const idx = cursor++;
      await worker(items[idx]);
    }
  });
  await Promise.all(runners);
}
