"use client";

import { useEffect, useRef } from "react";

/**
 * The deep-space finale at the very end of the page. The particle hero opens the
 * journey on earth-toned ground; this closes it among the stars. The canvas work
 * lives in @/lib/starfield and only runs while the section is in view.
 */
export default function Starfield() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const motion = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let cleanup: (() => void) | undefined;
    let cancelled = false;

    import("@/lib/starfield")
      .then(({ startStarfield }) => {
        if (!cancelled) cleanup = startStarfield(canvas, { motion });
      })
      .catch(() => {});

    return () => {
      cancelled = true;
      cleanup?.();
    };
  }, []);

  return (
    <section className="cosmos" id="cosmos" aria-label="Cornice &amp; Query">
      <canvas ref={canvasRef} className="cosmos-canvas" aria-hidden="true" />
      <div className="cosmos-inner">
        <p className="kicker mono">Design it. Build it. Query it.</p>
        <p className="cosmos-line">From the first line of code to the last pixel in orbit.</p>
      </div>
    </section>
  );
}
