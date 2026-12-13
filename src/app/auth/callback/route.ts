import { NextResponse } from "next/server";
import { safeNext } from "@/lib/auth";
import { supabaseConfigured } from "@/lib/env";
import { supabaseForRequest } from "@/lib/supabase/server";

/** Email confirmation and password reset links land here with a one-time code. */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const next = safeNext(url.searchParams.get("next"));
  if (supabaseConfigured && code && code.length < 200) {
    const supabase = await supabaseForRequest();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL(next, url.origin));
  }
  return NextResponse.redirect(new URL("/login?error=link", url.origin));
}
