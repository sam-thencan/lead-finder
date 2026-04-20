import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { leads, searches } from "@/lib/db/schema";

export const runtime = "nodejs";

export async function GET(
  _req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const { id } = await ctx.params;
  const search = db.select().from(searches).where(eq(searches.id, id)).get();
  if (!search) {
    return NextResponse.json({ error: "not found" }, { status: 404 });
  }

  const searchLeads = db
    .select()
    .from(leads)
    .where(eq(leads.searchId, id))
    .orderBy(desc(leads.opportunityScore))
    .all();

  return NextResponse.json({ search, leads: searchLeads });
}
