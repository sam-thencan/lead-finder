export type StageName =
  | "collecting"
  | "filtering"
  | "scanning"
  | "qualifying"
  | "enriching"
  | "done"
  | "error";

export type StageEvent = {
  stage: StageName;
  message: string;
  current?: number;
  total?: number;
  at: number;
};

export type SerpHit = {
  title: string;
  link: string;
  snippet?: string;
  position: number;
  page: number;
};

export type SeoFindings = {
  title: string | null;
  metaDescription: string | null;
  h1: string | null;
  hasLocalBusinessSchema: boolean;
  fetched: boolean;
  fetchError?: string;
};

export type Candidate = {
  hit: SerpHit;
  domain: string;
  businessName: string;
  findings: SeoFindings;
  gaps: string[];
  opportunityScore: number;
};

export type ContactInfo = {
  email?: string;
  phone?: string;
  socials?: string[];
  decisionMaker?: string;
};

export type Qualification = {
  isRealBusiness: boolean;
  maturity: "new" | "established" | "mature" | "unknown";
  fitScore: number;
  notes: string;
};
