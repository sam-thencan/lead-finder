import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { searches } from "@/lib/db/schema";
import { runPipeline } from "@/lib/pipeline";

export const runtime = "nodejs";

const Body = z.object({
  industry: z.string().min(2).max(80),
  location: z.string().min(2).max(120),
  leadCount: z.number().int().min(1).max(10).optional(),
});

export async function POST(req: Request) {
  let json: unknown;
  try {
    json = await req.json();
  } catch {
    return NextResponse.json({ error: "invalid json" }, { status: 400 });
  }

  const parsed = Body.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "invalid input", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const id = randomUUID();
  const leadCount = parsed.data.leadCount ?? 5;

  db.insert(searches)
    .values({
      id,
      industry: parsed.data.industry.trim(),
      location: parsed.data.location.trim(),
      leadCount,
      status: "queued",
    })
    .run();

  // Fire-and-forget the pipeline
  runPipeline(id).catch((err) => {
    console.error("[pipeline] unhandled", err);
  });

  return NextResponse.json({ id });
}
