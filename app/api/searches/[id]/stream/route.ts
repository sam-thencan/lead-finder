import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { searches } from "@/lib/db/schema";
import { isClosed, subscribe } from "@/lib/events";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const { id } = await ctx.params;
  const search = db.select().from(searches).where(eq(searches.id, id)).get();
  if (!search) {
    return new Response("not found", { status: 404 });
  }

  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    start(controller) {
      let closed = false;
      const send = (data: unknown) => {
        if (closed) return;
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(data)}\n\n`));
      };

      const sub = subscribe(id, (event) => {
        send(event);
        if (event.stage === "done" || event.stage === "error") {
          setTimeout(() => {
            sub.unsubscribe();
            if (!closed) {
              closed = true;
              controller.close();
            }
          }, 50);
        }
      });

      for (const event of sub.history) send(event);

      if (sub.closed || search.status === "done" || search.status === "error") {
        // Already finished — close after flushing history.
        setTimeout(() => {
          sub.unsubscribe();
          if (!closed) {
            closed = true;
            controller.close();
          }
        }, 50);
      }

      const heartbeat = setInterval(() => {
        if (closed) return;
        controller.enqueue(encoder.encode(`: ping\n\n`));
      }, 15000);

      const onAbort = () => {
        clearInterval(heartbeat);
        sub.unsubscribe();
        if (!closed) {
          closed = true;
          try {
            controller.close();
          } catch {
            // already closed
          }
        }
      };
      req.signal.addEventListener("abort", onAbort);
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
