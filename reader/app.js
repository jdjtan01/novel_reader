/* Novel reader. No build step: the library is read from README.md, and each
   novel's chapter list from its own README.md, so new chapters appear by themselves. */
(() => {
'use strict';

/* ---------- small helpers ---------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clamp = (n, a, b) => Math.min(b, Math.max(a, n));
const plural = (n, w) => `${n.toLocaleString()} ${w}${n === 1 ? '' : 's'}`;
const words = s => (s.match(/\S+/g) || []).length;
const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const mins = m => m < 1 ? 'less than a minute' : m < 60 ? `${Math.round(m)} min` : `${Math.floor(m / 60)} h ${Math.round(m % 60)} min`;
const P = {
  back: 'M15 5l-7 7 7 7', next: 'M9 5l7 7-7 7', list: 'M4 6h16M4 12h16M4 18h10', find: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM16.5 16.5L21 21',
  mark: 'M7 4h10v16l-5-4-5 4z', ear: 'M4 10v4h4l5 4V6L8 10zM16.5 9a4 4 0 0 1 0 6M19 6.5a8 8 0 0 1 0 11', type: 'M3 19L9 5l6 14M5.2 14h7.6M16 19l2.8-7 2.7 7M17 17h3.7',
  more: 'M5 12h.01M12 12h.01M19 12h.01', x: 'M6 6l12 12M18 6L6 18', play: 'M7 5l12 7-12 7z', pause: 'M8 5v14M16 5v14', minus: 'M5 12h14', plus: 'M5 12h14M12 5v14',
  note: 'M5 4h14v11l-5 5H5zM14 20v-5h5M8 9h8M8 13h4', stats: 'M5 20V11M12 20V4M19 20v-6', gear: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 4.8v4.4M9 14.8v4.4', down: 'M12 4v11M7 11l5 5 5-5M5 20h14', clock: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM12 8v4l3 2',
  del: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13'
};
const icon = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${P[n]}"/></svg>`;
const ib = (act, name, ic, cls = '') => `<button class="ib ${cls}" data-act="${act}" aria-label="${name}" title="${name}">${icon(ic)}</button>`;
let toastT;
function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 2600); }

/* ---------- saved state (this browser only) ---------- */
const KEY = 'novels-reader';
const SET0 = { theme: 'plum', font: 'literata', size: 20, lead: 1.65, width: 36, weight: 400, para: 'gap', justify: false, paged: false, bionic: false, dim: 0, warm: 0, wpm: 230, auto: 230, rate: 1, voice: '', goal: 20, hide: false, awake: true, sound: 'off', vol: 40, rsvp: 300, fx: 'full', amb: true, art: true, flip: 'flip' };
const blank = () => ({ v: 1, set: { ...SET0 }, pos: {}, read: {}, seen: {}, marks: [], notes: [], days: {}, last: '' });
const isObj = o => o && typeof o === 'object' && !Array.isArray(o);
function shape(o) {
  const s = blank(); if (!isObj(o)) return s;
  for (const k of ['pos', 'read', 'seen', 'days']) if (isObj(o[k])) s[k] = o[k];
  if (isObj(o.set)) for (const k in SET0) if (typeof o.set[k] === typeof SET0[k]) s.set[k] = o.set[k];
  const ok = x => isObj(x) && typeof x.slug === 'string' && Number.isInteger(x.n);
  if (Array.isArray(o.marks)) s.marks = o.marks.filter(x => ok(x) && Number.isFinite(x.b));
  if (Array.isArray(o.notes)) s.notes = o.notes.filter(x => ok(x) && Number.isInteger(x.s) && Number.isInteger(x.e) && typeof x.text === 'string').map(x => ({ ...x, id: String(x.id), color: COLORS.includes(x.color) ? x.color : 'violet', note: String(x.note || '') }));
  for (const k in s.read) if (!Array.isArray(s.read[k])) delete s.read[k];
  if (typeof o.last === 'string') s.last = o.last;
  return s;
}
const COLORS = ['violet', 'rose', 'teal', 'amber'];
let S; try { S = shape(JSON.parse(localStorage.getItem(KEY))); } catch { S = blank(); }
let saveT, warned;
function saveNow() { clearTimeout(saveT); saveT = 0; try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { if (!warned) { warned = 1; toast('This browser is not letting the reader save your place.'); } } }
const save = () => { if (!saveT) saveT = setTimeout(saveNow, 400); };
addEventListener('pagehide', saveNow);

let cur = {}; // the novel the current page belongs to

/* ---------- motion ---------- */
const calm = matchMedia('(prefers-reduced-motion:reduce)');
const motion = () => S.set.fx === 'full' && !calm.matches;
let px = innerWidth / 2, py = innerHeight / 2;
addEventListener('pointerdown', e => { px = e.clientX; py = e.clientY; }, { capture: true, passive: true });
addEventListener('pointermove', e => { const b = e.pointerType === 'mouse' && e.target.closest?.('.tilt'); if (!b || !motion()) return; const q = b.getBoundingClientRect(); b.style.setProperty('--ry', ((e.clientX - q.left) / q.width - .5) * 24 + 'deg'); b.style.setProperty('--rx', (.5 - (e.clientY - q.top) / q.height) * 18 + 'deg'); }, { passive: true });
document.addEventListener('pointerout', e => { const b = e.target.closest?.('.tilt'); if (b && !b.contains(e.relatedTarget)) { b.style.removeProperty('--ry'); b.style.removeProperty('--rx'); } });
/** Run a change to the page, blending from the old view to the new one where the browser can. */
function vt(change, kind = 'page') {
  if (!motion() || !document.startViewTransition || document.hidden) return Promise.resolve(change());
  const d = document.documentElement; d.dataset.vt = kind; d.style.setProperty('--px', px + 'px'); d.style.setProperty('--py', py + 'px');
  const t = document.startViewTransition(change), me = vt.now = {}; t.ready.catch(() => {}); t.finished.catch(() => {}).finally(() => { if (vt.now === me) delete d.dataset.vt; }); return t.updateCallbackDone;
}
/** What drifts behind the page: set by where you are, and by the background sound. */
function drift() { const n = R?.n || cur.n; if (!motion()) return Scenes.drift('', ''); Scenes.drift(R ? (S.set.amb ? n.slug : '') : n ? n.slug : 'stars', R && S.set.sound !== 'off' && S.set.amb ? S.set.sound : ''); }
addEventListener('storage', e => { if (e.key === KEY && e.newValue) { try { S = shape(JSON.parse(e.newValue)); } catch {} } });

/* ---------- library ---------- */
let LIB = [];
const text = async (u, o) => { const r = await fetch(u, o); if (!r.ok) throw Error(r.status); return r.text(); };
async function loadLibrary() {
  const root = await text('README.md', { cache: 'no-cache' });
  const found = root.split(/^## /m).slice(1).map(s => {
    const dir = (s.match(/\]\(([^)]+)\/README\.md\)/) || [])[1];
    return dir && { slug: dir, title: s.split('\n')[0].trim(), blurb: (s.split(/\n\s*\n/)[1] || '').trim() };
  }).filter(Boolean);
  const got = await Promise.all(found.map(async n => {
    try { return parseNovel(n, await text(`${n.slug}/README.md`, { cache: 'no-cache' })); } catch { return null; }
  }));
  LIB = got.filter(n => n && n.chapters.length);
  if (!LIB.length) throw Error('empty');
}
function parseNovel(n, md) {
  n.books = []; n.chapters = [];
  for (const l of md.split('\n')) {
    let m;
    if ((m = l.match(/^\*\*(.+?)\*\*(?:\s*\((.+)\))?\s*$/))) {
      const [a, ...b] = m[1].split(': ');
      n.books.push({ label: b.length ? a : '', title: b.length ? b.join(': ') : m[1], state: m[2] || '', chapters: [] });
    } else if ((m = l.match(/^(\d+)\. \[(.+)\]\(([^)]+\.md)\)\s*$/))) {
      if (!n.books.length) n.books.push({ label: '', title: n.title, state: '', chapters: [] });
      const t = m[2].match(/^(.*?)(?: \(([^()]+)\))?$/);
      const c = { n: +m[1], title: t[1], by: t[2] || '', path: `${n.slug}/${m[3]}`, i: n.chapters.length, book: n.books.at(-1) };
      n.chapters.push(c); c.book.chapters.push(c);
    }
  }
  n.books = n.books.filter(b => b.chapters.length);
  n.byN = new Map(n.chapters.map(c => [c.n, c]));
  return n;
}
const novel = s => LIB.find(n => n.slug === s);
const readSet = n => new Set(S.read[n.slug] || []);
const place = n => { const p = S.pos[n.slug]; return p && n.byN.get(p.n) ? p : null; };
/** Furthest chapter index reached: used to keep searches and titles free of spoilers. */
const reached = n => Math.max(-1, n.byN.get(place(n)?.n)?.i ?? -1, ...(S.read[n.slug] || []).map(x => n.byN.get(x)?.i ?? -1));

