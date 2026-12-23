"use server";

import { cookies } from "next/headers";
import { getMember } from "@/lib/auth";
import { REF_COOKIE, REF_PATTERN } from "@/lib/constants";
import { supabaseConfigured } from "@/lib/env";
import { hit, LIMITS } from "@/lib/rate-limit";
import { clientKey } from "@/lib/request";
import { supabaseService } from "@/lib/supabase/server";
import { enquirySchema } from "@/lib/validation";
import type { FormState } from "./auth";

/**
 * A visitor asks CQ for a custom project. The referrer is taken from the signed-in member's own
 * profile (set when they signed up) or else from the referral cookie, never from the form itself.
 */
export async function sendEnquiry(_: FormState, form: FormData): Promise<FormState> {
  const parsed = enquirySchema.safeParse({
    name: form.get("name"),
    email: form.get("email"),
    phone: form.get("phone") ?? "",
    projectType: form.get("projectType"),
    message: form.get("message"),
    website: form.get("website") ?? "",
  });
  if (!parsed.success) {
    const fields: Record<string, string> = {};
    for (const i of parsed.error.issues) fields[String(i.path[0])] ??= i.message;
    if (fields.website) return { ok: true, message: "Thanks. CQ will reply soon." }; // honeypot: quietly drop
    return { message: "Check the highlighted fields.", fields };
  }
  if (!supabaseConfigured) return { message: "The form is not connected yet. Please use the WhatsApp channel for now." };

  // Signed-in only: a project goes to the admin dashboard tied to a real account.
  const member = await getMember();
  if (!member) return { gate: true, message: "Please log in to start a project." };

  if (!(await hit(`enquiry:${await clientKey()}`, LIMITS.enquiry))) {
    return { message: "You have sent a few requests already. CQ will reply to those first." };
  }

  const db = supabaseService();
  let referrerId: string | null = null;
  {
    const { data } = await db.from("profiles").select("referred_by").eq("id", member.id).single();
    referrerId = data?.referred_by ?? null;
  }
  if (!referrerId) {
    const code = (await cookies()).get(REF_COOKIE)?.value ?? "";
    if (REF_PATTERN.test(code)) {
      const { data } = await db.from("profiles").select("id").eq("referral_code", code).maybeSingle();
      referrerId = data?.id ?? null;
    }
  }

  const { name, email, phone, projectType, message } = parsed.data;
  const { data: enquiry, error } = await db
    .from("enquiries")
    .insert({
      name,
      email,
      phone,
      project_type: projectType,
      message,
      user_id: member.id,
      referrer_id: referrerId,
    })
    .select("id")
    .single();
  if (error) {
    console.error("enquiry insert failed", error.code);
    return { message: "Could not send that. Please try again, or use the WhatsApp channel." };
  }

  // Add to the admin activity feed. Best-effort — the enquiry itself is already saved.
  await db
    .from("activity")
    .insert({ user_id: member.id, kind: "project", detail: `${projectType} — ${message.slice(0, 180)}`, ref_id: enquiry?.id ?? null })
    .then(() => {}, () => {});

  return { ok: true, message: "Sent. CQ will reply to the email you gave." };
}
