"use client";

import { useEffect, useState } from "react";

/**
 * A one-time "new feature" toast announcing the Name Portrait studio. Appears once per browser
 * (localStorage), a short moment after the loader clears, and auto-dismisses. Dismissible by hand.
 */
const SEEN_KEY = "cq-seen-name-portrait";

export default function FeatureToast() {
  const [show, setShow] = useState(false);

  useEffect(() => {
    try {
      if (localStorage.getItem(SEEN_KEY)) return;
    } catch {
      return;
    }
    let hide: number;
    const open = window.setTimeout(() => {
      try { localStorage.setItem(SEEN_KEY, "1"); } catch {}
      setShow(true);
      hide = window.setTimeout(() => setShow(false), 6500);
    }, 2400);
    return () => { clearTimeout(open); clearTimeout(hide); };
  }, []);

  if (!show) return null;
  return (
    <div className="feat-toast" role="status" aria-live="polite">
      <span className="feat-dot" aria-hidden="true" />
      <div className="feat-body">
        <b>New feature</b>
        <span>Name Portrait — turn your name into art.</span>
      </div>
      <a className="feat-cta" href="/name-portrait.html" onClick={() => setShow(false)}>Try it</a>
      <button type="button" className="feat-x" aria-label="Dismiss" onClick={() => setShow(false)}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <path d="M6 6l12 12M18 6 6 18" />
        </svg>
      </button>
    </div>
  );
}
