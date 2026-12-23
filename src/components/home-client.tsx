"use client";

import { useEffect, useRef } from "react";
import Concierge from "@/components/concierge";
import FeatureToast from "@/components/feature-toast";
import VisitBeacon from "@/components/visit-beacon";
import Starfield from "@/components/starfield";
import { WHATSAPP_CHANNEL, INSTAGRAM, YOUTUBE } from "@/lib/constants";
import { CATEGORIES } from "@/lib/validation";
import type { Build } from "@/lib/builds";

type Reel = {
  n: string; cat: string; title: string; text: string; stack: string[]; points: string[];
  poster: string; thumb: string; pos: string; video: string;
  links: { post: string | null; page: string | null; code: string | null; demo: string | null };
};

function toReel(b: Build): Reel {
  return {
    n: String(b.number).padStart(2, "0"),
    cat: b.category,
    title: b.title,
    text: b.summary,
    stack: b.stack,
    points: b.highlights,
    poster: b.posterUrl || b.thumbUrl || "",
    thumb: b.thumbUrl || b.posterUrl || "",
    pos: b.thumbFocus || "50% 50%",
    video: b.previewUrl || "",
    links: { post: b.reelUrl, page: b.exploreUrl, code: b.codeUrl, demo: b.demoUrl },
  };
}

