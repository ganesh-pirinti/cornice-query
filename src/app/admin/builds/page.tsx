import Link from "next/link";
import { ConfirmSubmit } from "@/components/confirm-submit";
import { deleteBuild, setPublished } from "@/lib/actions/admin";
import { BUILD_COLUMNS, toBuild } from "@/lib/builds";
import { supabaseForRequest } from "@/lib/supabase/server";

export default async function AdminBuilds({ searchParams }: { searchParams: Promise<{ saved?: string; deleted?: string }> }) {
  const sp = await searchParams;
  const supabase = await supabaseForRequest();
  const { data } = await supabase
    .from("builds")
    .select(BUILD_COLUMNS)
    .order("sort_order", { ascending: false })
    .order("number", { ascending: false });
  const builds = (data ?? []).map((r) => toBuild(r as Parameters<typeof toBuild>[0]));

  return (
    <>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: 16, flexWrap: "wrap" }}>
        <div>
          <p className="kicker mono">Builds</p>
          <h1 style={{ marginTop: 12 }}>Builds</h1>
        </div>
        <Link className="btn gold" href="/admin/builds/new">Add a build</Link>
      </div>

      {sp.saved && <p className="note ok">Build saved.</p>}
      {sp.deleted && <p className="note ok">Build deleted.</p>}

      {builds.length === 0 ? (
        <div className="box"><p className="lead">No builds yet. Add the first one.</p></div>
      ) : (
        <div className="tbl-wrap">
          <table className="tbl">
            <thead><tr><th></th><th>#</th><th>Title</th><th>Category</th><th>Status</th><th></th></tr></thead>
            <tbody>
              {builds.map((b) => (
                <tr key={b.id}>
                  <td>{b.thumbUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={b.thumbUrl} alt="" />
                  ) : null}</td>
                  <td className="mono">{String(b.number).padStart(2, "0")}</td>
                  <td><Link href={`/admin/builds/${b.id}`} style={{ color: "var(--bone)" }}>{b.title}</Link></td>
                  <td>{b.category}</td>
                  <td><span className={`badge ${b.published ? "on" : ""}`}>{b.published ? "Live" : "Draft"}</span></td>
                  <td>
                    <div style={{ display: "flex", gap: 8, justifyContent: "flex-end", flexWrap: "wrap" }}>
                      <Link className="btn sm" href={`/admin/builds/${b.id}`}>Edit</Link>
                      <form action={setPublished}>
                        <input type="hidden" name="id" value={b.id} />
                        <input type="hidden" name="published" value={String(!b.published)} />
                        <button className="btn sm" type="submit">{b.published ? "Unpublish" : "Publish"}</button>
                      </form>
                      <form action={deleteBuild}>
                        <input type="hidden" name="id" value={b.id} />
                        <ConfirmSubmit confirm={`Delete build #${b.number}? This cannot be undone.`}>Delete</ConfirmSubmit>
                      </form>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
