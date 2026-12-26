"use client";

import { useEffect, useState } from "react";

/**
 * A one-time, dismissible reminder to log in, shown on a build page to a
 * signed-out visitor. It never gates anything: the code stays open to everyone.
 * Shown once per browser (localStorage), a short moment after the page settles.
 */
export default function BuildLoginNudge({ next }: { next: string }) {
  const [show, setShow] = useState(false);
  const [closing, setClosing] = useState(false);

  useEffect(() => {
    try {
      if (localStorage.getItem("cq-build-nudge") === "1") return;
    } catch {}
    const t = setTimeout(() => setShow(true), 2200);
    return () => clearTimeout(t);
  }, []);

  function dismiss() {
    setClosing(true);
    try { localStorage.setItem("cq-build-nudge", "1"); } catch {}
    setTimeout(() => setShow(false), 280);
  }

  if (!show) return null;

  return (
    <div className={`lg-nudge${closing ? " out" : ""}`} role="dialog" aria-label="Log in reminder">
      <span className="lg-dot" aria-hidden="true" />
      <div className="lg-body">
        <b>Log in to save your builds</b>
        <span>Keep your downloads and projects in one place.</span>
      </div>
      <a className="lg-cta" href={`/login?next=${encodeURIComponent(next)}`}>Log in</a>
      <button className="lg-x" type="button" onClick={dismiss} aria-label="Dismiss reminder">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
      </button>
    </div>
  );
}
