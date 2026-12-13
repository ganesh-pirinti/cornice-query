import { supabaseForRequest } from "@/lib/supabase/server";

type Profile = {
  id: string; display_name: string; email: string; role: string;
  points: number; created_at: string; last_seen_at: string | null;
};
type Overview = { id: string; signups: number; enquiries: number };

function ago(iso: string | null) {
  if (!iso) return "never";
  const d = Date.now() - new Date(iso).getTime();
  const m = Math.floor(d / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

export default async function AdminUsers() {
  const supabase = await supabaseForRequest();
  const [{ data: profs }, { data: ov }] = await Promise.all([
    supabase.from("profiles").select("id, display_name, email, role, points, created_at, last_seen_at").order("created_at", { ascending: false }).limit(500),
    supabase.from("referral_overview").select("id, signups, enquiries").limit(500),
  ]);
  const overview = new Map(((ov as Overview[]) ?? []).map((o) => [o.id, o]));
  const users = (profs as Profile[]) ?? [];

  return (
    <>
      <div>
        <p className="kicker mono">Users</p>
        <h1 style={{ marginTop: 12 }}>Members ({users.length})</h1>
        <p className="lead">Everyone with a CQ account, when they were last active, their points and how many people they have referred.</p>
      </div>
      <div className="tbl-wrap">
        <table className="tbl">
          <thead><tr><th>Member</th><th>Role</th><th>Joined</th><th>Last seen</th><th>Referred</th><th>Contacted</th><th>Points</th></tr></thead>
          <tbody>
            {users.map((u) => {
              const o = overview.get(u.id);
              return (
                <tr key={u.id}>
                  <td>{u.display_name || "—"}<br /><span style={{ color: "var(--mute)", fontSize: 12 }}>{u.email}</span></td>
                  <td>{u.role === "admin" ? <span className="badge gold">admin</span> : <span className="badge">user</span>}</td>
                  <td>{new Date(u.created_at).toLocaleDateString()}</td>
                  <td>{ago(u.last_seen_at)}</td>
                  <td>{o?.signups ?? 0}</td>
                  <td>{o?.enquiries ?? 0}</td>
                  <td>{u.points}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}
