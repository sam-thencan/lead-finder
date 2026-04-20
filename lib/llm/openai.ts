import OpenAI from "openai";
import type { Qualification } from "../types";
import type { LlmProvider, QualifyInput } from "./index";

let client: OpenAI | null = null;
function getClient(): OpenAI {
  if (!client) client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  return client;
}

const MODEL = process.env.OPENAI_MODEL ?? "gpt-4o-mini";

const SYSTEM = `You evaluate small local-business websites as sales leads for an SEO agency.
Decide if the business looks real and established, and how well it fits as a prospect.
Reply with strict JSON only matching the schema.`;

function buildUser(input: QualifyInput): string {
  return JSON.stringify(
    {
      target_industry: input.industry,
      target_location: input.location,
      business_name: input.businessName,
      website: input.website,
      homepage_title: input.title,
      meta_description: input.metaDescription,
      h1: input.h1,
      detected_seo_gaps: input.gaps,
    },
    null,
    2,
  );
}

export const openaiProvider: LlmProvider = {
  async qualify(input: QualifyInput): Promise<Qualification> {
    const res = await getClient().chat.completions.create({
      model: MODEL,
      response_format: { type: "json_object" },
      temperature: 0.2,
      messages: [
        { role: "system", content: SYSTEM },
        {
          role: "user",
          content: `Evaluate this site. Return JSON shaped exactly:
{
  "is_real_business": boolean,        // false for directories, dead sites, parked domains, national chains
  "maturity": "new" | "established" | "mature" | "unknown",
  "fit_score": number,                 // 0-100; higher = better SEO sales prospect
  "notes": string                      // <= 240 chars; why this is or isn't a good lead
}

Input:
${buildUser(input)}`,
        },
      ],
    });

    const raw = res.choices[0]?.message?.content ?? "{}";
    const parsed = safeParse(raw);

    return {
      isRealBusiness: Boolean(parsed.is_real_business),
      maturity: normalizeMaturity(parsed.maturity),
      fitScore: clamp(Number(parsed.fit_score) || 0, 0, 100),
      notes: typeof parsed.notes === "string" ? parsed.notes.slice(0, 280) : "",
    };
  },
};

function safeParse(raw: string): Record<string, unknown> {
  try {
    return JSON.parse(raw);
  } catch {
    return {};
  }
}

function normalizeMaturity(v: unknown): Qualification["maturity"] {
  if (v === "new" || v === "established" || v === "mature") return v;
  return "unknown";
}

function clamp(n: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, n));
}
