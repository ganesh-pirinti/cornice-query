import type { Metadata } from "next";
import { SimpleNav } from "@/components/chrome";
import { ResetRequestForm } from "@/components/auth-forms";

export const metadata: Metadata = { title: "Reset password" };

export default function ForgotPage() {
  return (
    <>
      <SimpleNav />
      <main className="auth-wrap">
        <ResetRequestForm />
      </main>
    </>
  );
}
