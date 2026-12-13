import type { Metadata } from "next";
import Link from "next/link";
import { SimpleNav } from "@/components/chrome";
import { AdminNav } from "@/components/admin-nav";
import { LogoutButton } from "@/components/dashboard-bits";
import { requireAdmin } from "@/lib/auth";

export const metadata: Metadata = { title: "Admin", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  return (
    <>
      <SimpleNav>
        <Link className="pill" href="/dashboard">Dashboard</Link>
        <LogoutButton />
      </SimpleNav>
      <main className="app">
        <div className="wrap adm">
          <AdminNav />
          <div style={{ minWidth: 0, display: "grid", gap: 28 }}>{children}</div>
        </div>
      </main>
    </>
  );
}
