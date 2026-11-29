// Neon heart in the browser: a pen made of rotating circles (Fourier epicycles) draws the heart,
// then nested glowing copies appear. Mouse/touch moves the heart, click/tap bursts hearts and replays.
const cv = document.getElementById("c"), g = cv.getContext("2d");
let W, H, S, dpr;
function resize() { dpr = Math.min(devicePixelRatio || 1, 2); W = innerWidth; H = innerHeight; cv.width = W * dpr; cv.height = H * dpr; g.setTransform(dpr, 0, 0, dpr, 0, 0); S = Math.min(W, H) * 0.38; }
addEventListener("resize", resize); resize();

function heart(t) {
  const x = 16 * Math.sin(t) ** 3;
  const y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
  return [x / 17, (y + 2.5) / 17];
}
const N = 256, pts = [];
for (let i = 0; i < N; i++) pts.push(heart(i / N * 2 * Math.PI));
// DFT -> circles
const circles = [];
for (let k = -N / 2; k < N / 2; k++) {
  let re = 0, im = 0;
  for (let n = 0; n < N; n++) { const a = -2 * Math.PI * k * n / N; re += pts[n][0] * Math.cos(a) - pts[n][1] * Math.sin(a); im += pts[n][0] * Math.sin(a) + pts[n][1] * Math.cos(a); }
  circles.push({ k, re: re / N, im: im / N, amp: Math.hypot(re, im) / N });
}
circles.sort((a, b) => b.amp - a.amp);
const arm = circles.slice(0, 9);
function chain(f) {
  const t = f * 2 * Math.PI; let x = 0, y = 0; const out = [[0, 0]];
  for (const c of arm) { const a = c.k * t, cr = Math.cos(a), sr = Math.sin(a); x += c.re * cr - c.im * sr; y += c.re * sr + c.im * cr; out.push([x, y]); }
  return out;
}
function hsl(u) { // blue -> violet -> pink -> orange
  const stops = [[80, 215, 255], [140, 115, 255], [200, 90, 240], [255, 115, 140], [255, 155, 65]];
  const p = u * (stops.length - 1), i = Math.min(Math.floor(p), stops.length - 2), f = p - i;
  return stops[i].map((v, j) => Math.round(v + (stops[i + 1][j] - v) * f));
}
const LAYERS = 22, DRAW = 2.8, BUILD = 2.2;
let t0 = performance.now(), mx = 0, my = 0, ox = 0, oy = 0;
const stars = Array.from({ length: 140 }, () => ({ x: Math.random(), y: Math.random(), r: Math.random() * 1.4 + .3, p: Math.random() * 6 }));
const minis = [];
function burst(x, y, n) { for (let i = 0; i < n; i++) minis.push({ x, y, vx: (Math.random() - .5) * 3, vy: -Math.random() * 3 - .5, s: Math.random() * 10 + 6, life: 1, hue: Math.random() }); }
function mini(x, y, s, col, a) { g.save(); g.translate(x, y); g.scale(s / 16, s / 16); g.beginPath(); for (let i = 0; i <= 40; i++) { const [px, py] = heart(i / 40 * 2 * Math.PI); i ? g.lineTo(px * 16, -py * 16) : g.moveTo(px * 16, -py * 16); } g.fillStyle = `rgba(${col},${a})`; g.fill(); g.restore(); }
addEventListener("pointermove", e => { mx = (e.clientX / W - .5); my = (e.clientY / H - .5); if (Math.random() < .25) burst(e.clientX, e.clientY, 1); });
addEventListener("pointerdown", e => { burst(e.clientX, e.clientY, 18); t0 = performance.now(); });

