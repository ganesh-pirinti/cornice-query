"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath, revalidateTag } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { assertAdmin, NotAllowedError } from "@/lib/auth";
import { hit, LIMITS } from "@/lib/rate-limit";
import { supabaseForRequest, supabaseService } from "@/lib/supabase/server";
import { buildSchema, UPLOAD_KINDS, uploadSchema } from "@/lib/validation";
import type { FormState } from "./auth";

const uuid = z.uuid();

async function guard() {
  const admin = await assertAdmin();
  if (!(await hit(`admin:${admin.id}`, LIMITS.adminWrite))) throw new Error("Slow down: too many changes in a short time.");
  return admin;
}

function errorState(err: unknown): FormState {
  if (err instanceof NotAllowedError) return { message: "Not allowed." };
  if (err instanceof Error && err.message.startsWith("Slow down")) return { message: err.message };
  console.error("admin action failed");
  return { message: "That did not work. Please try again." };
}

async function log(action: string, target: string, details: Record<string, unknown> = {}) {
  const supabase = await supabaseForRequest();
  await supabase.rpc("log_admin_action", { p_action: action, p_target: target, p_details: details });
}

function refreshBuilds() {
  revalidateTag("builds", { expire: 0 });
  revalidatePath("/");
  revalidatePath("/admin/builds");
}

export async function saveBuild(_: FormState, form: FormData): Promise<FormState> {
  let id: string | null = null;
  try {
    await guard();
    const rawId = String(form.get("id") ?? "");
    id = rawId === "new" ? null : uuid.parse(rawId);
    const parsed = buildSchema.safeParse(Object.fromEntries(form.entries()));
    if (!parsed.success) {
      const fields: Record<string, string> = {};
      for (const i of parsed.error.issues) fields[String(i.path[0])] ??= i.message;
      return { message: "Check the highlighted fields.", fields };
    }
    const b = parsed.data;
    const row = {
      number: b.number, slug: b.slug, title: b.title, category: b.category, summary: b.summary,
      stack: b.stack, highlights: b.highlights, thumb_url: b.thumbUrl, poster_url: b.posterUrl,
      preview_url: b.previewUrl, thumb_focus: b.thumbFocus, reel_url: b.reelUrl, explore_url: b.exploreUrl,
      code_url: b.codeUrl, demo_url: b.demoUrl, published: b.published, sort_order: b.sortOrder,
    };
    // The member's own session is used, so Row Level Security checks the admin role again.
    const supabase = await supabaseForRequest();
    const res = id
      ? await supabase.from("builds").update(row).eq("id", id).select("id").single()
      : await supabase.from("builds").insert(row).select("id").single();
    if (res.error) {
      if (res.error.code === "23505") return { message: "Another build already uses that number or slug.", fields: { number: "Must be unique", slug: "Must be unique" } };
      if (res.error.code === "23514") return { message: "One of the links or values is not allowed." };
      throw res.error;
    }
    id = res.data.id as string;
    await log(rawId === "new" ? "build.create" : "build.update", id, { number: b.number, published: b.published });
    refreshBuilds();
  } catch (err) {
    return errorState(err);
  }
  redirect(`/admin/builds?saved=${id}`);
}

export async function deleteBuild(form: FormData): Promise<void> {
  await guard();
  const id = uuid.parse(String(form.get("id")));
  const supabase = await supabaseForRequest();
  const { data, error } = await supabase.from("builds").delete().eq("id", id).select("number, title").single();
  if (error) throw new Error("Could not delete that build.");
  await log("build.delete", id, { number: data.number, title: data.title });
  refreshBuilds();
  redirect("/admin/builds?deleted=1");
}

export async function setPublished(form: FormData): Promise<void> {
  await guard();
  const id = uuid.parse(String(form.get("id")));
  const published = form.get("published") === "true";
  const supabase = await supabaseForRequest();
  const { error } = await supabase.from("builds").update({ published }).eq("id", id);
  if (error) throw new Error("Could not update that build.");
  await log(published ? "build.publish" : "build.unpublish", id);
  refreshBuilds();
}

/**
 * Large files go straight from the admin's browser to Supabase Storage. The server only hands out
 * a one-time signed upload URL after checking the admin, the file type and the size. The bucket
 * enforces the same type and size limits again.
 */
export async function createUploadUrl(input: { kind: string; type: string; size: number }) {
  try {
    await guard();
  } catch (err) {
    return { error: errorState(err)?.message ?? "Not allowed." };
  }
  const parsed = uploadSchema.safeParse(input);
  if (!parsed.success) return { error: "That file cannot be uploaded." };
  const kind = UPLOAD_KINDS[parsed.data.kind];
  const ext = (kind.types as Record<string, string>)[parsed.data.type];
  if (!ext) return { error: `Use ${Object.values(kind.types).filter((v, i, a) => a.indexOf(v) === i).join(", ")} files here.` };
  if (parsed.data.size > kind.maxBytes) return { error: `The file is too large (limit ${kind.maxBytes / 1024 / 1024} MB).` };

  const path = `${parsed.data.kind}/${new Date().toISOString().slice(0, 7)}/${randomUUID()}.${ext}`;
  const storage = supabaseService().storage.from(kind.bucket);
  const { data, error } = await storage.createSignedUploadUrl(path);
  if (error) return { error: "Storage is not available right now." };
  const publicUrl = storage.getPublicUrl(path).data.publicUrl;
  await log("upload.create", `${kind.bucket}/${path}`, { size: parsed.data.size });
  return { bucket: kind.bucket, path, token: data.token, publicUrl };
}

export async function decidePoints(_: FormState, form: FormData): Promise<FormState> {
  try {
    await guard();
    const id = uuid.parse(String(form.get("id")));
    const approve = form.get("decision") === "approve";
    const points = z.coerce.number().int().min(1).max(10000).parse(form.get("points") ?? 50);
    const note = String(form.get("note") ?? "").slice(0, 500);
    const supabase = await supabaseForRequest();
    const { error } = await supabase.rpc("decide_points_request", {
      p_id: id,
      p_approve: approve,
      p_points: points,
      p_note: note,
    });
    if (error) {
      if (error.code === "55000") return { message: "That request was already decided." };
      throw error;
    }
    revalidatePath("/admin/referrals");
    return { ok: true, message: approve ? `Approved: ${points} points added.` : "Request rejected." };
  } catch (err) {
    return errorState(err);
  }
}

export async function updateEnquiry(form: FormData): Promise<void> {
  await guard();
  const id = uuid.parse(String(form.get("id")));
  const status = z.enum(["new", "contacted", "won", "closed"]).parse(form.get("status"));
  const note = String(form.get("note") ?? "").slice(0, 1000);
  const supabase = await supabaseForRequest();
  const { error } = await supabase.from("enquiries").update({ status, admin_note: note }).eq("id", id);
  if (error) throw new Error("Could not update that enquiry.");
  await log("enquiry.update", id, { status });
  revalidatePath("/admin/enquiries");
}
