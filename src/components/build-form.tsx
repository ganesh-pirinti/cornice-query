"use client";

import { useActionState, useRef, useState } from "react";
import { saveBuild, createUploadUrl } from "@/lib/actions/admin";
import { supabaseBrowser } from "@/lib/supabase/client";
import type { Build } from "@/lib/builds";

const CATEGORIES = [
  "UI/UX", "Login interfaces", "Landing pages", "Dashboards", "3D / WebGL", "Cinematic", "Portfolio",
  "Personal brand", "AI", "Tech", "Startups", "E-commerce", "Business", "Education", "College / Student",
  "Gaming", "Anime", "Entertainment", "Actors / Celebrities", "Devotional", "Events", "Cybersecurity",
  "Experimental", "Other",
] as const;

const ACCEPT: Record<string, string> = {
  image: "image/webp,image/jpeg,image/png",
  video: "video/mp4",
  code: "application/zip,.zip",
};

function Upload({ kind, onDone }: { kind: "image" | "video" | "code"; onDone: (url: string) => void }) {
  const ref = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  async function pick(file: File) {
    setErr("");
    setBusy(true);
    try {
      const signed = await createUploadUrl({ kind, type: file.type, size: file.size });
      if ("error" in signed) {
        setErr(signed.error ?? "Upload failed.");
        return;
      }
      const { error } = await supabaseBrowser().storage.from(signed.bucket).uploadToSignedUrl(signed.path, signed.token, file);
      if (error) {
        setErr("Upload failed. Please try again.");
        return;
      }
      onDone(signed.publicUrl);
    } catch {
      setErr("Upload failed. Please try again.");
    } finally {
      setBusy(false);
      if (ref.current) ref.current.value = "";
    }
  }

  return (
    <span className="upl">
      <input
        ref={ref}
        type="file"
        accept={ACCEPT[kind]}
        style={{ display: "none" }}
        onChange={(e) => { const f = e.target.files?.[0]; if (f) pick(f); }}
      />
      <button className="btn sm" type="button" disabled={busy} onClick={() => ref.current?.click()}>
        {busy ? "Uploading…" : "Upload"}
      </button>
      {err && <em style={{ color: "#e0795f", fontSize: 12 }}>{err}</em>}
    </span>
  );
}

