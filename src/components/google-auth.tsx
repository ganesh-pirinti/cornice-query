"use client";

import Script from "next/script";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/client";

/**
 * Google sign-in. Preferred path is Google Identity Services (GIS): Google renders its own
 * official button, returns an ID token to the browser, and we hand that token to Supabase with
 * supabase.auth.signInWithIdToken(). Because the token exchange happens against Google directly
 * with our own client ID, Google shows our app's branding (not the Supabase hostname).
 *
 * A nonce is used on every attempt: the SHA-256 (lowercase hex) hash goes to Google, the raw
 * value to Supabase, which re-hashes and compares against the token — so a replayed token fails.
 *
 * If the GIS client id is not configured, or the GIS script fails to load, this falls back to the
 * existing Supabase OAuth redirect flow, so sign-in never breaks.
 */
const CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;

interface CredentialResponse {
  credential: string;
}
interface GoogleId {
  initialize(config: Record<string, unknown>): void;
  renderButton(parent: HTMLElement, options: Record<string, unknown>): void;
  cancel(): void;
}
declare global {
  interface Window {
    google?: { accounts: { id: GoogleId } };
  }
}

/** Returns [rawNonce, hashedNonce] per the Supabase Google guide. */
async function makeNonce(): Promise<[string, string]> {
  const raw = btoa(String.fromCharCode(...Array.from(crypto.getRandomValues(new Uint8Array(32)))));
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(raw));
  const hashed = Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  return [raw, hashed];
}

/** Fallback: the original Supabase OAuth redirect button. */
function RedirectButton({ next, label }: { next: string; label: string }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  async function go() {
    setBusy(true);
    setErr("");
    try {
      const redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`;
      const { error } = await supabaseBrowser().auth.signInWithOAuth({ provider: "google", options: { redirectTo } });
      if (error) {
        setErr("Google sign-in is not available right now. Use your email below.");
        setBusy(false);
      }
    } catch {
      setErr("Google sign-in is not available right now. Use your email below.");
      setBusy(false);
    }
  }
  return (
    <>
      <button type="button" className="btn gbtn" onClick={go} disabled={busy}>
        <svg viewBox="0 0 48 48" aria-hidden="true" width={18} height={18}>
          <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3c-1.6 4.7-6.1 8-11.3 8-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34.1 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.3-.4-3.5z" />
          <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34.1 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
          <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
          <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.3-2.3 4.3-4.1 5.6l6.2 5.2C41.9 35.6 44 30.3 44 24c0-1.3-.1-2.3-.4-3.5z" />
        </svg>
        {busy ? "Connecting…" : label}
      </button>
      {err && <p className="note bad">{err}</p>}
    </>
  );
}

export function GoogleSignIn({ next, mode }: { next: string; mode: "signin" | "signup" }) {
  const router = useRouter();
  const holder = useRef<HTMLDivElement>(null);
  const nonceRef = useRef<string>("");
  const [err, setErr] = useState("");
  const [failed, setFailed] = useState(false);
  const fallbackLabel = mode === "signup" ? "Sign up with Google" : "Continue with Google";

  const onCredential = useCallback(
    async (response: CredentialResponse) => {
      setErr("");
      try {
        const { error } = await supabaseBrowser().auth.signInWithIdToken({
          provider: "google",
          token: response.credential,
          nonce: nonceRef.current || undefined,
        });
        if (error) throw error;
        router.push(next || "/dashboard");
        router.refresh();
      } catch {
        setErr("Could not complete Google sign-in. Please use the email form below.");
      }
    },
    [next, router],
  );

  const start = useCallback(async () => {
    const id = window.google?.accounts?.id;
    if (!CLIENT_ID || !id || !holder.current) {
      setFailed(true);
      return;
    }
    try {
      const [raw, hashed] = await makeNonce();
      nonceRef.current = raw;
      id.initialize({ client_id: CLIENT_ID, callback: onCredential, nonce: hashed, itp_support: true });
      holder.current.innerHTML = "";
      const width = Math.min(400, Math.max(240, holder.current.offsetWidth || 320));
      id.renderButton(holder.current, {
        type: "standard",
        theme: "outline",
        size: "large",
        shape: "pill",
        text: mode === "signup" ? "signup_with" : "signin_with",
        logo_alignment: "center",
        width,
      });
    } catch {
      setFailed(true);
    }
  }, [onCredential, mode]);

  // Re-initialise on client-side navigation when the GIS script is already present.
  useEffect(() => {
    if (CLIENT_ID && window.google?.accounts?.id) start();
  }, [start]);

  if (!CLIENT_ID) {
    return (
      <>
        <RedirectButton next={next} label={fallbackLabel} />
        <div className="or">or</div>
      </>
    );
  }

  return (
    <>
      <Script src="https://accounts.google.com/gsi/client" strategy="afterInteractive" onLoad={start} onError={() => setFailed(true)} />
      {!failed && <div ref={holder} className="gis-holder" aria-label="Sign in with Google" />}
      {failed && <RedirectButton next={next} label={fallbackLabel} />}
      {err && <p className="note bad">{err}</p>}
      <div className="or">or</div>
    </>
  );
}
