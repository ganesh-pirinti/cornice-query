"use client";

import { useActionState } from "react";
import { decidePoints } from "@/lib/actions/admin";

export function DecideControls({ id, defaultPoints = 50 }: { id: string; defaultPoints?: number }) {
  const [state, action, pending] = useActionState(decidePoints, undefined);
  if (state?.ok) return <span className="badge on">{state.message}</span>;
  return (
    <form action={action} style={{ display: "grid", gap: 8, minWidth: 220 }}>
      {state?.message && <em style={{ color: "#e0795f", fontSize: 12 }}>{state.message}</em>}
      <input type="hidden" name="id" value={id} />
      <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
        <label className="mono" style={{ fontSize: 11, color: "var(--mute)" }}>
          Points
          <input name="points" type="number" min={1} max={10000} defaultValue={defaultPoints} style={{ width: 80, minHeight: 36, marginLeft: 6, padding: "6px 8px", borderRadius: 10, border: "1px solid var(--line)", background: "transparent", color: "var(--bone)" }} />
        </label>
      </div>
      <input name="note" placeholder="Note (optional)" maxLength={500} style={{ minHeight: 36, padding: "6px 10px", borderRadius: 10, border: "1px solid var(--line)", background: "transparent", color: "var(--bone)", fontSize: 13 }} />
      <div style={{ display: "flex", gap: 8 }}>
        <button className="btn sm gold" type="submit" name="decision" value="approve" disabled={pending}>Approve</button>
        <button className="btn sm danger" type="submit" name="decision" value="reject" disabled={pending}>Reject</button>
      </div>
    </form>
  );
}
