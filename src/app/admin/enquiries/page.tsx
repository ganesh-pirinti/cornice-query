import { updateEnquiry } from "@/lib/actions/admin";
import { supabaseForRequest } from "@/lib/supabase/server";

type Enquiry = {
  id: string; created_at: string; name: string; email: string; phone: string | null;
  project_type: string; message: string; status: string; admin_note: string;
  referrer: { display_name: string; referral_code: string } | null;
};

const STATUSES = ["new", "contacted", "won", "closed"];

export default async function AdminEnquiries() {
  const supabase = await supabaseForRequest();
  const { data } = await supabase
    .from("enquiries")
    .select("id, created_at, name, email, phone, project_type, message, status, admin_note, referrer:profiles!enquiries_referrer_id_fkey(display_name,referral_code)")
    .order("created_at", { ascending: false })
    .limit(300);
  const enquiries = (data as unknown as Enquiry[]) ?? [];

  return (
    <>
      <div>
        <p className="kicker mono">Enquiries</p>
        <h1 style={{ marginTop: 12 }}>Project enquiries</h1>
        <p className="lead">Everyone who used the &ldquo;Start a project&rdquo; form. If they came through a referral link, the referrer shows here too.</p>
      </div>

      {enquiries.length === 0 ? (
        <div className="box"><p className="lead">No enquiries yet.</p></div>
      ) : (
        enquiries.map((e) => (
          <section className="box" key={e.id} style={{ display: "grid", gap: 14 }}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
              <div>
                <h2 style={{ fontSize: 22 }}>{e.name}</h2>
                <p style={{ color: "var(--bone2)", marginTop: 4 }}>
                  <a href={`mailto:${e.email}`} style={{ color: "var(--gold2)" }}>{e.email}</a>
                  {e.phone ? ` · ${e.phone}` : ""} &middot; {e.project_type}
                </p>
                <p className="mono" style={{ color: "var(--mute)", fontSize: 12, marginTop: 4 }}>
                  {new Date(e.created_at).toLocaleString()}
                  {e.referrer ? ` · via ${e.referrer.display_name} (${e.referrer.referral_code})` : ""}
                </p>
              </div>
              <span className={`badge ${e.status === "won" ? "on" : e.status === "new" ? "gold" : ""}`}>{e.status}</span>
            </div>
            <p style={{ whiteSpace: "pre-wrap", color: "var(--bone)" }}>{e.message}</p>
            <form action={updateEnquiry} style={{ display: "flex", gap: 10, alignItems: "end", flexWrap: "wrap" }}>
              <input type="hidden" name="id" value={e.id} />
              <label className="fld" style={{ maxWidth: 180 }}>
                <span>Status</span>
                <select name="status" defaultValue={e.status}>
                  {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </label>
              <label className="fld" style={{ flex: 1, minWidth: 220 }}>
                <span>Internal note</span>
                <input name="note" defaultValue={e.admin_note} maxLength={1000} />
              </label>
              <button className="btn sm" type="submit">Save</button>
            </form>
          </section>
        ))
      )}
    </>
  );
}
