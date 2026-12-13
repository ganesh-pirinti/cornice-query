import { DecideControls } from "@/components/points-decider";
import { supabaseForRequest } from "@/lib/supabase/server";

type Row = {
  id: string;
  created_at: string;
  points: number;
  status: string;
  note: string;
  enquiries: { name: string; email: string; project_type: string } | null;
  referrer: { display_name: string; referral_code: string } | null;
};

type Overview = {
  id: string; display_name: string; referral_code: string; points: number;
  signups: number; enquiries: number; approved: number; pending: number;
};

export default async function AdminReferrals() {
  const supabase = await supabaseForRequest();
  const [{ data: reqData }, { data: ovData }] = await Promise.all([
    supabase
      .from("points_requests")
      .select("id, created_at, points, status, note, enquiries!points_requests_enquiry_id_fkey(name,email,project_type), referrer:profiles!points_requests_referrer_id_fkey(display_name,referral_code)")
      .order("status", { ascending: true })
      .order("created_at", { ascending: false })
      .limit(200),
    supabase
      .from("referral_overview")
      .select("id, display_name, referral_code, points, signups, enquiries, approved, pending")
      .order("signups", { ascending: false })
      .limit(200),
  ]);
  const requests = (reqData as unknown as Row[]) ?? [];
  const overview = ((ovData as Overview[]) ?? []).filter((o) => o.signups > 0 || o.points > 0 || o.pending > 0);
  const pending = requests.filter((r) => r.status === "pending");
  const decided = requests.filter((r) => r.status !== "pending");

  return (
    <>
      <div>
        <p className="kicker mono">Referrals</p>
        <h1 style={{ marginTop: 12 }}>Referrals &amp; points</h1>
        <p className="lead">When a person who signed up through a referral link contacts CQ for a web design, a points request appears here. Approve it to add the points.</p>
      </div>

      <section className="box">
        <h2>Requests waiting ({pending.length})</h2>
        {pending.length === 0 ? (
          <p className="lead" style={{ marginTop: 10 }}>Nothing waiting. New requests show up here.</p>
        ) : (
          <div className="tbl-wrap" style={{ marginTop: 16 }}>
            <table className="tbl">
              <thead><tr><th>Referrer</th><th>Referred person contacted CQ</th><th>Decide</th></tr></thead>
              <tbody>
                {pending.map((r) => (
                  <tr key={r.id}>
                    <td>{r.referrer?.display_name || "—"}<br /><span className="mono" style={{ color: "var(--mute)", fontSize: 12 }}>{r.referrer?.referral_code}</span></td>
                    <td>{r.enquiries?.name || "—"}<br /><span style={{ color: "var(--mute)", fontSize: 12.5 }}>{r.enquiries?.email} &middot; {r.enquiries?.project_type}</span></td>
                    <td><DecideControls id={r.id} defaultPoints={r.points} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="box">
        <h2>Referrers</h2>
        {overview.length === 0 ? (
          <p className="lead" style={{ marginTop: 10 }}>No referrals yet.</p>
        ) : (
          <div className="tbl-wrap" style={{ marginTop: 16 }}>
            <table className="tbl">
              <thead><tr><th>Member</th><th>Code</th><th>Signed up</th><th>Contacted CQ</th><th>Approved</th><th>Points</th></tr></thead>
              <tbody>
                {overview.map((o) => (
                  <tr key={o.id}>
                    <td>{o.display_name || "—"}</td>
                    <td className="mono">{o.referral_code}</td>
                    <td>{o.signups}</td>
                    <td>{o.enquiries}</td>
                    <td>{o.approved}</td>
                    <td>{o.points}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {decided.length > 0 && (
        <section className="box">
          <h2>Decided</h2>
          <div className="tbl-wrap" style={{ marginTop: 16 }}>
            <table className="tbl">
              <thead><tr><th>Date</th><th>Referrer</th><th>Points</th><th>Status</th><th>Note</th></tr></thead>
              <tbody>
                {decided.map((r) => (
                  <tr key={r.id}>
                    <td>{new Date(r.created_at).toLocaleDateString()}</td>
                    <td>{r.referrer?.display_name || "—"}</td>
                    <td>{r.points}</td>
                    <td><span className={`badge ${r.status === "approved" ? "on" : ""}`}>{r.status}</span></td>
                    <td>{r.note || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </>
  );
}
