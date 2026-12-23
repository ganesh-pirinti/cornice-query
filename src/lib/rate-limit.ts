import "server-only";
import { supabaseConfigured } from "@/lib/env";
import { supabaseService } from "@/lib/supabase/server";

export type Limit = { limit: number; windowSeconds: number };

export const LIMITS = {
  chatBurst: { limit: 12, windowSeconds: 600 },
  chatDaily: { limit: 80, windowSeconds: 86_400 },
  enquiry: { limit: 4, windowSeconds: 3_600 },
  login: { limit: 8, windowSeconds: 900 },
  signup: { limit: 4, windowSeconds: 3_600 },
  reset: { limit: 3, windowSeconds: 3_600 },
  adminWrite: { limit: 120, windowSeconds: 600 },
  visit: { limit: 40, windowSeconds: 3_600 },
} satisfies Record<string, Limit>;

// Development fallback when Supabase is not connected. Per-process only, so never used in production.
const memory = new Map<string, { start: number; hits: number }>();

/** Returns true when the call is allowed. Fails closed if the limiter cannot be reached. */
export async function hit(bucket: string, { limit, windowSeconds }: Limit): Promise<boolean> {
  if (!supabaseConfigured) {
    if (process.env.NODE_ENV === "production") return false;
    const now = Date.now();
    const cur = memory.get(bucket);
    if (!cur || now - cur.start > windowSeconds * 1000) {
      memory.set(bucket, { start: now, hits: 1 });
      return true;
    }
    cur.hits++;
    return cur.hits <= limit;
  }
  const { data, error } = await supabaseService().rpc("rate_limit_hit", {
    p_bucket: bucket,
    p_limit: limit,
    p_window_seconds: windowSeconds,
  });
  if (error) {
    console.error("rate limiter unavailable", error.code);
    return false;
  }
  return data === true;
}
