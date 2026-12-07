/* Deck Section: scanner trial. Cards live on this device (IndexedDB). */
'use strict';
const $ = id => document.getElementById(id);
const API = 'https://api.scryfall.com';
const TEST = new URLSearchParams(location.search).has('test');

/* ---------- storage ---------- */
let dbp;
function db() {
  if (!dbp) dbp = new Promise((res, rej) => {
    const r = indexedDB.open('decksection', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('cards', { keyPath: 'id' });
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
  return dbp;
}
function tx(mode, fn) {
  return db().then(d => new Promise((res, rej) => {
    const t = d.transaction('cards', mode);
    const out = fn(t.objectStore('cards'));
    t.oncomplete = () => res(out && out.result);
    t.onerror = t.onabort = () => rej(t.error);
  }));
}
const allCards = () => tx('readonly', s => s.getAll());
const putCard = c => tx('readwrite', s => s.put(c));
const delCard = id => tx('readwrite', s => s.delete(id));

let cards = new Map(); // id -> card
async function load() {
  (await allCards()).forEach(c => cards.set(c.id, c));
}
/* Change how many of a card there are. Saved before anything else happens. */
async function bump(card, by) {
  const cur = cards.get(card.id) || { ...card, qty: 0, added: Date.now() };
  cur.qty += by;
  if (cur.qty <= 0) { cards.delete(cur.id); await delCard(cur.id); return 0; }
  cur.touched = Date.now();
  cards.set(cur.id, cur);
  await putCard(cur);
  return cur.qty;
}

/* ---------- card lookups ---------- */
function slim(c) {
  const face = c.image_uris ? c : (c.card_faces && c.card_faces[0]) || {};
  const img = face.image_uris || {};
  return {
    id: c.id, name: c.name, set: c.set, setName: c.set_name, num: c.collector_number,
    released: c.released_at, type: c.type_line || '', colors: c.color_identity || [],
    cost: c.cmc, rarity: c.rarity, keywords: c.keywords || [], legal: c.legalities || {},
    usd: c.prices && c.prices.usd, img: img.small || '', imgBig: img.normal || '',
  };
}
let lastCall = 0;
async function api(path) {
  const wait = lastCall + 110 - Date.now();   // stay polite to the card database
  if (wait > 0) await new Promise(r => setTimeout(r, wait));
  lastCall = Date.now();
  const r = await fetch(API + path, { headers: { Accept: 'application/json' } });
  if (r.status === 404) return null;
  if (!r.ok) throw new Error('lookup ' + r.status);
  return r.json();
}
const nameCache = new Map();
async function byName(text) {
  const k = norm(text);
  if (nameCache.has(k)) return nameCache.get(k);
  const c = await api('/cards/named?fuzzy=' + encodeURIComponent(text));
  const out = c && c.object === 'card' ? slim(c) : null;
  nameCache.set(k, out);
  return out;
}
const printCache = new Map();
async function byPrinting(set, num) {
  const k = set + '/' + num;
  if (!printCache.has(k)) printCache.set(k, await fetchPrinting(set, num));
  return printCache.get(k);
}
async function fetchPrinting(set, num) {
  const c = await api('/cards/' + encodeURIComponent(set.toLowerCase()) + '/' + encodeURIComponent(num));
  return c && c.object === 'card' ? slim(c) : null;
}
async function guesses(text) {
  const words = text.split(' ').filter(w => w.length > 2);
  const tries = [text, words.slice(0, 2).join(' '), words[0]].filter(Boolean);
  for (const t of tries) {
    const r = await api('/cards/autocomplete?q=' + encodeURIComponent(t));
    if (r && r.data && r.data.length) {
      const out = [];
      for (const n of r.data.slice(0, 3)) { const c = await byName(n); if (c) out.push(c); }
      if (out.length) return out;
    }
  }
  return [];
}

/* ---------- text helpers ---------- */
const norm = s => s.toLowerCase().replace(/[^a-z0-9 ]/g, '').replace(/\s+/g, ' ').trim();
function lev(a, b) {
  const m = a.length, n = b.length; if (!m || !n) return m + n;
  let prev = Array.from({ length: n + 1 }, (_, i) => i);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[n];
}
const alike = (a, b) => !!a && !!b && 1 - lev(a, b) / Math.max(a.length, b.length) >= 0.75;
function cleanTitle(t) {
  return t.replace(/[^A-Za-z',\- ]/g, ' ').split(/\s+/).filter(w => w.length > 1 || /^[aAI]$/.test(w)).join(' ').trim();
}
/* The small print at the bottom: "117/281 U" above "KTR • EN". */
function readCorner(t) {
  const up = t.toUpperCase();
  const set = up.match(/\b([A-Z][A-Z0-9]{2,4})\s*[^A-Z0-9\n]{0,3}\s*EN\b/);
  const num = up.match(/\b0*(\d{1,4})(?:\s*\/\s*\d{1,4})?\b/);
  return set && num ? { set: set[1], num: num[1] } : null;
}

/* ---------- reading the camera ---------- */
let worker, stream, running = false, feedImg = null;
async function reader() {
  if (!worker) {
    worker = await Tesseract.createWorker('eng', 1, {
      workerPath: 'vendor/tesseract/worker.min.js', corePath: 'vendor/tesseract',
      langPath: 'vendor/tesseract', gzip: true, workerBlobURL: false,
    });
  }
  return worker;
}
/* Where the guide frame sits inside the video's own pixels. */
function guideBox() {
  const g = $('guide').getBoundingClientRect();
  if (feedImg) { // test mode: the picture is the card
    return { src: feedImg, x: 0, y: 0, w: feedImg.naturalWidth, h: feedImg.naturalHeight };
  }
  const v = $('video'), r = v.getBoundingClientRect();
  const scale = Math.max(r.width / v.videoWidth, r.height / v.videoHeight);
  const ox = (v.videoWidth * scale - r.width) / 2, oy = (v.videoHeight * scale - r.height) / 2;
  return { src: v, x: (g.left - r.left + ox) / scale, y: (g.top - r.top + oy) / scale, w: g.width / scale, h: g.height / scale };
}
function strip(box, fx, fy, fw, fh, outH) {
  const sw = box.w * fw, sh = box.h * fh, k = outH / sh;
  const c = document.createElement('canvas');
  c.width = Math.round(sw * k); c.height = outH;
  const x = c.getContext('2d');
  x.filter = 'grayscale(1) contrast(1.4)';
  x.drawImage(box.src, box.x + box.w * fx, box.y + box.h * fy, sw, sh, 0, 0, c.width, c.height);
  return c;
}
function snapshot(box) {
  const c = document.createElement('canvas');
  c.width = 240; c.height = Math.round(240 * box.h / box.w);
  c.getContext('2d').drawImage(box.src, box.x, box.y, box.w, box.h, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.6);
}

const session = { list: [], checks: [], total: 0 };
let present = null, lastKey = '', stable = 0, gone = 0, lastAdd = null;

async function tick() {
  const w = await reader();
  const box = guideBox();
  if (!box.w || (!feedImg && !$('video').videoWidth)) return;
  await w.setParameters({ tessedit_pageseg_mode: '7' });
  const { data } = await w.recognize(strip(box, 0.05, 0.035, 0.76, 0.075, 64));
  const text = data.confidence >= 40 ? cleanTitle(data.text) : '';
  const key = norm(text);
  if (key.length < 3) {
    if (++gone >= 2) { present = null; lastKey = ''; stable = 0; flash(''); }
    return;
  }
  gone = 0;
  if (present && (alike(key, present.read) || alike(key, present.name))) return; // same card still in view
  stable = alike(key, lastKey) ? stable + 1 : 1;
  lastKey = key;
  if (stable < 2) return;

  let card = await byName(text);
  if (card) {
    // Try the small print for the exact printing; keep the name match if it disagrees.
    try {
      await w.setParameters({ tessedit_pageseg_mode: '6' });
      const c2 = await w.recognize(strip(box, 0.04, 0.925, 0.42, 0.06, 90));
      const corner = readCorner(c2.data.text);
      if (corner && !(corner.set.toLowerCase() === card.set && corner.num === card.num)) {
        const exact = await byPrinting(corner.set, corner.num);
        if (exact && exact.name === card.name) card = exact;
      }
    } catch (e) { /* the name match is good enough */ }
    present = { read: key, name: norm(card.name) };
    await addScanned(card);
  } else if (stable >= 4) {
    present = { read: key, name: key };
    const snap = snapshot(box);
    const cands = await guesses(text);
    session.checks.push({ id: Date.now(), snap, cands, read: text });
    flash('unsure'); buzz(false);
    showToast(null);
  }
}
async function loop() {
  while (running) {
    try { await tick(); $('scanmsg').textContent = present ? '' : W.pointNext; }
    catch (e) { $('scanmsg').textContent = navigator.onLine === false ? W.offline : W.pointNext; }
    await new Promise(r => setTimeout(r, 250));
  }
}
async function addScanned(card) {
  const qty = await bump(card, 1);
  session.total++;
  const row = session.list.find(r => r.card.id === card.id);
  if (row) row.n++; else session.list.unshift({ card, n: 1 });
  lastAdd = card;
  flash('hit'); buzz(true);
  showToast(card, qty);
}
function flash(kind) { $('guide').className = 'guide' + (kind ? ' ' + kind : ''); }
let actx;
function buzz(ok) {
  if (navigator.vibrate) navigator.vibrate(ok ? 40 : [30, 60, 30]);
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    const o = actx.createOscillator(), g = actx.createGain();
    o.frequency.value = ok ? 880 : 330; o.type = 'sine';
    g.gain.setValueAtTime(0.12, actx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, actx.currentTime + 0.12);
    o.connect(g).connect(actx.destination); o.start(); o.stop(actx.currentTime + 0.13);
  } catch (e) { /* sound is a nicety */ }
}
function showToast(card, qty) {
  const t = $('toast');
  t.textContent = '';
  if (!card) {
    t.append(el('div', { style: 'flex:1' }, el('b', {}, W.unsureToast), el('small', {}, W.added(session.total))));
    return;
  }
  const u = el('button', {}, W.undo);
  u.onclick = async () => {
    if (lastAdd !== card) return;
    await bump(card, -1); session.total--;
    const row = session.list.find(r => r.card.id === card.id);
    if (row && --row.n <= 0) session.list.splice(session.list.indexOf(row), 1);
    lastAdd = null; t.textContent = ''; idleToast();
  };
  t.append(el('img', { src: card.img, alt: '' }),
    el('div', { style: 'flex:1' }, el('b', {}, card.name), el('small', {}, W.youHave(qty) + ' · ' + W.added(session.total))), u);
}
function idleToast() {
  $('toast').append(el('div', { style: 'flex:1' }, el('b', {}, W.pointNext), el('small', {}, W.pointHint)));
}

async function openScan() {
  session.list = []; session.checks = []; session.total = 0;
  present = null; lastKey = ''; stable = 0; gone = 0; lastAdd = null;
  $('home').hidden = true; $('scan').hidden = false;
  $('toast').textContent = ''; idleToast();
  $('scanmsg').textContent = W.starting;
  try { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); actx.resume(); } catch (e) {}
  try {
    if (!TEST) {
      stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } } });
      $('video').srcObject = stream;
      await $('video').play();
    }
    await reader();
    running = true; loop();
  } catch (e) {
    $('scanmsg').textContent = W.noCamera;
  }
}
function closeScan() {
  running = false;
  if (stream) { stream.getTracks().forEach(t => t.stop()); stream = null; }
  $('scan').hidden = true;
  showReview();
}

