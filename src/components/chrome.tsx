"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

export function ThemeToggle() {
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  useEffect(() => {
    const t = document.documentElement.dataset.theme;
    // Sync the button icon to the theme the pre-paint script already applied to the DOM.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (t === "light" || t === "dark") setTheme(t);
  }, []);
  function toggle() {
    const t = theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = t;
    try { localStorage.setItem("cq-theme", t); } catch {}
    setTheme(t);
  }
  return (
    <button
      className="pill icon-btn"
      type="button"
      onClick={toggle}
      aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
    >
      {theme === "dark" ? (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" /></svg>
      ) : (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></svg>
      )}
    </button>
  );
}

export function SimpleNav({ children }: { children?: React.ReactNode }) {
  return (
    <header className="simple-nav">
      <Link className="brand" href="/" aria-label="Cornice and Query, home">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/assets/logo-800.webp" alt="" width={34} height={34} />
        <b>CORNICE &amp; QUERY<span>RESOURCE HUB</span></b>
      </Link>
      <div className="r">
        {children}
        <ThemeToggle />
      </div>
    </header>
  );
}