/* ---------- chapter text ---------- */
const raw = new Map(), wc = new Map();
async function chapterText(c) {
  if (raw.has(c.path)) return raw.get(c.path);
  const t = await text(c.path); raw.set(c.path, t); wc.set(c.path, words(t)); return t;
}
const avgWords = () => { let t = 0; for (const v of wc.values()) t += v; return wc.size ? t / wc.size : 1350; };
const md = new marked.Marked({ gfm: true, renderer: { html: t => esc(t.text), image: t => esc(t.text), link(t) { return /^https?:/.test(t.href) ? `<a href="${esc(t.href)}" rel="noopener" target="_blank">${this.parser.parseInline(t.tokens)}</a>` : this.parser.parseInline(t.tokens); } } });
const plain = t => t.replace(/^#.*\n+/, '').replace(/^(---|\*\*\*)$/gm, '').replace(/\\([^\w\s])/g, '$1').replace(/\\$/gm, '').replace(/\*+/g, '').replace(/^> ?/gm, '').replace(/\n{2,}/g, '\n').trim();
async function pool(list, job, size = 8) {
  let i = 0; await Promise.all(Array.from({ length: size }, async () => { while (i < list.length) { const k = i++; if (await job(list[k], k) === false) i = list.length; } }));
}

/* ---------- covers and shelves ---------- */
const cover = (n, tag = 'a') => `<${tag} class="cover tilt" style="view-transition-name:cv-${n.slug}" ${tag === 'a' ? `href="#/n/${n.slug}" tabindex="-1" aria-hidden="true"` : 'aria-hidden="true"'}><canvas data-scene="${n.slug}"></canvas><b>${esc(n.title)}</b></${tag}>`;
const DYE = {
  'the-raven-did-not-return': ['#5b43c4', '#c0508f', '#1f1547', '#d9b7ff', '#7d2a55', '#2f6fb0', '#e58a6b', '#3f2b86'],
  'thief-of-the-drowned-sun': ['#e4759f', '#2a4fb8', '#16868d', '#f0a860', '#5b34ad', '#17336f', '#b83f74', '#3fb6a4', '#ffd3a1', '#7a55d6'],
  'false-witness': ['#b03a3a', '#e0ad4f', '#6b2f9c', '#f0e0c4', '#2d2470', '#c9682f', '#8f2c62', '#4a6fb5', '#5f7a3c'],
  'the-dead-mans-ledger': ['#2f6b4d', '#8e2b3b', '#c9973a', '#2a4c82', '#6a3aa8', '#a8532d', '#1f6463', '#d8c39a', '#4a2a6b', '#b5476b']
};
const ANY = ['#7a4fd6', '#c2487f', '#2c6fae', '#d99a3f', '#2d7f6a', '#94345a', '#e3cfa6', '#4a3391'];
const ink = h => { const [a, b, c] = [1, 3, 5].map(i => parseInt(h.substr(i, 2), 16)); return a * .3 + b * .59 + c * .11 > 140 ? '#24123d' : '#fff6e2'; };
const dye = (n, i) => { const d = DYE[n.slug] || ANY; return d[i % d.length]; };
const PROP = {
  candle: '<svg viewBox="0 0 60 120"><ellipse cx="30" cy="112" rx="24" ry="6" fill="#8a5a2c"/><rect x="19" y="52" width="22" height="58" rx="3" fill="#f3e6d0"/><path d="M19 58q4 12 7 2t6 8 9-6v-8H19z" fill="#fff8ea"/><g class="flame"><path d="M30 14q13 17 0 34-13-17 0-34z" fill="#ffb347"/><path d="M30 28q6 9 0 18-6-9 0-18z" fill="#fff3c4"/></g></svg>',
  raven: '<svg viewBox="0 0 110 120"><path d="M8 112h94" stroke="#6b4aa0" stroke-width="7" stroke-linecap="round"/><g class="nod"><path d="M96 38 78 32C72 16 48 18 46 38 34 56 24 78 10 100l24-10c18 4 38-6 42-28l3-20z" fill="#0d0618" stroke="#7d5fc0" stroke-width="1.5"/><path d="M50 52c-6 16-14 26-26 38 18-2 34-12 38-32z" fill="#2a1a4d"/><circle cx="67" cy="32" r="3" fill="#ffd27a"/></g><path d="M44 92v18M54 90v20" stroke="#6b4aa0" stroke-width="3"/></svg>',
  jar: '<svg viewBox="0 0 80 120"><rect x="24" y="14" width="32" height="13" rx="3" fill="#b98a4a"/><path d="M22 28h36q12 10 12 24v48q0 12-12 12H22q-12 0-12-12V52q0-14 12-24z" fill="#2c49b8" fill-opacity=".55" stroke="#a9bcff" stroke-width="2"/><circle class="pulse" cx="40" cy="74" r="17" fill="#ff9fb4"/><path d="M11 78q15-7 29 0t29 0v22q0 11-11 11H22q-11 0-11-11z" fill="#1c2f96" fill-opacity=".75"/></svg>',
  globe: '<svg viewBox="0 0 90 120"><path d="M20 94h50l8 18H12z" fill="#7a3a24"/><circle cx="45" cy="56" r="40" fill="#51206c" stroke="#ffe0b0" stroke-width="2"/><g class="spin" style="transform-origin:45px 50px"><circle cx="45" cy="50" r="22" fill="none" stroke="#ffd894" stroke-width="3" stroke-dasharray="2 7" stroke-linecap="round"/></g><path d="M14 80q31-18 62 0-31 26-62 0z" fill="#f4e3d2"/><path d="M45 56l6 20H39z" fill="#1b0828"/><circle cx="45" cy="53" r="4" fill="#1b0828"/></svg>',
  quill: '<svg viewBox="0 0 90 120"><g class="nod" style="transform-origin:44px 90px"><path d="M44 92C46 50 58 18 84 6 82 40 66 66 48 84z" fill="#efe3ff"/><path d="M44 92C52 60 62 34 84 6" stroke="#9a7ccf" stroke-width="2" fill="none"/></g><path d="M24 82h40l8 14v10q0 7-7 7H23q-7 0-7-7V96z" fill="#1d3f6e" stroke="#7fa7de" stroke-width="2"/><rect x="28" y="74" width="32" height="9" rx="2" fill="#c9973a"/></svg>',
  glass: '<svg viewBox="0 0 70 120"><path d="M10 10h50M10 112h50" stroke="#c9973a" stroke-width="8" stroke-linecap="round"/><path d="M16 14h38q0 30-15 47 15 17 15 47H16q0-30 15-47Q16 44 16 14z" fill="#bfa6ff" fill-opacity=".25" stroke="#d8c8ff" stroke-width="2"/><path d="M22 34h26q-4 14-13 25-9-11-13-25zM20 108q3-20 15-24 12 4 15 24z" fill="#ffc97a"/><path class="sand" d="M35 58v32" stroke="#ffc97a" stroke-width="2" stroke-dasharray="3 4"/></svg>'
};
const PROPS = { 'the-raven-did-not-return': ['raven', 'candle', 'glass'], 'thief-of-the-drowned-sun': ['jar'], 'false-witness': ['globe', 'candle'], 'the-dead-mans-ledger': ['quill'] };
function shelf(n, at = -1) {
  const r = readSet(n), big = Math.max(...n.books.map(b => b.chapters.length)), here = place(n) && n.byN.get(place(n).n).book;
  return `<nav class="shelf" aria-label="Books in ${esc(n.title)}">${n.books.map((b, i) => {
    const done = b.chapters.filter(c => r.has(c.n)).length, f = done / b.chapters.length, c = dye(n, i);
    return `<a class="spine d${(i * 5 + n.slug.length) % 6} ${f === 1 ? 'full' : f ? 'part' : ''}" href="#/n/${n.slug}/b/${i + 1}" ${i === at ? 'aria-current="true"' : ''} style="--c:${c};--ink:${ink(c)};--i:${i};height:${(9.4 + (i * 7 % 5) * .62 + b.chapters.length / big * 1.8).toFixed(2)}rem;flex-grow:${(1 + b.chapters.length / big).toFixed(2)}" data-peek="${n.slug}/${i}" aria-label="${esc((b.label ? b.label + ': ' : '') + b.title)}, ${done} of ${b.chapters.length} read">${b === here ? '<em></em>' : ''}<span>${esc(b.title)}</span><i style="width:${f * 100}%"></i></a>`;
  }).join('')}${(PROPS[n.slug] || ['candle', 'glass']).map((k, i) => `<div class="prop" style="--i:${n.books.length + i}" aria-hidden="true">${PROP[k]}</div>`).join('')}</nav>`;
}
/* ---------- the card that opens over a book ---------- */
/** The first lines of a book, as they stand in its first chapter. */
function opening(md) {
  let out = '';
  for (const para of md.replace(/^#.*$/gm, '').split(/\n\s*\n/)) {
    const p = para.trim(); if (!p || /^(-{3,}|\*{3}|\|)/.test(p) || (!out && /^(\*{1,2}|_)[^*]+\1[.,]?$/.test(p) && p.length < 140)) continue;
    out += (out ? ' ' : '') + plain(p).replace(/\s+/g, ' '); if (out.length > 130) break;
  }
  if (out.length > 250) { const cut = out.slice(0, 250), k = Math.max(...['. ', '? ', '! ', '.” ', '?” ', '!” '].map(x => cut.lastIndexOf(x) + x.trimEnd().length * (cut.includes(x) ? 1 : 0))); out = k > 90 ? cut.slice(0, k) : cut.replace(/\s+\S*$/, '') + '…'; }
  return out;
}
let peekEl, peekFor, peekT, peekHold; // held shut after a click, until the mouse moves away
function unpeek(now) { clearTimeout(peekT); if (!peekEl) return; const el = peekEl; peekFor?.classList.remove('peeked'); peekEl = peekFor = null; if (now || !motion()) return el.remove(); el.classList.add('bye'); setTimeout(() => el.remove(), 170); }
function peek(a, touch) {
  if (peekFor === a) return; const slide = !!peekEl; unpeek(true); const [slug, k] = a.dataset.peek.split('/'), n = novel(slug), i = +k, b = n?.books[i]; if (!b) return;
  const r = readSet(n), done = b.chapters.filter(c => r.has(c.n)).length, col = dye(n, i), first = b.chapters[0], last = b.chapters.at(-1), secret = S.set.hide && first.i > reached(n);
  const d = peekEl = document.createElement('div'); peekFor = a; a.classList.add('peeked'); d.className = 'peek' + (touch ? ' touch' : '') + (slide ? ' slide' : ''); d.dataset.n = slug; d.setAttribute('role', touch ? 'dialog' : 'tooltip'); d.setAttribute('aria-label', b.title);
  d.style.cssText = `--c:${col};--ink:${ink(col)}`;
  d.innerHTML = `<div class="art"><canvas data-scene="${slug}" style="transform:scale(${1.15 + i * 7 % 5 * .22});transform-origin:${i * 37 % 100}% ${35 + i * 23 % 60}%"></canvas><span class="tomb"><i></i></span></div>
    <div class="txt"><p class="of">${b.label ? `${esc(b.label)} of ` : ''}${esc(n.title)}</p><h3>${esc(b.title)}</h3><blockquote>${secret ? 'You have not reached this book yet.' : '<s></s><s></s><s></s>'}</blockquote><hr>
    <p class="nums"><span>${first === last ? `Chapter ${first.n}` : `Chapters ${first.n} to ${last.n}`}</span><span>${done === b.chapters.length ? 'Finished' : done ? `${done} of ${b.chapters.length} read` : `About ${mins(b.chapters.length * avgWords() / S.set.wpm).replace(/ \d+ min$/, '')}`}</span></p><progress max="${b.chapters.length}" value="${done}" aria-hidden="true"></progress>
    ${touch ? `<div class="row"><a class="btn main" href="${a.getAttribute('href')}">Open this book</a><button class="btn" data-peek-close>Close</button></div>` : ''}</div>`;
  $('#layers').append(d); Scenes.scan();
  const put = () => { if (touch || !d.isConnected) return; const q = a.getBoundingClientRect(), w = d.offsetWidth, h = d.offsetHeight, x = clamp(q.left + q.width / 2 - w / 2, 12, innerWidth - w - 12), up = q.top - h - 22 > 8, y = up ? q.top - h - 22 : Math.min(q.bottom + 16, innerHeight - h - 8); d.classList.toggle('under', !up); d.style.left = x + 'px'; d.style.top = Math.max(8, y) + 'px'; d.style.setProperty('--ax', clamp(q.left + q.width / 2 - x, 24, w - 24) + 'px'); };
  put(); if (secret) return;
  chapterText(first).then(t => { if (peekEl !== d) return; $('blockquote', d).textContent = opening(t); put(); }).catch(() => { if (peekEl === d) { $('blockquote', d).textContent = 'The opening lines did not load.'; put(); } });
}
document.addEventListener('pointerover', e => { if (e.pointerType !== 'mouse') return; const a = e.target.closest?.('[data-peek]'); if (peekHold) { if (a && Math.hypot(e.clientX - px, e.clientY - py) < 30) return; peekHold = false; } if (a === peekFor && a) { clearTimeout(peekT); return; } clearTimeout(peekT); if (a) peekT = setTimeout(() => peek(a), peekEl ? 40 : 170); else if (peekEl && !peekEl.classList.contains('touch')) peekT = setTimeout(unpeek, 90); });
document.addEventListener('focusin', e => { const a = e.target.closest?.('[data-peek]'); if (a?.matches(':focus-visible')) peek(a); else if (peekEl && !peekEl.contains(e.target)) unpeek(); });
document.addEventListener('scroll', e => { if (peekEl && !peekEl.classList.contains('touch')) unpeek(true); }, { capture: true, passive: true });
addEventListener('keydown', e => { if (e.key === 'Escape') unpeek(); });
document.addEventListener('click', e => {
  const a = e.target.closest('[data-peek]'), t = peekEl?.classList.contains('touch');
  // on a touch screen the first tap on the home page opens the card, the next one opens the book
  if (a && e.pointerType === 'touch' && $('.hero') && peekFor !== a) { e.preventDefault(); return peek(a, true); }
  if (e.target.closest('[data-peek-close]') || (t && !peekEl.contains(e.target))) unpeek();
}, true);
const ring = (p, big, small) => `<svg class="ring" viewBox="0 0 120 120" role="img" aria-label="${esc(big + ' ' + small)}"><circle cx="60" cy="60" r="51"/><circle class="v" cx="60" cy="60" r="51" pathLength="100" style="--p:${clamp(p * 100, 0, 100)}" transform="rotate(-90 60 60)"/><text x="60" y="63">${esc(big)}</text><text class="s" x="60" y="81">${esc(small)}</text></svg>`;

/* ---------- pages ---------- */
const app = $('#app');
const topbar = home => `<header class="top ${home ? 'onart' : ''}">${home ? '<h1>Novels</h1>' : '<a class="home" href="#/">Novels</a>'}
  <button class="nav" data-act="find-all" aria-label="Search">${icon('find')}<span>Search</span></button>
  <a class="nav" href="#/notebook" aria-label="Notebook">${icon('note')}<span>Notebook</span></a>
  <a class="nav" href="#/stats" aria-label="Reading stats">${icon('stats')}<span>Stats</span></a>
  <button class="nav" data-act="settings" aria-label="Settings">${icon('gear')}<span>Settings</span></button></header>`;
const url = (n, c) => `#/n/${n.slug}/c/${c.n}`;
const newCount = n => S.seen[n.slug] ? Math.max(0, n.chapters.length - S.seen[n.slug]) : 0;
function progressLine(n) {
  const r = readSet(n).size, p = place(n), nw = newCount(n);
  return `${nw ? `<span class="new">${plural(nw, 'new chapter')}. </span>` : ''}${r ? `${r} of ${plural(n.chapters.length, 'chapter')} read` : p ? `On chapter ${p.n} of ${n.chapters.length}` : `${plural(n.chapters.length, 'chapter')}, not started`}`;
}
function libraryPage() {
  document.title = 'Novels';
  const cur = novel(S.last), p = cur && place(cur), c = p && cur.byN.get(p.n), today = (S.days[dayKey()]?.m || 0);
  const f = cur && c ? cur : LIB[0], fc = c || f.chapters[0];
  app.innerHTML = `<section class="hero"><canvas data-scene="${f.slug}"></canvas><div class="wrap">${topbar(true)}<div class="herob"><div class="say"><p>${c ? `${esc(f.title)}, chapter ${c.n}` : 'Start with'}</p><h2>${esc(c ? c.title : f.title)}</h2>${c ? p.t ? `<blockquote>${esc(p.t)}</blockquote>` : '' : `<blockquote>${esc(f.blurb)}</blockquote>`}<a class="btn main" href="${url(f, fc)}">${c ? 'Continue reading' : 'Read chapter 1'}</a></div>
    <a class="goal" href="#/stats">${ring(today / S.set.goal, Math.floor(today) + ' min', `of ${S.set.goal} today`)}${streak() > 1 ? `<span>${streak()} days in a row</span>` : ''}</a></div></div></section>
    <main class="wrap">${LIB.map(n => `<section class="novel" style="--t:${dye(n, 0)};--t2:${dye(n, 1)}">${cover(n)}<div><h2><a href="#/n/${n.slug}">${esc(n.title)}</a></h2><p class="blurb">${esc(n.blurb)}</p><p class="meta">${progressLine(n)}</p></div><h3>${plural(n.books.length, 'book')} in ${esc(n.title)}</h3>${shelf(n)}</section>`).join('')}</main>`;
}
function novelPage(n, bi) {
  document.title = n.title;
  const p = place(n), here = p && n.byN.get(p.n), r = readSet(n), far = reached(n);
  if (bi == null) bi = here ? n.books.indexOf(here.book) : 0;
  bi = clamp(bi, 0, n.books.length - 1);
  const b = n.books[bi], nw = newCount(n), left = (n.chapters.length - r.size) * avgWords() / S.set.wpm;
  S.seen[n.slug] = n.chapters.length; save();
  app.innerHTML = `<div class="band"><canvas data-scene="${n.slug}"></canvas></div><div class="wrap onband">${topbar(true).replace('<h1>Novels</h1>', '<a class="home" href="#/">Novels</a>')}<main>
    <section class="head">${cover(n, 'div')}<div><h1>${esc(n.title)}</h1><p class="blurb">${esc(n.blurb)}</p>
      <p class="meta">${nw ? `<span class="new">${plural(nw, 'new chapter')}. </span>` : ''}${plural(n.chapters.length, 'chapter')}${r.size ? `, ${r.size} read` : ''}. About ${Math.max(1, Math.round(left / 60)).toLocaleString()} hours left at your speed.</p></div>
      <div class="row acts" style="grid-column:1/-1"><a class="btn main" href="${url(n, here || n.chapters[0])}">${here ? `Continue chapter ${here.n}` : 'Start reading'}</a>
      <button class="btn" data-act="offline">${icon('down')}<span>Save for offline</span></button>
      <button class="btn" data-act="find-novel">${icon('find')}Search inside</button></div></section>
    ${shelf(n, bi)}
    <div class="bookhead" style="--t:${dye(n, bi)}"><h2>${b.label ? esc(b.label) + ': ' : ''}${esc(b.title)}</h2><form id="goto"><input class="field" inputmode="numeric" placeholder="Go to chapter number" aria-label="Go to chapter number"></form></div>
    <ol class="chs">${b.chapters.map(c => chapterRow(n, c, r, far, here)).join('')}</ol>
  </main></div>`;
  $('#goto').onsubmit = e => { e.preventDefault(); const c = n.byN.get(+e.target[0].value.trim()); c ? location.hash = url(n, c) : toast(`Chapters go from ${n.chapters[0].n} to ${n.chapters.at(-1).n}.`); };
  offlineState(n);
}
const chapterRow = (n, c, r, far, here) => `<li><a href="${url(n, c)}" class="${c === here ? 'here' : r.has(c.n) ? 'done' : ''}"><span class="n">${c.n}</span><span>${S.set.hide && c.i > far ? 'Chapter ' + c.n : `${esc(c.title)}${c.by ? ` <small>${esc(c.by)}</small>` : ''}`}</span><small>${c === here ? 'You are here' : r.has(c.n) ? 'Read' : ''}</small></a></li>`;

async function offlineState(n) {
  if (!('caches' in window)) return;
  const b = $('[data-act=offline]'); const c = await caches.open('novels-text-v1').catch(() => null); if (!c || !b?.isConnected) return;
  const have = new Set((await c.keys()).map(r => r.url)), miss = n.chapters.filter(x => !have.has(new URL(x.path, document.baseURI).href));
  if (!miss.length) { b.disabled = true; b.lastElementChild.textContent = 'Saved for offline'; }
  else if (miss.length < n.chapters.length * .5) b.lastElementChild.textContent = `Save the other ${miss.length} for offline`;
  return miss;
}
async function saveOffline(n, b) {
  const miss = await offlineState(n); if (!miss) return toast('This browser cannot save chapters for offline reading.');
  const c = await caches.open('novels-text-v1'); let k = 0, bad = 0; b.disabled = true;
  await pool(miss, async x => { try { const r = await fetch(x.path); if (!r.ok) throw 0; await c.put(new URL(x.path, document.baseURI).href, r); } catch { bad++; } b.lastElementChild.textContent = `Saving ${++k} of ${miss.length}`; });
  navigator.storage?.persist?.(); b.disabled = false; b.lastElementChild.textContent = 'Saved for offline';
  toast(bad ? `${plural(bad, 'chapter')} did not save. Check your connection and try again.` : `${n.title} is saved for offline.`); offlineState(n);
}

/* ---------- reader ---------- */
let R = null; // the open chapter
const FACES = { literata: ['Literata', 'Literata,Georgia,serif'], sans: ['Schibsted', 'Schibsted,system-ui,sans-serif'], hyper: ['Atkinson', 'Atkinson,sans-serif'], dys: ['OpenDyslexic', 'Dyslexic,sans-serif'], device: ['System serif', 'Georgia,"Times New Roman",serif'] };
const THEMES = { plum: 'Plum', midnight: 'Midnight', dusk: 'Dusk', orchid: 'Orchid', tide: 'Tide', ember: 'Ember', lilac: 'Lilac', paper: 'Paper' };
function applySettings() {
  const s = S.set, d = document.documentElement, st = d.style;
  d.dataset.theme = THEMES[s.theme] ? s.theme : 'plum';
  st.setProperty('--face', (FACES[s.font] || FACES.literata)[1]); st.setProperty('--size', s.size + 'px'); st.setProperty('--lead', s.lead); st.setProperty('--w', s.width + 'rem'); st.setProperty('--weight', s.weight);
  d.dataset.light = /lilac|paper/.test(s.theme) ? '1' : ''; d.dataset.fx = motion() ? 'full' : 'still'; if (Scenes.still === motion()) Scenes.setStill(!motion()); drift();
  $('#dim').style.opacity = s.dim / 100; $('#warm').style.opacity = s.warm / 100;
  $('meta[name=theme-color]').content = getComputedStyle(d).getPropertyValue('--bg').trim();
}
async function openChapter(n, c, at) {
  const keepVoice = tts.on && tts.auto, keepAuto = auto.on && auto.auto; const fresh = !R; closeReader(true);
  const me = R = { n, c, page: 0, pages: 1, active: 0, off: [] };
  const mk = S.marks.some(m => m.slug === n.slug && m.n === c.n);
  const shell = () => { app.innerHTML = `<div class="reader" id="rd" data-n="${n.slug}"><div class="line"></div><header class="bar up">
      <a class="ib" href="#/n/${n.slug}" aria-label="Back to ${esc(n.title)}">${icon('back')}</a>
      <div class="where"><b>${esc(c.title)}</b><span>${esc(n.title)}, chapter ${c.n}</span></div>
      ${ib('contents', 'Contents', 'list')}${ib('find-novel', 'Search', 'find', 'opt')}${ib('mark', 'Bookmark this place', 'mark', mk ? 'on' : '')}${ib('listen', 'Listen', 'ear')}${ib('type', 'Text and display', 'type')}${ib('tools', 'More tools', 'more')}</header>
    <div id="view" tabindex="0"><div class="chart" style="view-transition-name:cv-${n.slug}" aria-hidden="true"><canvas data-scene="${n.slug}"></canvas></div><div id="slot"><p class="empty">Opening chapter ${c.n}…</p></div></div><div class="foot"></div>
    <footer class="bar dn"><div class="left"></div>${ib('prev', 'Previous chapter', 'back')}<input type="range" id="seek" min="0" max="1000" value="0" aria-label="Place in this chapter">${ib('next', 'Next chapter', 'next')}</footer></div>`; $('#rd').classList.toggle('noart', !S.set.art); $('#rd').classList.toggle('paged', S.set.paged); Scenes.scan(); };
  if (fresh) await vt(shell, 'open'); else shell(); if (R !== me) return; drift();
  document.title = `${c.n}. ${c.title}`;
  let t; try { t = await chapterText(c); } catch {
    if (R === me) { $('#slot').innerHTML = `<div class="empty"><p>Chapter ${c.n} did not load. Check your connection${navigator.onLine === false ? ', or save the novel for offline next time' : ''}.</p><p style="margin-top:1rem"><button class="btn" data-act="retry">Try again</button></p></div>`; } return;
  }
  if (R !== me) return;
  const nx = n.chapters[c.i + 1], html = md.parse(t).replace(/<h1>Chapter (\d+): ([\s\S]*?)<\/h1>/, (_, k, h) => `<h1><small>Chapter ${k}</small>${h}</h1>`);
  $('#slot').innerHTML = `<div id="clip"><article id="page" lang="en">${html}</article></div><div class="end"><div class="fin"></div>${nx ? `<a class="btn main" href="${url(n, nx)}">Next chapter${S.set.hide ? '' : ': ' + esc(nx.title)}</a>` : `<p class="empty" style="padding:1rem">That is the newest chapter. New ones appear here as soon as they are published.</p><a class="btn" href="#/n/${n.slug}">Back to ${esc(n.title)}</a>`}</div>`;
  const pg = $('#page'), lead = [...pg.querySelectorAll('p')].find(q => q.textContent.length > 40 && !(q.children.length === 1 && q.firstElementChild.textContent === q.textContent)); if (lead && lead.parentNode === pg && /^[\p{L}“‘]/u.test(lead.textContent)) lead.classList.add('first'); if (S.set.bionic) bionic(pg);
  R.el = pg; R.blocks = [...pg.children]; R.words = words(pg.textContent); R.text = pg.textContent;
  await document.fonts?.ready; if (R !== me) return;
  layout();
  const p = S.pos[n.slug];
  if (at?.s != null) goOffset(at.s, at.e); else if (at?.b != null) goto_(at.b, at.f || 0); else if (p && p.n === c.n) goto_(p.b || 0, p.f || 0); else goto_(0, 0);
  S.last = n.slug; paint(); wire(); update(true); fin();
  if (!matchMedia('(pointer:coarse)').matches) $('#view').focus({ preventScroll: true });
  if (nx) setTimeout(() => chapterText(nx).catch(() => {}), 1200);
  if (keepVoice) tts.start(0); if (keepAuto) auto.start();
  wake();
}
function closeReader(soft) {
  if (!R) return; R.off.forEach(f => f()); tts.stop(soft); auto.stop(soft); R = null; Scenes.drift(null, ''); window.CSS?.highlights?.clear(); $('#sel')?.remove();
  if (!soft) { sound('off'); lock?.release?.(); lock = null; } saveNow();
}
function bionic(el) {
  const w = document.createTreeWalker(el, 4), ns = []; while (w.nextNode()) if (!w.currentNode.parentElement.closest('h1')) ns.push(w.currentNode);
  for (const t of ns) { const f = document.createDocumentFragment(); for (const p of t.data.split(/([\p{L}\p{N}’']+)/u)) { if (/^[\p{L}\p{N}]/u.test(p)) { const k = Math.ceil(p.length * .45), b = document.createElement('span'); b.className = 'bb'; b.textContent = p.slice(0, k); f.append(b, p.slice(k)); } else if (p) f.append(p); } t.replaceWith(f); }
}
/* turning a page: a leaf that swings over like paper, or a slide */
function settle() { if (!R?.fx) return; R.fx.forEach(a => a.cancel()); R.fx = null; $$('.leaf').forEach(x => x.remove()); }
function flip(from, d) {
  if (!motion() || from === R.page || S.set.flip === 'none') return; const clip = $('#clip'), to = R.page, tx = k => `translateX(${-k * R.stride}px)`;
  if (S.set.flip === 'slide') { R.fx = [R.el.animate([{ transform: tx(from) }, { transform: tx(to) }], { duration: 320, easing: 'cubic-bezier(.3,.7,.2,1)' })]; return; }
  const T = 520, fx = R.fx = [], me = R, two = $('#view').clientWidth > 1050;
  const leaf = (page, half, a, b, t0, t1, z) => {
    const l = clip.cloneNode(true); l.classList.add('leaf'); l.inert = true; l.setAttribute('aria-hidden', 'true'); $('#page', l).style.transform = tx(page);
    Object.assign(l.style, { left: clip.offsetLeft + 'px', top: '0', zIndex: z, transformOrigin: half ? '50% 50%' : '0 50%', clipPath: half === 'L' ? 'inset(0 50% 0 -3rem)' : half === 'R' ? 'inset(0 -3rem 0 50%)' : '' }); clip.after(l);
    if (a !== b) fx.push(l.animate([{ transform: `rotateY(${a}deg)`, filter: `brightness(${a ? .5 : 1})` }, { transform: `rotateY(${b}deg)`, filter: `brightness(${b ? .5 : 1})` }], { duration: t1 - t0, delay: t0, easing: a ? 'ease-out' : 'ease-in', fill: 'both' }));
  };
  if (two) { const f = d > 0; leaf(from, f ? 'L' : 'R', 0, 0, 0, 0, 1); leaf(from, f ? 'R' : 'L', 0, f ? -90 : 90, 0, T / 2, 3); leaf(to, f ? 'L' : 'R', f ? 90 : -90, 0, T / 2, T, 4); }
  else if (d > 0) leaf(from, '', 0, -100, 0, T * .8, 3); else { leaf(from, '', 0, 0, 0, 0, 1); leaf(to, '', -100, 0, 0, T * .8, 3); }
  Promise.all(fx.map(a => a.finished)).then(() => { if (R === me && R.fx === fx) settle(); }).catch(() => {});
}
/* layout: scrolling, or turning pages with CSS columns */
function layout() {
  const rd = $('#rd'), pg = R.el, clip = $('#clip'), v = $('#view'), s = S.set;
  rd.classList.toggle('paged', s.paged); pg.classList.toggle('indent', s.para === 'indent'); pg.classList.toggle('just', s.justify);
  clip.style.cssText = pg.style.cssText = '';
  if (s.paged) {
    const W = v.clientWidth, H = v.clientHeight, side = W < 640 ? 22 : 48, full = Math.min(W - side * 2, s.width * 16 * (W > 1050 ? 2 : 1) + (W > 1050 ? 72 : 0));
    const two = W > 1050, gap = 72, cw = two ? (full - gap) / 2 : full, top = 72, bot = 44;
    clip.style.width = full + 'px'; clip.style.paddingTop = top + 'px'; clip.style.boxSizing = 'border-box';
    pg.style.height = (H - top - bot) + 'px'; pg.style.columnWidth = cw + 'px'; pg.style.columnGap = gap + 'px';
    R.stride = full + gap; R.pages = Math.max(1, Math.ceil((pg.scrollWidth + gap - 2) / R.stride));
  }
}
function relayout() { if (!R?.el) return; settle(); const p = here(); layout(); goto_(p.b, p.f); update(); }
function setPage(k) { settle(); R.pin = null; R.page = clamp(k, 0, R.pages - 1); R.el.style.transform = `translateX(${-R.page * R.stride}px)`; }
/** Where the reader is: block index, and how far through that block. */
function here() {
  if (!R?.el) return { b: 0, f: 0 }; settle();
  const v = $('#view').getBoundingClientRect();
  if (S.set.paged) {
    if (R.pin) return R.pin; // a page starts earlier than the exact spot: keep the spot until the page is turned
    const x0 = $('#clip').getBoundingClientRect().left - 1;
    for (let b = 0; b < R.blocks.length; b++) { const rs = [...R.blocks[b].getClientRects()]; const k = rs.findIndex(r => r.left >= x0); if (k >= 0) { const h = rs.reduce((a, r) => a + r.height, 0) || 1; return { b, f: rs.slice(0, k).reduce((a, r) => a + r.height, 0) / h }; } }
    return { b: R.blocks.length - 1, f: 0 };
  }
  const y = v.top + topPad();
  if ($('#view').scrollTop < 4) return { b: 0, f: 0 };
  for (let b = 0; b < R.blocks.length; b++) { const r = R.blocks[b].getBoundingClientRect(); if (r.bottom > y + 2) return { b, f: clamp((y - r.top) / r.height, 0, 1) }; }
  return { b: R.blocks.length - 1, f: 1 };
}
const topPad = () => 64;
function goto_(b, f = 0) {
  settle();
  const el = R.blocks[clamp(b, 0, R.blocks.length - 1)]; if (!el) return;
  if (S.set.paged) {
    const rs = [...el.getClientRects()], h = rs.reduce((a, r) => a + r.height, 0), base = R.el.getBoundingClientRect().left; let y = 0, t = rs[0];
    for (const r of rs) { t = r; if (y + r.height > f * h + .5) break; y += r.height; }
    if (t) setPage(Math.floor((t.left - base + 2) / R.stride));
    R.pin = { b: R.blocks.indexOf(el), f };
  } else { const v = $('#view'), r = el.getBoundingClientRect(); v.scrollTop = b === 0 && !f ? 0 : v.scrollTop + r.top - v.getBoundingClientRect().top + f * r.height - topPad(); }
}
function showRange(r, always) {
  settle();
  const q = r.getClientRects()[0]; if (!q) return; const v = $('#view'), vr = v.getBoundingClientRect();
  if (S.set.paged) setPage(Math.floor((q.left - R.el.getBoundingClientRect().left + 2) / R.stride));
  else if (always || q.top < vr.top + 70 || q.bottom > vr.bottom - 150) v.scrollTo({ top: v.scrollTop + q.top - vr.top - vr.height * .3, behavior: always || matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
}
function goOffset(s, e = s + 1) { const r = rangeAt(s, e); if (!r) return; showRange(r, true); if (window.Highlight) { CSS.highlights.set('find', new Highlight(r)); setTimeout(() => CSS.highlights?.delete('find'), 2500); } }
const progress = () => { if (!R?.el) return 0; if (S.set.paged) return R.pages < 2 ? 1 : R.page / (R.pages - 1); const v = $('#view'), end = R.el.offsetTop + R.el.offsetHeight - v.clientHeight * .75; return end <= 0 ? 1 : clamp(v.scrollTop / end, 0, 1); };
function update(first) {
  if (!R?.el) return;
  const p = progress(), h = here(), m = R.words * (1 - p) / S.set.wpm, { n, c } = R;
  S.pos[n.slug] = { n: c.n, b: h.b, f: +h.f.toFixed(3), t: (R.blocks[h.b || 1]?.textContent || '').trim().slice(0, 220), at: Date.now() };
  $('#seek').value = Math.round(p * 1000); $('.line').style.transform = `scaleX(${p})`;
  const bl = c.book.chapters, bookM = m + (bl.length - 1 - bl.indexOf(c)) * avgWords() / S.set.wpm;
  $('.left').textContent = p >= 1 ? `End of chapter. ${mins(bookM)} left in ${c.book.label || 'this book'}` : `${mins(m)} left in chapter, ${mins(bookM)} in ${c.book.label || 'this book'}`;
  $('.foot').textContent = S.set.paged ? `${R.page + 1} of ${R.pages}` : '';
  if (p >= .985 && !first) finish();
  save();
}
function finish() {
  if (R.done) return; R.done = true; const { n, c } = R, l = S.read[n.slug] ||= []; let book = false; if (!l.includes(c.n)) { l.push(c.n); const d = day(); d.c++; d.w += R.words; book = c.book.chapters.every(x => l.includes(x.n)); if (book && !tts.on && !auto.on) bookEnd(n, c.book); else Scenes.burst(innerWidth / 2, innerHeight * .75, 46); } fin();
  if (R.active > 45) { const w = R.words * (1 - (R.from || 0)) / (R.active / 60); if (w > 90 && w < 650 && !tts.on) S.set.wpm = Math.round(S.set.wpm * .7 + w * .3); }
  save();
}
/** The card under the last line: how far through the book you are. */
function fin() { const e = $('.fin'); if (!e || !R) return; const { n, c } = R, r = readSet(n), b = c.book.chapters, k = b.filter(x => r.has(x.n)).length; e.innerHTML = `${ring(k / b.length, `${k} of ${b.length}`, 'chapters')}<div><h2>${r.has(c.n) ? 'Chapter finished' : 'End of chapter'}</h2><p>${c.book.label ? esc(c.book.label) + ': ' : ''}${esc(c.book.title)}</p><p>${plural(R.words, 'word')}</p></div>`; }
function bookEnd(n, b) {
  const i = n.books.indexOf(b), col = dye(n, i), d = document.createElement('div'), nx = n.books[i + 1], w = document.activeElement; d.className = 'bookend'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('aria-label', 'Book finished');
  d.innerHTML = `<canvas data-scene="${n.slug}"></canvas><div><div class="tome" style="--c:${col};--ink:${ink(col)}"><b>${esc(b.title)}</b></div><h2>You finished ${esc(b.label || b.title)}</h2><p>${plural(b.chapters.length, 'chapter')} of ${esc(n.title)}${nx ? `. Next is ${esc(nx.label ? nx.label + ': ' : '')}${esc(nx.title)}.` : ', and the last book so far.'}</p><button class="btn main">Keep reading</button></div>`;
  const off = () => { d.remove(); if (w?.isConnected) w.focus({ preventScroll: true }); }; d.onclick = e => { if (e.target.closest('button')) off(); }; d.onkeydown = e => { e.stopPropagation(); if (e.key === 'Escape') off(); if (e.key === 'Tab') e.preventDefault(); };
  $('#layers').append(d); Scenes.scan(); $('button', d).focus(); Scenes.burst(innerWidth / 2, innerHeight * .45, 160);
}
function turn(d) {
  if (!R?.el) return; touch();
  if (S.set.paged) { if (d > 0 && R.page >= R.pages - 1) { finish(); return step(1); } if (d < 0 && !R.page) return step(-1, true); const from = R.page; setPage(from + d); update(); flip(from, d); }
  else { const v = $('#view'); if (d > 0 && v.scrollTop + v.clientHeight >= v.scrollHeight - 4) return step(1); v.scrollBy({ top: d * (v.clientHeight - 130), behavior: 'smooth' }); }
}
let jump = null;
function step(d, end) { if (d > 0 && R.el && progress() >= .985) finish(); const c = R.n.chapters[R.c.i + d]; if (!c) return toast(d > 0 ? 'That is the newest chapter.' : 'This is the first chapter.'); go(R.n, c, end ? { b: 1e6, f: .99 } : { b: 0 }); }
function go(n, c, at) { jump = at; const h = url(n, c); if (location.hash === h) route(); else location.hash = h; }

function wire() {
  const v = $('#view'), on = (t, e, f, o) => { t.addEventListener(e, f, o); R.off.push(() => t.removeEventListener(e, f, o)); };
  R.from = progress(); let tick, lastY = v.scrollTop;
  on(v, 'scroll', () => { touch(); if (S.set.paged) { v.scrollTop = 0; return; } cancelAnimationFrame(tick); tick = requestAnimationFrame(() => { if (!R) return; const y = v.scrollTop, rd = $('#rd'); if (y > lastY + 14 && !auto.on) rd.classList.add('quiet'); if (Math.abs(y - lastY) > 14) lastY = y; update(); }); }, { passive: true });
  let x0, y0, t0;
  on(v, 'pointerdown', e => { x0 = e.clientX; y0 = e.clientY; t0 = Date.now(); touch(); });
  on(v, 'touchend', e => { if (!S.set.paged) return; const t = e.changedTouches[0], dx = t.clientX - x0; if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(t.clientY - y0) * 1.5 && getSelection().isCollapsed) turn(dx < 0 ? 1 : -1); }, { passive: true });
  on(v, 'click', e => {
    if (e.target.closest('a,button') || !getSelection().isCollapsed || Math.abs(e.clientX - x0) > 12 || Date.now() - t0 > 600) return;
    const hit = noteAt(e.clientX, e.clientY); if (hit) return editNote(hit);
    const f = e.clientX / innerWidth;
    if (S.set.paged && f < .28) return turn(-1); if (S.set.paged && f > .72) return turn(1);
    $('#rd').classList.toggle('quiet');
  });
  on($('#seek'), 'input', e => { const p = e.target.value / 1000; if (S.set.paged) { setPage(Math.round(p * (R.pages - 1))); update(); } else v.scrollTop = p * (R.el.offsetTop + R.el.offsetHeight - v.clientHeight * .75); });
  const ro = new ResizeObserver(() => { if (R?.el && S.set.paged && R.vw && (R.vw !== v.clientWidth || R.vh !== v.clientHeight)) relayout(); R && (R.vw = v.clientWidth, R.vh = v.clientHeight); }); ro.observe(v); R.off.push(() => ro.disconnect());
  let st; on(document, 'selectionchange', () => { clearTimeout(st); st = setTimeout(selBar, 180); });
}

/* offsets in the chapter's plain text <-> DOM ranges */
function rangeAt(s, e) {
  const w = document.createTreeWalker(R.el, 4), r = document.createRange(); let p = 0, a, node;
  while ((node = w.nextNode())) { const q = p + node.length; if (!a && s < q) { r.setStart(node, s - p); a = 1; } if (a && e <= q) { r.setEnd(node, Math.max(0, e - p)); return r; } p = q; }
  return null;
}
function offsets(r) { const a = document.createRange(); a.selectNodeContents(R.el); a.setEnd(r.startContainer, r.startOffset); const s = a.toString().length; return [s, s + r.toString().length]; }
/** Highlights survive edits to the chapter: if the words moved, find them again. */
function anchor(h) { if (R.text.slice(h.s, h.e) === h.text) return [h.s, h.e]; let best = -1, i = -1; while ((i = R.text.indexOf(h.text, i + 1)) >= 0) if (best < 0 || Math.abs(i - h.s) < Math.abs(best - h.s)) best = i; return best < 0 ? null : [best, best + h.text.length]; }
const notesHere = () => S.notes.filter(h => h.slug === R.n.slug && h.n === R.c.n);
function paint() {
  if (!window.Highlight || !R?.el) return;
  for (const c of COLORS) { const rs = notesHere().filter(h => h.color === c).map(anchor).filter(Boolean).map(a => rangeAt(...a)).filter(Boolean); CSS.highlights.set('h-' + c, new Highlight(...rs)); }
}
function noteAt(x, y) {
  for (const h of notesHere()) { const a = anchor(h), r = a && rangeAt(...a); if (r && [...r.getClientRects()].some(q => x >= q.left && x <= q.right && y >= q.top && y <= q.bottom)) return h; }
}
function selBar() {
  $('#sel')?.remove(); const g = getSelection(); if (!R?.el || g.isCollapsed || !g.rangeCount || !R.el.contains(g.anchorNode) || !R.el.contains(g.focusNode)) return;
  const r = g.getRangeAt(0), t = r.toString().trim(); if (!t) return;
  const [s, e] = offsets(r), short = t.length < 40 && words(t) <= 4, d = document.createElement('div'); d.id = 'sel';
  d.innerHTML = COLORS.map(c => `<button data-c="${c}" aria-label="Highlight in ${c}" title="Highlight in ${c}"><i class="dot c-${c}"></i></button>`).join('') + `<button data-k="note">Note</button><button data-k="copy">Copy</button><button data-k="card">Quote card</button><button data-k="hear">Listen from here</button>${short ? '<button data-k="who">Earlier mentions</button><button data-k="def">Define</button>' : ''}`;
  $('#layers').append(d);
  const q = r.getBoundingClientRect(), coarse = matchMedia('(pointer:coarse)').matches;
  d.style.left = clamp(q.left + q.width / 2 - d.offsetWidth / 2, 8, Math.max(8, innerWidth - d.offsetWidth - 8)) + 'px';
  d.style.top = (coarse ? innerHeight - d.offsetHeight - 16 : q.top > d.offsetHeight + 16 ? q.top - d.offsetHeight - 10 : Math.min(q.bottom + 10, innerHeight - d.offsetHeight - 8)) + 'px';
  d.onpointerdown = ev => ev.preventDefault();
  d.onclick = async ev => {
    const b = ev.target.closest('button'); if (!b) return; const add = c => { const h = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), slug: R.n.slug, n: R.c.n, s, e, text: R.text.slice(s, e), color: c, note: '', at: Date.now() }; S.notes.push(h); save(); paint(); return h; };
    const k = b.dataset.k; if (b.dataset.c) add(b.dataset.c);
    if (k === 'copy') { try { await navigator.clipboard.writeText(t); toast('Copied'); } catch { return toast('Copying is blocked in this browser.'); } }
    g.removeAllRanges(); d.remove();
    if (k === 'note') editNote(add('violet'));
    if (k === 'card') quoteCard(t, R.n, R.c);
    if (k === 'hear') tts.start(s);
    if (k === 'who') searchPanel(R.n, t, true);
    if (k === 'def') open('https://en.wiktionary.org/wiki/' + encodeURIComponent(t.replace(/[^\p{L}\p{N}' -]/gu, '').toLowerCase()), '_blank', 'noopener');
  };
}

/* ---------- listening ---------- */
const synth = window.speechSynthesis;
const tts = {
  on: false, auto: false, i: 0, run: 0, sleep: 0,
  start(from) {
    if (!synth) return toast('This browser has no reading voice.');
    this.stop(); auto.stop(); this.list = [];
    let p = 0; const seg = window.Intl?.Segmenter ? new Intl.Segmenter('en', { granularity: 'sentence' }) : null;
    for (const nd of R.el.childNodes) { const t = nd.textContent; if (t.trim()) for (const x of seg ? seg.segment(t) : [{ index: 0, segment: t }]) if (/[\p{L}\p{N}]/u.test(x.segment)) this.list.push([p + x.index, p + x.index + x.segment.trimEnd().length]); p += t.length; }
    if (from == null) { const h = here(), r = document.createRange(); r.selectNodeContents(R.blocks[h.b]); const [a, b] = offsets(r); from = a + (b - a) * h.f; }
    this.i = Math.max(0, this.list.findIndex(x => x[1] > from)); this.on = this.auto = true; this.dock(); this.say(); wake();
  },
  say() {
    const x = this.list[this.i], run = ++this.run; if (!x) return this.end(); this.playing = true;
    const u = new SpeechSynthesisUtterance(R.text.slice(...x)); u.rate = S.set.rate; const v = synth.getVoices().find(v => v.voiceURI === S.set.voice); if (v) { u.voice = v; u.lang = v.lang; } else u.lang = 'en-GB';
    u.onend = () => { if (run !== this.run) return; if (this.sleep && this.sleep !== 'end' && Date.now() > this.sleep) { this.sleep = 0; this.i++; this.pause(); return toast('Sleep timer: stopped listening.'); } this.i++; this.say(); };
    u.onerror = e => { if (run === this.run && !/cancel|interrupt/.test(e.error)) { this.pause(); toast(e.error === 'not-allowed' ? 'Press play to start listening.' : 'The reading voice stopped. Try another voice.'); } };
    synth.cancel(); this.u = u; synth.speak(u); touch();
    const r = rangeAt(...x); if (r) { if (window.Highlight) CSS.highlights.set('speak', new Highlight(r)); showRange(r); update(); } this.draw();
  },
  pause() { this.run++; this.playing = false; synth.cancel(); this.draw(); },
  end() { finish(); if (this.sleep === 'end') { this.sleep = 0; this.stop(); return toast('Sleep timer: end of chapter.'); } if (R.n.chapters[R.c.i + 1]) step(1); else this.stop(); },
  stop(soft) { this.run++; if (this.on) synth?.cancel(); this.on = this.playing = false; if (!soft) { this.auto = false; this.sleep = 0; } window.CSS?.highlights?.delete('speak'); $('#tts')?.remove(); },
  dock() { $('.dock')?.remove(); $('#rd').insertAdjacentHTML('beforeend', `<div class="dock" id="tts" role="group" aria-label="Listening">${ib('t-back', 'Back a sentence', 'back')}${ib('t-play', 'Pause', 'pause')}${ib('t-fwd', 'Forward a sentence', 'next')}${ib('t-slow', 'Slower', 'minus')}<output></output>${ib('t-fast', 'Faster', 'plus')}${ib('t-opts', 'Voice and sleep timer', 'clock')}${ib('t-stop', 'Stop listening', 'x')}</div>`); this.draw(); },
  draw() { const d = $('#tts'); if (!d) return; $('output', d).textContent = S.set.rate.toFixed(1) + ' speed'; const b = $('[data-act=t-play]', d); b.innerHTML = icon(this.playing ? 'pause' : 'play'); b.setAttribute('aria-label', b.title = this.playing ? 'Pause' : 'Play'); },
  rate(d) { S.set.rate = clamp(Math.round((S.set.rate + d) * 10) / 10, .5, 3); save(); this.playing ? this.say() : this.draw(); }
};

/* ---------- hands-free ---------- */
const auto = {
  on: false,
  start() {
    if (!R?.el) return; tts.stop(); this.stop(); this.on = this.auto = true; $('.dock')?.remove(); $('#rd').classList.add('quiet');
    $('#rd').insertAdjacentHTML('beforeend', `<div class="dock" id="auto" role="group" aria-label="Auto-scroll">${ib('a-slow', 'Slower', 'minus')}<output></output>${ib('a-fast', 'Faster', 'plus')}${ib('a-stop', 'Stop auto-scroll', 'x')}</div>`);
    this.draw(); let last = performance.now(), acc = 0; const v = $('#view');
    const f = t => { if (!this.on || !R?.el) return; const dt = Math.min(200, t - last) / 1000; last = t; touch();
      if (!document.hidden && !$('.scrim') && getSelection().isCollapsed) { if (S.set.paged) { acc += dt; if (acc > R.words / R.pages / S.set.auto * 60) { acc = 0; turn(1); if (!this.on) return; } } else { acc += R.el.offsetHeight / (R.words / S.set.auto * 60) * dt; if (acc >= 1) { const k = Math.floor(acc); acc -= k; const y = v.scrollTop; v.scrollTop = y + k; if (v.scrollTop === y) { finish(); return R.n.chapters[R.c.i + 1] ? step(1) : this.stop(); } } } }
      requestAnimationFrame(f); };
    requestAnimationFrame(f);
  },
  stop(soft) { this.on = false; if (!soft) this.auto = false; $('#auto')?.remove(); },
  draw() { const o = $('#auto output'); if (o) o.textContent = S.set.auto + ' wpm'; },
  rate(d) { S.set.auto = clamp(S.set.auto + d, 80, 700); save(); this.draw(); }
};
function speedRead() {
  if (!R?.el) return; tts.stop(); auto.stop(); const h = here(), list = [];
  R.blocks.forEach((b, i) => { if (i < h.b) return; const w = b.textContent.match(/\S+/g) || []; w.forEach((x, k) => { if (i > h.b || k / w.length >= h.f - .01) list.push([x, i, k / w.length, k === w.length - 1]); }); });
  let k = 0, on = false, tm; const d = document.createElement('div'); d.className = 'rsvp'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-label', 'Speed reading');
  d.innerHTML = `<div class="word" aria-live="off"><span></span><b></b><span></span></div><div class="ctl"><div class="row" style="justify-content:center;margin-bottom:1.4rem"><button class="btn main" data-k="play">Start</button><button class="btn" data-k="back">Back 10 words</button><button class="btn" data-k="x">Close</button></div><label><output></output><input type="range" min="150" max="900" step="25" value="${S.set.rsvp}" aria-label="Words per minute"></label><p class="hint" style="margin-top:1rem"></p></div>`;
  $('#layers').append(d); const [a, b, c] = $('.word', d).children, out = $('output', d);
  const show = () => { const w = list[k]?.[0] || '', m = clamp(Math.round(w.length * .33), 0, 4); a.textContent = w.slice(0, m); b.textContent = w[m] || ''; c.textContent = w.slice(m + 1); out.textContent = `${S.set.rsvp} words a minute`; $('.hint', d).textContent = `${mins((list.length - k) / S.set.rsvp)} left in chapter`; };
  const next = () => { const w = list[k]; if (!w) { on = false; k = list.length - 1; finish(); return draw(); } show(); touch(); k++; tm = setTimeout(next, 60000 / S.set.rsvp * (w[3] ? 2.2 : /[.!?…]["”’*)]*$/.test(w[0]) ? 1.9 : /[,;:]/.test(w[0]) ? 1.35 : w[0].length > 9 ? 1.25 : 1)); };
  const draw = () => $('[data-k=play]', d).textContent = on ? 'Pause' : 'Start';
  const toggle = () => { on = !on; clearTimeout(tm); if (on) next(); draw(); };
  const close = () => { clearTimeout(tm); removeEventListener('keydown', key, true); d.remove(); const w = list[clamp(k - 1, 0, list.length - 1)]; if (w && k) { goto_(w[1], w[2]); update(); } };
  const key = e => { if (e.key === 'Escape') close(); else if (e.key === ' ' && e.target.tagName !== 'BUTTON') toggle(); else return; e.preventDefault(); e.stopPropagation(); };
  addEventListener('keydown', key, true);
  $('input', d).oninput = e => { S.set.rsvp = +e.target.value; save(); show(); };
  d.onclick = e => { const x = e.target.dataset.k; if (x === 'play') toggle(); if (x === 'back') { k = Math.max(0, k - 10); show(); } if (x === 'x') close(); };
  show(); $('[data-k=play]', d).focus();
}

/* ---------- background sound, made in the browser ---------- */
let ac, snd;
function sound(kind) {
  snd?.stop(); snd = null; S.set.sound = kind; save(); drift(); if (kind === 'off') return;
  try { ac ||= new (window.AudioContext || window.webkitAudioContext)(); } catch { return toast('This browser cannot play background sound.'); }
  ac.resume(); const len = ac.sampleRate * 8, buf = ac.createBuffer(2, len, ac.sampleRate);
  for (let ch = 0; ch < 2; ch++) { const d = buf.getChannelData(ch); let b = 0; for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; if (kind === 'rain') { d[i] = w * .16; if (Math.random() < .0009) for (let k = 0; k < 160 && i + k < len; k++) d[i + k] += (Math.random() - .5) * .5 * Math.exp(-k / 36); } else { b = (b + .02 * w) / 1.02; d[i] = b * 2.6; if (kind === 'fire' && Math.random() < .00012) { const g = .3 + Math.random() * .6; for (let k = 0; k < 420 && i + k < len; k++) d[i + k] += (Math.random() * 2 - 1) * g * Math.exp(-k / 55); } } }
    for (let i = 0; i < 4000; i++) { const f = i / 4000; d[i] = d[i] * f + d[len - 4000 + i] * (1 - f); } }
  const src = ac.createBufferSource(), fl = ac.createBiquadFilter(), g = ac.createGain(); src.buffer = buf; src.loop = true; src.loopEnd = (len - 4000) / ac.sampleRate; fl.type = 'lowpass'; fl.frequency.value = { rain: 5200, wind: 480, fire: 3600 }[kind]; g.gain.value = S.set.vol / 100;
  let lfo; if (kind === 'wind') { lfo = ac.createOscillator(); const lg = ac.createGain(); lfo.frequency.value = .09; lg.gain.value = 300; lfo.connect(lg).connect(fl.frequency); lfo.start(); }
  src.connect(fl).connect(g).connect(ac.destination); src.start(); snd = { g, stop() { src.stop(); lfo?.stop(); } };
}
let lock; async function wake() { if (!S.set.awake || !navigator.wakeLock || lock) return; try { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => lock = null); } catch {} }

/* ---------- time spent reading ---------- */
let lastTouch = 0; const touch = () => { lastTouch = Date.now(); };
const day = (k = dayKey()) => { const d = S.days[k]; return S.days[k] = { m: +d?.m || 0, c: +d?.c || 0, w: +d?.w || 0 }; };
setInterval(() => { if (R?.el && !document.hidden && (tts.playing || Date.now() - lastTouch < 90000)) { const before = day().m; day().m += 5 / 60; R.active += 5; save(); if (before < S.set.goal && day().m >= S.set.goal) toast(`Goal met: ${S.set.goal} minutes today`); } }, 5000);
document.addEventListener('visibilitychange', () => { if (document.hidden) saveNow(); else { touch(); if (R) wake(); } });
function streak() { let k = 0; const d = new Date(); if (!(S.days[dayKey(d)]?.m >= 1)) d.setDate(d.getDate() - 1); while (S.days[dayKey(d)]?.m >= 1) { k++; d.setDate(d.getDate() - 1); } return k; }
function statsPage() {
  document.title = 'Reading stats'; const ds = Object.values(S.days), sum = k => ds.reduce((a, d) => a + (+d[k] || 0), 0); let best = 0, run = 0, prev;
  for (const k of Object.keys(S.days).filter(k => S.days[k].m >= 1).sort()) { const t = Math.round(new Date(k + 'T12:00') / 864e5); run = t === prev + 1 ? run + 1 : 1; prev = t; best = Math.max(best, run); }
  const week = Array.from({ length: 7 }, (_, i) => { const x = new Date(); x.setDate(x.getDate() - 6 + i); return [x.toLocaleDateString(undefined, { weekday: 'short' }), S.days[dayKey(x)]?.m || 0]; }), top = Math.max(S.set.goal, ...week.map(x => x[1]));
  const chs = Object.values(S.read).reduce((a, l) => a + l.length, 0), bks = LIB.reduce((a, n) => { const q = readSet(n); return a + n.books.filter(b => b.chapters.every(c => q.has(c.n))).length; }, 0), whole = LIB.filter(n => readSet(n).size >= n.chapters.length).length;
  const medals = [['First page', 'Finish a chapter', chs, 1, '#7fe0e6'], ['Settling in', 'Finish 10 chapters', chs, 10, '#8fd08a'], ['Lamp oil', 'Finish 100 chapters', chs, 100, '#ffd27a'], ['No sleep', 'Finish 500 chapters', chs, 500, '#ff9a6b'], ['Shelved', 'Finish a whole book', bks, 1, '#ff8fc9'], ['Half a library', 'Finish 10 books', bks, 10, '#e58fff'], ['The end', 'Finish a whole novel', whole, 1, '#b996ff'], ['A good week', 'Read 7 days in a row', best, 7, '#9fb4ff'], ['Habit', 'Read 30 days in a row', best, 30, '#ffb3a1'], ['Margins', 'Make 10 highlights', S.notes.length, 10, '#c8e070']];
  const cells = [], d = new Date(); d.setDate(d.getDate() - 7 * 25 - d.getDay()); for (const end = new Date(); d <= end; d.setDate(d.getDate() + 1)) { const m = S.days[dayKey(d)]?.m || 0; cells.push(`<i title="${d.toLocaleDateString(undefined, { day: 'numeric', month: 'long' })}: ${m >= 1 ? mins(m) : 'no reading'}" ${m >= 1 ? `style="background:color-mix(in srgb,var(--lit) ${Math.round(35 + 65 * Math.min(1, m / S.set.goal))}%,var(--unlit))"` : ''}></i>`); }
  app.innerHTML = `<div class="wrap">${topbar()}<main><h1 class="title">Reading stats</h1>
    <div class="today">${ring((S.days[dayKey()]?.m || 0) / S.set.goal, Math.floor(S.days[dayKey()]?.m || 0) + ' min', `of ${S.set.goal} today`)}<div class="week" role="img" aria-label="Minutes read each day this week">${week.map(([a, m], i) => `<div style="--i:${i}"><span>${m >= 1 ? Math.round(m) : ''}</span><i style="height:${Math.max(3, m / top * 100)}%"></i><small>${a}</small></div>`).join('')}</div></div>
    <dl class="nums">${[[streak(), 'days in a row'], [best, 'longest streak'], [mins(sum('m')).replace('less than a minute', '0 min'), 'spent reading'], [sum('c').toLocaleString(), 'chapters finished'], [sum('w').toLocaleString(), 'words finished'], [S.set.wpm, 'words a minute']].map(([a, b]) => `<div><dt>${b}</dt><dd>${a}</dd></div>`).join('')}</dl>
    <h2 class="sec">Last six months</h2><div class="scrollx"><div class="cal" role="img" aria-label="Minutes read on each day of the last six months">${cells.join('')}</div></div><p class="hint" style="margin-top:.7rem">The brighter the square, the closer you got to your goal that day.</p>
    <h2 class="sec">Medals</h2><ul class="medals">${medals.map(([a, b, v, g, k], i) => `<li class="${v >= g ? 'won' : ''}" style="--k:${k};--i:${i}"><svg viewBox="0 0 100 100" aria-hidden="true"><path d="M50 4l11 12 16-3 4 16 15 7-6 14 6 14-15 7-4 16-16-3-11 12-11-12-16 3-4-16-15-7 6-14-6-14 15-7 4-16 16 3z"/><circle cx="50" cy="50" r="27"/><path class="st" d="M50 31l5.6 12.6 13.7 1.3-10.3 9.2 3 13.5L50 60.700l-12 6.900 3-13.500-10.300-9.200 13.700-1.300z"/></svg><b>${a}</b><small>${v >= g ? b.replace(/^Finish/, 'Finished').replace(/^Make/, 'Made') : `${b}: ${Math.min(v, g)} of ${g}`}</small></li>`).join('')}</ul>
    <h2 class="sec">Daily goal</h2><div style="max-width:26rem">${range('goal', 'Minutes a day', 5, 180, 5, v => v + ' min')}</div>
    <h2 class="sec">By novel</h2>${LIB.map(n => `<a class="item" href="#/n/${n.slug}"><span class="q">${esc(n.title)}</span><small style="margin:.3rem 0">${progressLine(n)}</small><progress max="${n.chapters.length}" value="${readSet(n).size}" style="width:100%" aria-label="Progress"></progress></a>`).join('')}</main></div>`;
  bindSet($('main'));
}

/* ---------- notebook ---------- */
function notebookPage(f = {}) {
  document.title = 'Notebook'; const items = S.notes.filter(h => (!f.slug || h.slug === f.slug) && (!f.color || h.color === f.color)).sort((a, b) => a.slug.localeCompare(b.slug) || a.n - b.n || a.s - b.s), marks = S.marks.filter(m => !f.slug || m.slug === f.slug);
  const ttl = h => `${esc(novel(h.slug)?.title || h.slug)}, chapter ${h.n}`;
  app.innerHTML = `<div class="wrap" style="max-width:50rem">${topbar()}<main><h1 class="title">Notebook</h1>
    <div class="row"><select class="field" style="width:auto" aria-label="Novel"><option value="">All novels</option>${LIB.map(n => `<option value="${n.slug}" ${f.slug === n.slug ? 'selected' : ''}>${esc(n.title)}</option>`).join('')}</select>
    <div class="row" role="group" aria-label="Colour">${COLORS.map(c => `<button class="ib" data-col="${c}" aria-pressed="${f.color === c}" aria-label="Only ${c}" title="Only ${c}" ${f.color === c ? 'style="background:var(--lift)"' : ''}><i class="dot c-${c}"></i></button>`).join('')}</div>
    ${items.length ? '<button class="btn" data-x="export">Export as text</button>' : ''}</div>
    ${items.length ? items.map(h => `<div class="note"><i class="c-${h.color}"></i><div><a href="#" data-go="${esc(h.id)}">${esc(h.text)}</a>${h.note ? `<p>${esc(h.note)}</p>` : ''}<small>${ttl(h)}</small></div><button class="ib" data-edit="${esc(h.id)}" aria-label="Edit note">${icon('more')}</button></div>`).join('') : '<p class="empty">Select any words while you read to highlight them or add a note. They collect here.</p>'}
    <h2 class="sec">Bookmarks</h2>${marks.length ? marks.map(m => `<div class="note"><i class="c-violet"></i><div><a href="#" data-mark="${S.marks.indexOf(m)}">${esc(m.t || 'Start of chapter')}</a><small>${ttl(m)}</small></div><button class="ib" data-unmark="${S.marks.indexOf(m)}" aria-label="Remove bookmark">${icon('del')}</button></div>`).join('') : '<p class="hint">Tap the ribbon at the top of a chapter to keep your place there.</p>'}</main></div>`;
  $('select').onchange = e => notebookPage({ ...f, slug: e.target.value });
  $('main').onclick = e => {
    const b = e.target.closest('[data-col],[data-x],[data-go],[data-edit],[data-mark],[data-unmark]'); if (!b) return; const d = b.dataset; e.preventDefault();
    const openAt = (h, at) => { const n = novel(h.slug), c = n?.byN.get(h.n); c ? go(n, c, at) : toast('That chapter is no longer in the library.'); };
    if (d.col) notebookPage({ ...f, color: f.color === d.col ? '' : d.col });
    if (d.go) { const h = S.notes.find(x => x.id === d.go); openAt(h, { s: h.s, e: h.e }); }
    if (d.edit) editNote(S.notes.find(x => x.id === d.edit), () => notebookPage(f));
    if (d.mark) { const m = S.marks[d.mark]; openAt(m, { b: m.b, f: m.f }); }
    if (d.unmark) { S.marks.splice(d.unmark, 1); save(); notebookPage(f); }
    if (d.x) download('notebook.md', items.map(h => `> ${h.text.replace(/\n+/g, '\n> ')}\n\n${h.note ? h.note + '\n\n' : ''}${novel(h.slug)?.title || h.slug}, chapter ${h.n}\n`).join('\n---\n\n'), 'text/markdown');
  };
}
function download(name, data, type) { const a = document.createElement('a'); a.href = URL.createObjectURL(data instanceof Blob ? data : new Blob([data], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }

/* ---------- panels ---------- */
function panel(title, html, after) {
  $('.scrim')?.close?.(); const from = document.activeElement, d = document.createElement('div'); d.className = 'scrim';
  d.innerHTML = `<section class="panel" role="dialog" aria-modal="true" aria-label="${esc(title)}"><header><h2>${esc(title)}</h2>${ib('close', 'Close', 'x')}</header><div class="body">${html}</div></section>`;
  const key = e => { if (e.key === 'Escape') { e.stopPropagation(); d.close(); } if (e.key === 'Tab') { const f = $$('button,a[href],input,select,textarea', d).filter(x => !x.disabled && x.offsetParent); if (e.shiftKey && document.activeElement === f[0]) { f.at(-1).focus(); e.preventDefault(); } else if (!e.shiftKey && document.activeElement === f.at(-1)) { f[0].focus(); e.preventDefault(); } } };
  d.close = () => { d.dead = true; d.remove(); after?.(); if (from?.isConnected) from.focus?.({ preventScroll: true }); };
  d.addEventListener('keydown', key); d.addEventListener('click', e => { if (e.target === d || e.target.closest('[data-act=close]')) { e.stopPropagation(); d.close(); } });
  $('#layers').append(d); ($('[autofocus]', d) || $('.ib', d)).focus({ preventScroll: true }); return d;
}
const FMT = {};
const range = (k, name, a, b, st, fmt = v => v) => { FMT[k] = fmt; return `<div class="set"><label for="s-${k}"><span>${name}</span><output>${fmt(S.set[k])}</output></label><input type="range" id="s-${k}" data-set="${k}" min="${a}" max="${b}" step="${st}" value="${S.set[k]}"></div>`; };
const check = (k, name, hint = '') => `<div class="set sw"><label><span>${name}${hint ? `<small>${hint}</small>` : ''}</span><input type="checkbox" data-set="${k}" ${S.set[k] ? 'checked' : ''}></label></div>`;
const seg = (k, name, o, cls = '') => `<div class="set"><div class="lab">${name}</div><div class="seg ${cls}" role="group" aria-label="${name}">${Object.entries(o).map(([v, l]) => `<button data-set="${k}" data-v="${v}" aria-pressed="${String(S.set[k]) === v}" ${cls === 'themes' ? `data-theme="${v}"` : ''} ${k === 'font' ? `style='font-family:${FACES[v][1]}'` : ''}>${l}</button>`).join('')}</div></div>`;
function bindSet(root) {
  const put = (k, v) => { const p = R?.el && here(); S.set[k] = v; save(); if (k === 'theme') vt(applySettings, 'theme'); else applySettings();
    if (k === 'sound') sound(v); if (k === 'vol' && snd) snd.g.gain.value = v / 100;
    if (!R?.el) return; if (k === 'art') { $('#rd').classList.toggle('noart', !v); layout(); goto_(p.b, p.f); update(); return; } if (k === 'bionic') return go(R.n, R.c, p);
    if (['font', 'size', 'lead', 'width', 'weight', 'para', 'justify', 'paged'].includes(k)) { if (k === 'paged') { auto.stop(); $('#view').scrollTop = 0; } layout(); goto_(p.b, p.f); document.fonts?.load?.(`16px ${FACES[S.set.font]?.[1] || 'serif'}`).then(() => { if (R?.el) { layout(); goto_(p.b, p.f); update(); } }); } };
  root.addEventListener('input', e => { const k = e.target.dataset.set; if (!k) return; if (e.target.type === 'range') { put(k, +e.target.value); e.target.closest('.set').querySelector('output').textContent = FMT[k](S.set[k]); } else if (e.target.type === 'checkbox') put(k, e.target.checked); else put(k, e.target.value); });
  root.addEventListener('click', e => { const b = e.target.closest('button[data-set]'); if (!b) return; const v = b.dataset.v; put(b.dataset.set, v === 'true' ? true : v === 'false' ? false : v); $$('button', b.parentElement).forEach(x => x.setAttribute('aria-pressed', x === b)); });
}
const themeSeg = () => seg('theme', 'Colour', THEMES, 'themes');
const lookSet = () => seg('fx', 'Pictures', { full: 'Moving', still: 'Still' }) + check('amb', 'Drifting background while reading') + check('art', 'Chapter art and large first letters') + seg('flip', 'Turning pages looks like', { flip: 'Paper', slide: 'A slide', none: 'Instant' });
function typePanel() {
  const d = panel('Text and display', themeSeg() + seg('paged', 'Move through a chapter by', { false: 'Scrolling', true: 'Turning pages' }) + range('size', 'Text size', 14, 34, 1, v => v + ' px') + seg('font', 'Font', Object.fromEntries(Object.entries(FACES).map(([k, v]) => [k, v[0]]))) +
    range('lead', 'Line spacing', 1.2, 2.2, .05, v => (+v).toFixed(2)) + range('width', 'Column width', 24, 54, 2, v => v + ' rem') + range('weight', 'Text weight', 300, 700, 50) + seg('para', 'Paragraphs', { gap: 'Spaced', indent: 'Indented' }) +
    check('justify', 'Justify both edges') + check('bionic', 'Bold word starts', 'Bolds the first letters of each word to guide your eye') + range('dim', 'Dim the screen', 0, 75, 5, v => v + '%') + range('warm', 'Warm light', 0, 60, 5, v => v + '%') + lookSet());
  bindSet(d);
}
function voiceHtml() { const vs = synth?.getVoices().filter(v => /^en/i.test(v.lang)) || []; return `<div class="set"><label for="vo">Voice</label><select class="field" id="vo" data-set="voice"><option value="">Choose for me</option>${vs.map(v => `<option value="${esc(v.voiceURI)}" ${v.voiceURI === S.set.voice ? 'selected' : ''}>${esc(v.name)} (${esc(v.lang)})</option>`).join('')}</select><small style="margin-top:.4rem">Voices come from your device, so phones and Edge usually have the most natural ones.</small></div>`; }
function listenPanel() {
  const d = panel('Listening', voiceHtml() + `<div class="set"><div class="lab">Sleep timer</div><div class="seg">${[['0', 'Off'], ['10', '10 min'], ['20', '20 min'], ['30', '30 min'], ['60', '1 hour'], ['end', 'End of chapter']].map(([v, l]) => `<button data-sl="${v}" aria-pressed="${v === 'end' ? tts.sleep === 'end' : v === '0' && !tts.sleep}">${l}</button>`).join('')}</div></div>`);
  bindSet(d); $('#vo', d).addEventListener('change', () => tts.playing && tts.say());
  d.addEventListener('click', e => { const v = e.target.dataset.sl; if (!v) return; tts.sleep = v === 'end' ? 'end' : +v ? Date.now() + v * 60000 : 0; d.close(); toast(v === '0' ? 'Sleep timer off' : v === 'end' ? 'Listening stops at the end of this chapter.' : `Listening stops in ${v} minutes.`); });
}
function toolsPanel() {
  const d = panel('More tools', `${[['auto', 'Auto-scroll', 'Moves the text at your reading speed'], ['rsvp', 'Speed reading', 'One word at a time, from this point'], ['search', 'Search this novel', 'Only looks as far as you have read'], ['notes', 'Notebook', 'Your highlights, notes and bookmarks'], ['keys', 'Keyboard shortcuts', '']].map(([k, a, b]) => `<button class="item" data-k="${k}">${a}<small>${b}</small></button>`).join('')}` +
    seg('sound', 'Background sound', { off: 'Off', rain: 'Rain', wind: 'Wind', fire: 'Fire' }) + range('vol', 'Sound volume', 0, 100, 5, v => v + '%') + check('awake', 'Keep the screen on'));
  bindSet(d);
  d.addEventListener('click', e => { const k = e.target.closest('[data-k]')?.dataset.k; if (!k) return; d.close(); ({ auto: () => auto.start(), rsvp: speedRead, search: () => searchPanel(R.n), notes: () => location.hash = '#/notebook', keys: keysPanel })[k](); });
}
const keysPanel = () => panel('Keyboard shortcuts', [['Right arrow or Space', 'Forward a page'], ['Left arrow', 'Back a page'], ['N and P', 'Next and previous chapter'], ['B', 'Bookmark'], ['L', 'Listen or pause'], ['A', 'Auto-scroll'], ['C', 'Contents'], ['/', 'Search'], ['+ and -', 'Text size'], ['T', 'Next colour'], ['F', 'Full screen'], ['Escape', 'Show or hide the controls']].map(([a, b]) => `<div class="set"><div class="lab" style="margin:0"><span>${b}</span><b>${a}</b></div></div>`).join(''));
function contentsPanel() {
  const { n, c } = R, r = readSet(n), far = Math.max(reached(n), c.i);
  const d = panel('Contents', n.books.map(b => `<details ${b === c.book ? 'open' : ''}><summary class="item">${b.label ? esc(b.label) + ': ' : ''}${esc(b.title)}<small>${b.chapters.filter(x => r.has(x.n)).length} of ${b.chapters.length} read</small></summary><ol class="chs"></ol></details>`).join(''));
  $$('details', d).forEach((x, i) => { const fill = () => { const o = $('ol', x); if (x.open && !o.children.length) o.innerHTML = n.books[i].chapters.map(k => chapterRow(n, k, r, far, c)).join(''); }; fill(); x.ontoggle = fill; });
  $('.here', d)?.scrollIntoView({ block: 'center' });
  d.addEventListener('click', e => { if (e.target.closest('a')) d.close(); });
}
function searchPanel(n, q = '', who) {
  const far = n ? Math.max(reached(n), R?.c.i ?? -1) : 0;
  const d = panel(who ? `Earlier mentions of “${q}”` : n ? `Search ${n.title}` : 'Search', `<form><input class="field" type="search" autofocus placeholder="${n ? 'A name, or any words' : 'Find a chapter by its title'}" aria-label="Search" value="${esc(q)}"></form>
    ${n ? `<label class="set" style="display:flex;justify-content:space-between;align-items:center;gap:1rem;cursor:pointer"><span>Include chapters I have not reached<small>Could contain spoilers</small></span><input type="checkbox" ${far < 0 ? 'checked' : ''}></label>` : ''}<p class="hint" role="status" style="margin:.9rem 0 .2rem">${n ? '' : 'Open a novel to search inside its chapters.'}</p><div class="res"></div>`);
  const inp = $('input[type=search]', d), box = $('input[type=checkbox]', d), hint = $('.hint', d), res = $('.res', d); let run = 0;
  const titles = () => { const w = inp.value.trim().toLowerCase(), out = []; if (w) for (const m of LIB) { const f = reached(m); for (const c of m.chapters) if ((c.title + ' ' + (c.by || '')).toLowerCase().includes(w) && !(S.set.hide && c.i > f)) out.push([m, c]); } hint.textContent = w ? out.length ? plural(out.length, 'chapter') : 'No chapter titles match.' : 'Open a novel to search inside its chapters.'; res.innerHTML = out.slice(0, 100).map(([m, c]) => `<a class="item" href="${url(m, c)}"><span class="q">${esc(c.title)}</span><small>${esc(m.title)}, chapter ${c.n}</small></a>`).join(''); };
  const inside = async () => {
    const w = inp.value.trim(), me = ++run; res.innerHTML = ''; if (w.length < 2) { hint.textContent = ''; return; }
    const upto = who && !box.checked ? (R?.c.i ?? far) : box.checked ? n.chapters.length - 1 : far, list = n.chapters.slice(0, upto + 1), low = w.toLowerCase().replace(/'/g, '’'), hits = []; let done = 0, tot = 0, bad = 0;
    const word = /^[\p{L}\p{N}]/u, draw = () => { hint.textContent = (done < list.length ? `Looking through chapter ${done} of ${list.length}. ` : '') + (tot ? `Found ${plural(tot, 'time')} in ${plural(hits.filter(Boolean).length, 'chapter')}.` : done < list.length ? '' : box.checked ? 'Nothing found.' : 'Nothing found in the chapters you have reached.') + (bad ? ` ${plural(bad, 'chapter')} did not load.` : ''); };
    await pool(list, async (c, k) => {
      if (me !== run || d.dead) return false; let t; try { t = plain(await chapterText(c)); } catch { bad++; done++; return; } const l = t.toLowerCase().replace(/'/g, '’'); let i = -1, cnt = 0, first = -1;
      while ((i = l.indexOf(low, i + 1)) >= 0) if (!word.test(l[i - 1] || ' ')) { cnt++; if (first < 0) first = i; }
      if (cnt) { hits[k] = [c, cnt, t.slice(Math.max(0, first - 70), first), t.substr(first, w.length), t.substr(first + w.length, 110)]; tot += cnt; }
      if (++done % 12 === 0) { draw(); }
    });
    if (me !== run || d.dead) return; draw(); const all = hits.filter(Boolean); if (!who) all.reverse();
    res.innerHTML = (all.length > 200 ? `<p class="hint">Showing the ${who ? 'first' : 'latest'} 200 chapters.</p>` : '') + all.slice(0, 200).map(([c, k, a, m, b]) => `<button class="item" data-n="${c.n}"><span class="q">${a ? '…' : ''}${esc(a)}<mark>${esc(m)}</mark>${esc(b)}…</span><small>Chapter ${c.n}, ${esc(c.title)}. ${plural(k, 'mention')}</small></button>`).join('');
  };
  let t; const go2 = () => { clearTimeout(t); t = setTimeout(n ? inside : titles, n ? 350 : 80); };
  $('form', d).onsubmit = e => e.preventDefault(); inp.oninput = go2; if (box) box.onchange = go2; if (q) go2();
  res.onclick = e => { const b = e.target.closest('[data-n]'); if (e.target.closest('a')) return d.close(); if (b) { const w = inp.value.trim(); d.close(); go(n, n.byN.get(+b.dataset.n), { q: w }); } };
}
function editNote(h, after) {
  const d = panel('Highlight', `<p style="font:400 1.05rem/1.6 Literata,serif;margin-bottom:1rem">${esc(h.text)}</p><div class="row" style="margin-bottom:1rem">${COLORS.map(c => `<button class="ib" data-c="${c}" aria-label="${c}" aria-pressed="${h.color === c}" ${h.color === c ? 'style="background:var(--lift)"' : ''}><i class="dot c-${c}"></i></button>`).join('')}</div><textarea class="field" placeholder="Add a note" aria-label="Note">${esc(h.note)}</textarea><div class="row" style="margin-top:1rem"><button class="btn main" data-k="ok">Save</button><button class="btn" data-k="card">Quote card</button><button class="btn" data-k="del">Delete</button></div>`, () => { paint(); after?.(); });
  d.addEventListener('click', e => { const b = e.target.closest('[data-c],[data-k]'); if (!b) return; if (b.dataset.c) { h.color = b.dataset.c; $$('[data-c]', d).forEach(x => { x.style.background = x === b ? 'var(--lift)' : ''; x.setAttribute('aria-pressed', x === b); }); save(); return; }
    if (b.dataset.k === 'ok') { h.note = $('textarea', d).value.trim(); toast('Saved'); } if (b.dataset.k === 'del') { S.notes = S.notes.filter(x => x !== h); toast('Deleted'); } save(); d.close(); if (b.dataset.k === 'card') { const n = novel(h.slug); n && quoteCard(h.text, n, n.byN.get(h.n) || { n: h.n }); } });
}
async function quoteCard(t, n, c) {
  const W = 1080, cv = document.createElement('canvas'), x = cv.getContext('2d'); cv.width = cv.height = W; await document.fonts.load('500 40px Literata');
  const g = x.createLinearGradient(0, 0, W, W); g.addColorStop(0, '#2c1650'); g.addColorStop(1, '#170b29'); x.fillStyle = g; x.fillRect(0, 0, W, W); x.fillStyle = '#8f63e8'; x.fillRect(90, 90, 14, W - 180);
  let size = 70, lines; for (; size > 22; size -= 2) { x.font = `500 ${size}px Literata`; lines = []; for (const para of t.trim().split(/\n+/)) { let l = ''; for (const w of para.split(/\s+/)) { if (l && x.measureText(l + ' ' + w).width > 780) { lines.push(l); l = w; } else l = l ? l + ' ' + w : w; } lines.push(l); } if (lines.length * size * 1.4 < 700) break; }
  lines = lines.slice(0, Math.floor(700 / (size * 1.4))); x.fillStyle = '#f1e9fb'; x.textBaseline = 'top'; lines.forEach((l, i) => x.fillText(l, 160, 110 + i * size * 1.4));
  x.fillStyle = '#c3a6ff'; x.font = '600 36px Schibsted'; x.fillText(n.title, 160, W - 180); x.fillStyle = '#a996c6'; x.font = '400 30px Schibsted'; x.fillText(`Chapter ${c.n}`, 160, W - 130);
  const blob = await new Promise(r => cv.toBlob(r, 'image/png')), src = URL.createObjectURL(blob), file = new File([blob], 'quote.png', { type: 'image/png' });
  const d = panel('Quote card', `<img src="${src}" alt="The quote as a picture" style="width:100%;border-radius:.6rem"><div class="row" style="margin-top:1rem"><button class="btn main" data-k="dl">Save picture</button>${navigator.canShare?.({ files: [file] }) ? '<button class="btn" data-k="sh">Share</button>' : ''}</div>`, () => URL.revokeObjectURL(src));
  d.addEventListener('click', e => { const k = e.target.dataset.k; if (k === 'dl') download('quote.png', blob); if (k === 'sh') navigator.share({ files: [file] }).catch(() => {}); });
}
function settingsPanel() {
  const d = panel('Settings', themeSeg() + (R ? '' : lookSet()) + range('goal', 'Daily goal', 5, 180, 5, v => v + ' min') + check('hide', 'Hide chapter titles I have not reached', 'Shows only the number, so titles spoil nothing') + (synth ? voiceHtml() : '') + `
    ${installEvt ? '<div class="set"><button class="btn" data-k="inst">Install as an app</button></div>' : ''}
    <div class="set"><div class="lab">Your data</div><p class="hint" style="margin-bottom:.8rem">Your place, notes and stats live only in this browser. To move them to another device, save a backup here and open it there.</p><div class="row"><button class="btn" data-k="out">Save backup</button><button class="btn" data-k="in">Open backup</button><button class="btn" data-k="wipe">Erase everything</button></div><input type="file" accept=".json,application/json" hidden></div>`, () => { if (!R) route(); });
  bindSet(d); const f = $('input[type=file]', d); let sure;
  f.onchange = async () => { try { const o = JSON.parse(await f.files[0].text()); if (!isObj(o) || o.v !== 1) throw 0; S = shape(o); saveNow(); applySettings(); toast('Backup opened'); d.close(); } catch { toast('That file is not a backup from this reader.'); f.value = ''; } };
  d.addEventListener('click', async e => { const b = e.target.closest('[data-k]'), k = b?.dataset.k; if (k === 'out') download(`novels-backup-${dayKey()}.json`, JSON.stringify(S, null, 1), 'application/json'); if (k === 'in') f.click(); if (k === 'inst') { installEvt.prompt(); installEvt = null; d.close(); }
    if (k === 'wipe') { if (!sure) { sure = 1; b.textContent = 'Tap again to erase'; return; } S = blank(); saveNow(); applySettings(); d.close(); toast('Everything erased'); } });
}
let installEvt; addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; });

/* ---------- buttons and keys ---------- */
function toggleMark() {
  const { n, c } = R, i = S.marks.findIndex(m => m.slug === n.slug && m.n === c.n), b = $('[data-act=mark]');
  if (i >= 0) { S.marks.splice(i, 1); toast('Bookmark removed'); } else { const h = here(); S.marks.push({ slug: n.slug, n: c.n, b: h.b, f: h.f, t: (h.b ? R.blocks[h.b].textContent : c.title).trim().slice(0, 140), at: Date.now() }); toast('Bookmarked'); }
  b.classList.toggle('on', i < 0); save();
}
const listen = () => tts.on ? (tts.playing ? tts.pause() : tts.say()) : tts.start();
const ACT = {
  settings: settingsPanel, 'find-all': () => searchPanel(null), 'find-novel': () => searchPanel(R?.n || cur.n), offline: b => saveOffline(cur.n, b), contents: () => contentsPanel(), type: typePanel, tools: toolsPanel, mark: toggleMark, listen,
  prev: () => step(-1), next: () => step(1), retry: () => route(), 't-back': () => { tts.i = Math.max(0, tts.i - 1); tts.say(); }, 't-fwd': () => { tts.i++; tts.say(); }, 't-play': listen, 't-slow': () => tts.rate(-.1), 't-fast': () => tts.rate(.1), 't-opts': listenPanel, 't-stop': () => tts.stop(),
  'a-slow': () => auto.rate(-10), 'a-fast': () => auto.rate(10), 'a-stop': () => auto.stop()
};
const NEED = new Set(['contents', 'type', 'tools', 'mark', 'listen']);
document.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (!b || b.disabled) return; const f = ACT[b.dataset.act]; if (f && (!NEED.has(b.dataset.act) || R?.el)) f(b); });
document.addEventListener('keydown', e => {
  if (!R?.el || e.ctrlKey || e.metaKey || e.altKey || $('.scrim,.rsvp,.bookend') || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
  if ((e.key === ' ' || e.key === 'Enter') && /BUTTON|A/.test(e.target.tagName)) return;
  const size = d => { S.set.size = clamp(S.set.size + d, 14, 34); const p = here(); applySettings(); layout(); goto_(p.b, p.f); update(); };
  const K = { ArrowRight: () => turn(1), PageDown: () => turn(1), ' ': () => turn(e.shiftKey ? -1 : 1), ArrowLeft: () => turn(-1), PageUp: () => turn(-1), n: () => step(1), p: () => step(-1), b: toggleMark, l: listen, a: () => auto.on ? auto.stop() : auto.start(), c: contentsPanel, '/': () => searchPanel(R.n), '+': () => size(1), '=': () => size(1), '-': () => size(-1), '?': keysPanel,
    t: () => { const k = Object.keys(THEMES); S.set.theme = k[(k.indexOf(S.set.theme) + 1) % k.length]; vt(applySettings, 'theme'); save(); toast(THEMES[S.set.theme]); }, f: () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.().catch(() => {}), Escape: () => $('#rd').classList.toggle('quiet') };
  const f = K[e.key.length === 1 ? e.key.toLowerCase() : e.key]; if (f) { e.preventDefault(); f(); }
});

/* ---------- routes ---------- */
let was; // the novel page last shown: picking another spine keeps your scroll
async function route() {
  unpeek(true); peekHold = true;
  $('.scrim')?.remove(); const [, a, slug, k, v] = location.hash.split('/'), n = a === 'n' && novel(slug), at = jump; jump = null; cur = { n };
  if (n && k === 'c' && n.byN.has(+v)) { await openChapter(n, n.byN.get(+v), at); if (at?.q && R?.el) { const i = R.text.toLowerCase().replace(/'/g, '’').indexOf(at.q.toLowerCase().replace(/'/g, '’'), (R.blocks[0]?.textContent || '').length); if (i >= 0) goOffset(i, i + at.q.length); } return; }
  closeReader(); await vt(() => { if (n) novelPage(n, k === 'b' ? v - 1 : null); else if (a === 'notebook') notebookPage(); else if (a === 'stats') statsPage(); else libraryPage(); if (!(k === 'b' && was === slug)) scrollTo(0, 0); was = slug; Scenes.scan(); drift(); });
}
applySettings(); synth?.getVoices();
(async () => {
  try { await loadLibrary(); } catch { app.innerHTML = `<div class="empty"><p>${location.protocol === 'file:' ? 'The reader has to be opened from a website, not straight from a file.' : 'The library did not load. Check your connection.'}</p><p style="margin-top:1rem"><button class="btn" onclick="location.reload()">Try again</button></p></div>`; return; }
  addEventListener('hashchange', route); route();
  if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
})();
})();
