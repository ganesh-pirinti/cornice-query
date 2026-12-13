import { notFound } from "next/navigation";
import Link from "next/link";
import { BuildForm } from "@/components/build-form";
import { BUILD_COLUMNS, toBuild } from "@/lib/builds";
import { supabaseForRequest } from "@/lib/supabase/server";

export default async function BuildEdit({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const isNew = id === "new";
  let build = null;

  if (!isNew) {
    const uuidRe = /^[0-9a-f-]{36}$/i;
    if (!uuidRe.test(id)) notFound();
    const supabase = await supabaseForRequest();
    const { data } = await supabase.from("builds").select(BUILD_COLUMNS).eq("id", id).single();
    if (!data) notFound();
    build = toBuild(data as Parameters<typeof toBuild>[0]);
  }

  return (
    <>
      <div>
        <Link className="mono" href="/admin/builds" style={{ color: "var(--gold2)", fontSize: 13 }}>&#8592; All builds</Link>
        <h1 style={{ marginTop: 12 }}>{isNew ? "Add a build" : `Edit build #${build!.number}`}</h1>
        <p className="lead">The reel link is where &ldquo;Watch the reel&rdquo; sends people. &ldquo;Get the code&rdquo; uses the download URL. Leave a link empty to hide its button.</p>
      </div>
      <BuildForm build={build} />
    </>
  );
}
