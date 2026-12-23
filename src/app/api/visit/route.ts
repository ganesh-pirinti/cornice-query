import { supabaseConfigured } from "@/lib/env";
import { hit, LIMITS } from "@/lib/rate-limit";
import { clientKey, sameOrigin } from "@/lib/request";
import { supabaseService } from "@/lib/supabase/server";

export const runtime = "nodejs";

const NO_STORE = { "Cache-Control": "no-store" } as const;

/** Counts one visit for today. Best-effort: the browser calls this once per session. */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return new Response(null, { status: 403, headers: NO_STORE });
  if (!supabaseConfigured) return new Response(null, { status: 204, headers: NO_STORE });
  // A light per-connection cap so the counter cannot be spun up from one place.
  if (!(await hit(`visit:${await clientKey()}`, LIMITS.visit))) {
    return new Response(null, { status: 204, headers: NO_STORE });
  }
  try {
    await supabaseService().rpc("record_visit");
  } catch {
    // Never let a counting failure affect the page.
  }
  return new Response(null, { status: 204, headers: NO_STORE });
}