/* ---------- screens ---------- */
function el(tag, attrs, ...kids) {
  const e = document.createElement(tag);
  for (const k in attrs || {}) { if (k === 'class') e.className = attrs[k]; else e.setAttribute(k, attrs[k]); }
  kids.forEach(k => e.append(k));
  return e;
}
function total() { let n = 0; cards.forEach(c => n += c.qty); return n; }
function renderHome() {
  const q = norm($('q').value);
  const list = [...cards.values()].filter(c => !q || norm(c.name).includes(q)).sort((a, b) => (b.touched || 0) - (a.touched || 0));
  const g = $('grid'); g.textContent = '';
  list.forEach(c => {
    const b = el('button', { class: 'c', 'aria-label': c.name + ', ' + c.qty });
    b.append(el('span', { class: 'cnt' }, '×' + c.qty), c.img ? el('img', { src: c.img, alt: '', loading: 'lazy' }) : el('div', { class: 'ph' }));
    b.onclick = () => cardSheet(c);
    g.append(b);
  });
  $('count').textContent = cards.size ? W.cardsCount(total()) : '';
  $('empty').hidden = cards.size > 0;
  g.hidden = cards.size === 0;
}
function stepper(card, onChange) {
  const n = el('b', {}, String((cards.get(card.id) || { qty: 0 }).qty));
  const mk = (label, by) => { const b = el('button', { 'aria-label': by > 0 ? 'One more' : 'One fewer' }, label); b.onclick = async () => { n.textContent = await bump(card, by); onChange && onChange(); }; return b; };
  return el('div', { class: 'step' }, mk('−', -1), n, mk('+', 1));
}
function cardSheet(c) {
  const body = $('sheetbody'); body.textContent = '';
  const close = el('button', {}, W.close); close.onclick = closeSheet;
  const st = stepper(c, renderHome); st.style.justifyContent = 'center'; st.querySelector('b').className = 'big';
  body.append(el('div', { class: 'stack', style: 'justify-items:center' },
    el('img', { src: c.imgBig || c.img, alt: c.name, style: 'width:min(70%,300px);aspect-ratio:63/88;border:1.5px solid var(--ink);border-radius:4.2%/3%;background:var(--soft)' }),
    el('h2', {}, c.name), el('span', { class: 'mono mute' }, (c.setName || '') + ' · ' + (c.num || '')), st,
    c.usd && +c.usd >= 1 ? el('span', { class: 'mute' }, W.worth(Math.round(+c.usd))) : '', close));
  $('sheet').hidden = false;
}
function closeSheet() { $('sheet').hidden = true; }
$('sheet').onclick = e => { if (e.target === $('sheet')) closeSheet(); };

