"use client";

import { useEffect } from "react";

/**
 * Counts one visit per browser session. Fires a single best-effort POST to /api/visit, which
 * increments today's aggregate counter server-side. Never blocks or affects the page.
 */
export default function VisitBeacon() {
  useEffect(() => {
    try {
      if (sessionStorage.getItem("cq-counted")) return;
      sessionStorage.setItem("cq-counted", "1");
    } catch {
      // Private mode / storage blocked: skip counting rather than count on every render.
      return;
    }
    const controller = new AbortController();
    fetch("/api/visit", { method: "POST", signal: controller.signal, keepalive: true }).catch(() => {});
    return () => controller.abort();
  }, []);
  return null;
}
