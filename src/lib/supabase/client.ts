import { createBrowserClient } from "@supabase/ssr";

/**
 * Browser Supabase client, used only for direct Storage uploads from the admin's own browser
 * via a one-time signed upload URL. It uses the public URL and anon key (both safe to expose);
 * the signed token authorises the single upload, and the Storage policies enforce admin writes.
 */
export function supabaseBrowser() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) throw new Error("Supabase is not configured in the browser.");
  return createBrowserClient(url, key);
}
