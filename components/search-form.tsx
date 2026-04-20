"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function SearchForm() {
  const router = useRouter();
  const [industry, setIndustry] = useState("");
  const [location, setLocation] = useState("");
  const [leadCount, setLeadCount] = useState(5);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/searches", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ industry, location, leadCount }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error ?? "request failed");
      }
      const data = (await res.json()) as { id: string };
      router.push(`/search/${data.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "unexpected error");
      setSubmitting(false);
    }
  }

  return (
    <form
      onSubmit={onSubmit}
      className="space-y-5 rounded-2xl border border-ink-200 bg-white p-8 shadow-sm"
    >
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-ink-900">
          Find 5 local businesses worth contacting.
        </h1>
        <p className="mt-2 text-sm text-ink-500">
          Scans Google pages 2–5 for underperforming local businesses with
          fixable SEO gaps.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Industry" hint="e.g. roofers, dentists, HVAC">
          <input
            value={industry}
            onChange={(e) => setIndustry(e.target.value)}
            placeholder="roofers"
            required
            minLength={2}
            className="w-full rounded-lg border border-ink-200 bg-ink-50 px-3 py-2 text-sm text-ink-900 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/30"
          />
        </Field>
        <Field label="Location" hint="City, state">
          <input
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            placeholder="Bend, Oregon"
            required
            minLength={2}
            className="w-full rounded-lg border border-ink-200 bg-ink-50 px-3 py-2 text-sm text-ink-900 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/30"
          />
        </Field>
      </div>

      <Field label="Leads to return" hint="1–10">
        <input
          type="number"
          min={1}
          max={10}
          value={leadCount}
          onChange={(e) => setLeadCount(Number(e.target.value))}
          className="w-28 rounded-lg border border-ink-200 bg-ink-50 px-3 py-2 text-sm text-ink-900 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/30"
        />
      </Field>

      {error ? (
        <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={submitting}
        className="inline-flex items-center justify-center rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-accent/90 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {submitting ? "Starting…" : "Find leads"}
      </button>
    </form>
  );
}

function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-medium uppercase tracking-wide text-ink-500">
        {label}
        {hint ? <span className="ml-2 text-ink-400 normal-case">{hint}</span> : null}
      </span>
      {children}
    </label>
  );
}
