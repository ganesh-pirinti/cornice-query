import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { REF_COOKIE, REF_PATTERN as REF } from "@/lib/constants";

// Google Identity Services (Sign in with Google) needs its auth origin allowed: the loader
// script, the XHR/FedCM calls, the button iframe, and the injected stylesheet.
const GOOGLE = "https://accounts.google.com";

function csp(nonce: string, dev: boolean) {
  const supa = process.env.NEXT_PUBLIC_SUPABASE_URL ? new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).host : "";
  const connect = ["'self'", supa && `https://${supa}`, supa && `wss://${supa}`, GOOGLE].filter(Boolean).join(" ");
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic' ${GOOGLE}/gsi/client${dev ? " 'unsafe-eval'" : ""}`,
    `style-src 'self' 'unsafe-inline' ${GOOGLE}/gsi/style`,
    "img-src 'self' data: blob: https:",
    "media-src 'self' https:",
    "font-src 'self'",
    `connect-src ${connect}${dev ? " ws:" : ""}`,
    `frame-src ${GOOGLE}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    "worker-src 'self' blob:",
    "manifest-src 'self'",
    dev ? "" : "upgrade-insecure-requests",
  ]
    .filter(Boolean)
    .join("; ");
}

export async function proxy(request: NextRequest) {
  // The Name Portrait studio is a standalone, offline-ready static page with
  // inline <script>/<style> blocks and no external calls, so let it bypass the
  // Google-sign-in CSP (which blocks inline scripts). Used by the web builds.
  if (request.nextUrl.pathname === "/name-portrait.html") {
    return NextResponse.next();
  }

  const dev = process.env.NODE_ENV === "development";
  const nonce = btoa(crypto.randomUUID());
  const policy = csp(nonce, dev);

  const reqHeaders = new Headers(request.headers);
  reqHeaders.set("x-nonce", nonce);
  reqHeaders.set("Content-Security-Policy", policy);

  let response = NextResponse.next({ request: { headers: reqHeaders } });
  const path = request.nextUrl.pathname;
  const isPrivate = path.startsWith("/admin") || path.startsWith("/dashboard");

  // Refresh the Supabase session cookie so server code sees a current session.
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (url && anon) {
    const supabase = createServerClient(url, anon, {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (list) => {
          list.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request: { headers: reqHeaders } });
          list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        },
      },
    });
    const { data } = await supabase.auth.getUser();
    // Optimistic check only. Pages and actions check again on the server, and the database checks with RLS.
    if (isPrivate && !data.user) {
      const login = new URL("/login", request.url);
      login.searchParams.set("next", path);
      response = NextResponse.redirect(login);
    }
  } else if (isPrivate && !dev) {
    response = NextResponse.redirect(new URL("/login", request.url));
  }

  // Remember a referral link for 30 days. Only well-formed codes are stored.
  const ref = request.nextUrl.searchParams.get("ref")?.trim().toUpperCase();
  if (ref && REF.test(ref)) {
    response.cookies.set(REF_COOKIE, ref, {
      httpOnly: true,
      sameSite: "lax",
      secure: !dev,
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    });
  }

  response.headers.set("Content-Security-Policy", policy);
  if (isPrivate) response.headers.set("Cache-Control", "private, no-store");
  return response;
}

export const config = {
  matcher: [
    {
      source: "/((?!_next/static|_next/image|favicon.ico|assets/|fonts/|robots.txt|sitemap.xml).*)",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
};