export default function HomeClient({ builds }: { builds: Build[] }) {
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;

    const reels = builds.map(toReel);
    const $ = <T extends Element = HTMLElement>(s: string, r: ParentNode = document) => r.querySelector<T>(s);
    const $$ = <T extends Element = HTMLElement>(s: string, r: ParentNode = document) => [...r.querySelectorAll<T>(s)];
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
    const esc = (s: unknown) =>
      String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] as string));
    const cleanups: Array<() => void> = [];
    const w = window as unknown as { CQ: { scroll: number; morph: number; ready: boolean; glReady?: () => void } };
    w.CQ = { scroll: 0, morph: 0, ready: false };

    /* Theme */
    const root = document.documentElement;
    const tb = $("#themeBtn")!;
    const label = () => tb.setAttribute("aria-label", root.dataset.theme === "dark" ? "Switch to light theme" : "Switch to dark theme");
    const onTheme = () => {
      const t = root.dataset.theme === "dark" ? "light" : "dark";
      root.dataset.theme = t;
      try { localStorage.setItem("cq-theme", t); } catch {}
      label();
      window.dispatchEvent(new CustomEvent("cqtheme"));
    };
    tb.addEventListener("click", onTheme);
    label();

    /* Loader */
    const ldWord = $("#ldWord")!;
    const clip = "-webkit-background-clip:text;background-clip:text;color:transparent";
    // CORNICE (0-6) is gold; the ampersand (8) is split gold on its left half, bone on its right; QUERY keeps the bone text colour.
    const paint = (i: number) =>
      i <= 6
        ? `;background:linear-gradient(180deg,var(--gold2),var(--gold3) 95%);${clip}`
        : i === 8
          ? `;background:linear-gradient(90deg,var(--gold2) 0 48%,var(--bone) 52% 100%);${clip}`
          : "";
    ldWord.innerHTML = [..."CORNICE & QUERY"].map((c, i) => `<span style="animation-delay:${0.04 * i}s${paint(i)}">${c === " " ? "&nbsp;" : esc(c)}</span>`).join("");
    const img = (src: string) => new Promise<void>((r) => { const i = new Image(); i.onload = i.onerror = () => r(); i.src = src; });
    const jobs: Promise<unknown>[] = [
      document.fonts.ready,
      img("/assets/logo-800.webp"),
      reels[0]?.thumb ? img(reels[0].thumb) : Promise.resolve(),
      new Promise<void>((r) => { w.CQ.glReady = r; setTimeout(r, 6000); }),
    ];
    let done = 0;
    jobs.forEach((j) => Promise.resolve(j).then(() => {
      done++;
      const p = Math.round((done / jobs.length) * 100);
      const pct = $("#ldPct"); const bar = $("#ldBar");
      if (pct) pct.textContent = p + "%";
      if (bar) bar.style.transform = `scaleX(${p / 100})`;
    }));
    Promise.all(jobs).then(() => setTimeout(() => {
      $("#loader")?.classList.add("out");
      document.body.classList.remove("loading");
      w.CQ.ready = true;
      setTimeout(() => $("#loader")?.remove(), 1300);
    }, reduce ? 0 : 450));

    /* Curtain transition for in-page links */
    const cur = $("#curtain")!;
    const onGo = (e: MouseEvent) => {
      const a = (e.target as Element).closest("a[data-go]");
      if (!a) return;
      const id = a.getAttribute("href") || "";
      const t = id.startsWith("#") ? document.querySelector(id) : null;
      if (!t) return;
      e.preventDefault();
      if (reduce) { (t as HTMLElement).scrollIntoView(); return; }
      cur.classList.remove("off"); cur.classList.add("on");
      setTimeout(() => {
        scrollTo({ top: id === "#top" ? 0 : (t as HTMLElement).getBoundingClientRect().top + scrollY, behavior: "instant" as ScrollBehavior });
        cur.classList.add("off"); cur.classList.remove("on");
      }, 720);
    };
    document.addEventListener("click", onGo);
    cleanups.push(() => document.removeEventListener("click", onGo));

    /* AI fab: curtain-scroll to Customise and open the Ask tab */
    const fab = $("#aiFab");
    const onFab = () => {
      window.dispatchEvent(new Event("cq-open-ask"));
      setTimeout(() => window.dispatchEvent(new Event("cq-focus-chat")), 820);
    };
    fab?.addEventListener("click", onFab);

    /* Scroll-driven chapters */
    const ch = $(".chapters")!;
    const panels = $$(".panel");
    const ghost = $("#ghost")!;
    const barEl = $("#progBar")!;
    const nav = $("#nav")!;
    const hint = $("#hint")!;
    const hud = $$(".hud-now a");
    const rail = $$(".rail a");
    let lastY = 0, sm = 0;
    const big = $("#big")!;
    {
      const gold = new Set(["reel", "real.", "video,", "breakdown,", "stack", "source."]);
      big.innerHTML = (big.textContent || "").trim().split(/\s+/).map((wd) => `<span class="w${gold.has(wd) ? " gold" : ""}">${esc(wd)}</span>`).join(" ");
    }
    const words = $$(".w", big);
    let raf = 0;
    function loop() {
      const r = ch.getBoundingClientRect();
      const p = clamp(-r.top / (ch.offsetHeight - innerHeight), 0, 1);
      sm += (p * 4 - sm) * (reduce ? 1 : 0.085);
      w.CQ.morph = sm;
      const narrow = innerWidth <= 820;
      panels.forEach((el) => {
        const d = sm - Number((el as HTMLElement).dataset.p);
        const o = clamp(1 - Math.abs(d) * 2.4, 0, 1);
        el.style.opacity = String(o);
        el.style.visibility = o < 0.01 ? "hidden" : "visible";
        el.style.transform = el.classList.contains("ch") && !narrow ? `translateY(calc(-50% + ${(-d * 60).toFixed(1)}px))` : `translateY(${(-d * 70).toFixed(1)}px)`;
      });
      ghost.style.transform = `translate(calc(-50% + ${(-sm * 14).toFixed(2)}vw),-50%)`;
      ghost.style.opacity = String(clamp(1 - (sm - 3.2), 0, 1));
      hint.style.opacity = String(clamp(1 - sm * 3, 0, 1) * (w.CQ.ready ? 1 : 0));
      barEl.style.transform = `scaleX(${p})`;
      const k = sm < 0.5 ? "" : sm < 1.5 ? "watch" : sm < 2.5 ? "explore" : sm < 3.5 ? "build" : "";
      hud.forEach((a) => a.classList.toggle("on", (a as HTMLElement).dataset.k === k));
      const y = scrollY;
      if (y > lastY + 4 && y > innerHeight * 5.4) nav.classList.add("hide");
      if (y < lastY - 4) nav.classList.remove("hide");
      nav.classList.toggle("solid", y > innerHeight * 4.9);
      lastY = y;
      const br = big.getBoundingClientRect();
      const mp = clamp((innerHeight * 0.78 - br.top) / (br.height + innerHeight * 0.25), 0, 1);
      const n = Math.floor(mp * words.length * 1.02);
      words.forEach((wd, i) => wd.classList.toggle("lit", i < n));
      let cs = "top";
      ["reels", "archive", "manifesto", "namereveal", "customise"].forEach((id) => {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top < innerHeight * 0.5) cs = id;
      });
      rail.forEach((a) => a.classList.toggle("on", (a as HTMLElement).dataset.s === cs));
      raf = requestAnimationFrame(loop);
    }
    raf = requestAnimationFrame(loop);
    cleanups.push(() => cancelAnimationFrame(raf));

    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { rootMargin: "0px 0px -10% 0px" });
    $$(".split,.fade").forEach((el) => (reduce ? el.classList.add("in") : io.observe(el)));
    cleanups.push(() => io.disconnect());

    const IG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1" fill="currentColor"/></svg>';

    /* Reels rail */
    const railEl = $("#reelRail") as (HTMLElement & { _moved?: boolean }) | null;
    if (railEl) {
      railEl.innerHTML =
        reels.map((b, i) => `<button class="reel" role="listitem" type="button" data-i="${i}" aria-label="Open Build ${esc(b.n)}: ${esc(b.title)}">
  <img src="${esc(b.thumb)}" alt="" loading="lazy" style="object-position:${esc(b.pos)}">${b.video ? `<video src="${esc(b.video)}" muted loop playsinline preload="none"></video>` : ""}
  <span class="top mono"><span>Build #${esc(b.n)}</span><span>${IG}Reel</span></span>
  <span class="playbtn" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M6 4l14 8-14 8z"/></svg></span>
  <span class="bot"><span class="mono">${esc(b.cat)}</span><h3>${esc(b.title)}</h3><span class="open">Open the build sheet &#8594;</span></span>
</button>`).join("") +
        `<a class="reel follow" role="listitem" href="${INSTAGRAM}" target="_blank" rel="noopener noreferrer">
  <span class="ring" aria-hidden="true">${IG}</span>
  <span class="mono">Next reel</span><h3>Follow @cornicequery</h3><p>New builds land here the day the reel goes live.</p></a>`;
      const rc = $("#reelCount");
      if (rc) rc.textContent = `${reels.length} reel${reels.length === 1 ? "" : "s"}`;
      railEl.addEventListener("click", (e) => {
        if (railEl._moved) { e.preventDefault(); return; }
        const c = (e.target as Element).closest<HTMLElement>(".reel[data-i]");
        if (c) openSheet(Number(c.dataset.i));
      });
      railEl.addEventListener("pointerover", (e) => {
        const c = (e.target as Element).closest(".reel");
        const v = c && c.querySelector("video");
        if (v && !reduce) v.play().then(() => c!.classList.add("playing")).catch(() => {});
      });
      railEl.addEventListener("pointerout", (e) => {
        const c = (e.target as Element).closest(".reel");
        if (!c || c.contains((e as PointerEvent).relatedTarget as Node)) return;
        const v = c.querySelector("video");
        if (v) { v.pause(); c.classList.remove("playing"); }
      });
      const step = () => (railEl.firstElementChild as HTMLElement).getBoundingClientRect().width + 20;
      $("#rPrev")!.addEventListener("click", () => railEl.scrollBy({ left: -step(), behavior: "smooth" }));
      $("#rNext")!.addEventListener("click", () => railEl.scrollBy({ left: step(), behavior: "smooth" }));
      let dx: number | null = null, sl = 0;
      railEl.addEventListener("pointerdown", (e) => { if (e.pointerType !== "mouse") return; dx = e.clientX; sl = railEl.scrollLeft; railEl._moved = false; });
      const pm = (e: PointerEvent) => { if (dx === null) return; const d = e.clientX - dx; if (Math.abs(d) > 6) { railEl._moved = true; railEl.classList.add("drag"); } if (railEl._moved) railEl.scrollLeft = sl - d; };
      const pu = () => { dx = null; railEl.classList.remove("drag"); setTimeout(() => (railEl._moved = false), 0); };
      addEventListener("pointermove", pm);
      addEventListener("pointerup", pu);
      cleanups.push(() => { removeEventListener("pointermove", pm); removeEventListener("pointerup", pu); });
    }

    /* Build sheet */
    const sheet = $<HTMLDialogElement>("#sheet")!;
    function openSheet(i: number) {
      const b = reels[i];
      if (!b) return;
      const acts: string[] = [];
      if (b.links.post) acts.push(`<a class="act" href="${esc(b.links.post)}" target="_blank" rel="noopener noreferrer">Watch the reel<span class="mono">01</span></a>`);
      if (b.links.page) acts.push(`<a class="act" href="${esc(b.links.page)}" target="_blank" rel="noopener noreferrer">Explore the build<span class="mono">02</span></a>`);
      if (b.links.code) acts.push(`<a class="act" href="${esc(b.links.code)}" target="_blank" rel="noopener noreferrer">Get the code<span class="mono">03</span></a>`);
      if (b.links.demo) acts.push(`<a class="act" href="${esc(b.links.demo)}" target="_blank" rel="noopener noreferrer">Live demo<span class="mono">04</span></a>`);
      $("#sheetBody")!.innerHTML = `<div class="sheet-media">${b.poster ? `<img src="${esc(b.poster)}" alt="Cover of Build ${esc(b.n)}: ${esc(b.title)}">` : ""}</div>
  <div class="sheet-body"><p class="kicker mono">Build #${esc(b.n)} &#183; ${esc(b.cat)}</p><h2 id="sheetTitle">${esc(b.title)}</h2><p class="d">${esc(b.text)}</p>
  <div class="chips">${b.stack.map((s) => `<span class="tag">${esc(s)}</span>`).join("")}</div>
  <ul class="pts">${b.points.map((p, k) => `<li><span class="mono">${["i", "ii", "iii", "iv", "v", "vi"][k] || ""}</span>${esc(p)}</li>`).join("")}</ul>
  <div class="acts">${acts.join("")}</div></div>`;
      sheet.showModal();
    }
    $("#sheetX")!.addEventListener("click", () => sheet.close());
    sheet.addEventListener("click", (e) => { if (e.target === sheet) sheet.close(); });

    /* Archive */
    const cats = ["All", ...CATEGORIES];
    const count = (c: string) => (c === "All" ? reels.length : reels.filter((b) => b.cat === c).length);
    let cat = "All";
    $("#cats")!.innerHTML = cats.map((c) => `<button class="cat" type="button" aria-pressed="${c === cat}" data-c="${esc(c)}">${esc(c)}<sup>${count(c)}</sup></button>`).join("");
    function renderGrid() {
      const list = reels.map((b, i) => ({ b, i })).filter((x) => cat === "All" || x.b.cat === cat);
      $("#count")!.textContent = `Showing ${list.length} of ${reels.length} build${reels.length === 1 ? "" : "s"}`;
      $("#grid")!.innerHTML = list.length
        ? list.map(({ b, i }) => `<button class="card" type="button" data-i="${i}"><span class="im"><img src="${esc(b.thumb)}" alt="" loading="lazy"></span><span class="bd"><span class="mono">Build #${esc(b.n)} &#183; ${esc(b.cat)}</span><h4>${esc(b.title)}</h4><p>${esc(b.text)}</p></span></button>`).join("")
        : `<div class="empty"><b>No ${esc(cat)} builds yet.</b>The next reel in this category will appear here first.</div>`;
    }
    $("#cats")!.addEventListener("click", (e) => {
      const b = (e.target as Element).closest<HTMLElement>(".cat");
      if (!b) return;
      cat = b.dataset.c || "All";
      $$(".cat").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
      renderGrid();
    });
    $("#grid")!.addEventListener("click", (e) => {
      const c = (e.target as Element).closest<HTMLElement>(".card");
      if (c) openSheet(Number(c.dataset.i));
    });
    renderGrid();

    /* Particles */
    let disposeParticles: (() => void) | null = null;
    import("@/lib/particles").then((m) => m.startParticles($("#gl") as HTMLCanvasElement)).then((d) => {
      if (started.current) disposeParticles = d; else d();
    }).catch((err) => {
      console.warn("Particle scene unavailable:", err);
      const gl = $("#gl");
      if (gl) gl.style.background = "radial-gradient(ellipse at 50% 40%,#2a1d0a,#040405 60%)";
      if (w.CQ.glReady) w.CQ.glReady();
    });

    return () => {
      started.current = false;
      cleanups.forEach((fn) => fn());
      tb.removeEventListener("click", onTheme);
      fab?.removeEventListener("click", onFab);
      disposeParticles?.();
    };
  }, [builds]);

  return (
    <>
      <a className="skip" href="#main">Skip to content</a>

      <div className="loader" id="loader" aria-hidden="true">
        <div className="ld">
          <div className="ld-word" id="ldWord" />
          <div className="ld-bar"><i id="ldBar" /></div>
          <div className="ld-meta mono"><span>Loading</span><span id="ldPct">0%</span></div>
        </div>
      </div>

      <canvas id="gl" aria-hidden="true" />
      <div className="vignette" aria-hidden="true" />
      <div className="grain" aria-hidden="true" />
      <div className="curtain" id="curtain" aria-hidden="true"><i /><i /><i /><i /><i /><b>CQ</b></div>

      <header className="nav" id="nav">
        <a className="brand" href="#top" data-go aria-label="Cornice and Query, home">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/assets/logo-800.webp" alt="" width={38} height={38} />
          <b>CORNICE &amp; QUERY<span>RESOURCE HUB</span></b>
        </a>
        <nav className="hud-now mono" aria-label="Chapters">
          <a href="#watch" data-go data-k="watch">01 Watch</a>
          <a href="#explore" data-go data-k="explore">02 Explore</a>
          <a href="#build" data-go data-k="build">03 Build</a>
        </nav>
        <div className="nav-r">
          <a className="pill hide-m" href="#reels" data-go>Reels</a>
          <a className="pill hide-m" href="#archive" data-go>Builds</a>
          <button className="pill icon-btn" id="themeBtn" type="button" aria-label="Switch to light theme">
            <svg className="moon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" /></svg>
            <svg className="sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></svg>
          </button>
          <a className="pill" href="/login">Log in</a>
          <a className="pill gold" href="#customise" data-go>Customise</a>
        </div>
      </header>

      <nav className="rail mono" aria-label="Sections">
        <a href="#top" data-go data-s="top"><span>00</span><i /></a>
        <a href="#reels" data-go data-s="reels"><span>04</span><i /></a>
        <a href="#archive" data-go data-s="archive"><span>05</span><i /></a>
        <a href="#manifesto" data-go data-s="manifesto"><span>06</span><i /></a>
        <a href="#namereveal" data-go data-s="namereveal"><span>07</span><i /></a>
        <a href="#customise" data-go data-s="customise"><span>08</span><i /></a>
      </nav>

      <main id="main">
        <div className="chapters" id="top">
          <span id="watch" className="sr" style={{ position: "absolute", top: "110vh" }} />
          <span id="explore" className="sr" style={{ position: "absolute", top: "210vh" }} />
          <span id="build" className="sr" style={{ position: "absolute", top: "310vh" }} />
          <div className="stage">
            <div className="ghost" id="ghost" aria-hidden="true">CORNICE &amp; QUERY</div>
            <div className="frame" aria-hidden="true"><i /><i /><i /><i /></div>
            <p className="hint mono" id="hint" aria-hidden="true">Move your cursor through the mark</p>

            <section className="panel hero" data-p="0" aria-labelledby="h1">
              <span className="eb mono">Official resource hub</span>
              <h1 id="h1">Every build you see on CQ, <em>built and documented</em> in one place.</h1>
              <p>Watch a build in action, understand how it was made, and get what you need to build it yourself.</p>
              <div className="ctas">
                <a className="pill gold" href="#reels" data-go>Watch the builds</a>
                <a className="pill" href="#manifesto" data-go>What is CQ</a>
              </div>
            </section>
            <div className="panel hero-r mono" data-p="0" aria-hidden="true">
              <span>Design it. Build it. Query it.</span>
              <span className="scrollcue">Scroll <i /></span>
            </div>

            <section className="panel ch l" data-p="1" aria-labelledby="c1">
              <div className="num" aria-hidden="true">01</div>
              <h2 id="c1">WATCH</h2>
              <div className="q">See it in action.</div>
              <p>Every build starts as a reel on CQ channels: motion, 3D canvas work and micro-interactions, shown working before a single line is explained.</p>
              <div className="tags"><span className="tag">Instagram reels</span><span className="tag">YouTube</span><span className="tag">Live preview</span></div>
            </section>
            <section className="panel ch r" data-p="2" aria-labelledby="c2">
              <div className="num" aria-hidden="true">02</div>
              <h2 id="c2">EXPLORE</h2>
              <div className="q">Understand what we built.</div>
              <p>Take the build apart layer by layer: the stack, the logic, the performance choices and the design system behind it.</p>
              <div className="tags"><span className="tag">Architecture</span><span className="tag">Stack</span><span className="tag">Decisions</span></div>
            </section>
            <section className="panel ch l" data-p="3" aria-labelledby="c3">
              <div className="num" aria-hidden="true">03</div>
              <h2 id="c3">BUILD</h2>
              <div className="q">Get the code. Build it yourself.</div>
              <p>Clean source you can download, a live demo you can test, and a link back to the original post.</p>
              <div className="tags"><span className="tag">Source code</span><span className="tag">Live demo</span><span className="tag">Original post</span></div>
            </section>

            <div className="prog mono" aria-hidden="true"><i id="progBar" /><span style={{ left: 0 }}>CQ</span><span style={{ left: "25%" }}>Watch</span><span style={{ left: "50%" }}>Explore</span><span style={{ left: "75%" }}>Build</span><span style={{ left: "100%" }}>Hub</span></div>
          </div>
        </div>

        <section className="blk" id="reels" aria-labelledby="rh">
          <div className="wrap">
            <div className="head-row">
              <div>
                <p className="kicker mono">The reels</p>
                <h2 className="h-xl split" id="rh" style={{ marginTop: 22 }}><span className="ln"><span>Watch it.</span></span><span className="ln"><span>Then <em>build it.</em></span></span></h2>
              </div>
              <div className="rail-ctl">
                <span className="mono" id="reelCount" />
                <button className="pill icon-btn" id="rPrev" type="button" aria-label="Previous reels"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg></button>
                <button className="pill icon-btn" id="rNext" type="button" aria-label="Next reels"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg></button>
              </div>
            </div>
            <div className="reels fade" id="reelRail" role="list" aria-label="Build reels" />
          </div>
        </section>

        <section className="blk" id="archive" aria-labelledby="ah">
          <div className="wrap">
            <div className="head-row">
              <div>
                <p className="kicker mono">CQ project archive</p>
                <h2 className="h-xl split" id="ah" style={{ marginTop: 22 }}><span className="ln"><span>Explore the <em>builds</em></span></span></h2>
              </div>
              <p className="mono" id="count" style={{ color: "var(--mute)" }} />
            </div>
            <div className="cats" id="cats" role="group" aria-label="Filter builds by category" />
            <div className="grid" id="grid" aria-live="polite" />
          </div>
        </section>

        <section className="blk mani" id="manifesto" aria-labelledby="mh">
          <div className="wrap">
            <p className="kicker mono" id="mh">Design it. Build it. Query it.</p>
            <p className="big" id="big" style={{ marginTop: 34 }}>If you watched a reel on Cornice &amp; Query and wondered how it was made, this is where that reel turns into something real. No code lost in comments, no dead links. Every build is documented with its video, its breakdown, its stack and its source.</p>
            <div className="mani-foot fade">
              <div><b>DESIGN</b><span>Kinetic visual craft</span></div>
              <div><b>CODE</b><span>Clean TypeScript and CSS</span></div>
              <div><b>EXPERIMENTS</b><span>WebGL and canvas physics</span></div>
              <div><b>PROJECTS</b><span>Complete web apps</span></div>
              <div><b>LEARNING</b><span>Open resources</span></div>
            </div>
          </div>
        </section>

        <section className="blk" id="namereveal" aria-labelledby="nrh">
          <div className="wrap cust-grid">
            <div>
              <p className="kicker mono">New build &#183; Live now</p>
              <h2 className="h-xl split" id="nrh" style={{ marginTop: 22 }}><span className="ln"><span>Name-powered</span></span><span className="ln"><span>photo <em>reveal.</em></span></span></h2>
              <p className="lead" style={{ marginTop: 18, maxWidth: 440, color: "var(--bone2)" }}>Type any name and watch it resolve into a portrait, rendered live as dot halftone in the browser. No upload and no account &#8212; it runs entirely on your own device.</p>
              <div className="tags" style={{ marginTop: 20 }}><span className="tag">Canvas</span><span className="tag">Halftone</span><span className="tag">Zero backend</span></div>
              <div className="ctas" style={{ marginTop: 26 }}>
                <a className="pill gold" href="/name-portrait.html">Try Name Portrait &#8594;</a>
              </div>
            </div>
            <a
              href="/name-portrait.html"
              aria-label="Open the Name Portrait studio"
              style={{
                display: "flex",
                alignItems: "flex-end",
                minHeight: 280,
                padding: 20,
                borderRadius: 20,
                border: "1px solid var(--line)",
                textDecoration: "none",
                color: "var(--bone)",
                background:
                  "radial-gradient(circle at 42% 38%, color-mix(in srgb, var(--gold) 20%, transparent), transparent 62%), repeating-radial-gradient(circle at 42% 38%, var(--line) 0 1.4px, transparent 1.4px 9px)",
                overflow: "hidden",
              }}
            >
              <span className="mono" style={{ fontSize: 12, letterSpacing: ".16em", textTransform: "uppercase", color: "var(--gold2)" }}>Name Portrait studio &#8594;</span>
            </a>
          </div>
        </section>

        <section className="blk" id="customise" aria-labelledby="ch">
          <div className="wrap cust-grid">
            <div>
              <p className="kicker mono">Customise your build</p>
              <h2 className="h-xl split" id="ch" style={{ marginTop: 22 }}><span className="ln"><span>Build something</span></span><span className="ln"><span>that is <em>yours.</em></span></span></h2>
              <div className="method fade">
                <div><b>01</b><div><h5>Define</h5><p>Clarity before code: scope, core features and direction agreed first.</p></div></div>
                <div><b>02</b><div><h5>Design</h5><p>Visual identity and interface, with motion planned, not added at the end.</p></div></div>
                <div><b>03</b><div><h5>Build</h5><p>Production engineering, tested and handed over so you can maintain it.</p></div></div>
              </div>
            </div>
            <Concierge />
          </div>
        </section>

        <Starfield />
      </main>

      <footer className="foot">
        <div className="wrap">
          <div className="foot-top">
            <div><q>Design it. Build it. Query it.</q><p style={{ color: "var(--bone2)", marginTop: 16, maxWidth: 360, fontSize: 15 }}>The official resource platform for Cornice &amp; Query builds featured on social media.</p></div>
            <div><h6 className="mono">Explore</h6><a href="#reels" data-go>Reels</a><a href="#archive" data-go>Project library</a><a href="#manifesto" data-go>About CQ</a><a href="#customise" data-go>Customise</a><a href="/name-portrait.html">Name Portrait</a></div>
            <div><h6 className="mono">Follow</h6><a href={INSTAGRAM} target="_blank" rel="noopener noreferrer">Instagram</a><a href={YOUTUBE} target="_blank" rel="noopener noreferrer">YouTube</a><a href={WHATSAPP_CHANNEL} target="_blank" rel="noopener noreferrer">WhatsApp channel</a></div>
            <div><h6 className="mono">Legal</h6><a href="/privacy">Privacy Policy</a><a href="/terms">Terms and Conditions</a></div>
          </div>
          <div className="mega" aria-hidden="true">CORNICE &amp; <span>QUERY</span></div>
          <div className="foot-bot mono"><span>&#169; 2026 Cornice &amp; Query</span><span>Watch &#183; Explore &#183; Build</span></div>
        </div>
      </footer>

      <dialog className="sheet" id="sheet" aria-labelledby="sheetTitle">
        <button className="x" type="button" id="sheetX" aria-label="Close"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg></button>
        <div className="sheet-grid" id="sheetBody" />
      </dialog>

      <a className="ai-fab" id="aiFab" href="#customise" data-go aria-label="Ask CQ AI">
        <span className="orb breathe" aria-hidden="true" /><span>Ask CQ AI</span>
      </a>

      <FeatureToast />
      <VisitBeacon />
    </>
  );
}
