"use client";

import { useActionState, useState } from "react";
import { updateDisplayName } from "@/lib/actions/account";
import { logout } from "@/lib/actions/auth";

export function CopyField({ value }: { value: string }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {}
  }
  return (
    <div className="copy">
      <code>{value}</code>
      <button className="btn sm" type="button" onClick={copy}>{copied ? "Copied" : "Copy"}</button>
    </div>
  );
}

export function DisplayNameForm({ current }: { current: string }) {
  const [state, action, pending] = useActionState(updateDisplayName, undefined);
  return (
    <form className="fld" action={action} style={{ gap: 10 }}>
      <span>Display name</span>
      {state?.message && <p className={`note ${state.ok ? "ok" : "bad"}`}>{state.message}</p>}
      <div className="copy">
        <input name="displayName" defaultValue={current} required maxLength={60} style={{ maxWidth: 280 }} />
        <button className="btn sm" type="submit" disabled={pending}>{pending ? "Saving…" : "Save"}</button>
      </div>
    </form>
  );
}

export function LogoutButton() {
  return (
    <form action={logout}>
      <button className="btn sm" type="submit">Sign out</button>
    </form>
  );
}
