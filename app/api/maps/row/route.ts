import { runRow } from "@/lib/maps/check";
import { handle } from "@/lib/maps/route";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
// Up to five parallel searches of at most 20 s, with a quick retry for early failures.
export const maxDuration = 60;

/** POST { token, row } → { points }, or { pending: true } while another request is searching that row. */
export const POST = (req: Request) =>
  handle(req, async (body) => {
    const points = await runRow(String(body.token ?? ""), body.row);
    return points ? { points } : { pending: true };
  });
