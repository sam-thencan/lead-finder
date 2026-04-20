import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import * as schema from "./schema";

const dbPath = resolve(process.env.DATABASE_URL ?? "./data/leads.sqlite");
mkdirSync(dirname(dbPath), { recursive: true });

const sqlite = new Database(dbPath);
sqlite.pragma("journal_mode = WAL");
sqlite.pragma("foreign_keys = ON");

bootstrap(sqlite);

export const db = drizzle(sqlite, { schema });
export { schema };

function bootstrap(conn: Database.Database) {
  conn.exec(`
    CREATE TABLE IF NOT EXISTS searches (
      id TEXT PRIMARY KEY,
      industry TEXT NOT NULL,
      location TEXT NOT NULL,
      lead_count INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'queued',
      error_message TEXT,
      created_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000),
      completed_at INTEGER
    );

    CREATE TABLE IF NOT EXISTS leads (
      id TEXT PRIMARY KEY,
      search_id TEXT NOT NULL REFERENCES searches(id) ON DELETE CASCADE,
      business_name TEXT NOT NULL,
      website TEXT NOT NULL,
      ranking_page INTEGER NOT NULL,
      ranking_position INTEGER NOT NULL,
      opportunity_score INTEGER NOT NULL,
      fit_score INTEGER,
      seo_gaps TEXT NOT NULL,
      business_notes TEXT,
      maturity_estimate TEXT,
      contact_info TEXT,
      status TEXT NOT NULL DEFAULT 'new',
      created_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000)
    );

    CREATE INDEX IF NOT EXISTS idx_leads_search ON leads(search_id);

    CREATE TABLE IF NOT EXISTS serp_cache (
      cache_key TEXT PRIMARY KEY,
      query TEXT NOT NULL,
      page INTEGER NOT NULL,
      results TEXT NOT NULL,
      fetched_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000)
    );
  `);
}
