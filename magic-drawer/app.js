'use strict';
/* All the Magic: cards and decks, kept on the phone. */

/* ---------- small helpers ---------- */
const $ = s => document.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = n => String(n).padStart(2, '0');
const today = () => { const d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
const mkid = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const clone = o => JSON.parse(JSON.stringify(o));
const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
const TEST = /[?&]test\b/.test(location.search);

/* ---------- storage: everything on the phone ---------- */
const cards = new Map(), decks = new Map(), known = new Map(), PICS = new Map();
const LK = 'magicdrawer.v1';
const st = { look: 'grid', sort: 'added', colf: '', fmtf: '', q: '', page: 0, setMine: false, deckLook: 'pics', lastBackup: 0, tradeTab: 'wants', tradeWorth: false, pack: null, pulls: [], seen: false };
try { Object.assign(st, JSON.parse(localStorage.getItem(LK + '.prefs') || '{}')); } catch (e) {}
st.q = '';
const prefs = () => { try { localStorage.setItem(LK + '.prefs', JSON.stringify({ look: st.look, sort: st.sort, colf: st.colf, fmtf: st.fmtf, setMine: st.setMine, deckLook: st.deckLook, lastBackup: st.lastBackup, tradeTab: st.tradeTab, tradeWorth: st.tradeWorth, pack: st.pack, pulls: st.pulls, seen: st.seen })); } catch (e) {} };

let dbp = null;
function idb() { return dbp || (dbp = new Promise((ok, no) => { const r = indexedDB.open('magicdrawer', 1); r.onupgradeneeded = () => r.result.createObjectStore('items', { keyPath: 'id' }); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); })); }
async function tx(fn) { const d = await idb(); return new Promise((ok, no) => { const t = d.transaction('items', 'readwrite'); fn(t.objectStore('items')); t.oncomplete = () => ok(); t.onerror = () => no(t.error); t.onabort = () => no(t.error); }); }
function store(o, kind) { const c = clone(o); c.kind_ = kind; tx(s => s.put(c)).catch(() => toast(W.didntSave)); }
function putCard(c) { c.updated = Date.now(); cards.set(c.id, c); known.set(c.id, c); store(c, 'card'); }
function putDeck(d) { d.updated = Date.now(); decks.set(d.id, d); store(d, 'deck'); }
/* Your own picture for a card that has none. */
function putPic(id, u) { if (u) { PICS.set(id, u); store({ id: 'pic:' + id, u }, 'pic'); } else { PICS.delete(id); tx(s => s.delete('pic:' + id)).catch(() => {}); } }
function drop(id) { cards.delete(id); decks.delete(id); tx(s => s.delete(id)).catch(() => {}); }
async function loadAll() { const d = await idb(); return new Promise((ok, no) => { const r = d.transaction('items').objectStore('items').getAll(); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }); }
const total = c => (c?.qty || 0) + (c?.foil || 0);
/* A card stays while you own it, want it or love it. */
function tidy(c) { if (!total(c) && !c.want && !c.heart) drop(c.id); else putCard(c); }
/* A ♥ on a card you don't own puts it on Wants. Taking the ♥ off takes it back off, if the ♥ put it there. */
function toggleHeart(card) {
  const c = cards.get(card.id) || Object.assign({}, card, { qty: 0, foil: 0 });
  c.heart = !c.heart;
  if (c.heart) { if (!total(c) && !c.want) { c.want = true; c.wantByHeart = true; } }
  else if (c.wantByHeart) { if (!total(c)) c.want = false; delete c.wantByHeart; }
  tidy(c); return c;
}
/* Add or take away copies. Saved straight away. */
function bump(card, by, foil) {
  const c = cards.get(card.id) || Object.assign({}, card, { qty: 0, foil: 0, added: Date.now() });
  const k = foil ? 'foil' : 'qty';
  c[k] = Math.max(0, (c[k] || 0) + by);
  if (by > 0) { c.want = false; delete c.wantByHeart; c.added = c.added || Date.now(); c.touched = Date.now(); }
  tidy(c);
  if (st.pack) { const it = st.pack.items || (st.pack.items = {}); it[c.id] = Math.max(0, (it[c.id] || 0) + by); if (!it[c.id]) delete it[c.id]; prefs(); drawPackBar(); }
  return c;
}
const owned = () => [...cards.values()].filter(c => total(c));
const ownedCount = () => owned().reduce((n, c) => n + total(c), 0);
function haveOf(oracle) { let n = 0; for (const c of cards.values()) if (c.o === oracle) n += total(c); return n; }

/* ---------- toast ---------- */
let tt, undoFn = null;
function toast(t) { const e = $('#toast'); e.textContent = t; e.hidden = false; clearTimeout(tt); tt = setTimeout(() => e.hidden = true, 2600); }
function toastUndo(t, fn) { const e = $('#toast'); e.innerHTML = `<span>${esc(t)}</span><button type="button" data-act="undo">${W.undo}</button>`; e.hidden = false; undoFn = fn; clearTimeout(tt); tt = setTimeout(() => { e.hidden = true; undoFn = null; }, 6000); }

/* ---------- big picture view: swipe (or ‹ ›) through every card on the page, ♥ the ones you love ---------- */
let zoomList = [], zoomAt = 0;
const cardOf = id => cards.get(id) || known.get(id);
function zoomCard(id) {
  zoomList = [...new Set($$('main [data-peek]').map(t => t.dataset.peek))];
  if (!zoomList.includes(id)) zoomList = [id];
  zoomAt = Math.max(0, zoomList.indexOf(id)); drawZoom();
}
function drawZoom() {
  let z = $('#zoom'); if (!z) { z = document.createElement('div'); z.id = 'zoom'; z.className = 'zoom'; document.body.appendChild(z); }
  const c = cardOf(zoomList[zoomAt]) || {}, lo = okImg(c.img) || PICS.get(c.id) || '', hi = okImg(c.imgBig), n = zoomList.length, heart = !!cards.get(c.id)?.heart;
  z.innerHTML = `<div class="zoom-in">${lo ? `<img src="${esc(lo)}" alt="">${hi && hi !== lo ? `<img class="hi" src="${esc(hi)}" alt="" onerror="this.hidden=true">` : ''}` : `<span class="ph">${esc(c.name || '')}</span>`}</div>
    <div class="zoom-name">${esc(c.name || '')}${n > 1 ? `<span class="mono">${zoomAt + 1} of ${n}</span>` : ''}</div>
    <div class="zoom-foot"><button data-act="zoomprev" aria-label="${W.prev}" ${zoomAt ? '' : 'disabled'}>‹</button><button class="zoom-h" data-act="zoomheart" aria-pressed="${heart}" aria-label="${heart ? W.heartOn : W.heartOff}">${heartSVG('pkh')}</button><button data-act="zoomnext" aria-label="${W.next}" ${zoomAt < n - 1 ? '' : 'disabled'}>›</button></div>
    <button class="zoom-x" data-act="zoomclose" aria-label="${W.close}">✕</button>`;
  z.hidden = false;
  const nx = cardOf(zoomList[zoomAt + 1]); if (nx && okImg(nx.imgBig)) { const im = new Image(); im.src = nx.imgBig; } // warm up the next one
}
function zoomStep(d) { const k = zoomAt + d; if (k < 0 || k >= zoomList.length) return; zoomAt = k; drawZoom(); }
function zoomClose() {
  const z = $('#zoom'); if (!z || z.hidden) return; z.hidden = true;
  const id = zoomList[zoomAt]; if (id && id !== peekId && $(`main [data-peek="${CSS.escape(id)}"]`)) { $(`main [data-peek="${CSS.escape(id)}"]`).scrollIntoView({ block: 'center' }); openPeek(id); }
}

/* ---------- the card drawer: tap a card anywhere, add it and put it in a deck right there ---------- */
let peekId = '', peekSeq = 0, viewRedraw = null;
const peekFoil = {}; // per card: is the next one added a foil?
function closePeek() { peekId = ''; const e = $('#peek'); if (e) { e.hidden = true; e.innerHTML = ''; } document.body.classList.remove('peeking'); $$('.peeked').forEach(x => x.classList.remove('peeked')); }
const markPeeked = id => { $$('.peeked').forEach(x => x.classList.remove('peeked')); $$(`[data-peek="${CSS.escape(id)}"]`).forEach(x => x.classList.add('peeked')); };
async function openPeek(id) {
  const seq = ++peekSeq; peekId = id; markPeeked(id);
  const e = $('#peek'); e.hidden = false; document.body.classList.add('peeking');
  if (!cardOf(id)) e.innerHTML = `<p class="hint"><span class="spin"></span> ${W.searching}</p>`;
  const c = await cardById(id).catch(() => null);
  if (seq !== peekSeq) return;
  if (!c) { e.innerHTML = `<div class="row"><p class="hint" style="flex:1">${W.offline}</p><button class="x" data-act="peekclose" aria-label="${W.close}">✕</button></div>`; return; }
  drawPeek(c);
}
const priceOf = (c, foil) => { const v = +(foil ? (c.usdFoil || c.usd) : (c.usd || c.usdFoil)) || 0; return v >= 1 ? v : 0; };
const worthTag = (c, foil) => priceOf(c, foil) ? `<span class="worth">${W.about(Math.round(priceOf(c, foil)))}</span>` : '';
function drawPeek(card) {
  const e = $('#peek'); if (!e || !card || peekId !== card.id) return;
  const c = cards.get(card.id) || card, n = total(c), foil = !!peekFoil[c.id];
  const r = route(), here = r.v === 'deck' ? decks.get(r.arg) : null, hereN = here ? (here.list.find(x => x.c.o === c.o)?.n || 0) : 0;
  const dk = [...decks.values()].filter(d => d !== here).sort((a, b) => b.updated - a.updated);
  e.innerHTML = `<div class="pk-top"><button class="pk-face" data-act="pkzoom" aria-label="${W.seeBig}">${face(c, { heart: false })}<span class="mag" aria-hidden="true"><svg viewBox="0 0 24 24"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21"/></svg></span></button>
      <div class="pk-name"><h3>${esc(c.name)}</h3><span class="mono mute">${esc(c.setName || '')} · ${esc(c.num || '')}</span>${worthTag(c, foil) ? `<div style="margin-top:8px">${worthTag(c, foil)}</div>` : ''}</div>
      <button class="pk-heart" data-act="pkheart" aria-pressed="${!!c.heart}" aria-label="${c.heart ? W.heartOn : W.heartOff}">${heartSVG('pkh')}</button><button class="x" data-act="peekclose" aria-label="${W.close}">✕</button></div>
    <div class="pk-add">${n ? `<span class="own">${W.inCollection}</span><span class="sp"></span><div class="step sm"><button data-act="pkminus" aria-label="One fewer">−</button><b>${n}</b><button data-act="pkplus" aria-label="One more">+</button></div>`
      : `<button class="pri bigadd" data-act="pkplus">${W.addToCollection}</button>`}</div>
    ${here ? `<div class="pk-add"><span class="own">${W.inThisDeck}</span><span class="sp"></span>${stepper(`data-deckbump="${esc(here.id)}" data-o="${esc(c.o)}"`, hereN, 'sm')}</div>` : ''}
    <div class="pk-row"><span class="mono mute">${W.finish}</span><div class="chips"><button class="chip" data-pkfoil="0" aria-pressed="${!foil}">${W.regular}</button><button class="chip" data-pkfoil="1" aria-pressed="${foil}">${W.foilWord}${c.foil ? ' ×' + c.foil : ''}</button></div></div>
    <div class="pk-row"><span class="mono mute">${W.decks}</span><div class="chips">${dk.map(d => { const en = d.list.find(x => x.c.o === c.o); return `<button class="chip" data-pkdeck="${esc(d.id)}" aria-pressed="${!!en}">${esc(d.name)}${en ? ' ×' + en.n : ' +'}</button>`; }).join('')}<button class="chip want" data-act="newdeck" data-card="${esc(c.id)}">${W.newDeck}</button></div></div>
    <div class="pk-foot"><span class="hint">${!n && c.want ? W.onWants : dk.length ? W.peekDeckHint : ''}</span><span class="sp"></span><button class="lnk acc" data-card="${esc(c.id)}">${W.openCard}</button></div>`;
}
/* After a change in the drawer, redraw what's behind it without losing your place. */
function peekRedraw(c) {
  const y = window.scrollY;
  if (viewRedraw) viewRedraw(); else render();
  window.scrollTo(0, y); setTimeout(() => window.scrollTo(0, y), 60);
  if (c) { peekId = c.id; markPeeked(c.id); drawPeek(c); }
}