function showReview() {
  $('review').hidden = false;
  $('sessioncount').textContent = W.added(session.total);
  const ch = $('checks'); ch.textContent = '';
  if (session.checks.length) ch.append(el('h2', {}, W.checkTitle), el('p', { class: 'mute' }, W.checkText));
  session.checks.forEach(k => ch.append(checkCard(k)));
  ch.hidden = !session.checks.length;
  const sl = $('sessionlist'); sl.textContent = '';
  if (!session.list.length && !session.checks.length) sl.append(el('p', { class: 'mute', style: 'padding-top:20px' }, W.sessionEmpty));
  session.list.forEach(r => sl.append(el('div', { class: 'li' }, el('img', { src: r.card.img, alt: '' }),
    el('div', {}, el('h3', {}, r.card.name), el('span', { class: 'mono mute' }, r.card.setName || '')), stepper(r.card))));
}
function checkCard(k) {
  const box = el('div', { class: 'chk' });
  const done = async card => {
    if (card) { await bump(card, 1); session.total++; const row = session.list.find(r => r.card.id === card.id); if (row) row.n++; else session.list.unshift({ card, n: 1 }); }
    session.checks.splice(session.checks.indexOf(k), 1); showReview();
  };
  const cands = el('div', { class: 'cands' });
  cands.append(el('img', { class: 'snap', src: k.snap, alt: '' }));
  k.cands.slice(0, 2).forEach(c => { const b = el('button', { class: 'c', 'aria-label': c.name }, el('img', { src: c.img, alt: c.name })); b.onclick = () => done(c); cands.append(b); });
  const inp = el('input', { type: 'text', placeholder: W.typeName, value: '' });
  const find = el('button', {}, W.find), miss = el('p', { class: 'mute', hidden: '' }, W.notFound);
  find.onclick = async () => { const c = inp.value.trim() && await byName(inp.value.trim()).catch(() => null); if (c) done(c); else miss.hidden = false; };
  const none = el('button', { class: 'plain' }, k.cands.length ? W.noneOfThese : W.skip); none.onclick = () => done(null);
  box.append(cands, el('div', { class: 'row', style: 'margin-top:12px' }, inp, find), miss, none);
  return box;
}
function backHome() { $('review').hidden = true; $('home').hidden = false; renderHome(); }

