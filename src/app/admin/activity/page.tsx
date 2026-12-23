import { supabaseForRequest } from "@/lib/supabase/server";

type Row = {
  id: number;
  at: string;
  kind: string;
  detail: string;
  ref_id: string | null;
  who: { display_name: string; email: string } | null;
};
type Day = { day: string; count: number };

const KIND_LABEL: Record<string, string> = {
  ai_question: "Asked CQ AI",
  project: "Started a project",
};

export default async function AdminActivity() {
  const supabase = await supabaseForRequest();
  const [{ data: actData }, { data: dayData }] = await Promise.all([
    supabase
      .from("activity")
      .select("id, at, kind, detail, ref_id, who:profiles!activity_user_id_fkey(display_name,email)")
      .order("at", { ascending: false })
      .limit(200),
    supabase.from("visit_days").select("day, count").order("day", { ascending: false }).limit(30),
  ]);
  const rows = (actData as unknown as Row[]) ?? [];
  const days = (dayData as unknown as Day[]) ?? [];

  const todayKey = new Date().toISOString().slice(0, 10);
  const totalVisits = days.reduce((s, d) => s + d.count, 0);
  const todayVisits = days.find((d) => d.day === todayKey)?.count ?? 0;
  const weekVisits = days
    .filter((d) => Date.now() - new Date(d.day).getTime() < 7 * 864e5)
    .reduce((s, d) => s + d.count, 0);

  return (
    <>
      <div>
        <p className="kicker mono">Activity</p>
        <h1 style={{ marginTop: 12 }}>Visitors &amp; client activity</h1>
        <p className="lead">How many people reach the site, and what signed-in visitors do — the questions they ask CQ AI and the projects they start.</p>
      </div>

      <section className="stats">
        <div className="stat"><b>{totalVisits}</b><span>Visits (last 30 days)</span></div>
        <div className="stat"><b>{todayVisits}</b><span>Visits today</span></div>
        <div className="stat"><b>{weekVisits}</b><span>Visits this week</span></div>
      </section>

      <section className="box" style={{ display: "grid", gap: 14 }}>
        <h2>Recent activity</h2>
        {rows.length === 0 ? (
          <p className="lead">Nothing yet. Questions asked to CQ AI and projects started will appear here.</p>
        ) : (
          <ul className="act-feed">
            {rows.map((r) => (
              <li key={r.id}>
                <span className={`badge ${r.kind === "project" ? "gold" : ""}`}>{KIND_LABEL[r.kind] ?? r.kind}</span>
                <div style={{ minWidth: 0 }}>
                  <p style={{ color: "var(--bone)", whiteSpace: "pre-wrap" }}>{r.detail}</p>
                  <p className="mono" style={{ color: "var(--mute)", fontSize: 12, marginTop: 4 }}>
                    {r.who ? r.who.display_name || r.who.email : "Unknown"} &middot; {new Date(r.at).toLocaleString()}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
