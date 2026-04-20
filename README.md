# Local SEO Lead Finder

A focused web app that surfaces ~5 high-probability local-SEO sales prospects per
search by scanning Google SERP pages 2–5, evaluating on-page SEO gaps, and
qualifying the strongest candidates with an LLM.

## Setup

```bash
pnpm install
cp .env.example .env
# Fill in SERPER_API_KEY (required) and OPENAI_API_KEY (optional)
pnpm dev
```

Then open <http://localhost:3000> and submit an industry + location.

## Environment

| Var               | Required | Notes                                           |
| ----------------- | -------- | ----------------------------------------------- |
| `SERPER_API_KEY`  | yes      | <https://serper.dev>                            |
| `OPENAI_API_KEY`  | no       | Enables qualification stage. Heuristics only without it. |
| `OPENAI_MODEL`    | no       | Defaults to `gpt-4o-mini`.                      |
| `LLM_PROVIDER`    | no       | `openai` only for now.                          |
| `DATABASE_URL`    | no       | Path to SQLite file. Defaults to `./data/leads.sqlite`. |

## How it works

1. **Collecting** — Serper queries pages 2–5 of `"{industry} {location}"`. Cached for 24h in SQLite.
2. **Filtering** — drops directories/aggregators (Yelp, Angi, Thumbtack, etc.) and listicle pages, dedupes by registrable domain.
3. **Scanning** — fetches each homepage, parses `<title>`, meta, H1, and JSON-LD; flags missing service/city keywords, weak meta, no LocalBusiness schema.
4. **Qualifying** — top ~10 candidates by heuristic score get sent to OpenAI for a JSON judgement (`is_real_business`, `maturity`, `fit_score`, `notes`).
5. **Enriching** — for the final N, scrapes `/contact`, `/about`, and homepage footer for email, phone, social links, and a likely decision-maker.

## Cost notes

- Serper results cached for 24h (SQLite); same search re-runs are free.
- LLM call only on top 10 candidates per search, not the full SERP set.
- Homepage fetches: 5s timeout, 1MB cap, concurrency 6.
