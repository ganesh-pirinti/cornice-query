import "server-only";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { env, supabaseConfigured } from "@/lib/env";

export class NotConfiguredError extends Error {
  constructor() {
    super("Supabase is not configured");
  }
}

function urlAndKey() {
  if (!supabaseConfigured) throw new NotConfiguredError();
  return { url: env.NEXT_PUBLIC_SUPABASE_URL!, anon: env.NEXT_PUBLIC_SUPABASE_ANON_KEY! };
}

/** Acts as the signed-in member (or a visitor). Row Level Security applies. */
export async function supabaseForRequest() {
  const { url, anon } = urlAndKey();
  const store = await cookies();
  return createServerClient(url, anon, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => {
        try {
          list.forEach(({ name, value, options }) => store.set(name, value, options));
        } catch {
          // Called from a Server Component, where cookies are read-only. The proxy refreshes sessions.
        }
      },
    },
  });
}

/** Visitor access without cookies, safe to cache. Row Level Security applies. */
export function supabasePublic() {
  const { url, anon } = urlAndKey();
  return createClient(url, anon, { auth: { persistSession: false, autoRefreshToken: false } });
}

/**
 * Service role: bypasses Row Level Security. Only for server code that has already checked
 * who is calling (rate limiting, enquiries, signed upload URLs). Never pass it to the browser.
 */
export function supabaseService() {
  const { url } = urlAndKey();
  return createClient(url, env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
