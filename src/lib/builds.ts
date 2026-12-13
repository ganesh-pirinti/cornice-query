import "server-only";
import { unstable_cache } from "next/cache";
import { supabaseConfigured } from "@/lib/env";
import { supabasePublic } from "@/lib/supabase/server";

export type Build = {
  id: string;
  number: number;
  slug: string;
  title: string;
  category: string;
  summary: string;
  stack: string[];
  highlights: string[];
  thumbUrl: string | null;
  posterUrl: string | null;
  previewUrl: string | null;
  thumbFocus: string;
  reelUrl: string | null;
  exploreUrl: string | null;
  codeUrl: string | null;
  demoUrl: string | null;
  published: boolean;
  sortOrder: number;
};

export const BUILD_COLUMNS =
  "id, number, slug, title, category, summary, stack, highlights, thumb_url, poster_url, preview_url, thumb_focus, reel_url, explore_url, code_url, demo_url, published, sort_order";

type Row = {
  id: string; number: number; slug: string; title: string; category: string; summary: string;
  stack: string[]; highlights: string[]; thumb_url: string | null; poster_url: string | null;
  preview_url: string | null; thumb_focus: string; reel_url: string | null; explore_url: string | null;
  code_url: string | null; demo_url: string | null; published: boolean; sort_order: number;
};

export function toBuild(r: Row): Build {
  return {
    id: r.id, number: r.number, slug: r.slug, title: r.title, category: r.category, summary: r.summary,
    stack: r.stack ?? [], highlights: r.highlights ?? [], thumbUrl: r.thumb_url, posterUrl: r.poster_url,
    previewUrl: r.preview_url, thumbFocus: r.thumb_focus, reelUrl: r.reel_url, exploreUrl: r.explore_url,
    codeUrl: r.code_url, demoUrl: r.demo_url, published: r.published, sortOrder: r.sort_order,
  };
}

/**
 * Local development without a database shows the same Build #01 row that the migration inserts,
 * so the page can be worked on. Production never uses this: it reads the database or shows nothing.
 */
const LOCAL_BUILD_01: Build = {
  id: "local-build-01", number: 1, slug: "animated-authentication-interface",
  title: "Animated Authentication Interface", category: "UI/UX",
  summary: "A futuristic glass login and sign-up card with fluid state morphing and live password strength feedback.",
  stack: ["HTML", "CSS", "JavaScript", "Framer Motion"],
  highlights: [
    "Input labels that move with SVG mask paths",
    "A live password strength meter based on entropy",
    "No web font downloads: it uses the system font stack",
    "Glass card that morphs between login and sign-up",
  ],
  thumbUrl: "/assets/build-01-sm.webp", posterUrl: "/assets/build-01.webp", previewUrl: null, thumbFocus: "72% 50%",
  reelUrl: "https://www.instagram.com/reel/Dd1XKn2SX7A/",
  exploreUrl: "https://cornice-query.vercel.app/project/animated-authentication-interface",
  codeUrl: "https://cornice-query.vercel.app/downloads/CQ1-Animated-Authentication-Interface.zip",
  demoUrl: "https://cornice-query.vercel.app/projects/animated-authentication-interface/index.html",
  published: true, sortOrder: 1,
};

const loadPublished = unstable_cache(
  async (): Promise<Build[]> => {
    const { data, error } = await supabasePublic()
      .from("builds")
      .select(BUILD_COLUMNS)
      .eq("published", true)
      .order("sort_order", { ascending: false })
      .order("number", { ascending: false })
      .limit(200);
    if (error) throw new Error(`Could not load builds (${error.code})`);
    return (data as Row[]).map(toBuild);
  },
  ["published-builds"],
  { tags: ["builds"], revalidate: 300 },
);

export async function getPublishedBuilds(): Promise<Build[]> {
  if (!supabaseConfigured) return process.env.NODE_ENV === "production" ? [] : [LOCAL_BUILD_01];
  return loadPublished();
}
