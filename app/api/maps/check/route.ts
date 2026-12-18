import { startCheck } from "@/lib/maps/check";
import { handle } from "@/lib/maps/route";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** POST { find, pick, keyword } → { token }. Nothing is searched yet: each row is its own request. */
export const POST = (req: Request) => handle(req, (body) => startCheck(req, body));
