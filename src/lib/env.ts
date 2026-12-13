import "server-only";
import { z } from "zod";

/**
 * Server environment, checked once. Secrets are only read here, in server-only code,
 * and are never given a NEXT_PUBLIC_ prefix, so they cannot be bundled for the browser.
 */
const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  NEXT_PUBLIC_SITE_URL: z.url().optional(),
  NEXT_PUBLIC_SUPABASE_URL: z.url().optional(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(20).optional(),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(20).optional(),
  RATE_LIMIT_SALT: z.string().min(16).optional(),
  AI_PROVIDER: z.enum(["anthropic", "off"]).default("anthropic"),
  ANTHROPIC_API_KEY: z.string().min(20).optional(),
  AI_MODEL: z.string().regex(/^[a-z0-9.-]+$/).default("claude-opus-5-5"),
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  // Name the variables, never their values.
  const names = parsed.error.issues.map((i) => i.path.join(".")).join(", ");
  throw new Error(`Invalid environment variables: ${names}`);
}
export const env = parsed.data;

export const supabaseConfigured = Boolean(
  env.NEXT_PUBLIC_SUPABASE_URL && env.NEXT_PUBLIC_SUPABASE_ANON_KEY && env.SUPABASE_SERVICE_ROLE_KEY,
);

if (env.NODE_ENV === "production" && process.env.NEXT_PHASE !== "phase-production-build") {
  const missing = [
    !env.NEXT_PUBLIC_SITE_URL && "NEXT_PUBLIC_SITE_URL",
    !env.NEXT_PUBLIC_SUPABASE_URL && "NEXT_PUBLIC_SUPABASE_URL",
    !env.NEXT_PUBLIC_SUPABASE_ANON_KEY && "NEXT_PUBLIC_SUPABASE_ANON_KEY",
    !env.SUPABASE_SERVICE_ROLE_KEY && "SUPABASE_SERVICE_ROLE_KEY",
    !env.RATE_LIMIT_SALT && "RATE_LIMIT_SALT",
  ].filter(Boolean);
  if (missing.length) throw new Error(`Missing required environment variables: ${missing.join(", ")}`);
}
