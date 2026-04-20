"use client";

import { use, useEffect, useState } from "react";
import { LeadsTable } from "@/components/leads-table";
import { PipelineProgress } from "@/components/pipeline-progress";
import type { Lead, Search } from "@/lib/db/schema";
import type { StageEvent } from "@/lib/types";

type SearchPayload = { search: Search; leads: Lead[] };

export default function SearchPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const [events, setEvents] = useState<StageEvent[]>([]);
  const [payload, setPayload] = useState<SearchPayload | null>(null);
  const [loadingPayload, setLoadingPayload] = useState(false);

  useEffect(() => {
    const es = new EventSource(`/api/searches/${id}/stream`);
    es.onmessage = (msg) => {
      try {
        const ev = JSON.parse(msg.data) as StageEvent;
        setEvents((prev) => [...prev, ev]);
        if (ev.stage === "done" || ev.stage === "error") {
          es.close();
          void loadPayload();
        }
      } catch {
        // ignore parse errors
      }
    };
    es.onerror = () => {
      es.close();
    };
    return () => es.close();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  async function loadPayload() {
    setLoadingPayload(true);
    try {
      const res = await fetch(`/api/searches/${id}`);
      if (res.ok) setPayload((await res.json()) as SearchPayload);
    } finally {
      setLoadingPayload(false);
    }
  }

  const finished = events.some((e) => e.stage === "done");
  const errored = events.some((e) => e.stage === "error");

  if (finished && payload) {
    return <LeadsTable leads={payload.leads} />;
  }

  return (
    <div className="space-y-4">
      <PipelineProgress events={events} />
      {(finished || errored) && loadingPayload ? (
        <p className="text-sm text-ink-500">Loading leads…</p>
      ) : null}
    </div>
  );
}
