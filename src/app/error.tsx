"use client";

import { useEffect } from "react";

export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <main className="auth-wrap">
      <div className="auth" style={{ textAlign: "center" }}>
        <h1>Something went wrong</h1>
        <p>An unexpected error happened. Please try again.</p>
        <button className="btn gold" type="button" onClick={reset} style={{ justifySelf: "center" }}>Try again</button>
      </div>
    </main>
  );
}
