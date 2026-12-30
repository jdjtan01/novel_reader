/* Painted, moving scenes. Everything is drawn in code: no image files.
   Scenes.scan() finds <canvas data-scene="novel-slug"> and brings it to life.
   Scenes.drift(kind) runs the soft particles behind the page. */
window.Scenes = (() => {
'use strict';
const TAU = Math.PI * 2, { sin, cos, floor, min, max, abs } = Math;
const rnd = seed => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const mod = (a, b) => ((a % b) + b) % b;
function sky(c, w, h, stops) { const g = c.createLinearGradient(0, 0, 0, h); stops.forEach(([p, k]) => g.addColorStop(p, k)); c.fillStyle = g; c.fillRect(0, 0, w, h); }
function glow(c, x, y, r, col, a = 1) { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)'); c.globalAlpha = a; c.globalCompositeOperation = 'lighter'; c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; }
function stars(c, w, h, t, n, seed = 5) { const r = rnd(seed); c.fillStyle = '#fff'; for (let i = 0; i < n; i++) { const x = r() * w, y = r() * h, s = .5 + r() * 1.3; c.globalAlpha = (.25 + .6 * abs(sin(t * (.3 + r()) + i))) * (1 - y / h); c.beginPath(); c.arc(x, y, s, 0, TAU); c.fill(); } c.globalAlpha = 1; }
function feather(c, x, y, s, a, col) { c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = col; c.beginPath(); c.moveTo(0, -s); c.quadraticCurveTo(s * .42, -s * .2, 0, s); c.quadraticCurveTo(-s * .42, -s * .2, 0, -s); c.fill(); c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = max(.5, s * .04); c.beginPath(); c.moveTo(0, -s); c.lineTo(0, s * 1.25); c.stroke(); c.restore(); }
function bird(c, x, y, s, f) { const k = sin(f) * s * .55; c.beginPath(); c.moveTo(x - s, y - k); c.quadraticCurveTo(x - s * .45, y - s * .35 - k * .3, x, y); c.quadraticCurveTo(x + s * .45, y - s * .35 - k * .3, x + s, y - k); c.quadraticCurveTo(x + s * .4, y - s * .02, x, y + s * .24); c.quadraticCurveTo(x - s * .4, y - s * .02, x - s, y - k); c.fill(); }
function sheet(c, x, y, s, a, alpha = 1) { c.save(); c.translate(x, y); c.rotate(a); c.scale(1, .35 + .65 * abs(cos(a * 1.7))); c.globalAlpha = alpha; c.fillStyle = '#f0e4d2'; c.fillRect(-s * .7, -s, s * 1.4, s * 2); c.fillStyle = '#7a5aa8'; for (let i = 0; i < 5; i++) c.fillRect(-s * .5, -s * .7 + i * s * .32, s * (i % 2 ? .7 : 1), max(.6, s * .07)); c.restore(); }

const P = {
  /* a violet city under a torn sky, being stitched shut */
  'the-raven-did-not-return'(c, w, h, t, m) {
    const u = min(w, h), wide = w > h * 1.1;
    sky(c, w, h, [[0, '#140a38'], [.45, '#4b349c'], [.78, '#c46bb0'], [1, '#ffb59a']]); stars(c, w, h * .7, t, 60);
    const cx = w * (wide ? .7 : .56) + m * u * .02, H = h * .8, L = [], R = [];
    for (let i = 0; i <= 26; i++) { const p = i / 26, y = p * H - 4, x = cx + sin(p * 4.2 + .6) * u * .1, k = sin(p * Math.PI * .93 + .22) * u * .085 * (1 + .22 * sin(i * 2.3)) * (1 + .05 * sin(t * .8 + i * .4)); L.push([x - k, y]); R.push([x + k, y]); }
    const path = () => { c.beginPath(); L.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); [...R].reverse().forEach(([x, y]) => c.lineTo(x, y)); c.closePath(); };
    c.lineJoin = 'round'; for (const [lw, a] of [[.11, .1], [.06, .16], [.025, .4]]) { path(); c.strokeStyle = `rgba(255,150,220,${a})`; c.lineWidth = u * lw; c.stroke(); }
    path(); c.fillStyle = '#06020f'; c.fill(); c.save(); c.clip(); stars(c, w, H * 1.6, t * 1.5, 160, 9); glow(c, cx, H * .45, u * .3, '#5a1c9c', .5); c.restore();
    for (let i = 2; i < 25; i += 2) { const s = (sin(t * .9 - i * .5) + 1) / 2, a = L[i], b = R[i]; c.strokeStyle = `rgba(255,${225 + s * 30},255,${.55 + s * .45})`; c.lineWidth = max(1, u * .008); c.beginPath(); c.moveTo(a[0] - u * .025, a[1] - u * .014); c.lineTo(b[0] + u * .025, b[1] + u * .014); c.stroke(); }
    for (const [base, col, seed, k] of [[.8, '#6b3f93', 3, .012], [.88, '#2c1550', 8, .03]]) { const r = rnd(seed); let x = -u * .1 + m * u * k; while (x < w + u * .1) { const bw = u * (.05 + r() * .07), bh = u * (.05 + r() * .22), y = h * base - bh; c.fillStyle = col; c.fillRect(x, y, bw + 1, h); if (r() > .6) { c.beginPath(); c.moveTo(x, y); c.lineTo(x + bw / 2, y - u * .06); c.lineTo(x + bw, y); c.fill(); } if (seed === 8) for (let q = 0; q < 6; q++) { const wx = x + bw * (.2 + r() * .55), wy = y + bh * (.12 + r() * .8), on = sin(t * .4 + r() * 90) > -.3; if (on) { c.fillStyle = '#ffd58a'; c.fillRect(wx, wy, u * .008, u * .012); } } x += bw; } }
    c.fillStyle = '#0c0419'; for (let i = 0; i < 6; i++) { const s = u * (.028 + .014 * (i % 3)), x = mod(t * u * (.03 + i * .004) + i * w * .23, w + s * 4) - s * 2, y = h * (.2 + .09 * i % .42) + sin(t * .7 + i) * u * .02; bird(c, x, y, s, t * (5 + i % 3) + i); }
    for (let i = 0; i < 7; i++) { const y = mod(t * u * .035 * (1 + i % 3 * .3) + i * h * .19, h * 1.1), x = w * mod(i * .37 + .05, 1) + sin(t * .8 + i) * u * .05; feather(c, x, y, u * .022, sin(t * .9 + i) * .9, 'rgba(14,5,32,.85)'); }
  },
  /* a pink sun under the sea, over drowned roofs */
  'thief-of-the-drowned-sun'(c, w, h, t, m) {
    const u = min(w, h), wide = w > h * 1.1, sx = w * (wide ? .7 : .5) + m * u * .02, sy = h * (wide ? .46 : .52), sr = u * .21;
    sky(c, w, h, [[0, '#4c3bc0'], [.3, '#2f2b9a'], [.7, '#15175f'], [1, '#080a33']]);
    c.globalCompositeOperation = 'lighter'; for (let i = 0; i < 9; i++) { const x = w * (i / 8) + sin(t * .22 + i) * u * .12, a = .05 + .05 * sin(t * .5 + i * 1.7); c.fillStyle = `rgba(150,170,255,${max(0, a)})`; c.beginPath(); c.moveTo(x - u * .02, 0); c.lineTo(x + u * .05, 0); c.lineTo(x + u * .34, h); c.lineTo(x + u * .02, h); c.fill(); } c.globalCompositeOperation = 'source-over';
    glow(c, sx, sy, sr * 3.1, '#d8528f', .75); const g = c.createLinearGradient(0, sy - sr, 0, sy + sr); g.addColorStop(0, '#ffe3b8'); g.addColorStop(.45, '#ff9fb4'); g.addColorStop(1, '#c94a95');
    c.save(); c.beginPath(); c.arc(sx, sy, sr * (1 + .012 * sin(t)), 0, TAU); c.clip(); c.fillStyle = g; c.fillRect(sx - sr * 1.1, sy - sr * 1.1, sr * 2.2, sr * 2.2); c.fillStyle = '#23218a'; for (let i = 0; i < 7; i++) { const y = sy + sr * (-.02 + i * .16), th = sr * (.02 + i * .013); c.globalAlpha = .75; c.beginPath(); c.moveTo(sx - sr * 1.1, y); for (let x = -1.1; x <= 1.11; x += .1) c.lineTo(sx + x * sr, y + sin(x * 7 + t * 1.3 + i) * sr * .022); c.lineTo(sx + sr * 1.1, y + th); c.lineTo(sx - sr * 1.1, y + th); c.fill(); } c.restore();
    for (let i = 0; i < 12; i++) { const s = u * .017, x = mod(-t * u * .05 + i * u * .05 + (i % 3) * u * .02, w + u * .4) - u * .2, y = h * .3 + (i % 4) * u * .032 + sin(t + i) * u * .012; c.fillStyle = 'rgba(190,200,255,.6)'; c.beginPath(); c.ellipse(x, y, s, s * .38, 0, 0, TAU); c.fill(); c.beginPath(); c.moveTo(x + s * .8, y); c.lineTo(x + s * 1.6, y - s * .5); c.lineTo(x + s * 1.6, y + s * .5); c.fill(); }
    for (const [base, col, seed, k] of [[.8, '#1d2480', 4, .015], [.9, '#0a0b3a', 11, .035]]) { const r = rnd(seed); let x = -u * .1 + m * u * k; while (x < w + u * .1) { const bw = u * (.08 + r() * .08), bh = u * (.04 + r() * .13), y = h * base - bh; c.fillStyle = col; c.fillRect(x, y, bw + 1, h); c.beginPath(); c.moveTo(x - bw * .08, y); c.lineTo(x + bw * .5, y - bw * (.4 + r() * .35)); c.lineTo(x + bw * 1.08, y); c.fill(); if (seed === 11 && r() > .35) { const lx = x + bw * .5, ly = y + u * .025; glow(c, lx, ly, u * .06, '#ffb35c', .55 + .2 * sin(t * 2 + x)); c.fillStyle = '#ffe0a0'; c.fillRect(lx - u * .007, ly - u * .009, u * .014, u * .018); } x += bw * 1.02; } }
    for (let i = 0; i < 26; i++) { const s = u * (.004 + (i % 5) * .0025), y = h - mod(t * u * (.05 + (i % 4) * .02) + i * h * .137, h * 1.1), x = w * mod(i * .381, 1) + sin(t * 1.4 + i) * u * .015; c.strokeStyle = 'rgba(215,225,255,.6)'; c.lineWidth = max(.6, u * .002); c.beginPath(); c.arc(x, y, s, 0, TAU); c.stroke(); }
  },
  /* turning haloes, one light missing, one small figure who is not counted */
  'false-witness'(c, w, h, t, m) {
    const u = min(w, h), wide = w > h * 1.1, x0 = w * (wide ? .7 : .5) + m * u * .02, y0 = h * (wide ? .47 : .54);
    sky(c, w, h, [[0, '#1b0838'], [.42, '#5a1c66'], [.72, '#c2464f'], [.88, '#ffae5c'], [1, '#ffd894']]); stars(c, w, h * .5, t, 40, 21);
    glow(c, x0, y0, u * .62, '#ff9a5c', .45 + .06 * sin(t * .7));
    for (let r = 0; r < 6; r++) { const n = 16 + r * 9, rad = u * (.1 + r * .055), a0 = t * (r % 2 ? -.045 : .06) / (1 + r * .2) + r; c.strokeStyle = `rgba(255,225,180,${.28 - r * .03})`; c.lineWidth = max(.6, u * .002); c.beginPath(); c.arc(x0, y0, rad, 0, TAU); c.stroke(); for (let i = 0; i < n; i++) { const a = a0 + i / n * TAU, x = x0 + cos(a) * rad, y = y0 + sin(a) * rad; if (r === 3 && i === 7) { c.strokeStyle = '#fff'; c.lineWidth = max(1, u * .004); c.beginPath(); c.arc(x, y, u * .013, 0, TAU); c.stroke(); continue; } const k = .55 + .45 * sin(t * 1.4 + i * .8 + r); c.fillStyle = `rgba(255,${215 + k * 35},${170 + k * 60},${.5 + k * .5})`; c.beginPath(); c.arc(x, y, u * (.0075 - r * .0006), 0, TAU); c.fill(); } }
    c.fillStyle = 'rgba(80,20,70,.75)'; c.beginPath(); c.moveTo(0, h * .84); c.quadraticCurveTo(w * .3, h * .74, w * .55, h * .82); c.quadraticCurveTo(w * .8, h * .87, w, h * .8); c.lineTo(w, h); c.lineTo(0, h); c.fill();
    c.fillStyle = '#190628'; c.beginPath(); c.moveTo(0, h * .93); c.quadraticCurveTo(x0, h * .8, w, h * .94); c.lineTo(w, h); c.lineTo(0, h); c.fill();
    const fx = x0, fy = h * .872, s = u * .055; c.beginPath(); c.arc(fx, fy - s * 1.62, s * .2, 0, TAU); c.fill(); c.beginPath(); c.moveTo(fx - s * .2, fy - s * 1.38); c.lineTo(fx + s * .2, fy - s * 1.38); c.lineTo(fx + s * (.42 + .06 * sin(t * 1.6)), fy); c.lineTo(fx - s * .3, fy); c.fill();
    for (let i = 0; i < 9; i++) { const y = mod(t * u * .03 * (1 + i % 3 * .3) + i * h * .173, h), x = w * mod(i * .43 + .1, 1) + sin(t * .7 + i) * u * .05; feather(c, x, y, u * .02, sin(t * .8 + i) * 1, 'rgba(255,238,220,.75)'); }
    for (let i = 0; i < 22; i++) { const y = h - mod(t * u * (.03 + i % 4 * .012) + i * h * .21, h), x = w * mod(i * .317, 1) + sin(t + i) * u * .02; c.fillStyle = `rgba(255,190,110,${.3 + .5 * abs(sin(t * 2 + i))})`; c.beginPath(); c.arc(x, y, u * .003, 0, TAU); c.fill(); }
  },
  /* the tall houses on the road at night, with letters blowing past */
  'the-dead-mans-ledger'(c, w, h, t, m) {
    const u = min(w, h), wide = w > h * 1.1, mx = w * (wide ? .72 : .62) + m * u * .012, my = h * (wide ? .32 : .42), mr = u * .15;
    sky(c, w, h, [[0, '#0b0826'], [.5, '#2a1f6b'], [.85, '#6b4aa8'], [1, '#a86fb0']]); stars(c, w, h * .8, t, 90, 33);
    glow(c, mx, my, mr * 3.4, '#8f86ff', .55); const g = c.createRadialGradient(mx - mr * .3, my - mr * .3, mr * .1, mx, my, mr); g.addColorStop(0, '#fffdf0'); g.addColorStop(1, '#cfc4ff'); c.fillStyle = g; c.beginPath(); c.arc(mx, my, mr, 0, TAU); c.fill(); c.fillStyle = 'rgba(140,125,205,.35)'; for (const [a, b, r] of [[-.35, .1, .2], [.25, -.3, .14], [.3, .35, .22], [-.1, -.5, .09], [-.15, .55, .11]]) { c.beginPath(); c.arc(mx + a * mr, my + b * mr, r * mr, 0, TAU); c.fill(); }
    for (let i = 0; i < 3; i++) { const x = mod(t * u * .012 * (i + 1) + i * w * .4, w * 1.5) - w * .25; c.fillStyle = 'rgba(160,140,225,.13)'; for (let k = 0; k < 4; k++) { c.beginPath(); c.ellipse(x + k * u * .1, h * (.24 + i * .13) + sin(k * 2) * u * .015, u * .13, u * .025, 0, 0, TAU); c.fill(); } }
    for (const [base, col, seed, k] of [[.94, '#3a2a7c', 6, .012], [1.02, '#140a30', 17, .03]]) { const r = rnd(seed), near = seed === 17; let x = -u * .12 + m * u * k, i = 0; while (x < w + u * .1) { const bw = u * (near ? .13 : .09) * (.85 + r() * .4), bh = u * (near ? .3 : .42) * (.75 + r() * .5), y = h * base - bh; c.fillStyle = col; c.fillRect(x, y, bw + 1, bh + h); c.beginPath(); c.moveTo(x - bw * .05, y); c.lineTo(x + bw * .5, y - bw * .55); c.lineTo(x + bw * 1.05, y); c.fill(); c.fillRect(x + bw * .7, y - bw * .62, bw * .13, bw * .5);
        for (let a = 0; a < (near ? 5 : 6); a++) for (let b = 0; b < 2; b++) { const q = r(), on = sin(t * (.12 + q * .25) + q * 60) > -.15, wx = x + bw * (.2 + b * .38), wy = y + bh * (.07 + a * .16), ww = bw * .2, wh = bw * .27; if (on) { c.fillStyle = near ? '#ffcf7d' : '#c99be0'; c.globalAlpha = near ? .95 : .5; c.fillRect(wx, wy, ww, wh); c.globalAlpha = 1; c.fillStyle = col; c.fillRect(wx + ww * .45, wy, ww * .1, wh); } else { c.fillStyle = 'rgba(255,255,255,.05)'; c.fillRect(wx, wy, ww, wh); } }
        x += bw * 1.03; i++; } }
    for (let i = 0; i < max(2, w / u * 2.2); i++) { const x = u * (.18 + i * .5) + m * u * .05, y = h - u * .2; c.fillStyle = '#080417'; c.fillRect(x - u * .005, y, u * .01, u * .3); c.fillRect(x - u * .022, y - u * .002, u * .044, u * .007); glow(c, x, y - u * .025, u * .15, '#ffb04d', .6 + .08 * sin(t * 7 + i * 3) * sin(t * 3.1)); c.fillStyle = '#ffeab8'; c.beginPath(); c.arc(x, y - u * .024, u * .014, 0, TAU); c.fill(); }
    for (let i = 0; i < 9; i++) { const x = mod(t * u * (.045 + i % 3 * .015) + i * w * .27, w + u * .2) - u * .1, y = h * (.2 + mod(i * .29, .6)) + sin(t * .9 + i * 2) * u * .05; sheet(c, x, y, u * (.014 + i % 3 * .005), t * (.5 + i % 4 * .12) + i, .9); }
  }
};
/* any novel added later: layered mountains, tinted from its name */
const hueOf = s => { let h = 7; for (const k of s) h = (h * 31 + k.charCodeAt(0)) >>> 0; return h; };
const other = slug => (c, w, h, t, m) => { const u = min(w, h), H = hueOf(slug) % 360; sky(c, w, h, [[0, `hsl(${H} 60% 12%)`], [.6, `hsl(${H + 30} 50% 38%)`], [1, `hsl(${H + 70} 75% 68%)`]]); stars(c, w, h * .7, t, 80, H + 1); const x = w * .68 + m * u * .02; glow(c, x, h * .4, u * .4, `hsl(${H + 60} 80% 65%)`, .5); c.fillStyle = `hsl(${H + 60} 90% 90%)`; c.beginPath(); c.arc(x, h * .4, u * .1, 0, TAU); c.fill(); for (let i = 0; i < 4; i++) { c.fillStyle = `hsl(${H + 30 - i * 8} 45% ${34 - i * 8}%)`; c.beginPath(); c.moveTo(0, h); for (let q = 0; q <= 40; q++) { const p = q / 40 * w; c.lineTo(p, h * (.62 + i * .1) + sin(p / u * (3 + i) + i * 9 + H) * u * .07 + sin(p / u * 11 + i) * u * .02 + m * i * 2); } c.lineTo(w, h); c.fill(); } for (let i = 0; i < 20; i++) { c.fillStyle = `rgba(255,240,200,${.6 * abs(sin(t + i))})`; c.beginPath(); c.arc(w * mod(i * .37 + sin(t * .1 + i) * .05, 1), h * (.5 + mod(i * .23, .45)), u * .004, 0, TAU); c.fill(); } };
const painter = slug => P[slug] || (P[slug] = other(slug));

/* ---------- one clock for every canvas ---------- */
let level = 0, beat = 16, beats = 0, tick = 0; // level rises when the device cannot keep up
let still = false, mouse = 0, aim = 0, last = 0, raf = 0; const live = new Map();
const fit = cv => { const w = cv.clientWidth, h = cv.clientHeight, d = min(devicePixelRatio || 1, w > 700 ? 1.25 : 2) * [1, .8, .6][level]; if (!w || !h) return false; if (cv.width !== floor(w * d) || cv.height !== floor(h * d)) { cv.width = floor(w * d); cv.height = floor(h * d); } return true; };
const paint = (cv, t) => { if (!fit(cv)) return; painter(cv.dataset.scene)(cv.getContext('2d'), cv.width, cv.height, t, mouse); };
const seen = new IntersectionObserver(es => es.forEach(e => { const v = live.get(e.target); if (v) v.on = e.isIntersecting; }));
const sized = new ResizeObserver(es => es.forEach(e => live.has(e.target) && paint(e.target, still ? 20 : performance.now() / 1000 + 20)));
function scan() {
  for (const cv of live.keys()) if (!cv.isConnected) { live.delete(cv); seen.unobserve(cv); sized.unobserve(cv); }
  document.querySelectorAll('canvas[data-scene]').forEach(cv => { if (live.has(cv)) return; live.set(cv, { on: true }); paint(cv, still ? 20 : performance.now() / 1000 + 20); seen.observe(cv); sized.observe(cv); });
}
function loop(now) {
  raf = requestAnimationFrame(loop); const gap = now - (loop.was || now); loop.was = now;
  if (gap > 0 && gap < 400 && !document.hidden) { beat += (gap - beat) * .04; if (++beats > 70) { beats = 0; if (beat > 27 && level < 2 && !still) { level++; beat = 16; } } }
  if (document.hidden || now - last < 31) return; const dt = min(.1, (now - last) / 1000); last = now; mouse += (aim - mouse) * .06; if (still) return;
  tick++; let i = 0;
  for (const [cv, v] of live) { if (!v.on || !cv.isConnected) continue; i++; const small = cv.parentNode.classList.contains('cover'); if (small ? (level < 2 || cv.matches(':hover')) && (tick + i) % (level ? 6 : 3) === 0 : level < 2 || tick % 2 === 0) paint(cv, now / 1000 + 20); }
  driftFrame(now / 1000, dt); sparkFrame(dt);
}
addEventListener('pointermove', e => { aim = e.clientX / innerWidth * 2 - 1; }, { passive: true });

/* ---------- drifting particles behind the page ---------- */
let kind = '', extra = '', D = [], X = [];
const amb = () => document.getElementById('amb');
const spawn = (n, r = Math.random) => Array.from({ length: n }, () => ({ x: r(), y: r(), s: r(), p: r() * TAU, v: .5 + r() }));
const KIND = { 'the-raven-did-not-return': 'feathers', 'thief-of-the-drowned-sun': 'bubbles', 'false-witness': 'motes', 'the-dead-mans-ledger': 'pages' };
function drift(k, e) { if (k != null) { k = k ? KIND[k] || k : ''; if (k !== kind) { kind = k; D = spawn(innerWidth < 700 ? 16 : 34); } } if (e != null && e !== extra) { extra = e; X = spawn(e === 'rain' ? 90 : 40); } const c = amb(); if (c && (still || (!kind && !extra))) c.getContext('2d').clearRect(0, 0, c.width, c.height); }
function driftFrame(t, dt) {
  const cv = amb(); if (!cv || (!kind && !extra)) return; if (!fit(cv)) return; const c = cv.getContext('2d'), w = cv.width, h = cv.height, d = w / cv.clientWidth; c.clearRect(0, 0, w, h);
  const light = document.documentElement.dataset.light === '1', ink = light ? '98,51,184' : '205,180,255';
  for (const q of D) { const up = kind === 'bubbles' || kind === 'motes'; q.y += (up ? -1 : 1) * dt * .018 * q.v * (kind === 'stars' ? .12 : 1); q.y = mod(q.y, 1.08); const x = (q.x + sin(t * .35 * q.v + q.p) * .018) * w, y = (q.y - .04) * h, s = (3 + q.s * 7) * d, off = w / d > 900 ? min(1, .3 + abs(x / w - .5) * 2.4) : .6;
    if (kind === 'feathers') { c.globalAlpha = .4 * off; feather(c, x, y, s * 1.25, sin(t * .6 * q.v + q.p) * 1.1, `rgb(${ink})`); }
    else if (kind === 'pages') { c.globalAlpha = 1; sheet(c, x, y, s * .85, t * .3 * q.v + q.p, (light ? .55 : .3) * off); }
    else if (kind === 'bubbles') { c.globalAlpha = .55 * off; c.strokeStyle = `rgb(${ink})`; c.lineWidth = d; c.beginPath(); c.arc(x, y, s * .8, 0, TAU); c.stroke(); c.beginPath(); c.arc(x, y, s * .5, 3.5, 4.4); c.stroke(); }
    else { const k = .5 + .5 * sin(t * q.v * 1.3 + q.p); c.globalAlpha = (kind === 'stars' ? .75 : .85 * off) * k; c.fillStyle = kind === 'motes' ? (light ? '#c9632a' : '#ffc98f') : `rgb(${ink})`; c.beginPath(); c.arc(x, y, s * (kind === 'stars' ? .16 : .24), 0, TAU); c.fill(); } }
  c.globalAlpha = 1;
  if (extra === 'rain') { c.strokeStyle = `rgba(${ink},.3)`; c.lineWidth = d; c.beginPath(); for (const q of X) { q.y = mod(q.y + dt * (.9 + q.s * .5), 1.1); const x = q.x * w, y = (q.y - .05) * h, l = (12 + q.s * 16) * d; c.moveTo(x, y); c.lineTo(x - l * .12, y + l); } c.stroke(); }
  if (extra === 'fire') { const f = .3 + .06 * sin(t * 9) * sin(t * 5.3) + .04 * sin(t * 2); const g = c.createRadialGradient(w / 2, h * 1.15, 0, w / 2, h * 1.15, h * .75); g.addColorStop(0, `rgba(255,120,30,${f})`); g.addColorStop(1, 'rgba(255,90,20,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h); for (const q of X) { q.y = mod(q.y - dt * .09 * q.v, 1); c.fillStyle = `rgba(255,${150 + q.s * 80},60,${q.y * .75})`; c.beginPath(); c.arc((q.x + sin(t * q.v + q.p) * .02) * w, q.y * h, (1 + q.s * 1.6) * d, 0, TAU); c.fill(); } }
  if (extra === 'wind') { c.strokeStyle = `rgba(${ink},.2)`; c.lineWidth = d * 1.2; for (const q of X) { q.x = mod(q.x + dt * .13 * q.v, 1.3); const x = (q.x - .15) * w, y = (q.y + sin(t * .4 + q.p) * .02) * h, l = (40 + q.s * 110) * d; c.beginPath(); c.moveTo(x, y); c.bezierCurveTo(x + l * .3, y - 10 * d, x + l * .6, y + 10 * d, x + l, y); c.stroke(); } }
}

/* ---------- bursts of light when something is finished ---------- */
let sparks = [];
function burst(x = innerWidth / 2, y = innerHeight * .6, n = 90) { if (still) return; const cv = document.getElementById('spark'); cv.hidden = false; const col = ['#b996ff', '#ff8fc9', '#ffd27a', '#7fe0e6', '#ffffff']; for (let i = 0; i < n; i++) { const a = Math.random() * TAU, v = 120 + Math.random() * 420; sparks.push({ x, y, vx: cos(a) * v, vy: sin(a) * v - 220, l: 1, d: .5 + Math.random() * .5, s: 2 + Math.random() * 4, k: col[i % 5], r: Math.random() * 6 }); } }
function sparkFrame(dt) { if (!sparks.length) return; const cv = document.getElementById('spark'); if (!fit(cv)) return; const c = cv.getContext('2d'), d = cv.width / cv.clientWidth; c.clearRect(0, 0, cv.width, cv.height); sparks = sparks.filter(p => (p.l -= dt * p.d) > 0); for (const p of sparks) { p.vy += 520 * dt; p.vx *= .985; p.x += p.vx * dt; p.y += p.vy * dt; p.r += dt * 5; c.save(); c.translate(p.x * d, p.y * d); c.rotate(p.r); c.globalAlpha = min(1, p.l * 1.6); c.fillStyle = p.k; const s = p.s * d; c.beginPath(); c.moveTo(0, -s * 1.6); c.lineTo(s * .5, 0); c.lineTo(0, s * 1.6); c.lineTo(-s * .5, 0); c.fill(); c.restore(); } if (!sparks.length) cv.hidden = true; }

function setStill(v) { still = v; if (v) { drift('', ''); sparks = []; live.forEach((_, cv) => paint(cv, 20)); } }
raf = requestAnimationFrame(loop);
return { scan, drift, burst, setStill, get still() { return still; } };
})();
