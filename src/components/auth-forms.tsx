"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { login, signup, requestReset, setNewPassword } from "@/lib/actions/auth";
import { supabaseBrowser } from "@/lib/supabase/client";

function Note({ state }: { state: { ok?: boolean; message?: string } | undefined }) {
  if (!state?.message) return null;
  return <p className={`note ${state.ok ? "ok" : "bad"}`}>{state.message}</p>;
}

function GoogleMark() {
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3c-1.6 4.7-6.1 8-11.3 8-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34.1 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.3-.4-3.5z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34.1 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.3-2.3 4.3-4.1 5.6l6.2 5.2C41.9 35.6 44 30.3 44 24c0-1.3-.1-2.3-.4-3.5z" />
    </svg>
  );
}

/** Starts the Google OAuth flow in the browser; the /auth/callback route finishes the sign-in. */
function GoogleButton({ next, label }: { next: string; label: string }) {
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
        <GoogleMark />
        {busy ? "Connecting…" : label}
      </button>
      {err && <p className="note bad">{err}</p>}
      <div className="or">or</div>
    </>
  );
}

export function LoginForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState(login, undefined);
  return (
    <form className="auth" action={action}>
      <h1>Sign in</h1>
      <p>Manage your builds, referral link and points.</p>
      <Note state={state} />
      <GoogleButton next={next} label="Continue with Google" />
      <input type="hidden" name="next" value={next} />
      <label className="fld">
        <span>Email</span>
        <input name="email" type="email" required autoComplete="email" autoFocus />
      </label>
      <label className="fld">
        <span>Password</span>
        <input name="password" type="password" required autoComplete="current-password" />
      </label>
      <button className="btn gold" type="submit" disabled={pending}>{pending ? "Signing in…" : "Sign in"}</button>
      <p>
        <Link href="/forgot">Forgot your password?</Link>
        {" · "}
        <Link href="/signup">Create an account</Link>
      </p>
    </form>
  );
}

export function SignupForm() {
  const [state, action, pending] = useActionState(signup, undefined);
  const bad = (f: string) => state?.fields?.[f];
  return (
    <form className="auth" action={action}>
      <h1>Create account</h1>
      <p>Get your referral link and track the people you bring to CQ.</p>
      <Note state={state} />
      <GoogleButton next="/dashboard" label="Sign up with Google" />
      <p className="fine">
        By continuing with Google you agree to the <Link href="/terms">Terms</Link> and{" "}
        <Link href="/privacy">Privacy Policy</Link>.
      </p>
      <label className="fld">
        <span>Display name</span>
        <input name="displayName" required maxLength={60} autoComplete="name" />
        {bad("displayName") && <em>{bad("displayName")}</em>}
      </label>
      <label className="fld">
        <span>Email</span>
        <input name="email" type="email" required autoComplete="email" />
        {bad("email") && <em>{bad("email")}</em>}
      </label>
      <label className="fld">
        <span>Password</span>
        <input name="password" type="password" required autoComplete="new-password" />
        {bad("password") ? <em>{bad("password")}</em> : <small>At least 10 characters, with letters and a number.</small>}
      </label>
      <label className="fld" style={{ gridAutoFlow: "column", justifyContent: "start", alignItems: "center", gap: 10 }}>
        <input name="terms" type="checkbox" style={{ width: 18, minHeight: 18 }} />
        <span style={{ fontSize: 13.5 }}>
          I agree to the <Link href="/terms">Terms</Link> and <Link href="/privacy">Privacy Policy</Link>.
        </span>
      </label>
      {bad("terms") && <em style={{ color: "#e0795f", fontSize: 12.5 }}>{bad("terms")}</em>}
      <button className="btn gold" type="submit" disabled={pending}>{pending ? "Creating…" : "Create account"}</button>
      <p>Already have an account? <Link href="/login">Sign in</Link></p>
    </form>
  );
}

export function ResetRequestForm() {
  const [state, action, pending] = useActionState(requestReset, undefined);
  return (
    <form className="auth" action={action}>
      <h1>Reset password</h1>
      <p>Enter your email and we will send a reset link.</p>
      <Note state={state} />
      <label className="fld">
        <span>Email</span>
        <input name="email" type="email" required autoComplete="email" autoFocus />
      </label>
      <button className="btn gold" type="submit" disabled={pending}>{pending ? "Sending…" : "Send reset link"}</button>
      <p><Link href="/login">Back to sign in</Link></p>
    </form>
  );
}

export function NewPasswordForm() {
  const [state, action, pending] = useActionState(setNewPassword, undefined);
  return (
    <form className="auth" action={action}>
      <h1>New password</h1>
      <p>Choose a new password for your account.</p>
      <Note state={state} />
      <label className="fld">
        <span>New password</span>
        <input name="password" type="password" required autoComplete="new-password" autoFocus />
        <small>At least 10 characters, with letters and a number.</small>
      </label>
      <label className="fld">
        <span>Confirm password</span>
        <input name="confirm" type="password" required autoComplete="new-password" />
      </label>
      <button className="btn gold" type="submit" disabled={pending}>{pending ? "Saving…" : "Save password"}</button>
    </form>
  );
}
