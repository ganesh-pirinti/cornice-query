import type { Metadata } from "next";
import Link from "next/link";
import { SimpleNav } from "@/components/chrome";
import { CopyField, DisplayNameForm, LogoutButton } from "@/components/dashboard-bits";
import { requireMember } from "@/lib/auth";
import { env } from "@/lib/env";
import { supabaseForRequest } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Your dashboard" };
export const dynamic = "force-dynamic";

type Stats = { signups: number; enquiries: number; approved: number; pending: number };
type Req = { id: string; created_at: string; points: number; status: string; note: string };

export default async function DashboardPage() {
  const member = await requireMember();
  const supabase = await supabaseForRequest();
  await supabase.rpc("touch_last_seen");

  const [{ data: statsRows }, { data: reqRows }] = await Promise.all([
    supabase.rpc("my_referral_stats"),
    supabase
      .from("points_requests")
      .select("id, created_at, points, status, note")
      .order("created_at", { ascending: false })
      .limit(50),
  ]);
  const stats: Stats = (statsRows?.[0] as Stats) ?? { signups: 0, enquiries: 0, approved: 0, pending: 0 };
  const requests = (reqRows as Req[]) ?? [];

  const site = env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
  const refLink = `${site}/?ref=${member.referralCode}`;

  return (
    <>
      <SimpleNav>
        {member.role === "admin" && <Link className="pill" href="/admin">Admin</Link>}
        <LogoutButton />
      </SimpleNav>
      <main className="app">
        <div className="wrap" style={{ display: "grid", gap: 34 }}>
          <div>
            <p className="kicker mono">Your account</p>
            <h1 style={{ marginTop: 12 }}>Hello, {member.displayName}.</h1>
            <p className="lead">Share your link. When someone signs up through it and then asks CQ for a web design, you earn points once CQ approves it.</p>
          </div>

          <section className="box" style={{ display: "grid", gap: 16 }}>
            <div>
              <h2>Your referral link</h2>
              <p className="lead" style={{ marginTop: 6 }}>Code <strong>{member.referralCode}</strong></p>
            </div>
            <CopyField value={refLink} />
          </section>

          <section className="stats">
            <div className="stat"><b>{member.points}</b><span>Points</span></div>
            <div className="stat"><b>{stats.signups}</b><span>People signed up</span></div>
            <div className="stat"><b>{stats.enquiries}</b><span>Then contacted CQ</span></div>
            <div className="stat"><b>{stats.pending}</b><span>Awaiting approval</span></div>
          </section>

          <section className="box">
            <h2>Points requests</h2>
            {requests.length === 0 ? (
              <p className="lead" style={{ marginTop: 10 }}>No requests yet. They appear here when a referred person contacts CQ.</p>
            ) : (
              <div className="tbl-wrap" style={{ marginTop: 16 }}>
                <table className="tbl">
                  <thead><tr><th>Date</th><th>Points</th><th>Status</th><th>Note</th></tr></thead>
                  <tbody>
                    {requests.map((r) => (
                      <tr key={r.id}>
                        <td>{new Date(r.created_at).toLocaleDateString()}</td>
                        <td>{r.points}</td>
                        <td><span className={`badge ${r.status === "approved" ? "on" : r.status === "pending" ? "gold" : ""}`}>{r.status}</span></td>
                        <td>{r.note || "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="box">
            <h2>Profile</h2>
            <p className="lead" style={{ marginTop: 6, marginBottom: 14 }}>{member.email}</p>
            <DisplayNameForm current={member.displayName} />
          </section>
        </div>
      </main>
    </>
  );
}
