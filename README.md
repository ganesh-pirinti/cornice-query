# Cornice & Query

The official resource hub for the builds featured on CQ's channels. Every build gets three steps: **Watch** (the reel), **Explore** (how it was made) and **Build** (code, live demo, original post). Built with Next.js (App Router, TypeScript), Supabase (Auth, Postgres, RLS, Storage) and an on-site AI assistant.

## Stack

- **Next.js 16** (App Router, React 19, Turbopack). Middleware is `src/proxy.ts`.
- **Supabase** — Auth, Postgres with Row Level Security, Storage. Server/client helpers in `src/lib/supabase/`.
- **Anthropic SDK** — the `/api/chat` route streams the assistant's replies; no API key ever reaches the browser.
- **Three.js** — the cursor-reactive particle hall (`src/lib/particles.ts`).
- **Vitest** + PGlite — RLS tests (`tests/db`) and validation unit tests (`tests/unit`).

## Local development

1. `npm install`
2. Copy `.env.example` to `.env.local` and fill it in (see that file and `docs/SECURITY.md`). Without Supabase configured, the homepage shows a single local sample build and the chat is disabled.
3. Apply the database schema to your Supabase project (SQL editor or CLI) from `supabase/migrations/`.
4. `npm run dev` → http://localhost:3000

## Scripts

- `npm run dev` — development server
- `npm run build` / `npm run start` — production build and serve
- `npm run lint` — ESLint
- `npx tsc --noEmit` — typecheck
- `npx vitest run` — all tests

## Deploy (Vercel)

1. Push to a Git repo and import it in Vercel.
2. Add every variable from `.env.example` in Vercel → Project → Settings → Environment Variables (mark `SUPABASE_SERVICE_ROLE_KEY`, `ANTHROPIC_API_KEY` and `RATE_LIMIT_SALT` as secret; set `NEXT_PUBLIC_SITE_URL` to the production origin).
3. Run the migrations against the production Supabase project.
4. Complete the manual steps in `docs/SECURITY.md` (promote your admin, Supabase auth settings, legal review, custom domain).

## Admin

Sign up, confirm your email, then promote yourself to admin (see `docs/SECURITY.md`). The admin area (`/admin`) manages builds (add/edit/delete, thumbnails, source code, reel/demo/explore/code links, publish), referral points requests, enquiries, users and the audit log.

## Security

See `docs/SECURITY.md` for the full list of controls and the pre-launch checklist.