/* ---------- the card list online (Scryfall) ---------- */
const API = 'https://api.scryfall.com';
const mem = new Map();
let lastCall = 0, chain = Promise.resolve();
/* One request at a time, a little apart, so the card list is never flooded. */
function api(path, ms = 15000) {
  const url = path.startsWith('http') ? path : API + path;
  if (!/^https:\/\/api\.scryfall\.com\//.test(url)) return Promise.reject(new Error('bad url'));
  if (mem.has(url)) return Promise.resolve(mem.get(url));
  const run = async () => {
    if (mem.has(url)) return mem.get(url);
    const wait = lastCall + 120 - Date.now(); if (wait > 0) await new Promise(r => setTimeout(r, wait));
    lastCall = Date.now();
    const ctl = new AbortController(); const to = setTimeout(() => ctl.abort(), ms);
    try {
      const r = await fetch(url, { signal: ctl.signal, headers: { Accept: 'application/json' } });
      if (r.status === 404) { mem.set(url, null); return null; }
      if (!r.ok) throw new Error('http ' + r.status);
      const j = await r.json(); mem.set(url, j); return j;
    } finally { clearTimeout(to); }
  };
  const p = chain.then(run, run); chain = p.catch(() => {}); return p;
}
const okImg = u => typeof u === 'string' && /^https:\/\/cards\.scryfall\.io\/[\w/.?=-]+$/.test(u) ? u : '';
function slim(c) {
  const faces = c.card_faces || [];
  const f0 = c.image_uris ? c : (faces[0] || {});
  const img = f0.image_uris || {};
  const s = {
    id: c.id, o: c.oracle_id || (faces[0] && faces[0].oracle_id) || c.id, name: c.name, set: c.set, setName: c.set_name, num: c.collector_number,
    released: c.released_at || '', type: c.type_line || (faces[0] && faces[0].type_line) || '', colors: c.color_identity || [],
    cost: c.cmc || 0, rarity: c.rarity || '', keywords: c.keywords || [], legal: {},
    text: String(c.oracle_text || faces.map(f => f.oracle_text || '').join(' // ') || '').slice(0, 700),
    usd: c.prices ? c.prices.usd : null, usdFoil: c.prices ? c.prices.usd_foil : null,
    img: okImg(img.small), imgBig: okImg(img.normal),
  };
  for (const f of FORMATS) if (f[0] !== 'casual') s.legal[f[0]] = c.legalities ? c.legalities[f[0]] === 'legal' : false;
  known.set(s.id, s);
  return s;
}
async function cardById(id) {
  if (cards.has(id)) return cards.get(id);
  if (known.has(id)) return known.get(id);
  if (!/^[\w-]{8,40}$/.test(id)) return null;
  const c = await api('/cards/' + id);
  return c && c.object === 'card' ? slim(c) : null;
}
async function cardByName(text, exact) {
  const c = await api('/cards/named?' + (exact ? 'exact=' : 'fuzzy=') + encodeURIComponent(text));
  return c && c.object === 'card' ? slim(c) : null;
}
async function cardByPrinting(set, num) {
  const c = await api('/cards/' + encodeURIComponent(set.toLowerCase()) + '/' + encodeURIComponent(num));
  return c && c.object === 'card' ? slim(c) : null;
}
async function searchCards(q, max = 175) {
  const out = [];
  let r = await api('/cards/search?unique=prints&order=released&dir=desc&q=' + encodeURIComponent(q));
  while (r && r.data) { for (const c of r.data) out.push(slim(c)); if (!r.has_more || out.length >= max || !r.next_page) break; r = await api(r.next_page); }
  return out;
}
/* Every set, kept on the phone for a week. */
let SETS = null;
const SET_KINDS = ['core', 'expansion', 'masters', 'draft_innovation', 'commander', 'starter', 'funny', 'masterpiece', 'eternal'];
async function allSets() {
  if (SETS) return SETS;
  try { const k = JSON.parse(localStorage.getItem(LK + '.sets2') || 'null'); if (k && Date.now() - k.at < 7 * 864e5) SETS = k.list; } catch (e) {}
  if (SETS) return SETS;
  const r = await api('/sets');
  if (!r || !r.data) throw new Error('no sets');
  SETS = foldSets(r.data.filter(s => !s.digital && s.card_count > 0));
  try { localStorage.setItem(LK + '.sets2', JSON.stringify({ at: Date.now(), list: SETS })); } catch (e) {}
  return SETS;
}
/* Side products belong with their main set: Commander decks, promos, tokens and art cards are folded into it
   (a set marked "into" is not listed by itself; its cards show as a section of the main set's page). */
function foldSets(raw) {
  const by = new Map(raw.map(s => [s.code, s])), days = (a, b) => Math.abs(new Date(a.released_at || 0) - new Date(b.released_at || 0)) / 864e5;
  const isMain = s => SET_KINDS.includes(s.set_type) && s.set_type !== 'commander' && s.set_type !== 'masterpiece';
  const mains = raw.filter(isMain).sort((a, b) => b.name.length - a.name.length);
  const parentOf = s => {
    let p = s.parent_set_code && by.get(s.parent_set_code);
    for (let i = 0; p && p.parent_set_code && by.get(p.parent_set_code) && i < 4; i++) p = by.get(p.parent_set_code);
    if (p && p !== s) return p;
    if (isMain(s)) return null;
    const n = norm(s.name);
    return mains.find(m => m !== s && days(m, s) <= 75 && (n.startsWith(norm(m.name) + ' ') || (m.code.length === 3 && [m.code + 'c', 'p' + m.code, 't' + m.code, 'a' + m.code, 'm' + m.code].includes(s.code)))) || null;
  };
  const out = [], kids = new Map();
  for (const s of raw) {
    const p = parentOf(s), keep = SET_KINDS.includes(s.set_type);
    if (p && !SET_KINDS.includes(p.set_type)) { if (!keep) continue; }
    else if (p) { if (!kids.has(p.code)) kids.set(p.code, []); kids.get(p.code).push(s); }
    else if (!keep) continue;
    const o = { code: s.code, name: s.name, at: s.released_at || '', n: s.card_count, icon: /^https:\/\/svgs\.scryfall\.io\/[\w/.?=-]+$/.test(s.icon_svg_uri || '') ? s.icon_svg_uri : '' };
    if (p && SET_KINDS.includes(p.set_type)) { o.into = p.code; o.k = s.set_type; }
    out.push(o);
  }
  const rank = { commander: 0, masterpiece: 1, promo: 3, token: 4, memorabilia: 5 };
  for (const o of out) { const k = kids.get(o.code); if (k && !o.into) { k.sort((a, b) => (rank[a.set_type] ?? 2) - (rank[b.set_type] ?? 2) || a.name.localeCompare(b.name)); o.kids = k.map(x => x.code); o.all = o.n + k.reduce((t, x) => t + x.card_count, 0); o.kn = k.map(x => x.name).join(' '); } }
  return out;
}
const setOf = code => (SETS || []).find(s => s.code === code);
const rootOf = code => setOf(code)?.into || code;
const familyOf = code => { const s = setOf(code); return s && s.kids ? [code].concat(s.kids) : [code]; };
const setQ = code => { const f = familyOf(code); return f.length > 1 ? '(' + f.map(c => 'e:' + c).join(' or ') + ')' : 'e:' + code; };
const setCache = new Map();
async function setCards(code) {
  if (setCache.has(code)) return setCache.get(code);
  const fam = familyOf(code), list = await searchCards(setQ(code) + ' game:paper', 2500);
  const n = s => { const m = String(s.num).match(/\d+/); return m ? +m[0] : 9999; };
  list.sort((a, b) => fam.indexOf(a.set) - fam.indexOf(b.set) || n(a) - n(b) || String(a.num).localeCompare(String(b.num)));
  setCache.set(code, list); return list;
}
/* Search the whole card list: as a name first, then in rules text and type as well. Returns the cards and how the words were read. */
async function findCards(text) {
  await allSets().catch(() => {});
  const run = async (o, wide) => {
    const parts = o.words.map(w => wide ? `(name:${w} or o:${w} or t:${w})` : w);
    if (o.set) parts.push(setQ(o.set)); if (o.num) parts.push('cn:' + o.num);
    return parts.length ? searchCards(parts.join(' ') + ' game:paper') : [];
  };
  let o = parseQuery(text), list = await run(o, false), chips = o.chips.slice();
  if (!list.length && o.words.length) { list = await run(o, true); if (list.length) chips.push(W.uText(o.words.join(' '))); }
  if (!list.length && o.codeLike) { o = parseQuery(text, true); list = await run(o, false); chips = o.chips.slice(); }
  if (!list.length && o.num) { const o2 = Object.assign({}, o, { num: '', words: o.words.concat(o.num) }); list = await run(o2, true); if (list.length) chips = (o.set ? [W.uSet(setOf(o.set)?.name || o.set)] : []).concat(W.uText(o2.words.join(' '))); }
  return { list, chips };
}

/* ---------- colors, types, decks maths ---------- */
const colorKey = cols => COLORS.map(c => c[0]).filter(k => cols.includes(k)).join('');
const dots = cols => `<span class="dots">${(cols.length ? COLORS.filter(c => cols.includes(c[0])) : [['C', '', '#c8cdd1']]).map(c => `<i style="background:${c[2]}"></i>`).join('')}</span>`;
const colorNames = cols => COLORS.filter(c => cols.includes(c[0])).map(c => c[1].toLowerCase());
const isLand = c => /\bLand\b/.test(c.type || '');
const isBasic = c => /\bBasic\b/.test(c.type || '');
const kind = c => isLand(c) ? 'land' : /\bCreature\b/.test(c.type || '') ? 'creature' : 'spell';
const fmt = id => FORMATS.find(f => f[0] === id) || FORMATS[0];
function mostly() {
  const n = {}; let all = 0;
  for (const c of owned()) { if (isLand(c)) continue; for (const k of c.colors || []) n[k] = (n[k] || 0) + total(c); all += total(c); }
  if (all < 8) return '';
  const top = Object.entries(n).sort((a, b) => b[1] - a[1]).filter((e, i, a) => i === 0 || (i === 1 && e[1] >= a[0][1] * 0.5)).map(e => e[0]);
  if (!top.length) return '';
  const key = colorKey(top), nick = top.length > 1 && NICK[key] ? NICK[key][0] : '';
  return `<button class="tx" data-why="${esc(NICK[key] ? NICK[key][1] : '')}">${dots(top)}&nbsp; <span>${W.mostly(colorNames(top).join(' + '), nick)}</span></button><div id="expl"></div>`;
}
function deckStats(d) {
  const f = fmt(d.format), s = { n: 0, lands: 0, cheap: 0, cols: new Set(), issues: [], missing: [] };
  for (const e of d.list) {
    s.n += e.n;
    if (isLand(e.c)) s.lands += e.n; else { if (e.c.cost <= 3) s.cheap += e.n; (e.c.colors || []).forEach(k => s.cols.add(k)); }
    if (e.n > f[3] && !isBasic(e.c)) s.issues.push(W.tooMany(e.c.name, f[3]));
    if (f[0] !== 'casual' && e.c.legal && e.c.legal[f[0]] === false) s.issues.push(W.notLegal(e.c.name, f[1]));
    const have = haveOf(e.c.o); if (have < e.n && !isBasic(e.c)) s.missing.push({ e, need: e.n - have });
  }
  s.size = f[2]; s.landGoal = f[2] === 100 ? 37 : 24; s.cheapGoal = f[2] === 100 ? 25 : 16;
  s.full = s.n >= f[2] * 0.66;
  s.key = colorKey([...s.cols]);
  return s;
}
const lite = c => ({ id: c.id, o: c.o, name: c.name, type: c.type, text: c.text, cost: c.cost, colors: c.colors, rarity: c.rarity, legal: c.legal, img: c.img, imgBig: c.imgBig, set: c.set, setName: c.setName, num: c.num, keywords: c.keywords });
function deckAdd(d, card, by = 1) {
  let e = d.list.find(x => x.c.o === card.o);
  if (!e) { if (by <= 0) return 0; e = { n: 0, c: lite(card) }; d.list.push(e); }
  e.n += by;
  if (e.n <= 0) { d.list.splice(d.list.indexOf(e), 1); if (d.leader === card.o) d.leader = null; }
  putDeck(d);
  return Math.max(0, e.n);
}

/* ---------- bits of markup ---------- */
const heartSVG = (cls = 'heart') => `<svg class="${cls}" aria-hidden="true"><use href="#hrt"/></svg>`;
function face(c, o = {}) {
  const src = okImg(o.big ? (c.imgBig || c.img) : c.img) || PICS.get(c.id) || '';
  const n = total(cards.get(c.id));
  const cls = ['cd', o.miss ? 'miss' : '', o.mark && n ? 'have' : ''].join(' ');
  const inner = src && !o.miss ? `<img src="${src}" alt="" loading="lazy" decoding="async" onerror="this.remove()">` : '';
  const ph = `<span class="ph">${esc(o.miss ? (o.label ?? c.num ?? '') : c.name || '')}</span>`;
  const qty = o.qty && (o.n ?? n) > (o.one ? 0 : 1) ? `<span class="qty">×${o.n ?? n}</span>` : '';
  const foil = o.qty && cards.get(c.id)?.foil ? `<span class="foil">Foil</span>` : '';
  return `<span class="${cls}" ${o.miss && src ? `style="background:url(${src}) center/cover;opacity:.32"` : ''}>${ph}${inner}${qty}${foil}${o.heart !== false && cards.get(c.id)?.heart ? heartSVG() : ''}</span>`;
}
function tile(c, o = {}) {
  return `<button class="tile" data-${o.open ? 'card' : 'peek'}="${esc(c.id)}">${face(c, Object.assign({ qty: true }, o))}${o.bare ? '' : `<div class="t">${esc(c.name)}</div><div class="n">${esc(o.sub || ((c.setName || c.set || '') + ' · ' + (c.num || '')))}</div>`}</button>`;
}
function row(c, right) {
  const n = total(cards.get(c.id));
  return `<button class="lr" data-peek="${esc(c.id)}">${face(c, { heart: false })}<div><h3>${esc(c.name)}</h3><span class="mono mute">${esc((c.setName || '') + ' · ' + (c.num || ''))}</span></div><span class="r">${right ?? (n ? `<span class="own">${W.have(n)}</span>` : '')}</span></button>`;
}
const stepper = (attrs, n, cls = '') => `<div class="step ${cls}"><button ${attrs} data-by="-1" aria-label="One fewer">−</button><b ${cls ? '' : 'class="big"'}>${n}</b><button ${attrs} data-by="1" aria-label="One more">+</button></div>`;
const why = (label, text) => `<button class="why" data-why="${esc(text)}" aria-expanded="false">${esc(label)}</button>`;

/* ---------- routing ---------- */
const route = () => { const h = decodeURIComponent(location.hash.slice(1)); const [v, ...rest] = h.split('/'); return { v: v || 'cards', arg: rest.join('/') }; };
let lastRoute = '';
const lastTab = () => sessionStorage.getItem('md.tab') || 'cards';
function render() {
  const r = route(), key = r.v + '/' + r.arg;
  const tab = { cards: 'cards', card: lastTab(), decks: 'decks', deck: 'decks', play: 'decks', sets: 'cards', set: 'cards', search: 'search', wants: 'wants' }[r.v] || 'cards';
  $$('nav.bar a').forEach(a => a.toggleAttribute('aria-current', a.id === 'n-' + tab));
  if (['cards', 'decks', 'sets', 'wants', 'search'].includes(r.v)) sessionStorage.setItem('md.tab', r.v);
  $('nav.bar').hidden = r.v === 'play';
  const fn = { cards: cardsView, card: cardView, decks: decksView, deck: deckView, play: playView, sets: setsView, set: setView, wants: wantsView, search: searchView }[r.v] || cardsView;
  viewRedraw = null; if (key !== lastRoute) closePeek();
  try { const out = fn(r.arg); if (out && out.catch) out.catch(() => toast(W.oops)); } catch (e) { toast(W.oops); }
  if (key !== lastRoute) { window.scrollTo(0, 0); lastRoute = key; }
}
const head = h => { $('#head').innerHTML = h; };
const main = h => { $('#main').innerHTML = h; };
const homeSeg = on => `<div class="seg homeseg">${[['cards', W.myCards], ['sets', W.sets]].map(([k, l]) => `<button data-go="${k}" aria-pressed="${on === k}">${l}</button>`).join('')}</div>`;
const backBtn = (label = '‹ Back') => `<button class="back" data-act="back">${esc(label)}</button>`;
const title = (t, right = '') => `<div class="hrow"><h1>${esc(t)}</h1>${right}<button class="menu" data-act="menu" aria-label="More">⋯</button></div>`;

/* ---------- one way of reading what you type, used by every search box ----------
   Any mix of name, set (name or code), number, type and rules text. */
function parseQuery(text, loose) {
  const o = { words: [], set: '', num: '', chips: [] };
  let rest = ' ' + norm(text) + ' ';
  const caps = new Set(String(text).split(/\s+/).filter(w => /^[A-Z0-9]{3,5}$/.test(w) && /[A-Z]/.test(w)).map(w => w.toLowerCase()));
  for (const s of (SETS || []).slice().sort((a, b) => b.name.length - a.name.length)) { const n = norm(s.name); if (n.length >= 5 && rest.includes(' ' + n + ' ')) { o.set = s.code; rest = rest.replace(' ' + n + ' ', ' '); break; } }
  for (const w of rest.trim().split(' ').filter(Boolean)) {
    if (/^\d{1,4}[a-z]?$/.test(w) && !o.num) o.num = w.replace(/^0+(?=\d)/, '');
    else if (!o.set && setOf(w) && (caps.has(w) || loose)) o.set = w;
    else o.words.push(w);
  }
  o.codeLike = !o.set && o.words.some(w => w.length >= 3 && w.length <= 5 && setOf(w));
  if (o.set) o.chips.push(W.uSet(setOf(o.set)?.name || o.set.toUpperCase()));
  if (o.num) o.chips.push(W.uNum(o.num));
  return o;
}
const hay = c => c.hay_ || (Object.defineProperty(c, 'hay_', { value: ' ' + norm([c.name, c.type, c.text, c.rarity, colorNames(c.colors || []).join(' '), c.setName, c.set, (c.keywords || []).join(' ')].join(' ')) + ' ', enumerable: false, writable: true }), c.hay_);
function cardMatches(o, c) {
  if (o.set && c.set !== o.set && rootOf(c.set) !== o.set) return false;
  if (o.num && String(c.num).replace(/^0+(?=\d)/, '') !== o.num) return false;
  const h = hay(c); return o.words.every(w => h.includes(w));
}
function matchQ(c, q) { if (!q || !q.trim()) return true; const o = parseQuery(q); return cardMatches(o, c) || (o.num && cardMatches(Object.assign({}, o, { num: '', words: o.words.concat(o.num) }), c)); }

/* ---------- Collection: everything you own, many ways ---------- */
function cardsView() {
  const n = ownedCount();
  head(title(W.cards, `<span class="mono mute">${n ? W.count(n) : ''}</span>`) + homeSeg('cards') + `<label class="search"><span aria-hidden="true">⌕</span><input id="q" type="search" placeholder="${W.doIHave}" value="${esc(st.q)}" autocomplete="off"></label>`);
  if (!n) { main(`<div class="pad" style="padding-top:26px"><h2>${W.emptyTitle}</h2><p class="mute" style="margin-top:8px">${W.emptyText}</p><div class="opts" style="margin-top:16px">
   <button class="pri opt" data-act="search"><b>${W.addSearch}</b><span>${W.addSearchNote}</span></button>
   <button class="opt" data-act="browse"><b>${W.addSet}</b><span>${W.addSetNote}</span></button>
   <button class="opt" data-act="scan"><b>${W.addScan}</b><span>${W.addScanNote}</span></button></div></div>`); return; }
  main(`<div id="recent"></div><div class="tools"><div class="seg">${W.looks.map(l => `<button data-look="${l[0]}" aria-pressed="${st.look === l[0]}">${l[1]}</button>`).join('')}</div><select id="sort" aria-label="Order">${W.sorts.map(s => `<option value="${s[0]}" ${st.sort === s[0] ? 'selected' : ''}>${s[1]}</option>`).join('')}</select></div>
   <div class="pad" style="padding-top:8px;padding-bottom:4px"><div class="chips">${[['', W.all]].concat(COLORS.map(c => [c[0], c[1]]), [['L', W.landsT]]).map(c => `<button class="chip" data-colf="${c[0]}" aria-pressed="${st.colf === c[0]}">${c[1]}</button>`).join('')}</div>
    <select id="fmtf" aria-label="${W.playIn}" style="margin-top:8px;min-height:38px;font-size:15px"><option value="">${W.anyPlay}</option>${FORMATS.filter(f => f[0] !== 'casual').map(f => `<option value="${f[0]}" ${st.fmtf === f[0] ? 'selected' : ''}>${W.okFor(f[1])}</option>`).join('')}</select></div>
   <div class="pad" style="padding-top:6px;padding-bottom:0"><div class="row"><p class="mono mute" style="flex:1">${W.summary(owned().length, new Set(owned().map(c => rootOf(c.set))).size)}</p><button class="lnk" data-act="random">${W.random}</button></div><div id="mostly">${mostly()}</div></div><div id="body"></div>`);
  viewRedraw = drawCards; drawCards();
}
const worthOf = c => Math.max(+(c.usd || 0), c.foil ? +(c.usdFoil || 0) : 0);
function groupOf(c, s) {
  if (s === 'set') return [c.released + c.set, c.setName || c.set];
  if (s === 'color') { const k = isLand(c) ? 'L' : colorKey(c.colors || []); const order = k === 'L' ? 9 : k.length === 0 ? 8 : k.length > 1 ? 7 : 'WUBRG'.indexOf(k); return [String(order), k === 'L' ? W.landsT : k.length === 0 ? 'Colorless' : k.length > 1 ? 'More than one color' : COLORS.find(x => x[0] === k)[1]]; }
  if (s === 'type') { const k = kind(c); return [{ creature: '0', spell: '1', land: '2' }[k], { creature: W.creatures, spell: W.spells, land: W.landsT }[k]]; }
  if (s === 'cost') { if (isLand(c)) return ['99', W.landsT]; const n = Math.min(7, Math.round(c.cost || 0)); return [pad(n), n >= 7 ? 'Costs 7 or more' : 'Costs ' + n]; }
  if (s === 'rarity') { const r = RARITY[c.rarity] ?? 9; return [String(9 - r), c.rarity ? c.rarity[0].toUpperCase() + c.rarity.slice(1) : 'Other']; }
  return ['', ''];
}
function drawCards() {
  const out = $('#body'); if (!out) return;
  const rc = $('#recent');
  if (rc) { const at = c => c.touched || c.added || 0, recent = !st.q && !st.colf && !st.fmtf && owned().length > 6 ? owned().sort((a, b) => at(b) - at(a)).slice(0, 18) : []; rc.innerHTML = recent.length ? `<div class="band" style="margin-top:12px"><span class="mono">${W.justAdded}</span></div><div class="recent">${recent.map(c => `<button class="rc" data-peek="${esc(c.id)}" aria-label="${esc(c.name)}">${face(c, { heart: false })}</button>`).join('')}</div>` : ''; }
  const cnt = $('header .hrow .mono'); if (cnt) cnt.textContent = ownedCount() ? W.count(ownedCount()) : '';
  let list = owned().filter(c => matchQ(c, st.q)).filter(c => !st.colf || (st.colf === 'L' ? isLand(c) : !isLand(c) && (c.colors || []).includes(st.colf))).filter(c => !st.fmtf || (c.legal && c.legal[st.fmtf]));
  const s = st.sort, byName = (a, b) => a.name.localeCompare(b.name);
  const cmp = { added: (a, b) => (b.touched || b.added || 0) - (a.touched || a.added || 0), name: byName, qty: (a, b) => total(b) - total(a) || byName(a, b), worth: (a, b) => worthOf(b) - worthOf(a) || byName(a, b) }[s]
    || ((a, b) => { const ga = groupOf(a, s)[0], gb = groupOf(b, s)[0]; return s === 'set' ? gb.localeCompare(ga) || (parseInt(a.num) || 0) - (parseInt(b.num) || 0) : ga.localeCompare(gb) || byName(a, b); });
  list.sort(cmp);
  if (!list.length) { out.innerHTML = `<p class="hint pad">${W.nothingMatches}</p>`; return; }
  const sub = c => s === 'worth' && worthOf(c) >= 1 ? '$' + Math.round(worthOf(c)) : undefined;
  if (st.look === 'pages') {
    const pages = Math.ceil(list.length / 6); st.page = Math.min(Math.max(0, st.page), pages - 1);
    const pg = list.slice(st.page * 6, st.page * 6 + 6);
    out.innerHTML = `<div class="pnav"><button data-pg="${st.page - 1}" data-to="${st.page - 1}" ${st.page ? '' : 'disabled'} aria-label="Previous page">‹</button><span class="mono">${W.page(st.page + 1, pages)}</span><button data-pg="${st.page + 1}" data-to="${st.page + 1}" ${st.page < pages - 1 ? '' : 'disabled'} aria-label="Next page">›</button></div><div class="page">${pg.map(c => tile(c, { one: true, sub: sub(c) })).join('')}</div>`;
    return;
  }
  let html = '', cur = null, buf = [];
  const flush = () => { if (!buf.length) return; html += st.look === 'list' ? buf.map(c => row(c)).join('') : `<div class="grid">${buf.map(c => tile(c, { one: true, sub: sub(c) })).join('')}</div>`; buf = []; };
  for (const c of list) { const g = groupOf(c, s)[1]; if (g !== cur) { flush(); cur = g; if (g) html += `<div class="band"><span class="mono">${esc(g)}</span></div>`; } buf.push(c); }
  flush(); out.innerHTML = html;
}

/* ---------- one card ---------- */
async function cardView(id) {
  head(`<div class="hrow">${backBtn()}<span style="flex:1"></span></div>`);
  let c = cards.get(id) || known.get(id);
  if (!c) { main(`<p class="hint pad"><span class="spin"></span> ${W.searching}</p>`); c = await cardById(id).catch(() => null); if (route().arg !== id) return; }
  if (!c) { main(`<p class="hint pad">${W.offline}</p>`); return; }
  const mine = cards.get(id), q = mine?.qty || 0, f = mine?.foil || 0, n = q + f;
  const words = [...new Set((c.keywords || []).map(k => Object.keys(KEYWORDS).find(w => k.toLowerCase().startsWith(w.toLowerCase()))).filter(Boolean))];
  const ok = FORMATS.filter(x => x[0] !== 'casual' && c.legal && c.legal[x[0]]);
  const inDecks = [...decks.values()].map(d => [d, d.list.find(e => e.c.o === c.o)]).filter(x => x[1]);
  const hasPic = !!(okImg(c.imgBig || c.img)), own = PICS.get(c.id);
  main(`<div class="pad" style="display:grid;justify-items:center;gap:14px;padding-top:20px">
    <button class="tile" data-act="zoomthis" data-id="${esc(c.id)}" aria-label="${W.seeBig}" style="width:min(64%,300px);position:relative">${face(c, { big: true, heart: false })}${mine?.heart ? heartSVG('heart big') : ''}</button>
    ${hasPic ? '' : `<div class="row"><button data-act="addpic" data-id="${esc(c.id)}">${own ? W.picChange : W.picAdd}</button><button data-act="pastepic" data-id="${esc(c.id)}">${W.picPaste}</button>${own ? `<button class="plain" data-act="rmpic" data-id="${esc(c.id)}">${W.remove}</button>` : ''}</div>`}
    <div style="text-align:center"><h2>${esc(c.name)}</h2><p class="mute" style="margin-top:4px">${esc(c.type)}</p><p class="mono mute" style="margin-top:4px">${esc(c.setName || '')} · ${esc(c.num || '')}</p>${worthTag(c, f > 0 && !q) ? `<p style="margin-top:10px">${worthTag(c, f > 0 && !q)}</p>` : ''}</div>
    ${n ? `<div class="row" style="gap:14px"><span class="own">${W.inCollection}</span>${stepper(`data-bump="${esc(c.id)}"`, n)}</div>` : `<button class="pri bigadd" data-bump="${esc(c.id)}" data-by="1">${W.addToCollection}</button>`}
    <div class="row" style="flex-wrap:wrap;justify-content:center"><button data-act="heart" data-id="${esc(c.id)}" aria-pressed="${!!mine?.heart}">${mine?.heart ? '♥ ' + W.heartOn : '♡ ' + W.heartOn}</button><button data-act="todeck" data-id="${esc(c.id)}">${W.addToDeck}</button>${n ? '' : `<button data-act="want" data-id="${esc(c.id)}" aria-pressed="${!!mine?.want}">${mine?.want ? W.wanted : W.want}</button>`}</div>
   </div>
   ${n ? `<div class="sec"><div class="row"><span class="mono mute" style="flex:1">${W.shiny}</span>${stepper(`data-bump="${esc(c.id)}" data-foil="1"`, f, 'sm')}</div></div>` : ''}
   ${c.text ? `<div class="sec"><span class="mono">${W.says}</span><p style="font-size:15px;white-space:pre-line">${esc(c.text)}</p>${words.length ? `<div class="chips" style="margin-top:10px">${words.map(w => why(w, KEYWORDS[w])).join('')}</div><div id="expl"></div>` : ''}</div>` : words.length ? `<div class="sec"><span class="mono">${W.words}</span><div class="chips">${words.map(w => why(w, KEYWORDS[w])).join('')}</div><div id="expl"></div></div>` : ''}
   ${ok.length ? `<div class="sec"><span class="mono">${W.okIn}</span><div class="chips">${ok.map(x => why(x[1], x[4])).join('')}</div><div id="expl2"></div></div>` : ''}
   ${inDecks.length ? `<div class="sec"><span class="mono">${W.inDecks}</span>${inDecks.map(([d, e]) => `<button data-go="deck/${esc(d.id)}" style="margin:0 8px 8px 0">${esc(d.name)} ×${e.n}</button>`).join('')}</div>` : ''}
   <div class="sec"><div class="opts"><button data-go="set/${esc(c.set)}">${W.seeSet}</button><button data-act="prints" data-id="${esc(c.id)}">${W.showPrints}</button></div><div id="prints"></div></div>`);
}
async function showPrints(id) {
  const c = await cardById(id).catch(() => null), out = $('#prints'); if (!c || !out) return;
  out.innerHTML = `<p class="hint" style="margin-top:10px"><span class="spin"></span> ${W.searching}</p>`;
  try { const list = (await searchCards('oracleid:' + c.o + ' game:paper', 60)).filter(x => x.id !== id); out.innerHTML = list.length ? `<div class="grid g4" style="padding:12px 0 0">${list.map(x => tile(x, { sub: (x.setName || '') })).join('')}</div>` : `<p class="hint" style="margin-top:10px">${W.noResults}</p>`; }
  catch (e) { out.innerHTML = `<p class="hint" style="margin-top:10px">${W.offline}</p>`; }
}
function deckPickSheet(id) {
  const list = [...decks.values()].sort((a, b) => b.updated - a.updated);
  $('#sheet').innerHTML = `<div class="dh"><h2>${W.putIn}</h2><button class="menu" data-act="close" aria-label="Close">✕</button></div><div class="db"><div class="opts">${list.map(d => `<button data-act="putin" data-id="${esc(id)}" data-deck="${esc(d.id)}">${esc(d.name)}</button>`).join('')}<button class="pri" data-act="newdeck" data-card="${esc(id)}">${W.newDeck}</button></div></div>`;
  $('#sheet').showModal();
}

/* ---------- Sets ---------- */
async function setsView() {
  head(title(W.cards) + homeSeg('sets') + `<label class="search"><span aria-hidden="true">⌕</span><input id="sf" type="search" placeholder="${W.findSet}" autocomplete="off"></label>`);
  main('<div id="setlist"></div>'); drawSets('');
  try { await allSets(); } catch (e) { if (route().v === 'sets' && !SETS) main(`<p class="hint pad">${W.offline}</p>`); return; }
  if (route().v === 'sets') drawSets($('#sf')?.value || '');
}
function setRow(s, n) { return `<button class="lr setrow" data-go="set/${esc(s.code)}">${s.icon ? `<img class="seticon" src="${s.icon}" alt="" loading="lazy">` : '<span></span>'}<div><h3>${esc(s.name)}</h3><span class="mono mute">${esc((s.at || '').slice(0, 4))} · ${esc(s.code)}</span></div><span class="r">${n ? `<span class="own">${W.setHave(n, s.all || s.n)}</span>` : (s.all || s.n)}</span></button>`; }
/* Every set, grouped by year (newest first), with a quiet line to jump to a year. */
function drawSets(q) {
  const out = $('#setlist'); if (!out) return;
  if (!SETS) { out.innerHTML = `<p class="hint pad"><span class="spin"></span> ${W.searching}</p>`; return; }
  const mine = {}; for (const c of owned()) { const k = rootOf(c.set); mine[k] = (mine[k] || 0) + 1; }
  const list = SETS.filter(s => !s.into && (!q || norm(q).split(' ').every(w => (' ' + norm(s.name + ' ' + s.code + ' ' + s.at.slice(0, 4) + ' ' + (s.kn || '') + ' ' + (s.kids || []).join(' '))).includes(' ' + w)))).sort((a, b) => b.at.localeCompare(a.at));
  const yours = list.filter(s => mine[s.code]);
  const years = new Map(); for (const s of list) { const y = s.at.slice(0, 4) || W.other; if (!years.has(y)) years.set(y, []); years.get(y).push(s); }
  let h = yours.length && !q ? `<div class="band"><span class="mono">${W.yourSets}<b>${yours.length}</b></span></div>${yours.map(s => setRow(s, mine[s.code])).join('')}` : '';
  h += `<div class="band"><span class="mono">${W.allSets}<b>${list.length || ''}</b></span></div>`;
  if (!list.length) h += `<p class="hint pad">${W.noResults}</p>`;
  else {
    if (!q && years.size > 1) h += `<div class="jump"><span class="mono mute jlabel">${W.jumpTo}</span><div class="jstrip">${[...years.keys()].map(y => `<button class="jword" data-yearjump="${esc(y)}">${esc(y)}</button>`).join('')}</div></div>`;
    h += [...years.entries()].map(([y, xs]) => `<div class="band ser" data-year="${esc(y)}"><span class="mono">${esc(y)}<b>${xs.length}</b></span></div><div>${xs.map(s => setRow(s, mine[s.code])).join('')}</div>`).join('');
  }
  out.innerHTML = h;
}
/* One set: every card in number order, the ones you're missing faded. Tap any card for its drawer. */
const setTile = c => { const n = total(cards.get(c.id)); return `<button class="tile" data-peek="${esc(c.id)}" data-col="${isLand(c) ? 'L' : (c.colors || []).length > 1 ? 'M' : (c.colors || [])[0] || 'C'}" data-rar="${esc(c.rarity)}">${face(c, { qty: true, one: true, miss: !n, label: c.num })}</button>`; };
async function setView(arg) {
  await allSets().catch(() => {});
  const code = rootOf(arg), fam = familyOf(code);
  const s = setOf(code) || { code, name: code.toUpperCase(), n: 0 };
  head(`<div class="hrow">${backBtn('‹ ' + W.sets)}<span style="flex:1"></span></div><div class="hrow" style="margin-top:6px"><h1 style="font-size:26px">${esc(s.name)}</h1><span class="mono mute" id="sethave"></span></div>
   <label class="search"><span aria-hidden="true">⌕</span><input id="insetq" type="search" placeholder="${W.findInSet}" autocomplete="off"></label>`);
  main(`<p class="hint pad"><span class="spin"></span> ${W.loadingSet}</p>`);
  let list; try { list = await setCards(code); } catch (e) { main(`<p class="hint pad">${W.offline}</p>`); return; }
  if (route().arg !== arg) return;
  const secName = c => c === code ? W.mainSet : (setOf(c)?.name || c.toUpperCase()).replace(new RegExp('^' + s.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '[:\\s]+', 'i'), '') || W.mainSet;
  const JS = fam.length > 1 ? fam.slice(1).filter(c => list.some(x => x.set === c)) : [];
  const JC = [['W', COLORS[0][2], 'White'], ['U', COLORS[1][2], 'Blue'], ['B', COLORS[2][2], 'Black'], ['R', COLORS[3][2], 'Red'], ['G', COLORS[4][2], 'Green'], ['M', 'linear-gradient(135deg,#e7cf6a 50%,#b79ad3 50%)', 'More than one color'], ['C', '#c8cdd1', 'Colorless']].filter(j => list.some(c => !isLand(c) && (j[0] === 'M' ? (c.colors || []).length > 1 : j[0] === 'C' ? !(c.colors || []).length : (c.colors || []).length === 1 && c.colors[0] === j[0])));
  const JR = [['mythic', 'Mythic'], ['rare', 'Rare']].filter(j => list.some(c => c.rarity === j[0]));
  main(`<div class="tools"><div class="seg" role="group">${[[false, W.wholeSet], [true, W.onlyMine]].map(([v, l]) => `<button data-setmine="${v}" aria-pressed="${!!st.setMine === v}">${l}</button>`).join('')}</div></div>
   <div class="jump"><span class="mono mute jlabel">${W.jumpTo}</span><div class="jstrip">${JC.map(j => `<button class="jdot" data-jump="col|${j[0]}" aria-label="${j[2]}" style="background:${j[1]}"></button>`).join('')}${list.some(isLand) ? `<button class="jword" data-jump="col|L">${W.landsT}</button>` : ''}${JR.map(j => `<button class="jword" data-jump="rar|${j[0]}">${j[1]}</button>`).join('')}${JS.map(c => `<button class="jword" data-jump="sec|${esc(c)}">${esc(secName(c))}</button>`).join('')}</div></div><div id="setbody"></div>`);
  const draw = () => {
    const q = $('#insetq')?.value || '', shown = list.filter(c => (!st.setMine || total(cards.get(c.id))) && matchQ(c, q));
    const grid = xs => `<div class="grid g4" style="padding-top:6px">${xs.map(setTile).join('')}</div>`;
    const secs = JS.length ? fam.map(c => [c, shown.filter(x => x.set === c)]).filter(x => x[1].length) : [];
    $('#setbody').innerHTML = shown.length ? (secs.length ? secs.map(([c, xs]) => `<div class="band" data-sec="${esc(c)}"><span class="mono">${esc(secName(c))}<b>${xs.length}</b></span></div>${grid(xs)}`).join('') : grid(shown)) : `<p class="hint pad">${st.setMine && !q ? W.noneMine : W.nothingMatches}</p>`;
    const e = $('#sethave'); if (e) e.textContent = W.setHave(list.filter(c => total(cards.get(c.id))).length, list.length);
    if (peekId) markPeeked(peekId);
  };
  viewRedraw = draw; draw();
}
/* Jump: scroll to the first card of that color or rarity and flash it. Never re-sorts the page. */
function jumpTo(v) {
  const [k, val] = v.split('|');
  if (k === 'sec') { const h = $$('#setbody .band').find(e => e.dataset.sec === val); if (!h) return toast(W.noneHere); return window.scrollTo({ top: h.getBoundingClientRect().top + window.scrollY - ($('#hdr')?.offsetHeight || 0) - 6, behavior: 'smooth' }); }
  const t = $$('#setbody .tile').find(e => (k === 'col' ? e.dataset.col : e.dataset.rar) === val);
  if (!t) return toast(W.noneHere);
  window.scrollTo({ top: t.getBoundingClientRect().top + window.scrollY - 150, behavior: 'smooth' });
  $$('#setbody .tile').filter(e => (k === 'col' ? e.dataset.col : e.dataset.rar) === val).slice(0, 12).forEach(e => { e.classList.remove('flash'); void e.offsetWidth; e.classList.add('flash'); });
}

/* ---------- Decks ---------- */
function decksView() {
  head(title(W.decks));
  const list = [...decks.values()].sort((a, b) => b.updated - a.updated);
  main((list.length ? list.map(d => { const s = deckStats(d), f = fmt(d.format); return `<button class="lr" data-go="deck/${esc(d.id)}" style="grid-template-columns:1fr auto"><div><h3 style="font-size:19px">${esc(d.name)}</h3><span class="mono mute">${dots([...s.cols])} &nbsp;${esc(f[1])}${NICK[s.key] ? ' · ' + esc(NICK[s.key][0]) : ''}</span></div><span class="r">${s.n} / ${f[2]}</span></button>`; }).join('') : `<div class="empty"><p>${W.noDecks}</p></div>`)
    + `<div class="pad"><button class="pri bigbtn" data-act="newdeck">${W.newDeck}</button></div>`);
}
function deckSheet(id, cardId) {
  const d = decks.get(id);
  $('#sheet').innerHTML = `<div class="dh"><h2>${d ? W.renameDeck : W.newDeck.replace('+ ', '')}</h2><button class="menu" data-act="close" aria-label="Close">✕</button></div><div class="db">
   <label class="f">${W.deckName}<input id="dn" value="${esc(d?.name || '')}" placeholder="${W.deckNameHint}" autocomplete="off" maxlength="40"></label>
   <div><span class="mono mute">${W.format}</span><div class="fmt" style="margin-top:8px">${FORMATS.map(f => `<label><input type="radio" name="df" value="${f[0]}" ${(d?.format || 'casual') === f[0] ? 'checked' : ''}><span><b>${f[1]}</b><small>${f[4]}</small></span></label>`).join('')}</div></div>
   ${d ? `<button class="plain" data-act="deldeck" data-id="${esc(d.id)}" style="color:var(--coralt)">${W.deleteDeck}</button>` : ''}</div>
   <div class="foot"><button data-act="close">${W.cancel}</button><button class="pri" data-act="savedeck" data-id="${esc(id || '')}" data-card="${esc(cardId || '')}">${d ? W.save : W.create}</button></div>`;
  $('#sheet').showModal();
}
function deckRow(d, e, f) {
  const have = haveOf(e.c.o), need = isBasic(e.c) ? '' : W.haveN(have, e.n);
  const lead = f[0] === 'commander' && /Legendary/.test(e.c.type) && /Creature/.test(e.c.type);
  return `<div class="dr"><button class="tile" data-card="${esc(e.c.id)}">${face(e.c, { heart: false })}</button><div><button class="nm" data-card="${esc(e.c.id)}">${esc(e.c.name)}${d.leader === e.c.o ? ` <span class="lbl">${W.leader}</span>` : ''}</button>${need ? `<span class="sub">${need}</span>` : ''}${lead ? ` <button class="plain" data-act="leader" data-deck="${esc(d.id)}" data-o="${esc(e.c.o)}" style="font-size:12px;min-height:24px">${d.leader === e.c.o ? W.unLeader : W.makeLeader}</button>` : ''}</div>${stepper(`data-deckbump="${esc(d.id)}" data-o="${esc(e.c.o)}"`, e.n, 'sm')}</div>`;
}
function deckView(id) {
  const d = decks.get(id); if (!d) { location.hash = 'decks'; return; }
  const s = deckStats(d), f = fmt(d.format), nick = NICK[s.key];
  head(`<div class="hrow">${backBtn('‹ ' + W.decks)}<span style="flex:1"></span><button class="chip" data-act="editdeck" data-id="${esc(id)}" aria-pressed="true">${esc(f[1])}</button></div>
   <div class="hrow" style="margin-top:8px"><h1>${esc(d.name)}</h1></div><div class="row" style="margin-top:8px">${dots([...s.cols])}${nick ? `<button class="why" data-why3="${esc(nick[1])}" aria-expanded="false">${esc(nick[0])}</button>` : ''}</div><div id="expl3"></div>`);
  const landOff = s.full && Math.abs(s.lands - s.landGoal) > 2, cheapOff = s.full && s.cheap < s.cheapGoal;
  const pics = st.deckLook !== 'list';
  const dtile = e => { e.c.id && known.set(e.c.id, known.get(e.c.id) || e.c); const have = isBasic(e.c) ? 99 : haveOf(e.c.o); return `<button class="tile" data-peek="${esc(e.c.id)}">${face(e.c, { qty: true, one: true, n: e.n, heart: false, miss: !have })}${have && have < e.n ? `<div class="n" style="color:var(--coralt)">${W.haveN(have, e.n)}</div>` : ''}</button>`; };
  const groups = [['creature', W.creatures], ['spell', W.spells], ['land', W.landsT]].map(([k, label]) => { const es = d.list.filter(e => kind(e.c) === k).sort((a, b) => a.c.cost - b.c.cost || a.c.name.localeCompare(b.c.name)); const n = es.reduce((t, e) => t + e.n, 0); return es.length ? `<div class="band"><span class="mono">${label}<b>${n}</b></span></div>${pics ? `<div class="grid g4">${es.map(dtile).join('')}</div>` : es.map(e => deckRow(d, e, f)).join('')}` : ''; }).join('');
  const curve = [1, 2, 3, 4, 5, 6].map(k => d.list.filter(e => !isLand(e.c) && (k === 1 ? e.c.cost <= 1 : k === 6 ? e.c.cost >= 6 : Math.round(e.c.cost) === k)).reduce((t, e) => t + e.n, 0)), cmax = Math.max(1, ...curve);
  viewRedraw = () => deckView(id);;
  const miss = s.missing.reduce((t, m) => t + m.need, 0);
  main(`<div class="pad"><div class="meter">
     <button data-why2="${esc(W.sizeWhat(f[2], f[1]))}"><b>${s.n}</b><span>${W.ofN(f[2])}</span></button>
     <button class="${landOff ? 'off' : ''}" data-why2="${esc(W.landsWhat)}"><b>${s.lands}</b><span>${!s.full ? 'lands' : landOff ? (s.lands < s.landGoal ? W.landsAdd(s.landGoal - s.lands) : W.landsCut(s.lands - s.landGoal)) : W.landsOk}</span></button>
     <button class="${cheapOff ? 'off' : ''}" data-why2="${esc(W.cheapWhat)}"><b>${s.cheap}</b><span>${!s.full ? 'cheap cards' : cheapOff ? W.cheapAdd(s.cheapGoal - s.cheap) : W.cheapOk}</span></button>
    </div><div id="expl2"></div></div>
   ${s.issues.length ? `<div class="sec" style="padding-top:12px"><span class="mono" style="color:var(--coralt)">${W.issues}</span>${s.issues.slice(0, 6).map(t => `<p style="font-size:14px">${esc(t)}</p>`).join('')}</div>` : ''}
   ${s.n - s.lands > 0 ? `<div class="pad" style="padding-top:0"><div class="row"><span class="mono mute" style="flex:1">${W.costs}</span>${why(W.whatsThis, W.costsWhat)}</div><div class="curve">${curve.map((v, i) => `<div><i style="height:${Math.round(v / cmax * 100)}%"></i><b>${v || ''}</b></div>`).join('')}</div><div class="curve-x mono mute">${['1', '2', '3', '4', '5', '6+'].map(x => `<span>${x}</span>`).join('')}</div><div id="expl"></div></div>` : ''}
   <div class="pad" style="padding-bottom:4px"><button class="pri bigbtn" data-go="play/${esc(id)}">${W.tryHand}</button></div>
   <div class="pad row" style="flex-wrap:wrap"><button data-act="pickmine" data-id="${esc(id)}">${W.addFromMine}</button><button data-act="search" data-deck="${esc(id)}">${W.addBySearch}</button></div>
   <div class="pad" style="padding-top:0"><span class="mono mute">${W.basics}</span><div class="chips" style="margin-top:6px">${BASICS.map((b, i) => `<button class="chip" data-basic="${b}" data-deck="${esc(id)}"><span class="dots"><i style="background:${COLORS[i][2]}"></i></span>&nbsp;+ ${b}</button>`).join('')}</div></div>
   ${d.list.length ? `<div class="tools"><div class="seg">${[['pics', W.pictures], ['list', W.list]].map(([v, l]) => `<button data-decklook="${v}" aria-pressed="${(pics ? 'pics' : 'list') === v}">${l}</button>`).join('')}</div><span class="hint" style="flex:1">${pics ? W.deckPicsHint : ''}</span></div>` : ''}
   ${groups || `<p class="hint pad">${W.emptyDeck}</p>`}
   ${miss ? `<div class="sec" style="margin-top:14px"><div class="row"><span style="flex:1">${W.missing(miss)}</span><button data-act="sharemiss" data-id="${esc(id)}">${W.shareList}</button><button data-act="misswant" data-id="${esc(id)}">${W.missingToWants}</button></div></div>` : ''}`);
}
function pickSheet(deckId) {
  const d = decks.get(deckId); if (!d) return;
  const list = owned().sort((a, b) => kind(a).localeCompare(kind(b)) || a.cost - b.cost || a.name.localeCompare(b.name));
  const seen = new Set(), uniq = list.filter(c => !seen.has(c.o) && seen.add(c.o));
  $('#dlg').innerHTML = `<div class="dh"><h2>${W.pickTitle}</h2><button class="pri" data-act="close">${W.done}</button></div><p class="hint pad">${W.pickNote}</p>
   <div class="grid g4">${uniq.map(c => { const e = d.list.find(x => x.c.o === c.o); return `<button class="tile" data-pick="${esc(c.id)}" data-deck="${esc(deckId)}">${face(c, { qty: true, one: true, n: e ? e.n : 0, heart: false, mark: false })}</button>`; }).join('') || `<p class="hint">${W.emptyCards}</p>`}</div>`;
  $('#dlg').showModal();
}

/* ---------- Try a hand: learn by doing ---------- */
let pl = null;
function deal(id) {
  const d = decks.get(id); const lib = [];
  for (const e of d.list) for (let i = 0; i < e.n; i++) lib.push(e.c);
  for (let i = lib.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [lib[i], lib[j]] = [lib[j], lib[i]]; }
  pl = { id, lib, hand: lib.splice(0, 7), table: [], turn: 1, land: false, hint: lib.length + 7 < 7 ? W.hSmall : W.hStart };
}
function playView(id) {
  const d = decks.get(id); if (!d) { location.hash = 'decks'; return; }
  if (!pl || pl.id !== id) deal(id);
  head(`<div class="hrow"><h1 style="font-size:26px">${esc(d.name)}</h1><span class="mono mute">${W.turn(pl.turn)}</span><button data-act="back">${W.done}</button></div>`);
  const pc = (c, i, where, tapped) => `<button class="pc ${tapped ? 'tap' : ''}" data-play="${where}" data-i="${i}" aria-label="${esc(c.name)}">${face(c, { heart: false })}</button>`;
  main(`<div class="band"><span class="mono">${W.table}</span></div><div class="tbl">${pl.table.map((t, i) => pc(t.c, i, 'table', t.tapped)).join('')}</div>
   <div class="hintbar" role="status">${esc(pl.hint)}</div>
   <div class="band"><span class="mono">${W.hand}<b>${pl.hand.length}</b></span></div><div class="handrow">${pl.hand.map((c, i) => pc(c, i, 'hand')).join('')}</div>
   <p class="hint pad">${W.deckLeft(pl.lib.length)}</p><div style="height:90px"></div>
   <div class="playfoot"><button data-act="newhand">${W.newHand}</button><button class="pri" style="flex:1" data-act="nextturn">${W.nextTurn}</button></div>`);
}
function playCard(i) {
  const c = pl.hand[i]; if (!c) return;
  if (isLand(c)) {
    if (pl.land) { pl.hint = W.hLandAlready; return; }
    pl.hand.splice(i, 1); pl.table.push({ c, tapped: false }); pl.land = true; pl.hint = W.hLand; return;
  }
  const free = pl.table.filter(t => isLand(t.c) && !t.tapped), need = Math.round(c.cost || 0);
  if (free.length < need) { pl.hint = W.hCant(need, free.length); return; }
  free.slice(0, need).forEach(t => t.tapped = true);
  pl.hand.splice(i, 1); pl.table.push({ c, tapped: false });
  pl.hint = need ? W.hCast(c.name, need) : W.hFree(c.name);
}
function nextTurn() {
  pl.table.forEach(t => t.tapped = false); pl.land = false; pl.turn++;
  if (pl.lib.length) { pl.hand.push(pl.lib.shift()); pl.hint = W.hNext; } else pl.hint = W.hEmpty;
}

/* ---------- Wants ---------- */
const extraOf = c => isBasic(c) ? 0 : Math.max(0, total(c) - 4);
const wantList = () => [...cards.values()].filter(c => c.want && !total(c)).sort((a, b) => a.name.localeCompare(b.name));
const extraList = () => owned().filter(c => extraOf(c) && (!st.tradeWorth || priceOf(c))).sort((a, b) => priceOf(b) - priceOf(a) || a.name.localeCompare(b.name));
function wantsView() {
  head(title(W.trade) + `<div class="seg homeseg">${[['wants', W.wants], ['extras', W.extras]].map(([k, l]) => `<button data-tradetab="${k}" aria-pressed="${st.tradeTab === k}">${l}</button>`).join('')}</div>`);
  viewRedraw = wantsView;
  if (st.tradeTab === 'extras') {
    const list = extraList(), any = owned().some(extraOf);
    main(`<p class="hint pad">${W.extrasNote}</p>${any ? `<div class="pad row" style="padding-top:0"><button class="chip" data-act="tradeworth" aria-pressed="${!!st.tradeWorth}">${W.worth1}</button><span class="sp"></span><button data-act="shareextras">${W.shareList}</button></div>` : ''}`
      + (list.length ? list.map(c => row(c, `<span class="own">${W.nExtra(extraOf(c))}</span>${worthTag(c) ? ' ' + worthTag(c) : ''}`)).join('') : `<div class="empty"><p>${any ? W.nothingMatches : W.noExtras}</p></div>`));
    return;
  }
  const list = wantList();
  main(list.length ? `<div class="pad row"><p class="hint" style="flex:1">${W.wantsNote}</p><button data-act="sharewants">${W.shareList}</button></div>` + list.map(c => `<div class="dr" style="grid-template-columns:42px 1fr auto"><button class="tile" data-peek="${esc(c.id)}" style="width:42px">${face(c, { heart: false })}</button><button class="nm" data-peek="${esc(c.id)}">${esc(c.name)}<br><span class="mono mute">${esc(c.setName || '')}</span></button><button data-got="${esc(c.id)}">${W.got}</button></div>`).join('') : `<div class="empty"><p>${W.noWants}</p></div>`);
}
async function shareText(title, lines) {
  if (!lines.length) return toast(W.nothingToShare);
  const text = title + ':\n' + lines.join('\n');
  try { if (navigator.share) await navigator.share({ title, text }); else { await navigator.clipboard.writeText(text); toast(W.copied); } }
  catch (e) { if (e && e.name === 'AbortError') return; try { await navigator.clipboard.writeText(text); toast(W.copied); } catch (e2) { toast(W.oops); } }
}

/* ---------- Search tab: look through every card ---------- */
let pageQ = '', pageList = [], pageChips = [], pT = null;
function searchView() {
  head(title(W.searchTab) + `<label class="search"><span aria-hidden="true">⌕</span><input id="pq" type="search" placeholder="${W.searchHint}" value="${esc(pageQ)}" autocomplete="off" autocorrect="off" enterkeyhint="search"></label>`);
  main(`<div class="understood" id="pund" style="padding-top:10px"></div><div id="pres"></div>`);
  viewRedraw = drawPageResults; drawPageResults();
  const i = $('#pq'); i.oninput = () => { clearTimeout(pT); pT = setTimeout(() => runPageSearch(i.value), 450); };
  if (!pageQ && !('ontouchstart' in window)) i.focus();
}
function drawPageResults() {
  const out = $('#pres'); if (!out) return;
  $('#pund').innerHTML = pageChips.map(c => `<span>${esc(c)}</span>`).join('');
  out.innerHTML = !pageQ ? `<p class="hint pad">${W.searchTip}</p>` : pageList.length ? pageList.slice(0, 150).map(resultRow).join('') : `<p class="hint pad">${W.noResults}</p>`;
  if (peekId) markPeeked(peekId);
}
async function runPageSearch(q) {
  q = q.trim(); const out = $('#pres'); if (!out) return;
  if (q.length < 2) { pageQ = ''; pageList = []; pageChips = []; return drawPageResults(); }
  out.innerHTML = `<p class="hint pad"><span class="spin"></span> ${W.searching}</p>`;
  try { const r = await findCards(q); if ($('#pq')?.value.trim() !== q) return; pageQ = q; pageList = r.list; pageChips = r.chips; drawPageResults(); }
  catch (e) { out.innerHTML = `<p class="hint pad">${W.offline}</p>`; }
}

/* ---------- Open a pack: add the cards, then see what you got ---------- */
function packStart() { st.pack = { at: Date.now(), items: {} }; prefs(); if ($('#sheet').open) $('#sheet').close(); drawPackBar(); toast(W.packStarted); }
const packN = p => Object.values(p.items || {}).reduce((a, b) => a + b, 0);
function drawPackBar() {
  let b = $('#packbar');
  if (!st.pack) { if (b) b.hidden = true; document.body.classList.remove('packing'); return; }
  if (!b) { b = document.createElement('div'); b.id = 'packbar'; b.className = 'packbar'; document.body.appendChild(b); }
  b.hidden = false; document.body.classList.add('packing');
  b.innerHTML = `<span><b>${W.packOpen}</b> · ${W.count(packN(st.pack))}</span><span class="sp"></span><button class="lnk" data-act="packcancel">${W.cancel}</button><button class="pri" data-act="packdone">${W.done}</button>`;
}
function packDone() {
  const p = st.pack, n = p ? packN(p) : 0;
  if (n) st.pulls = [{ at: p.at, items: p.items }, ...(st.pulls || [])].slice(0, 40);
  st.pack = null; prefs(); drawPackBar();
  if (n) pullSheet(st.pulls[0]); else toast(W.packEmpty);
}
function pullSheet(pl) {
  const items = Object.entries(pl.items).map(([id, n]) => ({ c: cardOf(id), n })).filter(x => x.c);
  const score = c => priceOf(c) * 100 + (RARITY[c.rarity] ?? 0), best = items.slice().sort((a, b) => score(b.c) - score(a.c))[0];
  $('#sheet').innerHTML = `<div class="dh"><h2>${W.youOpened(items.reduce((a, x) => a + x.n, 0))}</h2><button class="menu" data-act="close" aria-label="${W.close}">✕</button></div>
   <div class="db"><p class="mute">${esc([...new Set(items.map(x => setOf(rootOf(x.c.set))?.name || x.c.setName))].join(', '))} · ${new Date(pl.at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</p>
   ${best && (priceOf(best.c) || (RARITY[best.c.rarity] ?? 0) >= 2) ? `<p>${W.bestCard(esc(best.c.name))} ${worthTag(best.c)}</p>` : ''}
   <div class="grid g4" style="padding:0">${items.map(({ c, n }) => `<button class="tile" data-card="${esc(c.id)}">${face(c, { qty: true, n, heart: false })}</button>`).join('')}</div></div>`;
  if (!$('#sheet').open) $('#sheet').showModal();
}
function pullsSheet() {
  const ps = st.pulls || [];
  $('#sheet').innerHTML = `<div class="dh"><h2>${W.yourPacks}</h2><button class="menu" data-act="close" aria-label="${W.close}">✕</button></div>
   <div class="db">${ps.length ? '' : `<p>${W.noPacks}</p>`}<div class="opts"><button class="pri" data-act="packstart">${W.openPack}</button></div></div>
   <div>${ps.map((pl, i) => `<button class="lr" data-pull="${i}" style="grid-template-columns:1fr auto"><div><h3>${new Date(pl.at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</h3><span class="mono mute">${W.count(packN(pl))}</span></div><span class="r">›</span></button>`).join('')}</div>`;
  if (!$('#sheet').open) $('#sheet').showModal();
}
function randomCard() { const all = owned(); if (!all.length) return; const c = all[Math.floor(Math.random() * all.length)]; zoomList = [c.id]; zoomAt = 0; drawZoom(); }
/* The short guide: shown once on first open, and from the ⋯ menu. */
function helpSheet() {
  $('#sheet').innerHTML = `<div class="dh"><h2>${W.helpTitle}</h2><button class="menu" data-act="close" aria-label="${W.close}">✕</button></div><div class="db">${W.help.map(([h, t]) => `<div><b>${h}</b><p class="mute" style="margin-top:2px">${t}</p></div>`).join('')}</div><div class="foot"><span class="sp"></span><button class="pri" data-act="close">${W.gotIt}</button></div>`;
  if (!$('#sheet').open) $('#sheet').showModal();
}

/* ---------- adding: search first, sets second, camera third ---------- */
function addSheet() {
  $('#sheet').innerHTML = `<div class="dh"><h2>${W.addTitle}</h2><button class="menu" data-act="close" aria-label="Close">✕</button></div><div class="db"><div class="opts">
   <button class="pri opt" data-act="search"><b>${W.addSearch}</b><span>${W.addSearchNote}</span></button>
   <button class="opt" data-act="browse"><b>${W.addSet}</b><span>${W.addSetNote}</span></button>
   <button class="opt" data-act="scan"><b>${W.addScan}</b><span>${W.addScanNote}</span></button>
   <button class="opt" data-act="packstart"><b>${W.openPack}</b><span>${W.openPackNote}</span></button></div></div>`;
  $('#sheet').showModal();
}
let sT = null, searchDeck = '';
function searchSheet(deckId = '') {
  searchDeck = deckId;
  $('#dlg').innerHTML = `<div class="dh"><h2>${W.addSearch}</h2><button class="pri" data-act="close">${W.done}</button></div>
   <div class="pad"><label class="search" style="margin:0"><span aria-hidden="true">⌕</span><input id="sq" type="search" placeholder="${W.searchHint}" autocomplete="off" autocorrect="off" enterkeyhint="search"></label><p class="hint" style="margin-top:8px">${W.searchTip}</p></div><div class="understood" id="und"></div><div id="sres"></div>`;
  $('#dlg').showModal();
  const i = $('#sq'); i.focus();
  i.oninput = () => { clearTimeout(sT); sT = setTimeout(() => runSearch(i.value), 450); };
}
async function runSearch(q) {
  q = q.trim(); const out = $('#sres'); if (!out) return;
  if (q.length < 2) { out.innerHTML = ''; $('#und').innerHTML = ''; return; }
  out.innerHTML = `<p class="hint pad"><span class="spin"></span> ${W.searching}</p>`;
  try {
    const { list, chips } = await findCards(q);
    if ($('#sq')?.value.trim() !== q) return;
    $('#und').innerHTML = chips.map(c => `<span>${esc(c)}</span>`).join('');
    const seen = new Set(), show = searchDeck ? list.filter(c => !seen.has(c.o) && seen.add(c.o)) : list;
    out.innerHTML = show.length ? show.slice(0, 120).map(resultRow).join('') : `<p class="hint pad">${W.noResults}</p>`;
  } catch (e) { out.innerHTML = `<p class="hint pad">${W.offline}</p>`; }
}
function resultRow(c) {
  const d = $('#dlg').open && searchDeck && decks.get(searchDeck), e = d && d.list.find(x => x.c.o === c.o);
  const n = d ? (e ? e.n : 0) : total(cards.get(c.id));
  const k = $('#dlg').open ? 'card' : 'peek';
  return `<div class="lr" data-row="${esc(c.id)}" style="cursor:default"><button class="tile" data-${k}="${esc(c.id)}" style="width:42px">${face(c, { heart: false })}</button><button class="tile" data-${k}="${esc(c.id)}"><h3>${esc(c.name)}</h3><span class="mono mute">${esc(c.setName || '')} · ${esc(c.num || '')}</span></button>
    <span class="row">${n ? `<span class="own">${d ? '×' + n : W.have(n)}</span>` : ''}<button data-quick="${esc(c.id)}" aria-label="Add one" style="min-width:48px;font-size:20px">+</button></span></div>`;
}

/* ---------- camera: read the name and the small print ---------- */
let worker = null, stream = null, running = false, feedImg = null, scanSession = 0;
let present = null, lastKey = '', stable = 0, gone = 0, scanCount = 0;
async function reader() {
  if (!worker) {
    if (!window.Tesseract) await new Promise(r => { const t = setInterval(() => { if (window.Tesseract) { clearInterval(t); r(); } }, 100); });
    worker = await Tesseract.createWorker('eng', 1, { workerPath: 'vendor/tesseract/worker.min.js', corePath: 'vendor/tesseract', langPath: 'vendor/tesseract', gzip: true, workerBlobURL: false });
  }
  return worker;
}
function guideBox() {
  if (feedImg) return { src: feedImg, x: 0, y: 0, w: feedImg.naturalWidth || feedImg.width, h: feedImg.naturalHeight || feedImg.height };
  const g = $('.guide').getBoundingClientRect(), v = $('#video'), r = v.getBoundingClientRect();
  const scale = Math.max(r.width / v.videoWidth, r.height / v.videoHeight);
  const ox = (v.videoWidth * scale - r.width) / 2, oy = (v.videoHeight * scale - r.height) / 2;
  return { src: v, x: (g.left - r.left + ox) / scale, y: (g.top - r.top + oy) / scale, w: g.width / scale, h: g.height / scale };
}
/* Draw part of a picture, clipped to the picture's own edges: some phones draw nothing at all
   when asked for pixels past the edge. */
const srcSize = s => s.videoWidth ? [s.videoWidth, s.videoHeight] : s.naturalWidth ? [s.naturalWidth, s.naturalHeight] : [s.width, s.height];
function blit(x, src, sx, sy, sw, sh, dx, dy, dw, dh) {
  const [W0, H0] = srcSize(src); if (!W0 || !H0 || sw <= 0 || sh <= 0) return;
  const kx = dw / sw, ky = dh / sh;
  const x0 = Math.max(0, sx), y0 = Math.max(0, sy), x1 = Math.min(W0, sx + sw), y1 = Math.min(H0, sy + sh);
  if (x1 - x0 < 1 || y1 - y0 < 1) return;
  x.drawImage(src, x0, y0, x1 - x0, y1 - y0, dx + (x0 - sx) * kx, dy + (y0 - sy) * ky, (x1 - x0) * kx, (y1 - y0) * ky);
}
/* A strip of the card, stretched to full contrast so dim rooms still read. */
function strip(box, fx, fy, fw, fh, outH, raw) {
  const sw = box.w * fw, sh = box.h * fh, k = outH / sh;
  const c = document.createElement('canvas'); c.width = Math.round(sw * k); c.height = outH;
  const x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
  x.fillStyle = raw ? '#000' : '#fff'; x.fillRect(0, 0, c.width, c.height);
  blit(x, box.src, box.x + box.w * fx, box.y + box.h * fy, sw, sh, 0, 0, c.width, c.height);
  try {
    const im = x.getImageData(0, 0, c.width, c.height), p = im.data, hist = new Array(256).fill(0);
    for (let i = 0; i < p.length; i += 4) { const g = (p[i] * 3 + p[i + 1] * 6 + p[i + 2]) / 10 | 0; p[i] = g; hist[g]++; }
    const px = p.length / 4; let lo = 0, hi = 255, acc = 0;
    for (let i = 0; i < 256; i++) { acc += hist[i]; if (acc > px * 0.03) { lo = i; break; } }
    acc = 0; for (let i = 255; i >= 0; i--) { acc += hist[i]; if (acc > px * 0.03) { hi = i; break; } }
    const span = Math.max(24, hi - lo);
    // raw: the small print is light on dark, so keep only the brightest marks and turn them into dark type
    for (let i = 0; i < p.length; i += 4) { let v = Math.max(0, Math.min(255, (p[i] - lo) * 255 / span)); if (raw) v = v > 185 ? 0 : 255; p[i] = p[i + 1] = p[i + 2] = v; }
    x.putImageData(im, 0, 0);
  } catch (e) {}
  return c;
}
function lev(a, b) { const m = a.length, n = b.length; if (!m || !n) return m + n; let prev = Array.from({ length: n + 1 }, (_, i) => i); for (let i = 1; i <= m; i++) { const cur = [i]; for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); prev = cur; } return prev[n]; }
const sim = (a, b) => (!a || !b) ? 0 : 1 - lev(a, b) / Math.max(a.length, b.length);
const cleanTitle = t => String(t).replace(/[^A-Za-z',\- ]/g, ' ').split(/\s+/).filter(w => w.length > 1 || /^[aAI]$/.test(w)).join(' ').trim();
/* "117/281 U" above "KTR • EN". Tiny type gets misread, so a set code is checked against the real list,
   trying the usual mix-ups (0/O, 1/I, 5/S, 8/B) before giving up. */
function fixSet(code) {
  if (!SETS || setOf(code.toLowerCase())) return code;
  const swaps = { 0: 'O', O: '0', 1: 'I', I: '1', 5: 'S', S: '5', 8: 'B', B: '8', 6: 'G', G: '6', 2: 'Z', Z: '2' };
  for (let i = 0; i < code.length; i++) { const r = swaps[code[i]]; if (r) { const t = code.slice(0, i) + r + code.slice(i + 1); if (setOf(t.toLowerCase())) return t; } }
  return SETS ? '' : code;
}
function readCorner(t) {
  const up = String(t).toUpperCase().replace(/[|]/g, 'I');
  const m = up.match(/\b([A-Z0-9]{3,5})\s*[^A-Z0-9\n]{0,3}\s*[EF][NM]\b/), num = up.match(/\b[O0]*(\d{1,4})(?:\s*\/\s*\d{1,4})?\b/);
  const set = m ? fixSet(m[1]) : '';
  return set && num ? { set, num: num[1] } : null;
}
/* The card's name: read a tall band across the top, so the card needn't sit exactly in the frame.
   Returns the likely lines, top one first. */
async function readName(w, box) {
  await w.setParameters({ tessedit_pageseg_mode: '6' });
  const r = await w.recognize(strip(box, -0.04, -0.04, 1.08, 0.28, 270));
  return String(r.data.text).split('\n').map(l => [l, cleanTitle(l)]).filter(([raw, c]) => c.replace(/[^A-Za-z]/g, '').length >= 4 && c.length >= raw.trim().length * 0.6).map(x => x[1]).slice(0, 3);
}
/* The small print: set code and number name one exact printing. */
async function readSmallPrint(w, box) {
  await w.setParameters({ tessedit_pageseg_mode: '6' });
  // wide first, in case the card sits high or low; then close in on the corner, enlarged, for very small type
  for (const a of [[-0.03, 0.8, 0.6, 0.22, 300], [0.02, 0.915, 0.46, 0.075, 220], [-0.02, 0.86, 0.5, 0.1, 260]]) {
    const r = await w.recognize(strip(box, a[0], a[1], a[2], a[3], a[4], true)), c = readCorner(r.data.text);
    if (c) return c;
  }
  return null;
}
async function lookupName(text) {
  let c = await cardByName(text);
  const words = text.split(' ');
  if (!c && words.length > 1) c = await cardByName(words.slice(0, -1).join(' '));   // stray marks read as a last word
  if (!c && words.length > 2) c = await cardByName(words.slice(1).join(' '));
  return c;
}
/* Every printing of a card, newest first. */
const printCache = new Map();
async function printsOf(card) {
  if (!printCache.has(card.o)) printCache.set(card.o, await searchCards('oracleid:' + card.o + ' game:paper', 60).catch(() => []));
  return printCache.get(card.o);
}
/* A tiny fingerprint of a picture: 16 by 22 greys, evened out for light. */
function sigOf(src, x, y, w, h) {
  const c = document.createElement('canvas'); c.width = 16; c.height = 22;
  const g = c.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#777'; g.fillRect(0, 0, 16, 22); blit(g, src, x, y, w, h, 0, 0, 16, 22);
  const p = g.getImageData(0, 0, 16, 22).data, v = new Float32Array(352); let m = 0;
  for (let i = 0; i < 352; i++) { v[i] = (p[i * 4] * 3 + p[i * 4 + 1] * 6 + p[i * 4 + 2]) / 10; m += v[i]; }
  m /= 352; let sd = 0; for (let i = 0; i < 352; i++) { v[i] -= m; sd += v[i] * v[i]; }
  sd = Math.sqrt(sd / 352) || 1; for (let i = 0; i < 352; i++) v[i] /= sd;
  return v;
}
const sigCache = new Map();
function sigOfPrint(c) {
  if (sigCache.has(c.id)) return sigCache.get(c.id);
  const p = new Promise(ok => {
    if (!c.img) return ok(null);
    const i = new Image(); i.crossOrigin = 'anonymous';
    i.onload = () => { try { ok(sigOf(i, 0, 0, i.naturalWidth, i.naturalHeight)); } catch (e) { ok(null); } };
    i.onerror = () => ok(null);
    i.src = c.img + (c.img.includes('?') ? '&' : '?') + 'match=1';
  });
  sigCache.set(c.id, p); return p;
}
/* When the small print can't be read, compare the picture with each printing and take a clear winner. */
async function matchPicture(card, box) {
  const prints = await printsOf(card);
  if (prints.length < 2 || prints.length > 40) return card;
  let cam; try { cam = sigOf(box.src, box.x, box.y, box.w, box.h); } catch (e) { return card; }
  const scored = (await Promise.all(prints.map(async p => { const s = await sigOfPrint(p); if (!s) return null; let d = 0; for (let i = 0; i < 352; i++) d += Math.abs(s[i] - cam[i]); return { p, d: d / 352 }; }))).filter(Boolean).sort((a, b) => a.d - b.d);
  if (scored.length < 2) return card;
  return scored[0].d < scored[1].d * 0.88 && scored[0].d < 0.75 ? scored[0].p : card;
}
const within = (p, ms) => Promise.race([p, new Promise(r => setTimeout(() => r(null), ms))]);
let lastCorner = '', cornerStable = 0, guessed = '', lastKeys = [], seeing = false;
async function tick() {
  const w = await reader(); const box = guideBox();
  if (!box.w || (!feedImg && !$('#video').videoWidth)) return;
  const lines = await readName(w, box), keys = lines.map(norm);
  seeing = lines.length > 0;
  if (present && keys.some(k => sim(k, present.read) >= 0.72 || sim(k, present.name) >= 0.72)) { gone = 0; return; } // the same card is still in view
  let card = null, corner = null, exact = false, text = '', key = '';
  const steady = lines.filter((l, i) => lastKeys.some(k => sim(k, keys[i]) >= 0.72));
  stable = steady.length ? stable + 1 : (lines.length ? 1 : 0); lastKeys = keys;
  if (steady.length) {
    scanMsg(W.reading);
    for (const l of steady.slice(0, 2)) { card = await lookupName(l); if (card) { text = l; break; } }
    if (!card) text = steady[0];
    key = norm(text);
  } else if (lines.length) { text = lines[0]; key = keys[0]; }
  if (!card || key.length < 3) {
    corner = await readSmallPrint(w, box);
    if (corner) {
      const ck = corner.set + '/' + corner.num;
      if (present && present.corner === ck) { gone = 0; return; }
      seeing = true;
      cornerStable = ck === lastCorner ? cornerStable + 1 : 1; lastCorner = ck;
      if (cornerStable >= 2) { const c = await cardByPrinting(corner.set, corner.num); if (c && (key.length < 5 || sim(norm(c.name), key) >= 0.4 || cornerStable >= 3)) { card = c; exact = true; } }
    }
  }
  if (key.length < 3 && !corner) { if (++gone >= 2) { present = null; lastKeys = []; stable = 0; lastCorner = ''; cornerStable = 0; guessed = ''; flash(''); } return; }
  gone = 0;
  if (!running) return;
  if (!card) {
    if (stable >= 4 && guessed !== key) { guessed = key; flash('unsure'); buzz(false); showGuesses(text); }
    return;
  }
  if (!exact) {
    try {
      corner = corner || await readSmallPrint(w, box);
      if (corner) { if (corner.set.toLowerCase() === card.set && corner.num === String(card.num)) exact = true; else { const c = await cardByPrinting(corner.set, corner.num); if (c && c.o === card.o) { card = c; exact = true; } } }
      if (!exact) card = (await within(matchPicture(card, box), 3000)) || card;
    } catch (e) {}
  }
  if (!running) return;
  present = { read: key, name: norm(card.name), corner: corner ? corner.set + '/' + corner.num : '' };
  scanFound(card);
}
/* Found a card. Add mode adds it. Check mode only says if you have it. */
let scanMode = 'add';
function scanFound(card) {
  flash('hit'); buzz(true);
  if (scanMode === 'check') return showCheck(card);
  const c = bump(card, 1); scanCount++; showScanned(c);
}
function showCheck(card) {
  const mine = cards.get(card.id), n = total(mine), any = haveOf(card.o);
  const say = n ? W.chkHave(n) : any ? W.chkOther(any) : mine?.want ? W.chkWanted : W.chkNew;
  const inD = [...decks.values()].filter(d => d.list.some(e => e.c.o === card.o)).map(d => d.name);
  $('#scanfoot').innerHTML = `<div class="found">${face(card, { heart: false })}<div><span class="chk ${n || any ? 'have' : 'need'}">${say}</span><h3 style="margin-top:6px">${esc(card.name)}</h3><p class="mono mute" style="margin-top:4px">${esc(card.setName || '')} · ${esc(card.num || '')}</p>${worthTag(card) ? `<p style="margin-top:6px">${worthTag(card)}</p>` : ''}${inD.length ? `<p class="hint" style="margin-top:6px">${esc(W.chkInDeck(inD.slice(0, 2).join(', ')))}</p>` : ''}</div>
   <div class="acts"><button class="pri" data-act="chkadd" data-id="${esc(card.id)}">${W.addIt}</button></div></div>`;
}
function showScanned(c) {
  $('#scanfoot').innerHTML = `<div class="found">${face(c, { heart: false })}<div><h3>${esc(c.name)}</h3><p class="mono mute" style="margin-top:4px">${esc(c.setName || '')} · ${esc(c.num || '')}</p><p style="margin-top:6px"><span class="own">${W.have(total(c))}</span></p></div>
   <div class="acts"><button data-act="scanundo" data-id="${esc(c.id)}">${W.undo}</button><span class="mono" style="align-self:center;color:var(--mute)">${W.scanCount(scanCount)}</span></div><div id="others" style="grid-column:1/-1"></div></div>`;
  const sess = scanSession;
  printsOf(c).then(list => {
    const o = $('#others'), rest = list.filter(p => p.id !== c.id).slice(0, 5);
    if (!o || sess !== scanSession || !rest.length || !$(`[data-act=scanundo][data-id="${c.id}"]`)) return;
    o.innerHTML = `<p class="hint" style="margin-bottom:6px">${W.otherVersion}</p><div class="grid g4" style="padding:0;grid-template-columns:repeat(5,minmax(0,1fr))">${rest.map(p => `<button class="tile" data-swap="${esc(p.id)}" data-from="${esc(c.id)}">${face(p, { heart: false })}<div class="n">${esc((p.set || '').toUpperCase())} ${esc(p.num || '')}</div></button>`).join('')}</div>`;
  });
}
async function showGuesses(text) {
  scanMsg(W.unsure);
  const words = text.split(' ').filter(x => x.length > 2), tries = [text, words.slice(0, 2).join(' '), words[0]].filter(Boolean);
  let names = [];
  for (const t of tries) { const r = await api('/cards/autocomplete?q=' + encodeURIComponent(t)).catch(() => null); if (r && r.data && r.data.length) { names = r.data.slice(0, 3); break; } }
  if (!names.length || !running) return;
  $('#scanfoot').innerHTML = `<div class="found" style="grid-template-columns:1fr"><h3>${W.maybe}</h3><div class="opts">${names.map(n => `<button data-guess="${esc(n)}">${esc(n)}</button>`).join('')}</div></div>`;
}
let torch = false;
async function toggleTorch() {
  const tr = stream && stream.getVideoTracks()[0]; if (!tr) return;
  try { torch = !torch; await tr.applyConstraints({ advanced: [{ torch }] }); $('[data-act=torch]')?.setAttribute('aria-pressed', torch); } catch (e) { torch = false; }
}
let tickBusy = null, capturing = false, stuckAt = 0, autoShot = false;
async function loop(sess) {
  while (running && sess === scanSession) {
    if (!capturing) {
      tickBusy = (async () => { try { await tick(); if (!present && guessed === '') scanMsg(W.pointCard); else if ($('.guide.hit')) scanMsg(''); } catch (e) { scanMsg(navigator.onLine === false ? W.offline : W.pointCard); } })();
      await tickBusy; tickBusy = null;
      // something is in the frame but it won't read: take a still and look harder, once
      if (running && sess === scanSession && !present && seeing && !autoShot) { stuckAt = stuckAt || Date.now(); if (Date.now() - stuckAt > 3500) { autoShot = true; await capture(true); } } else if (present || !seeing) { stuckAt = 0; if (!seeing) autoShot = false; }
    }
    await new Promise(r => setTimeout(r, 280));
  }
}
/* The shutter: freeze one sharp frame and read it every way we can. */
function freeze() {
  // the whole frame exactly as it was on screen (no zooming in); the part inside the box is what gets read
  const b = guideBox(), [VW, VH] = srcSize(b.src);
  const c = document.createElement('canvas'); c.width = VW; c.height = VH; c.getContext('2d').drawImage(b.src, 0, 0, VW, VH);
  return { src: c, x: b.x, y: b.y, w: b.w, h: b.h };
}
async function capture(auto) {
  if (capturing || !running) return; capturing = true;
  const sess = scanSession;
  try {
    if (tickBusy) await tickBusy;
    const box = freeze(), w = await reader(), fr = $('#freeze');
    if (!auto && fr) { try { fr.src = box.src.toDataURL('image/jpeg', 0.8); fr.hidden = false; } catch (e) {} $('#scanfoot').innerHTML = ''; }
    scanMsg(W.reading);
    const lines = await readName(w, box);
    let card = null, exact = false, text = lines[0] || '';
    for (const l of lines) { card = await lookupName(l).catch(() => null); if (card) { text = l; break; } }
    const corner = await readSmallPrint(w, box);
    if (corner) { const c = await cardByPrinting(corner.set, corner.num).catch(() => null); if (c && (!card || c.o === card.o)) { card = c; exact = true; } }
    if (!running || sess !== scanSession) return;
    if (card && !exact) card = (await within(matchPicture(card, box), 3000)) || card;
    if (card) {
      if (auto && present && present.name === norm(card.name)) return;
      present = { read: norm(text), name: norm(card.name), corner: corner ? corner.set + '/' + corner.num : '' };
      scanFound(card);
    } else { flash('unsure'); buzz(false); guessed = norm(text) || 'shot'; if (text) await showGuesses(text); else scanMsg(W.unsure); }
  } catch (e) { scanMsg(navigator.onLine === false ? W.offline : W.unsure); }
  finally { capturing = false; stuckAt = 0; const fr = $('#freeze'); if (fr) fr.hidden = true; }
}
const scanMsg = t => { const e = $('#scanmsg'); if (e) e.textContent = t; };
const flash = k => { const g = $('.guide'); if (g) g.className = 'guide' + (k ? ' ' + k : ''); };
let actx;
function buzz(ok) {
  if (navigator.vibrate) navigator.vibrate(ok ? 40 : [30, 60, 30]);
  try { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); const o = actx.createOscillator(), g = actx.createGain(); o.frequency.value = ok ? 880 : 330; g.gain.setValueAtTime(0.1, actx.currentTime); g.gain.exponentialRampToValueAtTime(0.001, actx.currentTime + 0.12); o.connect(g).connect(actx.destination); o.start(); o.stop(actx.currentTime + 0.13); } catch (e) {}
}
async function openScan() {
  scanSession++; scanCount = 0; present = null; lastKey = ''; lastKeys = []; stable = 0; gone = 0; lastCorner = ''; cornerStable = 0; guessed = ''; torch = false; capturing = false; stuckAt = 0; autoShot = false; seeing = false;
  $('#scan').innerHTML = `<div class="cam">${TEST ? '<img class="feed" id="feed" alt="">' : '<video id="video" playsinline muted autoplay></video>'}<img class="feed" id="freeze" alt="" hidden><div class="guide"></div></div>
   <div class="scantop"><div class="seg scanmode">${[['add', W.modeAdd], ['check', W.modeCheck]].map(([k, l]) => `<button data-scanmode="${k}" aria-pressed="${scanMode === k}">${l}</button>`).join('')}</div><span class="sp"></span><button data-act="torch" aria-pressed="false" hidden>${W.light}</button><button data-act="typeit">${W.typeInstead}</button><button data-act="closescan">${W.done}</button></div>
   <p class="scanmsg" id="scanmsg">${W.starting}</p><div class="scanbottom"><div class="scanfoot" id="scanfoot"></div><div class="scannote"><b>${W.protoTitle}</b> ${W.protoNote} <button class="lnk" data-act="scantosets">${W.protoSets}</button></div><button class="shutter" data-act="shutter" aria-label="${W.shutter}"><i></i></button></div>`;
  $('#scan').showModal();
  try { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); actx.resume(); } catch (e) {}
  try {
    if (!TEST) { stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 3840 }, height: { ideal: 2160 } } }); $('#video').srcObject = stream; await $('#video').play(); }
    try { const tr = stream && stream.getVideoTracks()[0], caps = tr && tr.getCapabilities ? tr.getCapabilities() : {}; if (caps.torch) $('[data-act=torch]').hidden = false; if (caps.focusMode && caps.focusMode.includes('continuous')) tr.applyConstraints({ advanced: [{ focusMode: 'continuous' }] }).catch(() => {}); } catch (e) {}
    await reader(); running = true; scanMsg(scanMode === 'check' ? W.pointCheck : W.pointCard); loop(scanSession);
  } catch (e) { scanMsg(W.noCamera); }
}
function closeScan() { running = false; scanSession++; if (stream) { stream.getTracks().forEach(t => t.stop()); stream = null; } if ($('#scan').open) $('#scan').close(); render(); }

