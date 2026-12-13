"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getMember } from "@/lib/auth";
import { supabaseForRequest } from "@/lib/supabase/server";
import { clean } from "@/lib/validation";
import type { FormState } from "./auth";

export async function updateDisplayName(_: FormState, form: FormData): Promise<FormState> {
  const member = await getMember();
  if (!member) return { message: "Please sign in again." };
  const parsed = z
    .string()
    .transform((s) => clean(s).replace(/\s+/g, " "))
    .pipe(z.string().min(1).max(80))
    .safeParse(form.get("displayName"));
  if (!parsed.success) return { message: "Use 1 to 80 characters." };
  const supabase = await supabaseForRequest();
  const { error } = await supabase.from("profiles").update({ display_name: parsed.data }).eq("id", member.id);
  if (error) return { message: "Could not save that." };
  revalidatePath("/dashboard");
  return { ok: true, message: "Saved." };
}
