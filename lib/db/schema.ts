import { sql } from "drizzle-orm";
import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const searches = sqliteTable("searches", {
  id: text("id").primaryKey(),
  industry: text("industry").notNull(),
  location: text("location").notNull(),
  leadCount: integer("lead_count").notNull(),
  status: text("status", { enum: ["queued", "running", "done", "error"] })
    .notNull()
    .default("queued"),
  errorMessage: text("error_message"),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .default(sql`(unixepoch() * 1000)`),
  completedAt: integer("completed_at", { mode: "timestamp_ms" }),
});

export const leads = sqliteTable("leads", {
  id: text("id").primaryKey(),
  searchId: text("search_id")
    .notNull()
    .references(() => searches.id, { onDelete: "cascade" }),
  businessName: text("business_name").notNull(),
  website: text("website").notNull(),
  rankingPage: integer("ranking_page").notNull(),
  rankingPosition: integer("ranking_position").notNull(),
  opportunityScore: integer("opportunity_score").notNull(),
  fitScore: integer("fit_score"),
  seoGaps: text("seo_gaps", { mode: "json" }).$type<string[]>().notNull(),
  businessNotes: text("business_notes"),
  maturityEstimate: text("maturity_estimate"),
  contactInfo: text("contact_info", { mode: "json" }).$type<{
    email?: string;
    phone?: string;
    socials?: string[];
    decisionMaker?: string;
  }>(),
  status: text("status", { enum: ["new", "reviewed", "contacted"] })
    .notNull()
    .default("new"),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .default(sql`(unixepoch() * 1000)`),
});

export const serpCache = sqliteTable("serp_cache", {
  cacheKey: text("cache_key").primaryKey(),
  query: text("query").notNull(),
  page: integer("page").notNull(),
  results: text("results", { mode: "json" }).notNull(),
  fetchedAt: integer("fetched_at", { mode: "timestamp_ms" })
    .notNull()
    .default(sql`(unixepoch() * 1000)`),
});

export type Search = typeof searches.$inferSelect;
export type NewSearch = typeof searches.$inferInsert;
export type Lead = typeof leads.$inferSelect;
export type NewLead = typeof leads.$inferInsert;
