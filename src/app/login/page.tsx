import type { Metadata } from "next";
import { SimpleNav } from "@/components/chrome";
import { LoginForm } from "@/components/auth-forms";
import { safeNext } from "@/lib/auth";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  return (
    <>
      <SimpleNav />
      <main className="auth-wrap">
        <LoginForm next={safeNext(next)} />
      </main>
    </>
  );
}
