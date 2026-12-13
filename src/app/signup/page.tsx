import type { Metadata } from "next";
import { SimpleNav } from "@/components/chrome";
import { SignupForm } from "@/components/auth-forms";

export const metadata: Metadata = { title: "Create account" };

export default function SignupPage() {
  return (
    <>
      <SimpleNav />
      <main className="auth-wrap">
        <SignupForm />
      </main>
    </>
  );
}
