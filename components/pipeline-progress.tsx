"use client";

import { cn } from "@/lib/utils";
import type { StageEvent, StageName } from "@/lib/types";

const STAGES: { key: StageName; label: string }[] = [
  { key: "collecting", label: "Collecting SERP results" },
  { key: "filtering", label: "Filtering business sites" },
  { key: "scanning", label: "Scanning SEO" },
  { key: "qualifying", label: "Qualifying candidates" },
  { key: "enriching", label: "Enriching contact info" },
];

export function PipelineProgress({ events }: { events: StageEvent[] }) {
  const latestByStage = new Map<StageName, StageEvent>();
  for (const ev of events) latestByStage.set(ev.stage, ev);

  const errored = events.find((e) => e.stage === "error");
  const done = events.find((e) => e.stage === "done");
  const reachedIdx = highestReachedIndex(events);

  return (
    <div className="rounded-2xl border border-ink-200 bg-white p-8 shadow-sm">
      <h2 className="text-lg font-semibold text-ink-900">Working on your leads…</h2>
      <p className="mt-1 text-sm text-ink-500">
        We&apos;ll automatically show your prospects when this finishes.
      </p>

      <ol className="mt-6 space-y-3">
        {STAGES.map((stage, idx) => {
          const ev = latestByStage.get(stage.key);
          const status: "pending" | "active" | "complete" =
            done || idx < reachedIdx
              ? "complete"
              : idx === reachedIdx
                ? "active"
                : "pending";
          return (
            <li
              key={stage.key}
              className={cn(
                "flex items-start gap-3 rounded-xl border px-4 py-3",
                status === "complete" && "border-green-200 bg-green-50",
                status === "active" && "border-accent/40 bg-accent-soft",
                status === "pending" && "border-ink-100 bg-ink-50",
              )}
            >
              <StatusDot status={status} />
              <div className="flex-1">
                <p className="text-sm font-medium text-ink-900">{stage.label}</p>
                <p className="mt-0.5 text-xs text-ink-500">
                  {ev?.message ??
                    (status === "pending" ? "Waiting…" : "Working…")}
                </p>
                {ev?.total ? (
                  <Progress current={ev.current ?? 0} total={ev.total} />
                ) : null}
              </div>
            </li>
          );
        })}
      </ol>

      {errored ? (
        <p className="mt-4 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
          Pipeline error: {errored.message}
        </p>
      ) : null}
    </div>
  );
}

function StatusDot({ status }: { status: "pending" | "active" | "complete" }) {
  return (
    <span
      className={cn(
        "mt-1 inline-block h-2.5 w-2.5 shrink-0 rounded-full",
        status === "complete" && "bg-green-500",
        status === "active" && "animate-pulse bg-accent",
        status === "pending" && "bg-ink-300",
      )}
    />
  );
}

function Progress({ current, total }: { current: number; total: number }) {
  const pct = total === 0 ? 0 : Math.min(100, Math.round((current / total) * 100));
  return (
    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-ink-100">
      <div
        className="h-full bg-accent transition-all"
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

function highestReachedIndex(events: StageEvent[]): number {
  const order: StageName[] = [
    "collecting",
    "filtering",
    "scanning",
    "qualifying",
    "enriching",
  ];
  let max = 0;
  for (const ev of events) {
    const idx = order.indexOf(ev.stage);
    if (idx >= 0 && idx > max) max = idx;
  }
  if (events.some((e) => e.stage === "done")) return order.length;
  return max;
}
