import type { Qualification } from "../types";

export type QualifyInput = {
  industry: string;
  location: string;
  businessName: string;
  website: string;
  title: string | null;
  metaDescription: string | null;
  h1: string | null;
  gaps: string[];
};

export interface LlmProvider {
  qualify(input: QualifyInput): Promise<Qualification>;
}

export function isLlmEnabled(): boolean {
  const provider = (process.env.LLM_PROVIDER ?? "openai").toLowerCase();
  if (provider === "openai") return Boolean(process.env.OPENAI_API_KEY);
  return false;
}

export async function getLlm(): Promise<LlmProvider | null> {
  const provider = (process.env.LLM_PROVIDER ?? "openai").toLowerCase();
  if (provider === "openai" && process.env.OPENAI_API_KEY) {
    const mod = await import("./openai");
    return mod.openaiProvider;
  }
  return null;
}
