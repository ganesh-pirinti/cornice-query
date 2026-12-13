import Link from "next/link";
import { SimpleNav } from "@/components/chrome";

export default function NotFound() {
  return (
    <>
      <SimpleNav />
      <main className="auth-wrap">
        <div className="auth" style={{ textAlign: "center" }}>
          <h1>Not found</h1>
          <p>That page does not exist, or you do not have access to it.</p>
          <Link className="btn gold" href="/" style={{ justifySelf: "center" }}>Back to home</Link>
        </div>
      </main>
    </>
  );
}
