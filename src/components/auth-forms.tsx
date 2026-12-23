"use client";

import Link from "next/link";
import { useActionState } from "react";
import { login, signup, requestReset, setNewPassword } from "@/lib/actions/auth";
import { GoogleSignIn } from "@/components/google-auth";

function Note({ state }: { state: { ok?: boolean; message?: string } | undefined }) {
  if (!state?.message) return null;
  return <p className={`note ${state.ok ? "ok" : "bad"}`}>{state.message}</p>;
}

export function LoginForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState(login, undefined);
  return (
    <form className="auth" action={action}>
      <h1>Sign in</h1>
      <p>Manage your builds, referral link and points.</p>
      <Note state={state} />
      <GoogleSignIn next={next} mode="signin" />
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
      <GoogleSignIn next="/dashboard" mode="signup" />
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
