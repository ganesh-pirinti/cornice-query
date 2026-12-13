import "server-only";
import { cache } from "react";
import { notFound, redirect } from "next/navigation";
import { supabaseConfigured } from "@/lib/env";
import { supabaseForRequest } from "@/lib/supabase/server";

export type Member = {
  id: string;
  email: string;
  displayName: string;
  referralCode: string;
  points: number;
  role: "user" | "admin";
};

/**
 * Data access layer for the current member. getUser() asks Supabase Auth to verify the session,
 * so a forged or expired cookie never counts as signed in.
 */
export const getMember = cache(async (): Promise<Member | null> => {
  if (!supabaseConfigured) return null;
  const supabase = await supabaseForRequest();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return null;
  const { data: p } = await supabase
    .from("profiles")
    .select("id, email, display_name, referral_code, points, role")
    .eq("id", data.user.id)
    .single();
  if (!p) return null;
  return {
    id: p.id,
    email: p.email,
    displayName: p.display_name,
    referralCode: p.referral_code,
    points: p.points,
    role: p.role === "admin" ? "admin" : "user",
  };
});

export async function requireMember(next = "/dashboard"): Promise<Member> {
  const m = await getMember();
  if (!m) redirect(`/login?next=${encodeURIComponent(next)}`);
  return m;
}

/**
 * Every admin page calls this. Signed-out visitors go to the login page; signed-in members who are
 * not admins get a 404, so the admin area does not reveal itself. The database checks again with
 * is_admin() on every query.
 */
export async function requireAdmin(): Promise<Member> {
  const m = await getMember();
  if (!m) redirect("/login?next=%2Fadmin");
  if (m.role !== "admin") notFound();
  return m;
}

export class NotAllowedError extends Error {
  constructor() {
    super("Not allowed");
  }
}

/** For server actions: throws instead of redirecting, so the action stops before doing anything. */
export async function assertAdmin(): Promise<Member> {
  const m = await getMember();
  if (!m || m.role !== "admin") throw new NotAllowedError();
  return m;
}

/** Only same-site paths are accepted as a place to return to after signing in. */
export function safeNext(value: unknown, fallback = "/dashboard"): string {
  if (typeof value !== "string") return fallback;
  if (!value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) return fallback;
  if (value.length > 200) return fallback;
  return value;
}