/* ---------- backup ---------- */
async function saveCopy() {
  const data = JSON.stringify({ app: 'deck-section', version: 1, saved: new Date().toISOString(), cards: [...cards.values()] });
  const name = 'deck-section-' + new Date().toISOString().slice(0, 10) + '.json';
  const file = new File([data], name, { type: 'application/json' });
  try {
    if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file] }); note(W.saved); return; }
  } catch (e) { if (e.name === 'AbortError') return; }
  const a = el('a', { href: URL.createObjectURL(file), download: name }); document.body.append(a); a.click(); a.remove();
  note(W.saved);
}
$('file').onchange = async e => {
  const f = e.target.files[0]; e.target.value = '';
  if (!f) return;
  let data; try { data = JSON.parse(await f.text()); } catch (x) {}
  if (!data || data.app !== 'deck-section' || !Array.isArray(data.cards)) return note(W.bringBackBad);
  const n = data.cards.reduce((s, c) => s + (c.qty || 0), 0);
  if (!confirm(W.bringBackAsk(n))) return;
  await tx('readwrite', s => { s.clear(); data.cards.forEach(c => c && c.id && s.put(c)); });
  cards = new Map(); await load(); renderHome(); closeSheet(); note(W.restored);
};
function note(t) { const n = $('note'); n.textContent = t; n.hidden = false; clearTimeout(note.t); note.t = setTimeout(() => n.hidden = true, 2600); }
function moreSheet() {
  const body = $('sheetbody'); body.textContent = '';
  const mk = (label, fn, cls) => { const b = el('button', cls ? { class: cls } : {}, label); b.onclick = fn; return b; };
  const inp = el('input', { type: 'text', placeholder: W.typeName }), miss = el('p', { class: 'mute', hidden: '' }, W.notFound);
  const add = mk(W.find, async () => { const c = inp.value.trim() && await byName(inp.value.trim()).catch(() => null); if (!c) { miss.hidden = false; return; } await bump(c, 1); renderHome(); cardSheet(c); });
  body.append(el('div', { class: 'stack' }, el('h2', {}, W.addByName), el('div', { class: 'row' }, inp, add), miss,
    el('h2', { style: 'margin-top:14px' }, W.saveCopy), el('p', { class: 'mute' }, W.saveCopyText),
    mk(W.saveCopy, saveCopy, 'pri'), mk(W.bringBack, () => $('file').click()), mk(W.close, closeSheet, 'plain')));
  $('sheet').hidden = false;
}
function installHint() {
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  const standalone = navigator.standalone || matchMedia('(display-mode: standalone)').matches;
  if (!ios || standalone || TEST) return;
  const body = $('sheetbody'); body.textContent = '';
  const ok = el('button', { class: 'pri' }, W.installOk); ok.onclick = closeSheet;
  body.append(el('div', { class: 'stack' }, el('h2', {}, W.installTitle), el('p', {}, W.installText), ok));
  $('sheet').hidden = false;
}

/* ---------- start ---------- */
$('t-title').textContent = W.myCards; $('q').placeholder = W.search;
$('t-empty').textContent = W.emptyTitle; $('t-emptytext').textContent = W.emptyText;
$('b-scan').textContent = '▣ ' + W.scan; $('b-more').textContent = W.more; $('b-done').textContent = '✕ ' + W.done;
$('t-session').textContent = W.sessionTitle; $('b-back').textContent = W.backToCards; $('b-copy2').textContent = W.saveCopy;
$('b-scan').onclick = openScan; $('b-done').onclick = closeScan; $('b-back').onclick = backHome;
$('b-more').onclick = moreSheet; $('b-copy2').onclick = saveCopy; $('q').oninput = renderHome;
if (navigator.storage && navigator.storage.persist) navigator.storage.persist();
if (TEST) window.__test = { feed(img) { feedImg = img; }, clear() { feedImg = null; }, session, cards: () => cards };
load().then(() => { renderHome(); installHint(); });
