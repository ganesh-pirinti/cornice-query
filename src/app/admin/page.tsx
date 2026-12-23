import Link from "next/link";
import { supabaseForRequest } from "@/lib/supabase/server";

async function counts() {
  const supabase = await supabaseForRequest();
  const [builds, published, pending, newEnq, visitDays] = await Promise.all([
    supabase.from("builds").select("id", { count: "exact", head: true }),
    supabase.from("builds").select("id", { count: "exact", head: true }).eq("published", true),
    supabase.from("points_requests").select("id", { count: "exact", head: true }).eq("status", "pending"),
    supabase.from("enquiries").select("id", { count: "exact", head: true }).eq("status", "new"),
    supabase.from("visit_days").select("count").order("day", { ascending: false }).limit(30),
  ]);
  const visits = ((visitDays.data as { count: number }[]) ?? []).reduce((s, d) => s + d.count, 0);
  return {
    builds: builds.count ?? 0,
    published: published.count ?? 0,
    pending: pending.count ?? 0,
    newEnq: newEnq.count ?? 0,
    visits,
  };
}

export default async function AdminOverview() {
  const c = await counts();
  return (
    <>
      <div>
        <p className="kicker mono">Admin</p>
        <h1 style={{ marginTop: 12 }}>Overview</h1>
        <p className="lead">Everything CQ publishes and everyone it reaches, in one place.</p>
      </div>
      <section className="stats">
        <Link className="stat" href="/admin/builds"><b>{c.builds}</b><span>Builds ({c.published} live)</span></Link>
        <Link className="stat" href="/admin/referrals"><b>{c.pending}</b><span>Points requests waiting</span></Link>
        <Link className="stat" href="/admin/enquiries"><b>{c.newEnq}</b><span>New enquiries</span></Link>
        <Link className="stat" href="/admin/activity"><b>{c.visits}</b><span>Visits (30 days)</span></Link>
      </section>
      <section className="box">
        <h2>Quick actions</h2>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 16 }}>
          <Link className="btn gold" href="/admin/builds/new">Add a build</Link>
          <Link className="btn" href="/admin/referrals">Review points requests</Link>
          <Link className="btn" href="/admin/enquiries">Read enquiries</Link>
        </div>
      </section>
    </>
  );
}