/* ---------- menu, backup ---------- */
function menuSheet() {
  $('#sheet').innerHTML = `<div class="dh"><h2>${W.menuTitle}</h2><button class="menu" data-act="close" aria-label="Close">✕</button></div><div class="db">
   <p class="hint">${W.saveNote}</p><div class="opts"><button class="pri" data-act="backup">${W.saveCopy}</button><button data-act="restore">${W.restore}</button><button data-act="pulls">${W.yourPacks}</button><button data-act="help">${W.helpTitle}</button></div>
   <p class="hint">${W.install}</p><p class="hint">${W.fan}</p><input type="file" id="rf" accept=".json,application/json" hidden></div>`;
  $('#sheet').showModal();
  $('#rf').onchange = e => restore(e.target.files[0]);
}
async function backup() {
  const data = JSON.stringify({ app: 'magic-drawer', v: 1, at: new Date().toISOString(), cards: [...cards.values()], decks: [...decks.values()], pics: Object.fromEntries(PICS) });
  const name = 'magic-drawer-' + today() + '.json', file = new File([data], name, { type: 'application/json' });
  const saved = () => { st.lastBackup = Date.now(); prefs(); toast(W.copySaved); };
  try { if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file] }); return saved(); } } catch (e) { if (e.name === 'AbortError') return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = name; document.body.append(a); a.click(); a.remove(); saved();
}
/* Your own picture of a card that has none: from Photos, the camera or the clipboard. Kept small, on this phone and in saved copies. */
function pickPic(id) { const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*'; i.onchange = () => i.files[0] && savePic(id, i.files[0]); i.click(); }
async function pastePic(id) {
  try { for (const it of await navigator.clipboard.read()) { const t = it.types.find(x => x.startsWith('image/')); if (t) { await savePic(id, await it.getType(t)); return; } } toast(W.picNone); } catch (e) { toast(W.picNone); }
}
async function savePic(id, blob) {
  try {
    const url = URL.createObjectURL(blob);
    const im = await new Promise((ok, no) => { const x = new Image(); x.onload = () => ok(x); x.onerror = no; x.src = url; });
    const k = Math.min(1, 700 / im.naturalHeight, 500 / im.naturalWidth);
    const cv = document.createElement('canvas'); cv.width = Math.round(im.naturalWidth * k); cv.height = Math.round(im.naturalHeight * k);
    cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height); URL.revokeObjectURL(url);
    putPic(id, cv.toDataURL('image/jpeg', 0.85)); toast(W.picSaved); render();
  } catch (e) { toast(W.picNone); }
}
async function restore(file) {
  if (!file) return;
  try {
    const d = JSON.parse(await file.text());
    if (d.app !== 'magic-drawer' || !Array.isArray(d.cards)) throw 0;
    for (const c of d.cards) if (c && typeof c.id === 'string' && typeof c.name === 'string') putCard(c);
    for (const x of d.decks || []) if (x && typeof x.id === 'string' && Array.isArray(x.list)) putDeck(x);
    for (const [id, u] of Object.entries(d.pics || {})) if (typeof u === 'string' && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(u)) putPic(id, u);
    $('#sheet').close(); render(); toast(W.restored(d.cards.length));
  } catch (e) { toast(W.badFile); }
}

