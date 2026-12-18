import { getReport } from "@/lib/maps/check";
import { handle } from "@/lib/maps/route";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET ?token= → the report, including a partial one while rows are still being searched. */
export const GET = (req: Request) => handle(req, () => getReport(new URL(req.url).searchParams.get("token") ?? ""));
