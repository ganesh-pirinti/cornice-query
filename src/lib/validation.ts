import { z } from "zod";

/** Strips control characters (keeping new lines) and trims. Text is always rendered as text, never HTML. */
export const clean = (s: string) => s.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").trim();

const text = (max: number, min = 0) =>
  z
    .string()
    .transform(clean)
    .pipe(z.string().min(min).max(max));

const oneLine = (max: number, min = 0) =>
  z
    .string()
    .transform((s) => clean(s).replace(/\s+/g, " "))
    .pipe(z.string().min(min).max(max));

/** https links, or paths on this site. No javascript:, data:, protocol-relative or plain http links. */
export const safeUrl = z
  .string()
  .transform((s) => s.trim())
  .pipe(
    z
      .string()
      .max(500)
      .refine((s) => {
        if (s.startsWith("/")) return !s.startsWith("//") && !s.startsWith("/\\") && !/\s/.test(s);
        try {
          const u = new URL(s);
          return u.protocol === "https:" && !u.username && !u.password;
        } catch {
          return false;
        }
      }, "Use an https:// link or a path that starts with /"),
  );

const optionalUrl = z.union([z.literal("").transform(() => null), safeUrl]).nullable();

export const REFERRAL_CODE = /^CQ-[A-HJ-NP-Z2-9]{6}$/;
export const referralCode = z
  .string()
  .transform((s) => s.trim().toUpperCase())
  .pipe(z.string().regex(REFERRAL_CODE));

export const email = z
  .string()
  .transform((s) => s.trim().toLowerCase())
  .pipe(z.email().max(254));

/** Matches Supabase's own minimum, raised to 10 characters. Supabase hashes passwords with bcrypt. */
export const password = z
  .string()
  .min(10, "Use at least 10 characters")
  .max(72, "Use at most 72 characters")
  .refine((s) => /[a-zA-Z]/.test(s) && /\d/.test(s), "Use letters and at least one number");

export const loginSchema = z.object({ email, password: z.string().min(1).max(72) });

export const signupSchema = z.object({
  displayName: oneLine(80, 1),
  email,
  password,
});

export const PROJECT_TYPES = ["website", "landing-page", "portfolio", "web-app", "animation", "call-automation", "other"] as const;

export const enquirySchema = z.object({
  name: oneLine(80, 1),
  email,
  phone: z
    .string()
    .transform((s) => s.trim())
    .pipe(z.union([z.literal(""), z.string().regex(/^\+?[0-9 ()-]{6,24}$/, "Use digits, spaces and + only")]))
    .transform((s) => s || null),
  projectType: z.enum(PROJECT_TYPES),
  message: text(2000, 10),
  // Honeypot: real people never see or fill this field.
  website: z.string().max(0).optional().default(""),
});

export const CATEGORIES = [
  "UI/UX", "Login interfaces", "Landing pages", "Dashboards", "3D / WebGL", "Cinematic", "Portfolio",
  "Personal brand", "AI", "Tech", "Startups", "E-commerce", "Business", "Education", "College / Student",
  "Gaming", "Anime", "Entertainment", "Actors / Celebrities", "Devotional", "Events", "Cybersecurity",
  "Experimental", "Other",
] as const;

const list = (maxItems: number, maxLen: number) =>
  z
    .string()
    .transform((s) =>
      s
        .split("\n")
        .map((x) => oneLine(maxLen).parse(x))
        .filter(Boolean),
    )
    .pipe(z.array(z.string()).max(maxItems));

export const buildSchema = z.object({
  number: z.coerce.number().int().min(1).max(9999),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Lowercase letters, numbers and single dashes")
    .max(80),
  title: oneLine(120, 1),
  category: z.enum(CATEGORIES),
  summary: text(400),
  stack: list(12, 40),
  highlights: list(6, 160),
  thumbUrl: optionalUrl,
  posterUrl: optionalUrl,
  previewUrl: optionalUrl,
  thumbFocus: z.string().trim().regex(/^\d{1,3}% \d{1,3}%$/, "Like 50% 50%").default("50% 50%"),
  reelUrl: z.union([z.literal("").transform(() => null), safeUrl.refine((s) => s.startsWith("https://"), "Use the full https:// reel link")]).nullable(),
  exploreUrl: optionalUrl,
  codeUrl: optionalUrl,
  demoUrl: optionalUrl,
  published: z.preprocess((v) => v === "on" || v === "true" || v === true, z.boolean()),
  sortOrder: z.coerce.number().int().min(-9999).max(9999).default(0),
});
export type BuildInput = z.infer<typeof buildSchema>;

export const chatSchema = z.object({
  messages: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().transform(clean).pipe(z.string().min(1).max(1200)),
      }),
    )
    .min(1)
    .max(16)
    .refine((m) => m[m.length - 1].role === "user", "The last message must come from the visitor")
    .refine((m) => m.every((x, i) => i === 0 || x.role !== m[i - 1].role), "Messages must alternate"),
});

export const UPLOAD_KINDS = {
  image: { bucket: "media", types: { "image/webp": "webp", "image/jpeg": "jpg", "image/png": "png" }, maxBytes: 8 * 1024 * 1024 },
  video: { bucket: "media", types: { "video/mp4": "mp4" }, maxBytes: 50 * 1024 * 1024 },
  code: { bucket: "code", types: { "application/zip": "zip", "application/x-zip-compressed": "zip" }, maxBytes: 50 * 1024 * 1024 },
} as const;

export const uploadSchema = z.object({
  kind: z.enum(["image", "video", "code"]),
  type: z.string().max(100),
  size: z.number().int().positive(),
});
