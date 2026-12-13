import type { Metadata } from "next";
import { SimpleNav } from "@/components/chrome";
import { NewPasswordForm } from "@/components/auth-forms";

export const metadata: Metadata = { title: "New password" };

export default function ResetPage() {
  return (
    <>
      <SimpleNav />
      <main className="auth-wrap">
        <NewPasswordForm />
      </main>
    </>
  );
}
