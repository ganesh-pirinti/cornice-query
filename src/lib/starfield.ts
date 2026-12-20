// Deep-space starfield finale. Dependency-free 2D canvas: multiple depth layers of
// small stars, a few brighter ones with a soft glow, gentle twinkle and scroll parallax.
// Designed to be calm (no flashing, no distracting motion) and cheap on mobile GPUs.
//
// startStarfield(canvas, { motion }) returns a cleanup function. When motion is false
// (prefers-reduced-motion), it paints a single static frame and never starts a loop.

type Star = {
  x: number;      // 0..1 across the canvas
  y: number;      // 0..1 down the canvas
  r: number;      // radius in CSS px
  depth: number;  // 0 (far) .. 1 (near) — drives parallax strength
  a: number;      // base alpha
  tw: number;     // twinkle speed
  ph: number;     // twinkle phase
  warm: boolean;  // a few stars take a faint gold tint (CQ palette)
};

export function startStarfield(
  canvas: HTMLCanvasElement,
  opts: { motion: boolean } = { motion: true },
): () => void {
  const ctx = canvas.getContext("2d", { alpha: true });
  if (!ctx) return () => {};

  const reduce = !opts.motion;
  let w = 0, h = 0, dpr = 1;
  let stars: Star[] = [];
  let bright: Star[] = [];
  let raf = 0;
  let running = false;
  let parallax = 0;        // -1 .. 1, from the section's position in the viewport
  let targetParallax = 0;

  const rand = (a: number, b: number) => a + Math.random() * (b - a);

  function build() {
    const area = w * h;
    const mobile = w < 760;
    // Density scaled to area, capped so low-power phones stay smooth.
    const count = Math.min(mobile ? 150 : 420, Math.round(area / (mobile ? 5200 : 3400)));
    stars = [];
    for (let i = 0; i < count; i++) {
      const depth = Math.random();
      stars.push({
        x: Math.random(),
        y: Math.random(),
        r: rand(0.4, 1.3) * (0.7 + depth * 0.9),
        depth,
        a: rand(0.25, 0.9) * (0.5 + depth * 0.6),
        tw: rand(0.6, 1.8),
        ph: rand(0, Math.PI * 2),
        warm: Math.random() < 0.12,
      });
    }
    // A small number of brighter beacon stars with a soft halo.
    const nb = mobile ? 5 : 9;
    bright = [];
    for (let i = 0; i < nb; i++) {
      bright.push({
        x: Math.random(),
        y: rand(0.08, 0.92),
        r: rand(1.4, 2.4),
        depth: rand(0.6, 1),
        a: rand(0.75, 1),
        tw: rand(0.4, 1.1),
        ph: rand(0, Math.PI * 2),
        warm: Math.random() < 0.5,
      });
    }
  }

  function resize() {
    const rect = canvas.getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = Math.max(1, Math.round(rect.width));
    h = Math.max(1, Math.round(rect.height));
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
    build();
  }

  function updateParallax() {
    // 0 when the section is centred; ±1 as it enters/leaves the viewport.
    const rect = canvas.getBoundingClientRect();
    const mid = rect.top + rect.height / 2;
    const t = (mid - window.innerHeight / 2) / (window.innerHeight);
    targetParallax = Math.max(-1, Math.min(1, t));
  }

  function star(ctx: CanvasRenderingContext2D, s: Star, alpha: number) {
    const px = s.x * w;
    const py = s.y * h + parallax * s.depth * 26; // parallax: nearer layers drift more
    ctx.globalAlpha = alpha;
    ctx.fillStyle = s.warm ? "#f4e4bd" : "#e9eefc";
    ctx.beginPath();
    ctx.arc(px, py, s.r, 0, Math.PI * 2);
    ctx.fill();
  }

  function beacon(ctx: CanvasRenderingContext2D, s: Star, alpha: number) {
    const px = s.x * w;
    const py = s.y * h + parallax * s.depth * 26;
    const glow = ctx.createRadialGradient(px, py, 0, px, py, s.r * 7);
    const tint = s.warm ? "212,175,96" : "200,214,255";
    glow.addColorStop(0, `rgba(${tint},${0.9 * alpha})`);
    glow.addColorStop(0.4, `rgba(${tint},${0.18 * alpha})`);
    glow.addColorStop(1, "rgba(0,0,0,0)");
    ctx.globalAlpha = 1;
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(px, py, s.r * 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = s.warm ? "#fff7e6" : "#ffffff";
    ctx.beginPath();
    ctx.arc(px, py, s.r, 0, Math.PI * 2);
    ctx.fill();
  }

  function draw(t: number) {
    ctx!.clearRect(0, 0, w, h);
    parallax += (targetParallax - parallax) * 0.06;
    const time = t / 1000;
    for (const s of stars) {
      const tw = reduce ? 1 : 0.65 + 0.35 * Math.sin(time * s.tw + s.ph);
      star(ctx!, s, s.a * tw);
    }
    for (const s of bright) {
      const tw = reduce ? 1 : 0.7 + 0.3 * Math.sin(time * s.tw + s.ph);
      beacon(ctx!, s, s.a * tw);
    }
    ctx!.globalAlpha = 1;
  }

  function loop(t: number) {
    draw(t);
    raf = requestAnimationFrame(loop);
  }

  function start() {
    if (running || reduce) return;
    running = true;
    updateParallax();
    raf = requestAnimationFrame(loop);
  }
  function stop() {
    running = false;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
  }

  const onScroll = () => { if (running) updateParallax(); };
  const onResize = () => { resize(); if (reduce) draw(0); };
  const onVisibility = () => { if (document.hidden) stop(); else if (visible) start(); };

  // Only animate while the section is on screen.
  let visible = false;
  const io = new IntersectionObserver(
    (entries) => {
      visible = entries[0]?.isIntersecting ?? false;
      if (visible && !document.hidden) start();
      else stop();
    },
    { threshold: 0.02 },
  );

  resize();
  draw(0); // paint immediately so it's never blank
  if (!reduce) {
    io.observe(canvas);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize);
    document.addEventListener("visibilitychange", onVisibility);
  } else {
    window.addEventListener("resize", onResize);
  }

  return () => {
    stop();
    io.disconnect();
    window.removeEventListener("scroll", onScroll);
    window.removeEventListener("resize", onResize);
    document.removeEventListener("visibilitychange", onVisibility);
  };
}
