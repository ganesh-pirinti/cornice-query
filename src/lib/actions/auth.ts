"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { safeNext } from "@/lib/auth";
import { REF_COOKIE, REF_PATTERN } from "@/lib/constants";
import { env, supabaseConfigured } from "@/lib/env";
import { hit, LIMITS } from "@/lib/rate-limit";
import { clientKey } from "@/lib/request";
import { supabaseForRequest } from "@/lib/supabase/server";
import { email as emailSchema, loginSchema, password as passwordSchema, signupSchema } from "@/lib/validation";

export type FormState = { ok?: boolean; message?: string; fields?: Record<string, string>; gate?: boolean } | undefined;

const NOT_READY: FormState = { message: "Accounts are not switched on yet. Please try again later." };

function siteUrl() {
  return env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
}

export async function login(_: FormState, form: FormData): Promise<FormState> {
  if (!supabaseConfigured) return NOT_READY;
  const parsed = loginSchema.safeParse({ email: form.get("email"), password: form.get("password") });
  if (!parsed.success) return { message: "Enter your email and password." };
  if (!(await hit(`login:${await clientKey()}`, LIMITS.login))) {
    return { message: "Too many attempts. Wait 15 minutes and try again." };
  }
  const supabase = await supabaseForRequest();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  // One message for every failure, so the form does not reveal which emails have accounts.
  if (error) return { message: "That email and password do not match, or the email is not confirmed yet." };
  redirect(safeNext(form.get("next")));
}

export async function signup(_: FormState, form: FormData): Promise<FormState> {
  if (!supabaseConfigured) return NOT_READY;
  const parsed = signupSchema.safeParse({
    displayName: form.get("displayName"),
    email: form.get("email"),
    password: form.get("password"),
  });
  if (!parsed.success) {
    const fields: Record<string, string> = {};
    for (const i of parsed.error.issues) fields[String(i.path[0])] ??= i.message;
    return { message: "Check the highlighted fields.", fields };
  }
  if (form.get("terms") !== "on") return { message: "Please accept the terms and privacy policy.", fields: { terms: "Required" } };
  if (!(await hit(`signup:${await clientKey()}`, LIMITS.signup))) {
    return { message: "Too many sign-ups from this connection. Try again in an hour." };
  }
  const ref = (await cookies()).get(REF_COOKIE)?.value ?? "";
  const supabase = await supabaseForRequest();
  const { error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      emailRedirectTo: `${siteUrl()}/auth/callback?next=/dashboard`,
      data: { display_name: parsed.data.displayName, ...(REF_PATTERN.test(ref) ? { ref_code: ref } : {}) },
    },
  });
  if (error && error.code === "weak_password") {
    return { message: "Choose a stronger password.", fields: { password: "This password is too easy to guess" } };
  }
  if (error && error.status !== 422 && error.code !== "user_already_exists") {
    console.error("signup failed", error.code);
    return { message: "Something went wrong. Please try again." };
  }
  // Same answer whether or not the email already had an account.
  return { ok: true, message: "Check your inbox for a link to confirm your email, then sign in." };
}

export async function logout(): Promise<void> {
  if (supabaseConfigured) {
    const supabase = await supabaseForRequest();
    await supabase.auth.signOut();
  }
  redirect("/");
}

export async function requestReset(_: FormState, form: FormData): Promise<FormState> {
  if (!supabaseConfigured) return NOT_READY;
  const parsed = emailSchema.safeParse(form.get("email"));
  if (!parsed.success) return { message: "Enter a valid email." };
  if (!(await hit(`reset:${await clientKey()}`, LIMITS.reset))) {
    return { message: "Too many requests. Try again in an hour." };
  }
  const supabase = await supabaseForRequest();
  await supabase.auth.resetPasswordForEmail(parsed.data, {
    redirectTo: `${siteUrl()}/auth/callback?next=/auth/reset`,
  });
  return { ok: true, message: "If an account uses that email, a reset link is on its way." };
}

export async function setNewPassword(_: FormState, form: FormData): Promise<FormState> {
  if (!supabaseConfigured) return NOT_READY;
  const parsed = passwordSchema.safeParse(form.get("password"));
  if (!parsed.success) return { message: parsed.error.issues[0]?.message ?? "Choose a stronger password." };
  if (form.get("password") !== form.get("confirm")) return { message: "The two passwords do not match." };
  const supabase = await supabaseForRequest();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return { message: "The reset link has expired. Request a new one." };
  const { error } = await supabase.auth.updateUser({ password: parsed.data });
  if (error) return { message: error.code === "same_password" ? "Choose a password you have not used here before." : "Could not update the password. Request a new link." };
  redirect("/dashboard");
}
