import { getLlm, type QualifyInput } from "./llm";
import type { Candidate, Qualification } from "./types";

export type QualifiedCandidate = Candidate & {
  qualification: Qualification | null;
};

export async function qualifyCandidates(args: {
  candidates: Candidate[];
  industry: string;
  location: string;
  onProgress?: (current: number, total: number) => void;
}): Promise<QualifiedCandidate[]> {
  const { candidates, industry, location, onProgress } = args;
  const llm = await getLlm();

  if (!llm) {
    return candidates.map((c) => ({ ...c, qualification: null }));
  }

  const results: QualifiedCandidate[] = [];
  for (let i = 0; i < candidates.length; i++) {
    const c = candidates[i];
    const input: QualifyInput = {
      industry,
      location,
      businessName: c.businessName,
      website: c.hit.link,
      title: c.findings.title,
      metaDescription: c.findings.metaDescription,
      h1: c.findings.h1,
      gaps: c.gaps,
    };

    let qualification: Qualification | null = null;
    try {
      qualification = await llm.qualify(input);
    } catch (err) {
      console.warn("[qualify] LLM error", err);
    }

    results.push({ ...c, qualification });
    onProgress?.(i + 1, candidates.length);
  }

  return results;
}
