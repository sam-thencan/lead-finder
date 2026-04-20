"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import type { Lead } from "@/lib/db/schema";

type Status = "new" | "reviewed" | "contacted";

export function LeadsTable({ leads: initialLeads }: { leads: Lead[] }) {
  const [leads, setLeads] = useState(initialLeads);

  if (leads.length === 0) {
    return (
      <div className="rounded-2xl border border-ink-200 bg-white p-8 text-center text-sm text-ink-500 shadow-sm">
        No qualifying leads found. Try a different industry or location.
      </div>
    );
  }

  async function updateStatus(leadId: string, status: Status) {
    setLeads((prev) =>
      prev.map((l) => (l.id === leadId ? { ...l, status } : l)),
    );
    await fetch(`/api/leads/${leadId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
  }

  return (
    <div className="space-y-4">
      <div className="flex items-baseline justify-between">
        <h2 className="text-lg font-semibold text-ink-900">
          {leads.length} prospect{leads.length === 1 ? "" : "s"}
        </h2>
        <a
          href="/"
          className="text-sm text-accent hover:underline"
        >
          New search
        </a>
      </div>

      <ul className="space-y-3">
        {leads.map((lead) => (
          <LeadCard
            key={lead.id}
            lead={lead}
            onStatusChange={(status) => updateStatus(lead.id, status)}
          />
        ))}
      </ul>
    </div>
  );
}

function LeadCard({
  lead,
  onStatusChange,
}: {
  lead: Lead;
  onStatusChange: (status: Status) => void;
}) {
  const contact = lead.contactInfo ?? {};
  return (
    <li className="rounded-2xl border border-ink-200 bg-white p-5 shadow-sm">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h3 className="truncate text-base font-semibold text-ink-900">
              {lead.businessName}
            </h3>
            <RankingBadge page={lead.rankingPage} position={lead.rankingPosition} />
          </div>
          <a
            href={lead.website}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-1 block truncate text-sm text-accent hover:underline"
          >
            {lead.website}
          </a>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-2">
          <ScoreBadge score={lead.opportunityScore} />
          <StatusSelect value={lead.status} onChange={onStatusChange} />
        </div>
      </div>

      {lead.businessNotes ? (
        <p className="mt-3 text-sm text-ink-700">{lead.businessNotes}</p>
      ) : null}

      <div className="mt-3 flex flex-wrap gap-1.5">
        {lead.seoGaps.map((gap) => (
          <span
            key={gap}
            className="rounded-md bg-amber-50 px-2 py-1 text-xs text-amber-800"
          >
            {gap}
          </span>
        ))}
      </div>

      <dl className="mt-4 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
        {lead.maturityEstimate ? (
          <Detail label="Maturity" value={lead.maturityEstimate} />
        ) : null}
        {contact.decisionMaker ? (
          <Detail label="Decision-maker" value={contact.decisionMaker} />
        ) : null}
        {contact.email ? (
          <Detail
            label="Email"
            value={
              <a className="text-accent hover:underline" href={`mailto:${contact.email}`}>
                {contact.email}
              </a>
            }
          />
        ) : null}
        {contact.phone ? <Detail label="Phone" value={contact.phone} /> : null}
        {contact.socials && contact.socials.length > 0 ? (
          <Detail
            label="Socials"
            value={
              <span className="flex flex-wrap gap-2">
                {contact.socials.map((s) => (
                  <a
                    key={s}
                    href={s}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-accent hover:underline"
                  >
                    {socialName(s)}
                  </a>
                ))}
              </span>
            }
          />
        ) : null}
      </dl>
    </li>
  );
}

function Detail({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs uppercase tracking-wide text-ink-400">{label}</dt>
      <dd className="text-sm text-ink-800">{value}</dd>
    </div>
  );
}

function RankingBadge({ page, position }: { page: number; position: number }) {
  return (
    <span className="rounded-md bg-ink-100 px-2 py-0.5 text-xs font-medium text-ink-600">
      p{page} · #{position}
    </span>
  );
}

function ScoreBadge({ score }: { score: number }) {
  const tone =
    score >= 70
      ? "bg-emerald-100 text-emerald-800"
      : score >= 40
        ? "bg-amber-100 text-amber-800"
        : "bg-ink-100 text-ink-700";
  return (
    <span className={cn("rounded-md px-2 py-1 text-xs font-medium", tone)}>
      Opportunity {score}
    </span>
  );
}

function StatusSelect({
  value,
  onChange,
}: {
  value: Status;
  onChange: (status: Status) => void;
}) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value as Status)}
      className="rounded-md border border-ink-200 bg-white px-2 py-1 text-xs text-ink-700 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/30"
    >
      <option value="new">New</option>
      <option value="reviewed">Reviewed</option>
      <option value="contacted">Contacted</option>
    </select>
  );
}

function socialName(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "").split(".")[0];
  } catch {
    return url;
  }
}
