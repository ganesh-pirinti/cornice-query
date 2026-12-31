import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SimpleNav } from "@/components/chrome";
import BuildLoginNudge from "@/components/build-login-nudge";
import { getMember } from "@/lib/auth";

type BuildPage = {
  slug: string;
  number: string;
  category: string;
  title: string;
  summary: string;
  video: string | null;
  poster?: string | null;
  demoUrl: string | null;
  codeUrl: string | null;
  reelUrl: string | null;
  stack: string[];
  highlights: string[];
};

/**
 * Rich, shareable per-build pages. Each entry is one post people can open from a
 * link: watch the reel, run the live demo, and download the code.
 */
const BUILD_PAGES: Record<string, BuildPage> = {
  "name-portrait": {
    slug: "name-portrait",
    number: "02",
    category: "Experimental",
    title: "EYEFRAME \u00b7 Animated Dot Art",
    summary:
      "Pick any photo and watch it rebuild itself out of thousands of full-colour dots, then save the result as a PNG. A single-file Python desktop app.",
    video: "/assets/name-portrait-reel.mp4",
    demoUrl: null,
    codeUrl: "/downloads/cq-eyeframe.zip",
    reelUrl: "https://www.instagram.com/reel/DhaQezqRZVu/",
    stack: ["Python", "Tkinter", "Pillow", "NumPy"],
    highlights: [
      "Animated stippling: the photo builds dot by dot in about 13 seconds",
      "Full-colour dots sampled straight from your image",
      "Edge pre-sharpening keeps eyes, lips and fine detail crisp",
      "Saves the finished piece as a PNG, or just view it",
    ],
  },
  "krishna-dot-art": {
    slug: "krishna-dot-art",
    number: "03",
    category: "Experimental",
    title: "Krishna Dot Art",
    summary:
      "From code to Krishna art. The EYEFRAME engine rebuilds a photo out of thousands of colour dots in two passes, then lets you ripple the art by hovering. Ships with two Radha-Krishna images to try it on.",
    video: "/assets/krishna-dot-art-reel.mp4",
    demoUrl: null,
    codeUrl: "/downloads/cq-krishna-dot-art.zip",
    reelUrl: "https://www.instagram.com/reel/Dhepe41x5Ee/",
    stack: ["Python", "Tkinter", "Pillow", "NumPy"],
    highlights: [
      "Two-phase build: grey dots fill in, then real colours sweep back",
      "Hover the finished art to push the dots like fine sand",
      "Window matches your photo's aspect ratio at 2K clarity",
      "Includes two Radha-Krishna reference images in the download",
    ],
  },
  "prabhas-dot-art": {
    slug: "prabhas-dot-art",
    number: "04",
    category: "Experimental",
    title: "Prabhas Dot Art",
    summary:
      "Type a name and watch it resolve into a live dot-halftone portrait, rendered right in your browser. No upload, no account and no backend. It all runs on your own device.",
    video: "/assets/prabhas-dot-art-reel.mp4",
    poster: "/assets/build-04-prabhas.jpg",
    demoUrl: "/name-portrait.html",
    codeUrl: "/downloads/cq-prabhas-dot-art.zip",
    reelUrl: "https://www.instagram.com/reel/DhmZA6tqcDs/",
    stack: ["HTML Canvas", "JavaScript", "Zero backend"],
    highlights: [
      "Live dot-halftone rendering on an HTML canvas",
      "Runs fully client-side, so nothing leaves your device",
      "One standalone .html file you can open anywhere",
      "No upload and no account to get started",
    ],
  },
};

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const b = BUILD_PAGES[slug];
  if (!b) return { title: "Build" };
  return { title: `${b.title} — CQ Build`, description: b.summary };
}

export default async function BuildPostPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const b = BUILD_PAGES[slug];
  if (!b) notFound();

  const member = await getMember();

  return (
    <>
      <SimpleNav>
        {!member && <Link className="pill" href={`/login?next=${encodeURIComponent(`/build/${b.slug}`)}`}>Log in</Link>}
      </SimpleNav>

      <main className="app">
        <div className="wrap build-post">
          <Link className="mono back-link" href="/">&#8592; Back to Cornice &amp; Query</Link>

          <div className="bp-grid">
            <div className="bp-media">
              {b.video ? (
                <video src={b.video} controls playsInline preload="metadata" aria-label={`${b.title} reel`} />
              ) : b.poster ? (
                <img src={b.poster} alt={`${b.title} cover`} />
              ) : (
                <div className="bp-media-empty" aria-hidden="true" />
              )}
            </div>

            <div className="bp-info">
              <p className="kicker mono">Build #{b.number} &#183; {b.category}</p>
              <h1 style={{ marginTop: 12 }}>{b.title}</h1>
              <p className="lead" style={{ marginTop: 14 }}>{b.summary}</p>

              <div className="bp-acts">
                {b.demoUrl && <a className="pill gold" href={b.demoUrl}>Run it &#8594;</a>}
                {b.codeUrl && <a className="pill" href={b.codeUrl} download>Get the code (.zip)</a>}
                {b.reelUrl && <a className="pill" href={b.reelUrl} target="_blank" rel="noopener noreferrer">Watch the reel</a>}
              </div>

              {b.stack.length > 0 && (
                <div className="tags" style={{ marginTop: 22 }}>
                  {b.stack.map((s) => <span className="tag" key={s}>{s}</span>)}
                </div>
              )}
            </div>
          </div>

          {b.highlights.length > 0 && (
            <section className="bp-high">
              <h2>What makes it tick</h2>
              <ul>
                {b.highlights.map((h, i) => (
                  <li key={i}><span className="mono">{["i", "ii", "iii", "iv", "v", "vi"][i] || ""}</span>{h}</li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </main>

      {!member && <BuildLoginNudge next={`/build/${b.slug}`} />}
    </>
  );
}