/* ---------- taps ---------- */
function explain(t, text, slot) {
  const box = t.closest('.sec,.pad,header,#mostly')?.querySelector('#' + slot) || $('#' + slot);
  const was = t.getAttribute('aria-expanded') === 'true';
  $$('[aria-expanded=true]').forEach(b => b.setAttribute('aria-expanded', 'false'));
  if (!box) { toast(text); return; }
  if (was) { box.innerHTML = ''; return; }
  if (t.classList.contains('why')) t.setAttribute('aria-expanded', 'true');
  box.innerHTML = `<div class="expl">${esc(text)}</div>`;
}
document.addEventListener('click', async e => {
  const t = e.target.closest('button,a,[data-card],[data-peek]'); if (!t) return;
  const d = t.dataset;
  if (d.act === 'zoomclose') return zoomClose();
  if (d.act === 'zoomprev') return zoomStep(-1);
  if (d.act === 'zoomnext') return zoomStep(1);
  if (d.act === 'zoomheart') { const c = cardOf(zoomList[zoomAt]); if (c) { toggleHeart(c); drawZoom(); const y = window.scrollY; if (viewRedraw) viewRedraw(); else render(); window.scrollTo(0, y); if (peekId) { markPeeked(peekId); drawPeek(cardOf(peekId)); } } return; }
  if (d.act === 'zoomthis') return zoomCard(d.id);
  if (d.act === 'pkzoom') return zoomCard(peekId);
  if (d.act === 'peekclose') return closePeek();
  if (d.act === 'pkplus' || d.act === 'pkminus') {
    const c = cardOf(peekId); if (!c) return;
    const mine = cards.get(c.id); let foil = !!peekFoil[c.id];
    if (d.act === 'pkminus' && mine) { if (foil && !mine.foil) foil = false; else if (!foil && !mine.qty) foil = true; }
    const m = bump(c, d.act === 'pkplus' ? 1 : -1, foil);
    return peekRedraw(cards.get(c.id) || Object.assign({}, m, { qty: 0, foil: 0 }));
  }
  if (d.pkfoil !== undefined) { peekFoil[peekId] = d.pkfoil === '1'; return drawPeek(cardOf(peekId)); }
  if (d.pkdeck) { const c = cardOf(peekId), dk = decks.get(d.pkdeck); if (c && dk) { const n = deckAdd(dk, c, 1); toastUndo(W.putDone(c.name, dk.name) + ' ×' + n, () => { deckAdd(dk, c, -1); peekRedraw(peekId ? cardOf(peekId) : null); }); peekRedraw(c); } return; }
  if (d.act === 'pkheart') { const c = cardOf(peekId); if (c) peekRedraw(toggleHeart(c)); return; }
  if (d.peek) { if (peekId === d.peek) return closePeek(); return openPeek(d.peek); }
  if (d.jump) return jumpTo(d.jump);
  if (d.yearjump) { const h = $$('.band.ser').find(x => x.dataset.year === d.yearjump); if (h) window.scrollTo({ top: h.getBoundingClientRect().top + window.scrollY - ($('#hdr')?.offsetHeight || 0) - 6, behavior: 'smooth' }); return; }
  if (d.setmine !== undefined) { st.setMine = d.setmine === 'true'; prefs(); $$('[data-setmine]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.setmine === String(st.setMine)))); if (viewRedraw) viewRedraw(); return; }
  if (d.decklook) { st.deckLook = d.decklook; prefs(); closePeek(); return render(); }
  if (d.why3) return explain(t, d.why3, 'expl3');
  if (d.act === 'addpic') return pickPic(d.id);
  if (d.act === 'pastepic') return pastePic(d.id);
  if (d.act === 'rmpic') { putPic(d.id, ''); return render(); }
  if (d.scanmode) { scanMode = d.scanmode; $$('[data-scanmode]').forEach(b => b.setAttribute('aria-pressed', b.dataset.scanmode === scanMode)); $('#scanfoot').innerHTML = ''; flash(''); present = null; scanMsg(scanMode === 'check' ? W.pointCheck : W.pointCard); return; }
  if (d.act === 'chkadd') { const c = await cardById(d.id).catch(() => null); if (!c) return; const m = bump(c, 1); scanCount++; return showScanned(m); }
  if (d.act === 'random') return randomCard();
  if (d.tradetab) { st.tradeTab = d.tradetab; prefs(); closePeek(); return render(); }
  if (d.act === 'tradeworth') { st.tradeWorth = !st.tradeWorth; prefs(); return wantsView(); }
  if (d.act === 'sharewants') return shareText(W.myWants, wantList().map(c => c.name + ' (' + (c.setName || c.set) + ')'));
  if (d.act === 'shareextras') return shareText(W.myExtras, extraList().map(c => extraOf(c) + ' ' + c.name + ' (' + (c.setName || c.set) + ')'));
  if (d.act === 'sharemiss') { const dk = decks.get(d.id); if (dk) return shareText(W.needFor(dk.name), deckStats(dk).missing.map(m => m.need + ' ' + m.e.c.name)); return; }
  if (d.act === 'packstart') return packStart();
  if (d.act === 'packdone') return packDone();
  if (d.act === 'packcancel') { st.pack = null; prefs(); return drawPackBar(); }
  if (d.act === 'pulls') return pullsSheet();
  if (d.pull !== undefined) { const pl = (st.pulls || [])[+d.pull]; if (pl) pullSheet(pl); return; }
  if (d.act === 'help') return helpSheet();
  if (d.act === 'scantosets') { closeScan(); location.hash = 'sets'; return; }
  if (d.act === 'undo') { if (undoFn) { const f = undoFn; undoFn = null; f(); } $('#toast').hidden = true; return; }
  if (d.act === 'back') { history.length > 1 ? history.back() : (location.hash = lastTab()); return; }
  if (d.act === 'close') { t.closest('dialog')?.close(); render(); return; }
  if (d.act === 'menu') return menuSheet();
  if (d.act === 'backup') return backup();
  if (d.act === 'restore') return $('#rf').click();
  if (d.act === 'add') return addSheet();
  if (d.act === 'scan') { $('#sheet').open && $('#sheet').close(); return openScan(); }
  if (d.act === 'browse') { $('#sheet').open && $('#sheet').close(); location.hash = 'sets'; return; }
  if (d.act === 'search') { $('#sheet').open && $('#sheet').close(); if (d.deck) return searchSheet(d.deck); location.hash = 'search'; setTimeout(() => $('#pq')?.focus(), 80); return; }
  if (d.act === 'closescan') return closeScan();
  if (d.act === 'typeit') { closeScan(); location.hash = 'search'; setTimeout(() => $('#pq')?.focus(), 80); return; }
  if (d.act === 'torch') return toggleTorch();
  if (d.act === 'shutter') return capture(false);
  if (d.swap) { const from = cards.get(d.from), to = await cardById(d.swap).catch(() => null); if (!to) return; if (from) bump(from, -1); const c = bump(to, 1); present = present && Object.assign(present, { corner: '' }); return showScanned(c); }
  if (d.guess) { const c = await cardByName(d.guess, true).catch(() => null); if (!c) return; present = { read: guessed, name: norm(c.name), corner: '' }; return scanFound(c); }
  if (d.act === 'scanundo') { scanCount = Math.max(0, scanCount - 1); const c = cards.get(d.id); if (c) bump(c, -1); $('#scanfoot').innerHTML = ''; flash(''); return; }
  if (d.why) return explain(t, d.why, 'expl');
  if (d.why2) return explain(t, d.why2, 'expl2');
  if (d.go) { location.hash = d.go; return; }
  if (d.bump) { const c = await cardById(d.bump).catch(() => null); if (!c) return toast(W.offline); const mine = cards.get(c.id); if (+d.by < 0 && !d.foil && mine && !mine.qty && mine.foil) bump(c, -1, true); else bump(c, +d.by, !!d.foil); return cardView(c.id); }
  if (d.act === 'heart') { const c = await cardById(d.id).catch(() => null); if (!c) return; toggleHeart(c); return cardView(c.id); }
  if (d.act === 'want') { const c = await cardById(d.id).catch(() => null); if (!c) return; const m = cards.get(c.id) || Object.assign({}, c, { qty: 0, foil: 0 }); m.want = !m.want; tidy(m); return cardView(c.id); }
  if (d.got) { const c = cards.get(d.got); if (c) { bump(c, 1); toastUndo(W.addedN(c.name, total(c)), () => { const m = bump(c, -1); m.want = true; tidy(m); render(); }); } return wantsView(); }
  if (d.act === 'prints') return showPrints(d.id);
  if (d.act === 'todeck') return decks.size ? deckPickSheet(d.id) : deckSheet('', d.id);
  if (d.act === 'putin') { const c = await cardById(d.id).catch(() => null), dk = decks.get(d.deck); if (c && dk) { deckAdd(dk, c, 1); toast(W.putDone(c.name, dk.name)); } $('#sheet').close(); return render(); }
  if (d.quick) {
    const c = await cardById(d.quick).catch(() => null); if (!c) return toast(W.offline);
    const dk = $('#dlg').open && searchDeck && decks.get(searchDeck);
    if (dk) { const n = deckAdd(dk, c, 1); toastUndo(W.addedN(c.name, n), () => { deckAdd(dk, c, -1); render(); }); }
    else { const m = bump(c, 1); toastUndo(W.addedN(m.name, total(m)), () => { bump(c, -1); render(); }); }
    const r = t.closest('[data-row]'); if (r) r.outerHTML = resultRow(c); return;
  }
  if (d.pick) { const c = cards.get(d.pick), dk = decks.get(d.deck); if (c && dk) { const n = deckAdd(dk, c, 1); t.innerHTML = face(c, { qty: true, one: true, n, heart: false }); } return; }
  if (d.act === 'newdeck') { $('#sheet').open && $('#sheet').close(); return deckSheet('', d.card || ''); }
  if (d.act === 'editdeck') return deckSheet(d.id);
  if (d.act === 'savedeck') {
    const name = $('#dn').value.trim() || W.deckNameHint, format = $('input[name=df]:checked')?.value || 'casual';
    const dk = decks.get(d.id) || { id: mkid('d'), list: [], leader: null };
    dk.name = name; dk.format = format; putDeck(dk);
    if (d.card) { const c = await cardById(d.card).catch(() => null); if (c) deckAdd(dk, c, 1); }
    $('#sheet').close(); if (route().arg === dk.id) render(); else location.hash = 'deck/' + dk.id; return;
  }
  if (d.act === 'deldeck') { const dk = decks.get(d.id); drop(d.id); $('#sheet').close(); location.hash = 'decks'; toastUndo(W.deckGone, () => { putDeck(dk); render(); }); return; }
  if (d.deckbump) { const dk = decks.get(d.deckbump), en = dk?.list.find(x => x.c.o === d.o); const dc = en ? en.c : (peekId && cardOf(peekId)); if (dk && dc && dc.o === d.o) deckAdd(dk, dc, +d.by); if (peekId) return peekRedraw(cardOf(peekId)); return deckView(dk.id); }
  if (d.act === 'leader') { const dk = decks.get(d.deck); if (dk) { dk.leader = dk.leader === d.o ? null : d.o; putDeck(dk); deckView(dk.id); } return; }
  if (d.act === 'pickmine') return pickSheet(d.id);
  if (d.basic) { const dk = decks.get(d.deck); try { const c = await cardByName(d.basic, true); if (c && dk) { deckAdd(dk, c, 1); deckView(dk.id); } else toast(W.offline); } catch (x) { toast(W.offline); } return; }
  if (d.act === 'misswant') { const dk = decks.get(d.id); if (dk) for (const m of deckStats(dk).missing) { const c = cards.get(m.e.c.id) || Object.assign({}, m.e.c, { qty: 0, foil: 0 }); if (!total(c)) { c.want = true; putCard(c); } } toast(W.missingDone); return; }
  if (d.play === 'hand') { playCard(+d.i); return playView(pl.id); }
  if (d.act === 'nextturn') { nextTurn(); return playView(pl.id); }
  if (d.act === 'newhand') { deal(pl.id); return playView(pl.id); }
  if (d.card) { if ($('#dlg').open) $('#dlg').close(); if ($('#sheet').open) $('#sheet').close(); location.hash = 'card/' + encodeURIComponent(d.card); return; }
  if (d.look) { st.look = d.look; st.page = 0; prefs(); $$('[data-look]').forEach(b => b.setAttribute('aria-pressed', b.dataset.look === st.look)); return drawCards(); }
  if (d.pg) { st.page = +d.pg; drawCards(); window.scrollTo(0, 0); return; }
  if (d.colf !== undefined) { st.colf = d.colf; st.page = 0; prefs(); $$('[data-colf]').forEach(b => b.setAttribute('aria-pressed', b.dataset.colf === st.colf)); return drawCards(); }
});
document.addEventListener('input', e => {
  if (e.target.id === 'q') { st.q = e.target.value; st.page = 0; drawCards(); }
  if (e.target.id === 'sf') drawSets(e.target.value);
  if (e.target.id === 'insetq' && viewRedraw) viewRedraw();
});
document.addEventListener('change', e => {
  if (e.target.id === 'sort') { st.sort = e.target.value; st.page = 0; prefs(); drawCards(); }
  if (e.target.id === 'fmtf') { st.fmtf = e.target.value; st.page = 0; prefs(); drawCards(); }
});
document.addEventListener('keydown', e => { if (e.key !== 'Escape') return; const z = $('#zoom'); if (z && !z.hidden) zoomClose(); else if (peekId) closePeek(); });
document.addEventListener('paste', e => {
  const r = route(); if (r.v !== 'card') return;
  const f = [...(e.clipboardData?.items || [])].find(x => x.type.startsWith('image/'));
  if (f) { e.preventDefault(); savePic(r.arg, f.getAsFile()); }
});
/* Swipe left or right in the big view for the next card, down to close it. Swipe a page to turn it. */
let zX = null, zY = 0, swX = 0, swY = 0, swOn = null;
document.addEventListener('touchstart', e => { zX = e.target.closest('#zoom') ? e.touches[0].clientX : null; zY = e.touches[0].clientY; swOn = e.target.closest('.page'); if (swOn) { swX = e.touches[0].clientX; swY = e.touches[0].clientY; } }, { passive: true });
document.addEventListener('touchend', e => {
  const x = e.changedTouches[0].clientX, y = e.changedTouches[0].clientY;
  if (zX != null) { const dx = x - zX, dy = y - zY; zX = null; if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) zoomStep(dx < 0 ? 1 : -1); else if (dy > 90 && Math.abs(dy) > Math.abs(dx) * 1.5) zoomClose(); return; }
  if (!swOn) return; const dx = x - swX, dy = y - swY, pg = swOn; swOn = null;
  if (Math.abs(dx) < 60 || Math.abs(dy) > Math.abs(dx) * 0.6) return;
  const btns = pg.parentElement?.querySelectorAll('.pnav button[data-to]'); if (!btns?.length) return;
  const b = dx < 0 ? btns[btns.length - 1] : btns[0]; if (!b.disabled) b.click();
}, { passive: true });
document.addEventListener('contextmenu', e => { if (!e.target.closest('input,textarea')) e.preventDefault(); });
$('#scan').addEventListener('close', () => { if (running) closeScan(); });
window.addEventListener('hashchange', () => { if (route().v !== 'play') pl = null; render(); });

/* ---------- start ---------- */
(async () => {
  try { for (const o of await loadAll()) { const k = o.kind_; delete o.kind_; if (k === 'pic') PICS.set(o.id.slice(4), o.u); else if (k === 'deck') decks.set(o.id, o); else if (k === 'card') { cards.set(o.id, o); known.set(o.id, o); } } } catch (e) {}
  render(); drawPackBar();
  if (!st.seen && !TEST) { st.seen = true; prefs(); helpSheet(); }
  allSets().catch(() => {});
  if (navigator.storage?.persist) navigator.storage.persist().catch(() => {});
  if ('serviceWorker' in navigator && !TEST && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
})();
if (TEST) window.__test = { feed: src => new Promise(r => { const i = $('#feed'); feedImg = i; i.onload = () => r(); i.src = src; }), cards, decks, known, parseQuery, findCards, matchQ, foldSets, bump, slim, putDeck, deckAdd };

/* Back to top: shows once you have scrolled a good way down. */
(() => {
  const b = document.getElementById('totop'); if (!b) return;
  b.setAttribute('aria-label', W.toTop);
  let on = false;
  const check = () => { const v = window.scrollY > window.innerHeight * 1.2; if (v !== on) { on = v; b.classList.toggle('on', v); } };
  window.addEventListener('scroll', check, { passive: true }); window.addEventListener('hashchange', () => setTimeout(check, 50));
  b.onclick = () => window.scrollTo({ top: 0, behavior: 'smooth' });
})();
/* While the keyboard is up, the bottom bar steps aside. */
document.addEventListener('focusin', e => { if (e.target.matches('input:not([type=checkbox]):not([type=radio]),textarea')) document.body.classList.add('typing'); });
document.addEventListener('focusout', () => setTimeout(() => { if (!document.activeElement?.matches?.('input,textarea')) document.body.classList.remove('typing'); }, 50));
