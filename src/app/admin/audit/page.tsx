import { supabaseForRequest } from "@/lib/supabase/server";

type Entry = {
  id: number; at: string; action: string; target: string; details: Record<string, unknown>;
  actor: { display_name: string } | null;
};

export default async function AdminAudit() {
  const supabase = await supabaseForRequest();
  const { data } = await supabase
    .from("audit_log")
    .select("id, at, action, target, details, actor:profiles!audit_log_actor_id_fkey(display_name)")
    .order("at", { ascending: false })
    .limit(300);
  const entries = (data as unknown as Entry[]) ?? [];

  return (
    <>
      <div>
        <p className="kicker mono">Audit log</p>
        <h1 style={{ marginTop: 12 }}>Audit log</h1>
        <p className="lead">Every change an admin makes is recorded here.</p>
      </div>
      {entries.length === 0 ? (
        <div className="box"><p className="lead">Nothing logged yet.</p></div>
      ) : (
        <div className="tbl-wrap">
          <table className="tbl">
            <thead><tr><th>When</th><th>Admin</th><th>Action</th><th>Target</th><th>Details</th></tr></thead>
            <tbody>
              {entries.map((e) => (
                <tr key={e.id}>
                  <td className="mono" style={{ fontSize: 12 }}>{new Date(e.at).toLocaleString()}</td>
                  <td>{e.actor?.display_name || "—"}</td>
                  <td className="mono" style={{ fontSize: 12 }}>{e.action}</td>
                  <td className="mono" style={{ fontSize: 11, color: "var(--mute)", overflowWrap: "anywhere" }}>{e.target}</td>
                  <td className="mono" style={{ fontSize: 11, color: "var(--mute)", overflowWrap: "anywhere" }}>{Object.keys(e.details || {}).length ? JSON.stringify(e.details) : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
