# Security notes — Cornice & Query

This documents the controls in place and the manual steps to complete before launch.

## Secrets and environment

- Secrets live only in environment variables, read in `src/lib/env.ts` (which imports `server-only`). They are never prefixed `NEXT_PUBLIC_`, so they cannot be bundled for the browser.
- `.env*` is gitignored; `.env.example` holds names only, no values.
- In production the app refuses to start if a required variable is missing (`src/lib/env.ts`).
- The service role key is used only in `supabaseService()` (server-only). The browser only ever receives the anon key and the public URL.

## Authentication & authorization

- Supabase Auth with `@supabase/ssr`; sessions are verified with `auth.getUser()` (not just the cookie) in `getMember()`.
- Passwords are stored only as salted hashes by Supabase Auth — never in our tables or logs.
- Row Level Security is on for every table. A SECURITY DEFINER `is_admin()` gates admin reads/writes; members can read and change only their own rows. Column-level grants limit what members can update (e.g. only `display_name`).
- Admin pages call `requireAdmin()`; non-admins get a 404 (the admin area does not reveal itself). Server actions call `assertAdmin()`, which throws before doing anything.
- Admin-area responses are not indexed (`robots` + per-route metadata) and are marked `no-store`.

## Request hardening

- A per-request CSP nonce and strict Content-Security-Policy are set in `src/proxy.ts`; security headers (HSTS, nosniff, X-Frame-Options DENY, Referrer-Policy, Permissions-Policy, COOP) are set in `next.config.ts`. `poweredByHeader` is off and production browser source maps are off.
- Rate limiting (`src/lib/rate-limit.ts`) on login, signup, reset, enquiries, chat and admin writes, backed by a `private` table callable only by the service role; it fails closed.
- All form input is validated with zod (`src/lib/validation.ts`); the enquiry form has a honeypot; the chat API checks same-origin, caps the body size and validates the transcript shape.
- Uploads go straight from the admin browser to Supabase Storage via a one-time signed URL issued only after an admin + type + size check; the bucket re-enforces type and size.

## Manual steps before launch

1. **Promote your admin account.** Sign up on the site first, confirm the email, then in the Supabase SQL editor:
   ```sql
   update public.profiles set role = 'admin' where email = 'YOUR-EMAIL@example.com';
   ```
2. **Supabase dashboard (Authentication → settings):**
   - Minimum password length: 10.
   - Turn on "Leaked password protection".
   - Require email confirmation.
   - Set the Site URL to your production origin and add it (plus `…/auth/callback`) to the redirect allow-list.
3. **Storage:** confirm the `media` and `code` buckets exist with the policies from the migration (public read, admin-only writes).
4. **Review the legal pages** (`/privacy`, `/terms`) — they are plain-language drafts and should be checked before launch.
5. **Launch gate (per the brief):** connect the custom domain, confirm the favicon, remove any "made with AI" tag, and keep the AI-answer labelling in the chat.
