/**
 * Particle hall: the CQ logo sampled from the logo image, morphing with scroll into Watch, Explore,
 * Build and a horizon. Particles bend away from the cursor and glow where it passes.
 *
 * Differences from the design preview, per the brief:
 *  - smaller cursor ring (uRad, horizon and push reduced);
 *  - light theme made much more visible (bigger points, crisper edge, darker colours);
 *  - dark theme left visually unchanged.
 *
 * Returns a cleanup function that removes listeners and frees the GL context.
 */
import type * as T from "three";

type CQState = { scroll: number; morph: number; ready: boolean; glReady?: () => void; test?: unknown };

export async function startParticles(canvas: HTMLCanvasElement): Promise<() => void> {
  const THREE = await import("three");
  const w = window as unknown as { CQ: CQState };
  const CQ = w.CQ;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const mobile = matchMedia("(max-width: 820px)").matches;
  const N = mobile ? 17000 : 34000;
  const isLight = () => document.documentElement.dataset.theme === "light";

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(devicePixelRatio, mobile ? 1.5 : 2));
  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(35, 1, 0.1, 200);
  cam.position.set(0, 0, 14);
  const rnd = (a = 1) => (Math.random() * 2 - 1) * a;

  function sampleCanvas(c: HTMLCanvasElement, n: number, thr: number, weighted: boolean) {
    const g = c.getContext("2d", { willReadFrequently: true })!;
    const { width: cw, height: ch } = c;
    const d = g.getImageData(0, 0, cw, ch).data;
    const pts: number[][] = [];
    for (let y = 0; y < ch; y++)
      for (let x = 0; x < cw; x++) {
        const i = (y * cw + x) * 4;
        const l = d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11;
        if (l > thr) {
          const k = weighted ? Math.ceil((l - thr) / 40) : 1;
          for (let q = 0; q < k; q++) pts.push([x, y, l, d[i], d[i + 1], d[i + 2]]);
        }
      }
    const pos = new Float32Array(n * 3);
    const col = new Float32Array(n * 3);
    for (let k = 0; k < n; k++) {
      const p = pts[(Math.random() * pts.length) | 0];
      pos[k * 3] = (p[0] + Math.random()) / cw - 0.5;
      pos[k * 3 + 1] = 0.5 - (p[1] + Math.random()) / ch;
      pos[k * 3 + 2] = p[2] / 255;
      col[k * 3] = p[3] / 255;
      col[k * 3 + 1] = p[4] / 255;
      col[k * 3 + 2] = p[5] / 255;
    }
    return { pos, col };
  }

  const img = new Image();
  img.src = "/assets/logo-800.webp";
  await img.decode();
  const lc = document.createElement("canvas");
  lc.width = lc.height = 400;
  lc.getContext("2d")!.drawImage(img, 0, 0, 400, 400);
  const L = sampleCanvas(lc, N, 88, true);
  const P = [0, 1, 2, 3, 4].map(() => new Float32Array(N * 3));
  const C0 = new Float32Array(N * 3);
  const C1 = new Float32Array(N * 3);
  const R = new Float32Array(N);
  const S = 7.4;
  for (let i = 0; i < N; i++) {
    P[0][i * 3] = L.pos[i * 3] * S;
    P[0][i * 3 + 1] = L.pos[i * 3 + 1] * S + 0.35;
    P[0][i * 3 + 2] = (L.pos[i * 3 + 2] - 0.45) * 1.6 + rnd(0.06);
    const r = L.col[i * 3], g = L.col[i * 3 + 1], b = L.col[i * 3 + 2], m = Math.max(r, g, b, 0.05), k = Math.min(3, 0.98 / m);
    C0[i * 3] = Math.min(1, r * k);
    C0[i * 3 + 1] = Math.min(1, g * k);
    C0[i * 3 + 2] = Math.min(1, b * k);
    R[i] = Math.random();
  }
  for (let i = 0; i < N; i++) {
    const q = Math.random();
    let x: number, y: number, z = rnd(0.12);
    const W = 2.5, H = 4.4;
    if (q < 0.55) {
      const t = Math.random() * 2 * (W + H);
      if (t < W) { x = -W / 2 + t; y = H / 2; }
      else if (t < W + H) { x = W / 2; y = H / 2 - (t - W); }
      else if (t < 2 * W + H) { x = W / 2 - (t - W - H); y = -H / 2; }
      else { x = -W / 2; y = -H / 2 + (t - 2 * W - H); }
      x += rnd(0.05); y += rnd(0.05);
    } else if (q < 0.8) {
      let a = Math.random(), b = Math.random();
      if (a + b > 1) { a = 1 - a; b = 1 - b; }
      x = -0.5 + b * 1.3; y = 0.75 - a * 1.5 - b * 0.75;
    } else {
      const a = Math.random() * Math.PI * 2, Rr = 3.6 + rnd(0.08);
      x = Math.cos(a) * Rr * 0.95; y = Math.sin(a) * Rr * 1.06; z = rnd(0.3);
    }
    P[1][i * 3] = x + 1.9; P[1][i * 3 + 1] = y + 0.2; P[1][i * 3 + 2] = z;
  }
  for (let i = 0; i < N; i++) {
    const l = (Math.random() * 3) | 0;
    let u = rnd(2.2), v = rnd(1.5);
    if (Math.random() < 0.35) { if (Math.random() < 0.5) u = Math.sign(u) * 2.2; else v = Math.sign(v) * 1.5; }
    else if (Math.random() < 0.6) { u = Math.round(u * 2) / 2 + rnd(0.02); }
    const ca = Math.cos(0.6), sa = Math.sin(0.6);
    P[2][i * 3] = u * ca - v * sa * 0.6 - 1.8;
    P[2][i * 3 + 1] = (l - 1) * 1.55 + v * 0.45 + u * 0.12 + 0.1;
    P[2][i * 3 + 2] = v * ca + u * sa * 0.3;
  }
  const cc = document.createElement("canvas");
  cc.width = 520; cc.height = 260;
  const cg = cc.getContext("2d")!;
  cg.fillStyle = "#000"; cg.fillRect(0, 0, 520, 260);
  cg.fillStyle = "#fff"; cg.font = '600 210px "JetBrains Mono", ui-monospace, monospace';
  cg.textAlign = "center"; cg.textBaseline = "middle"; cg.fillText("</>", 260, 138);
  const K = sampleCanvas(cc, N, 120, false);
  for (let i = 0; i < N; i++) {
    P[3][i * 3] = K.pos[i * 3] * 8 + 1.9; P[3][i * 3 + 1] = K.pos[i * 3 + 1] * 4 + 0.2; P[3][i * 3 + 2] = rnd(0.25);
  }
  for (let i = 0; i < N; i++) {
    const a = Math.random() * Math.PI, ph = Math.random() * Math.PI * 2, Rr = 10.5 + rnd(0.35) + Math.pow(Math.random(), 5) * 5;
    P[4][i * 3] = Math.cos(ph) * Math.sin(a) * Rr;
    P[4][i * 3 + 1] = Math.cos(a) * Rr * 0.5 - 6.2;
    P[4][i * 3 + 2] = Math.sin(ph) * Math.sin(a) * Rr * 0.55 - 5;
  }
  const gold = new THREE.Color("#e9b04f"), gold2 = new THREE.Color("#ffe2a0"), silver = new THREE.Color("#dfe6ee"), ice = new THREE.Color("#86c6ff"), amber = new THREE.Color("#c07d22");
  for (let i = 0; i < N; i++) {
    const q = Math.random();
    const c = q < 0.55 ? gold.clone().lerp(gold2, Math.random() * 0.6) : q < 0.85 ? silver.clone().lerp(gold2, Math.random() * 0.2) : q < 0.94 ? ice : amber;
    C1[i * 3] = c.r; C1[i * 3 + 1] = c.g; C1[i * 3 + 2] = c.b;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(P[0], 3));
  P.forEach((a, k) => geo.setAttribute("p" + k, new THREE.BufferAttribute(a, 3)));
  geo.setAttribute("c0", new THREE.BufferAttribute(C0, 3));
  geo.setAttribute("c1", new THREE.BufferAttribute(C1, 3));
  geo.setAttribute("rnd", new THREE.BufferAttribute(R, 1));
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 40);

  const U = {
    uT: { value: 0 }, uM: { value: 0 }, uPx: { value: renderer.getPixelRatio() }, uIntro: { value: 0 }, uH: { value: 900 }, uLX: { value: 0 },
    uMouse: { value: new THREE.Vector2(9, 9) }, uHover: { value: 0 }, uAsp: { value: 1 }, uRad: { value: 0.14 }, uLight: { value: 0 },
  };
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: U,
    vertexShader: `
      attribute vec3 p0,p1,p2,p3,p4,c0,c1; attribute float rnd;
      uniform float uT,uM,uPx,uIntro,uH,uLX,uHover,uAsp,uRad,uLight; uniform vec2 uMouse;
      varying vec3 vC; varying float vA,vG;
      vec3 pick(float i){ if(i<.5)return p0; if(i<1.5)return p1; if(i<2.5)return p2; if(i<3.5)return p3; return p4; }
      void main(){
        float m=clamp(uM,0.,4.); float i=floor(m); float f=m-i; if(m>=4.){i=3.;f=1.;}
        float s=smoothstep(0.,1.,clamp((f-rnd*.35)/.65,0.,1.));
        vec3 p=mix(pick(i),pick(min(i+1.,4.)),s);
        p.x+=uLX*(1.-smoothstep(0.,1.,clamp(m,0.,1.)));
        float tr=sin(s*3.14159);
        p+=vec3(sin(uT*.7+rnd*40.)*.9,cos(uT*.6+rnd*30.)*.6,sin(uT*.5+rnd*20.)*.9)*tr*.55;
        p+=vec3(sin(uT*.9+p.y*2.+rnd*6.),cos(uT*.8+p.x*2.+rnd*6.),0.)*.014;
        vec3 cloud=vec3(sin(rnd*91.)*14.,cos(rnd*57.)*9.,sin(rnd*13.)*10.);
        float e=smoothstep(0.,1.,clamp(uIntro*1.6-rnd*.6,0.,1.));
        p=mix(cloud,p,e);
        vec4 mv=modelViewMatrix*vec4(p,1.);
        vec4 cp=projectionMatrix*mv; vec2 nd=cp.xy/cp.w;
        vec2 dd=(nd-uMouse)*vec2(uAsp,1.); float dist=length(dd);
        float rad=uRad*(.8+rnd*.5);
        float fld=exp(-dist*dist/(rad*rad))*uHover;
        vec2 dir=dist>1e-4?dd/dist:vec2(0.);
        mv.xy+=(dir*.9+vec2(-dir.y,dir.x)*.45)*fld*(-mv.z)*.045*(.6+rnd);
        mv.z+=fld*1.0;
        float rq=(dist-rad*1.15)/(rad*.3);
        float ring=exp(-rq*rq)*uHover;
        gl_Position=projectionMatrix*mv;
        float size=(1.1+rnd*2.)*(1.+fld*.9);
        if(rnd>.985)size*=3.;
        size*=mix(1.,1.7,clamp(m-3.,0.,1.));
        size*=mix(1.,1.15,uLight);
        gl_PointSize=size*uPx*(uH/900.)*(9./-mv.z);
        vC=mix(c1,c0,1.-clamp(m,0.,1.));
        vG=clamp(fld*.8+ring*.6,0.,1.);
        vA=(.72+.28*rnd)*e;
      }`,
    fragmentShader: `
      uniform float uLight; varying vec3 vC; varying float vA,vG;
      void main(){ vec2 d=gl_PointCoord-.5; float r=length(d); if(r>.5)discard;
        if(uLight>.5){
          // Clean light mode: feathered round points, a warm monochrome (taupe to bronze)
          // so the mark reads as one elegant gold figure, with no heavy near-black clumps.
          float a=pow(smoothstep(.5,0.,r),1.35)*vA;
          float warm=clamp((vC.r-vC.b)*2.6,0.,1.);
          vec3 c=mix(vec3(.52,.46,.39),vec3(.45,.28,.06),warm);
          c=mix(c,vec3(.58,.36,.07),vG*.6);
          gl_FragColor=vec4(c,clamp(a*1.4,0.,1.));
        } else {
          float a=pow(smoothstep(.5,0.,r),1.5)*vA;
          vec3 c=mix(vC,vec3(1.,.93,.75),vG*.7);
          gl_FragColor=vec4(c*a*(1.6+vG*1.8),a);
        }
      }`,
  });
  const group = new THREE.Group();
  group.add(new THREE.Points(geo, mat));
  scene.add(group);

  function tex(tw: number, th: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void) {
    const c = document.createElement("canvas");
    c.width = tw; c.height = th;
    draw(c.getContext("2d")!, tw, th);
    return new THREE.CanvasTexture(c);
  }
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), new THREE.MeshBasicMaterial({
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0,
    map: tex(256, 256, (g, tw) => { const r = g.createRadialGradient(tw / 2, tw / 2, 0, tw / 2, tw / 2, tw / 2); r.addColorStop(0, "rgba(255,196,96,.55)"); r.addColorStop(0.45, "rgba(200,130,40,.16)"); r.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = r; g.fillRect(0, 0, tw, tw); }),
  }));
  glow.position.set(0, 0.35, -1.2); scene.add(glow);
  const flare = new THREE.Mesh(new THREE.PlaneGeometry(0.45, 6), new THREE.MeshBasicMaterial({
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0,
    map: tex(64, 512, (g) => { const gr = g.createLinearGradient(0, 0, 0, 512); gr.addColorStop(0, "rgba(255,200,110,0)"); gr.addColorStop(0.5, "rgba(255,230,170,1)"); gr.addColorStop(1, "rgba(255,200,110,0)"); g.fillStyle = gr; g.fillRect(28, 0, 8, 512); g.globalCompositeOperation = "destination-in"; const gx = g.createLinearGradient(0, 0, 64, 0); gx.addColorStop(0, "rgba(0,0,0,0)"); gx.addColorStop(0.5, "rgba(0,0,0,1)"); gx.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = gx; g.fillRect(0, 0, 64, 512); }),
  }));
  flare.position.set(-0.05, 0.45, 0.6); scene.add(flare);

  function applyTheme() {
    const l = isLight();
    U.uLight.value = l ? 1 : 0;
    mat.blending = l ? THREE.NormalBlending : THREE.AdditiveBlending;
    mat.needsUpdate = true;
    renderer.setClearColor(l ? 0xf2ede3 : 0x040405, 1);
  }
  applyTheme();
  addEventListener("cqtheme", applyTheme);

  function resize() {
    const vw = innerWidth, vh = innerHeight;
    renderer.setSize(vw, vh, false);
    cam.aspect = vw / vh; cam.updateProjectionMatrix();
    U.uH.value = vh; U.uAsp.value = vw / vh;
    const port = vw / vh < 0.9;
    U.uLX.value = vw > 1100 ? 2.9 : vw > 820 ? 2.2 : 0;
    group.scale.setScalar(port ? Math.max(0.55, (vw / vh) * 0.95) : 1);
    group.position.y = port ? 0.9 : 0;
    flare.scale.setScalar(port ? 0.7 : 1); flare.position.y = port ? 1.25 : 0.45;
    glow.scale.setScalar(group.scale.x); glow.position.y = port ? 1.2 : 0.35;
  }
  addEventListener("resize", resize);
  resize();

  const target = new THREE.Vector2(9, 9), mpos = new THREE.Vector2(9, 9);
  let present = 0, lastMove = 0, tx = 0, ty = 0, mx = 0, my = 0;
  function onMove(x: number, y: number) {
    target.set((x / innerWidth) * 2 - 1, -((y / innerHeight) * 2 - 1));
    tx = x / innerWidth - 0.5; ty = y / innerHeight - 0.5;
    if (mpos.x > 5) mpos.copy(target);
    present = 1; lastMove = performance.now();
  }
  const moveH = (e: PointerEvent) => onMove(e.clientX, e.clientY);
  const touchH = (e: TouchEvent) => { const t = e.touches[0]; if (t) onMove(t.clientX, t.clientY); };
  const leaveH = () => { present = 0; };
  addEventListener("pointermove", moveH, { passive: true });
  addEventListener("touchmove", touchH, { passive: true });
  document.documentElement.addEventListener("pointerleave", leaveH);
  addEventListener("blur", leaveH);

  if (CQ.glReady) CQ.glReady();
  const clock = new THREE.Clock();
  let intro = reduce ? 1 : 0, hov = 0, raf = 0;
  function update() {
    const t = clock.getElapsedTime(), m = CQ.morph || 0;
    if (CQ.ready && intro < 1) intro = Math.min(1, intro + 0.006);
    const idle = performance.now() - lastMove > 2600;
    hov += ((present && !reduce ? (idle ? 0.55 : 1) : 0) - hov) * 0.06;
    mpos.lerp(target, 0.14);
    U.uT.value = reduce ? 0 : t;
    U.uM.value = m;
    U.uIntro.value = intro;
    U.uMouse.value.copy(mpos);
    U.uHover.value = hov * intro;
    // smaller horizon ring too (.26 -> .16, .16 -> .10)
    U.uRad.value = (m > 3.5 ? 0.16 : 0.1) * (mobile ? 1.3 : 1);
    mx += (tx - mx) * 0.05; my += (ty - my) * 0.05;
    const settle = Math.max(0, m - 3);
    group.rotation.y = mx * 0.55 + (m > 3.5 ? t * 0.03 : Math.sin(t * 0.25) * 0.06);
    group.rotation.x = my * 0.3 + settle * 0.05;
    cam.position.z = 14 + Math.sin(Math.min(m, 3) * Math.PI / 3) * 0.6;
    cam.position.y = -settle * 0.4;
    cam.lookAt(0, -settle * 1.2, 0);
    const lw = Math.max(0, 1 - m * 1.6) * intro * (isLight() ? 0 : 1), lx = (U.uLX.value - 0.05) * group.scale.x;
    flare.position.x = lx;
    (flare.material as T.MeshBasicMaterial).opacity = lw * (0.75 + 0.25 * Math.sin(t * 1.3));
    flare.scale.x = 1 + 0.15 * Math.sin(t * 2.1);
    glow.position.x = lx + mx * 0.6;
    (glow.material as T.MeshBasicMaterial).opacity = lw * (0.55 + 0.12 * Math.sin(t * 0.8));
    renderer.render(scene, cam);
  }
  function frame() { raf = requestAnimationFrame(frame); update(); }
  frame();

  return () => {
    cancelAnimationFrame(raf);
    removeEventListener("resize", resize);
    removeEventListener("cqtheme", applyTheme);
    removeEventListener("pointermove", moveH);
    removeEventListener("touchmove", touchH);
    document.documentElement.removeEventListener("pointerleave", leaveH);
    removeEventListener("blur", leaveH);
    geo.dispose();
    mat.dispose();
    renderer.dispose();
  };
}
