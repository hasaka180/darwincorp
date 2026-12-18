import { findListing } from "@/lib/maps/check";
import { handle } from "@/lib/maps/route";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** POST { business, area? } → up to six matching Google Maps listings to choose from. */
export const POST = (req: Request) => handle(req, (body) => findListing(req, body));