export function BuildForm({ build }: { build: Build | null }) {
  const [state, action, pending] = useActionState(saveBuild, undefined);
  const bad = (f: string) => state?.fields?.[f];
  const [thumbUrl, setThumb] = useState(build?.thumbUrl ?? "");
  const [posterUrl, setPoster] = useState(build?.posterUrl ?? "");
  const [previewUrl, setPreview] = useState(build?.previewUrl ?? "");
  const [codeUrl, setCode] = useState(build?.codeUrl ?? "");

  return (
    <form className="box" action={action} style={{ display: "grid", gap: 18 }}>
      {state?.message && <p className="note bad">{state.message}</p>}
      <input type="hidden" name="id" value={build?.id ?? "new"} />

      <div className="grid2">
        <label className="fld">
          <span>Build number</span>
          <input name="number" type="number" min={1} max={9999} defaultValue={build?.number ?? ""} required />
          {bad("number") && <em>{bad("number")}</em>}
        </label>
        <label className="fld">
          <span>Slug</span>
          <input name="slug" defaultValue={build?.slug ?? ""} placeholder="animated-authentication-interface" required />
          {bad("slug") && <em>{bad("slug")}</em>}
        </label>
      </div>

      <label className="fld">
        <span>Title</span>
        <input name="title" defaultValue={build?.title ?? ""} required maxLength={120} />
        {bad("title") && <em>{bad("title")}</em>}
      </label>

      <div className="grid2">
        <label className="fld">
          <span>Category</span>
          <select name="category" defaultValue={build?.category ?? "UI/UX"}>
            {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          {bad("category") && <em>{bad("category")}</em>}
        </label>
        <label className="fld">
          <span>Sort order (higher shows first)</span>
          <input name="sortOrder" type="number" defaultValue={build?.sortOrder ?? 0} />
        </label>
      </div>

      <label className="fld">
        <span>Summary</span>
        <textarea name="summary" defaultValue={build?.summary ?? ""} required maxLength={400} />
        {bad("summary") && <em>{bad("summary")}</em>}
      </label>

      <div className="grid2">
        <label className="fld">
          <span>Stack (one per line)</span>
          <textarea name="stack" defaultValue={(build?.stack ?? []).join("\n")} placeholder={"HTML\nCSS\nJavaScript"} />
          {bad("stack") && <em>{bad("stack")}</em>}
        </label>
        <label className="fld">
          <span>Highlights (one per line)</span>
          <textarea name="highlights" defaultValue={(build?.highlights ?? []).join("\n")} />
          {bad("highlights") && <em>{bad("highlights")}</em>}
        </label>
      </div>

      <div className="grid2">
        <label className="fld">
          <span>Thumbnail image URL</span>
          <div className="upl"><input name="thumbUrl" value={thumbUrl} onChange={(e) => setThumb(e.target.value)} placeholder="/assets/… or https://" /><Upload kind="image" onDone={setThumb} /></div>
          {bad("thumbUrl") && <em>{bad("thumbUrl")}</em>}
        </label>
        <label className="fld">
          <span>Cover (poster) image URL</span>
          <div className="upl"><input name="posterUrl" value={posterUrl} onChange={(e) => setPoster(e.target.value)} placeholder="/assets/… or https://" /><Upload kind="image" onDone={setPoster} /></div>
          {bad("posterUrl") && <em>{bad("posterUrl")}</em>}
        </label>
      </div>

      {(thumbUrl || posterUrl) && (
        <div className="pv">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {thumbUrl && <img src={thumbUrl} alt="Thumbnail preview" />}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {posterUrl && <img src={posterUrl} alt="Cover preview" />}
        </div>
      )}

      <div className="grid2">
        <label className="fld">
          <span>Hover video URL (mp4, optional)</span>
          <div className="upl"><input name="previewUrl" value={previewUrl} onChange={(e) => setPreview(e.target.value)} placeholder="https://" /><Upload kind="video" onDone={setPreview} /></div>
          {bad("previewUrl") && <em>{bad("previewUrl")}</em>}
        </label>
        <label className="fld">
          <span>Thumbnail focus</span>
          <input name="thumbFocus" defaultValue={build?.thumbFocus ?? "50% 50%"} placeholder="50% 50%" />
          {bad("thumbFocus") && <em>{bad("thumbFocus")}</em>}
        </label>
      </div>

      <label className="fld">
        <span>Watch the reel &mdash; reel link (https)</span>
        <input name="reelUrl" defaultValue={build?.reelUrl ?? ""} placeholder="https://www.instagram.com/reel/…" />
        {bad("reelUrl") && <em>{bad("reelUrl")}</em>}
      </label>
      <label className="fld">
        <span>Explore the build &mdash; page link</span>
        <input name="exploreUrl" defaultValue={build?.exploreUrl ?? ""} placeholder="https://" />
        {bad("exploreUrl") && <em>{bad("exploreUrl")}</em>}
      </label>

      <div className="grid2">
        <label className="fld">
          <span>Get the code &mdash; download URL</span>
          <div className="upl"><input name="codeUrl" value={codeUrl} onChange={(e) => setCode(e.target.value)} placeholder="https://" /><Upload kind="code" onDone={setCode} /></div>
          {bad("codeUrl") && <em>{bad("codeUrl")}</em>}
        </label>
        <label className="fld">
          <span>Live demo URL</span>
          <input name="demoUrl" defaultValue={build?.demoUrl ?? ""} placeholder="https://" />
          {bad("demoUrl") && <em>{bad("demoUrl")}</em>}
        </label>
      </div>

      <label className="fld" style={{ gridAutoFlow: "column", justifyContent: "start", alignItems: "center", gap: 10 }}>
        <input name="published" type="checkbox" defaultChecked={build?.published ?? false} style={{ width: 18, minHeight: 18 }} />
        <span>Published (visible on the site)</span>
      </label>

      <div style={{ display: "flex", gap: 10 }}>
        <button className="btn gold" type="submit" disabled={pending}>{pending ? "Saving…" : "Save build"}</button>
      </div>
    </form>
  );
}