function path(scale, cx, cy, upto = 1) {
  g.beginPath(); const n = Math.max(2, Math.floor(200 * upto));
  for (let i = 0; i <= n; i++) { const [x, y] = heart(i / 200 * 2 * Math.PI); const X = cx + x * scale, Y = cy - (y - 0.1) * scale; i ? g.lineTo(X, Y) : g.moveTo(X, Y); }
}
function frame(now) {
  const fixedT = new URLSearchParams(location.search).get("t"); const t = fixedT !== null ? +fixedT : (now - t0) / 1000;
  ox += (mx * 40 - ox) * .06; oy += (my * 30 - oy) * .06;
  const cx = W / 2 + ox, cy = H / 2 + oy + S * .05;
  g.fillStyle = "#05000f"; g.fillRect(0, 0, W, H);
  const gr = g.createRadialGradient(cx, cy, 0, cx, cy, S * 1.6); gr.addColorStop(0, "rgba(150,40,210,.30)"); gr.addColorStop(1, "rgba(5,0,15,0)");
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
  for (const s of stars) { g.fillStyle = `rgba(210,190,255,${.25 + .35 * Math.sin(now / 700 + s.p)})`; g.beginPath(); g.arc(s.x * W - ox * .2, s.y * H - oy * .2, s.r, 0, 7); g.fill(); }
  g.lineCap = g.lineJoin = "round";
  const d = Math.min(t / DRAW, 1), b = Math.max(0, Math.min((t - DRAW) / BUILD, 1));
  g.save(); g.globalCompositeOperation = "lighter";
  for (let k = 0; k < LAYERS; k++) {
    const a = Math.max(0, Math.min(b * LAYERS - k, 1)); if (a <= 0) continue;
    const u = k / (LAYERS - 1), c = hsl(u), sc = S * (1 - k * .04) * (1 + .012 * Math.sin(now / 500 - k * .35));
    path(sc, cx, cy); g.strokeStyle = `rgba(${c},${.9 * a})`; g.shadowColor = `rgb(${c})`; g.shadowBlur = 12; g.lineWidth = 1.6; g.stroke();
  }
  g.restore();
  // pen trail
  if (d > 0) {
    const n = Math.floor(260 * d) + 1;
    for (let i = 1; i <= n; i++) {
      const f0 = (i - 1) / 260 * 1, f1 = i / 260; const p0 = chain(f0).pop(), p1 = chain(Math.min(f1, d)).pop();
      const c = hsl(Math.min(1, (f1 * 0.9))) ; const rev = [c[2], c[1], c[0]].length; // keep palette
      const col = hsl(1 - Math.min(1, f1));
      g.strokeStyle = `rgb(${col})`; g.shadowColor = `rgb(${col})`; g.shadowBlur = 16; g.lineWidth = 3.5;
      g.beginPath(); g.moveTo(cx + p0[0] * S, cy - (p0[1] - .1) * S); g.lineTo(cx + p1[0] * S, cy - (p1[1] - .1) * S); g.stroke();
    }
    g.shadowBlur = 0;
    if (d < 1) {
      const ch = chain(d); g.strokeStyle = "rgba(255,255,255,.22)"; g.lineWidth = 1;
      for (let i = 0; i < arm.length; i++) { const r = Math.hypot(ch[i + 1][0] - ch[i][0], ch[i + 1][1] - ch[i][1]) * S; g.beginPath(); g.arc(cx + ch[i][0] * S, cy - (ch[i][1] - .1) * S, r, 0, 7); g.stroke(); }
      g.strokeStyle = "rgba(255,255,255,.6)"; g.beginPath(); ch.forEach(([x, y], i) => { const X = cx + x * S, Y = cy - (y - .1) * S; i ? g.lineTo(X, Y) : g.moveTo(X, Y); }); g.stroke();
      const tip = ch[ch.length - 1]; g.fillStyle = "#fff"; g.shadowColor = "#fff"; g.shadowBlur = 18; g.beginPath(); g.arc(cx + tip[0] * S, cy - (tip[1] - .1) * S, 5, 0, 7); g.fill(); g.shadowBlur = 0;
    }
  }
  // floating hearts
  if (b > 0.5 && Math.random() < .12) minis.push({ x: Math.random() * W, y: H + 10, vx: (Math.random() - .5) * .6, vy: -Math.random() * 1.2 - .4, s: Math.random() * 12 + 5, life: 1, hue: Math.random() * .4 });
  for (let i = minis.length - 1; i >= 0; i--) { const m = minis[i]; m.x += m.vx; m.y += m.vy; m.life -= .004; m.vy += 0.0; if (m.life <= 0 || m.y < -20) { minis.splice(i, 1); continue; } mini(m.x, m.y, m.s, hsl(.5 + m.hue * .5).join(","), Math.min(1, m.life) * .85); }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
