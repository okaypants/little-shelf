'use strict';
/* All the Poké: a personal trading card collection, kept on the phone. */

/* ---------- small helpers ---------- */
const $ = s => document.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = n => String(n).padStart(2, '0');
const pad3 = n => String(n).padStart(3, '0');
const today = () => { const d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
const SMN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const fd = s => { if (!s) return ''; const p = String(s).split('-'); if (p.length === 1) return p[0]; if (p.length === 2) return SMN[+p[1] - 1] + ' ' + p[0]; return +p[2] + ' ' + SMN[+p[1] - 1] + ' ' + p[0]; };
const mkid = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const clone = o => JSON.parse(JSON.stringify(o));
const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
const money = n => n == null ? W.noPrice : '$' + (n >= 100 ? Math.round(n).toLocaleString() : n.toFixed(2));
const TEST = /[?&]test\b/.test(location.search);

/* ---------- storage: everything on the phone ---------- */
const cards = new Map(), sealed = new Map(), binders = new Map(), PICS = new Map(); // PICS: your own pictures for cards that have none
const LK = 'cardsection.v1';
const st = { owner: '', tapAdd: true, setMine: false, master: true, binder: 'all', look: 'grid', lookV: 3, group: 'dex', region: '', dexf: 'all', q: '', page: {}, tradeTab: 'spares', priceAt: '', fav: {}, lastBackup: 0, skin: 'classic' };
try { Object.assign(st, JSON.parse(localStorage.getItem(LK + '.prefs') || '{}')); } catch (e) {}
if (st.lookV !== 3) { st.lookV = 3; st.look = 'grid'; }
if (!st.promosV) { st.promosV = 1; st.master = true; } // promos show with their set unless switched off // every card in one scroll is the default now
const SKINFONT = { candy: 'Dela+Gothic+One&family=M+PLUS+Rounded+1c:wght@500;700;800', archive: 'Courier+Prime:wght@400;700&family=Archivo+Narrow:wght@500;600;700', terminal: 'VT323&family=IBM+Plex+Mono:wght@400;500', modern: 'JetBrains+Mono:wght@400;500;700&family=Inter+Tight:wght@400;500;600;800', desk: 'Atkinson+Hyperlegible:wght@400;700&family=Silkscreen' };
const SKINBG = { classic: '#eceff1', candy: '#170b2e', archive: '#f1f0ec', terminal: '#0c0c0c', modern: '#e6e6e2', desk: '#d4d0c8' };
function applySkin(k) {
  if (!SKINBG[k]) k = 'classic';
  document.documentElement.dataset.skin = k;
  const m = document.querySelector('meta[name=theme-color]'); if (m) m.content = SKINBG[k];
  if (SKINFONT[k] && !document.getElementById('font-' + k)) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.id = 'font-' + k; l.href = 'https://fonts.googleapis.com/css2?family=' + SKINFONT[k] + '&display=swap'; document.head.appendChild(l); }
}
applySkin(st.skin);
const prefs = () => { try { localStorage.setItem(LK + '.prefs', JSON.stringify({ lookV: st.lookV, promosV: st.promosV, owner: st.owner, tapAdd: st.tapAdd, setMine: st.setMine, master: st.master, binder: st.binder, look: st.look, group: st.group, region: st.region, dexf: st.dexf, page: st.page, tradeTab: st.tradeTab, priceAt: st.priceAt, fav: st.fav, lastBackup: st.lastBackup, introV: st.introV, skin: st.skin, cardsSub: st.cardsSub, tsort: st.tsort, tf: st.tf, pack: st.pack, pulls: st.pulls, seenVal: st.seenVal, places: st.places, holdNames: st.holdNames, tprice: st.tprice, setSort: st.setSort, bprice: st.bprice, dexForm: st.dexForm, boxes: st.boxes, sound: st.sound, haptic: st.haptic, haulV: st.haulV, pullsGone: st.pullsGone, scanTo: st.scanTo, scanTrade: st.scanTrade })); } catch (e) {} };

let dbp = null;
function idb() { return dbp || (dbp = new Promise((ok, no) => { const r = indexedDB.open('cardsection', 1); r.onupgradeneeded = () => r.result.createObjectStore('items', { keyPath: 'id' }); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); })); }
async function tx(fn) { const d = await idb(); return new Promise((ok, no) => { const t = d.transaction('items', 'readwrite'); fn(t.objectStore('items')); t.oncomplete = () => ok(); t.onerror = () => no(t.error); t.onabort = () => no(t.error); }); }
function store(o, kind) { const c = clone(o); c.kind_ = kind; tx(s => s.put(c)).catch(() => toast(W.didntSave)); }
function putCard(c) { c.updated = Date.now(); cards.set(c.id, c); store(c, 'card'); if (st.pack) setTimeout(() => drawPackBar(), 0); }
function putSealed(x) { x.updated = Date.now(); sealed.set(x.id, x); store(x, 'sealed'); }
function putBinder(b) { b.updated = Date.now(); binders.set(b.id, b); store(b, 'binder'); }
function putPic(id, u) { if (u) { PICS.set(id, u); store({ id: 'pic:' + id, u }, 'pic'); } else { PICS.delete(id); tx(s => s.delete('pic:' + id)).catch(() => {}); } }
function drop(id) { cards.delete(id); sealed.delete(id); binders.delete(id); tx(s => s.delete(id)).catch(() => {}); }
async function loadAll() { const d = await idb(); return new Promise((ok, no) => { const r = d.transaction('items').objectStore('items').getAll(); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }); }
/* A card stays while you own it, want it or love it. */
/* A ♥ on a card you don't own puts it on your wish list (Trade > Wants). Taking the ♥ off takes it back off, if the ♥ put it there. */
function toggleHeart(c) {
  c.heart = !c.heart;
  if (c.heart) { if (dexKeysOf(c)[0]) { st.fav[dexKeysOf(c)[0]] = c.id; prefs(); } if (!c.copies.length && !wantsOf(c).length) { c.want = true; c.wantByHeart = true; } }
  else if (c.wantByHeart) { if (!c.copies.length) c.want = false; delete c.wantByHeart; }
  tidy(c);
}
/* Big card view: swipe (or ‹ ›) through every card on the page, ♥ the ones you love. */
let zoomList = [], zoomAt = 0;
const hiRes = src => String(src || '').replace(/\/low\.webp$/, '/high.webp').replace(/_200w\.jpg$/, '_in_1000x1000.jpg').replace(/(images\.pokemontcg\.io\/.+)(?<!_hires)\.png$/, '$1_hires.png');
function tileInfo(id) {
  const t = $(`[data-peek="${CSS.escape(id)}"]`), c = cards.get(id) || EXTRA.get(id);
  const im = t?.querySelector('img:not(.art)')?.getAttribute('src') || (t?.querySelector('.cd')?.getAttribute('style') || '').match(/url\(([^)]+)\)/)?.[1] || (c ? imgOf(picOf(c), 'low') : '');
  return { id, name: c?.name || t?.querySelector('.t, h3')?.textContent || '', lo: im || '', heart: !!cards.get(id)?.heart };
}
function zoomCard(c) {
  zoomList = [...new Set($$('[data-peek]').map(t => t.dataset.peek))];
  zoomAt = Math.max(0, zoomList.indexOf(c.id)); if (!zoomList.includes(c.id)) { zoomList = [c.id]; zoomAt = 0; }
  drawZoom();
}
function drawZoom() {
  let z = $('#zoom'); if (!z) { z = document.createElement('div'); z.id = 'zoom'; z.className = 'zoom'; }
  // Above any open sheet (a pack, a list): inside the top open dialog.
  const host = $$('dialog[open]').pop() || document.body; if (z.parentNode !== host) host.appendChild(z);
  const x = tileInfo(zoomList[zoomAt]), hi = hiRes(x.lo), n = zoomList.length;
  z.innerHTML = `<div class="zoom-in">${x.lo ? `<img src="${esc(x.lo)}" alt="">${hi !== x.lo ? `<img class="hi" src="${esc(hi)}" alt="" onerror="this.hidden=true">` : ''}` : `<span class="ph">${esc(x.name)}</span>`}</div>
    <div class="zoom-name">${esc(x.name)}${n > 1 ? `<span class="mono">${zoomAt + 1} of ${n}</span>` : ''}</div>
    <div class="zoom-foot"><button data-act="zoomprev" aria-label="${W.prev}" ${zoomAt ? '' : 'disabled'}>‹</button><button class="zoom-h" data-act="zoomheart" aria-pressed="${x.heart}" aria-label="${x.heart ? W.heartOn : W.heartOff}">${heartSVG('pkh')}</button><button data-act="zoomnext" aria-label="${W.next}" ${zoomAt < n - 1 ? '' : 'disabled'}>›</button></div>
    <button class="zoom-x" data-act="zoomclose" aria-label="${W.close}">✕</button>`;
  z.hidden = false;
  // Warm up the next picture so swiping feels instant.
  const nx = zoomList[zoomAt + 1]; if (nx) { const im = new Image(); im.src = hiRes(tileInfo(nx).lo); }
}
function zoomStep(d) { const k = zoomAt + d; if (k < 0 || k >= zoomList.length) return; zoomAt = k; drawZoom(); }
function zoomClose() {
  const z = $('#zoom'); if (!z || z.hidden) return; z.hidden = true;
  const id = zoomList[zoomAt]; if (id && id !== peekId) { $(`[data-peek="${CSS.escape(id)}"]`)?.scrollIntoView({ block: 'center' }); openPeek(id); }
}
function tidy(c) { if (!c.copies.length && !c.want && !c.heart) drop(c.id); else putCard(c); }

/* ---------- the card drawer: tap a card in a set, add it and set it up right there ---------- */
let peekId = '', peekRoute = '', peekSeq = 0;
const peekOpts = {}; // per card: print and condition for the next one added
function closePeek() { peekId = ''; const e = $('#peek'); if (e) { e.hidden = true; e.innerHTML = ''; } document.body.classList.remove('peeking'); $$('.peeked').forEach(x => x.classList.remove('peeked')); }
async function openPeek(id) {
  const seq = ++peekSeq; peekId = id; peekRoute = route().v;
  $$('.peeked').forEach(x => x.classList.remove('peeked')); $$(`[data-peek="${CSS.escape(id)}"]`).forEach(x => x.classList.add('peeked'));
  const e = $('#peek'); e.hidden = false; document.body.classList.add('peeking');
  if (!cards.has(id)) e.innerHTML = `<p class="hint"><span class="spin"></span> ${W.searching}</p>`;
  const c = cards.get(id) || await fullCard(id).catch(() => null);
  if (seq !== peekSeq) return;
  if (!c) { e.innerHTML = `<div class="row"><p class="hint" style="flex:1">${W.offline}</p><button class="x" data-act="peekclose" aria-label="${W.close}">✕</button></div>`; return; }
  shown = c; drawPeek(c);
}
// Which of your cards stands for a Pokémon in your Pokédex.
const favId = k => { const mine = owned().filter(c => dexKeysOf(c).includes(k)), reg = mine.filter(dexCard); if (!reg.length) return ''; const ch = st.fav[k] && mine.find(c => c.id === st.fav[k]); return ch ? ch.id : favOf(k, reg).id; };
/* For trade and Hold for someone: one tap each, on the drawer and the card page. */
const isForTrade = c => !!c.copies?.some(k => k.spare);
function tradeChips(c) {
  if (!c.copies?.length) return '';
  const used = usedKids(), free = c.copies.some(k => !used.has(k.id));
  return `<div class="chips trchips"><button class="chip" data-act="topack" data-id="${esc(c.id)}" aria-pressed="${!free}">${free ? W.toPack : W.inPack}</button><button class="chip" data-act="fortrade" data-id="${esc(c.id)}" aria-pressed="${isForTrade(c)}">${isForTrade(c) ? W.forTradeOn : W.forTradeOff}</button><button class="chip ${c.hold ? 'held' : ''}" data-act="hold" data-id="${esc(c.id)}" aria-pressed="${!!c.hold}">${c.hold ? W.heldFor(esc(c.hold.name)) + ' ✕' : W.holdFor}</button></div>`;
}
function toPackSheet(c) {
  const used = usedKids(), k = c.copies.slice().reverse().find(k => !used.has(k.id));
  if (!k) { const pl = (st.pulls || []).find(x => x.items.some(i => i.id === c.id)); if (pl) { closePeek(); pullSheet(pl, false); } return; }
  const ps = livePulls().slice(0, 8);
  $('#sheet').innerHTML = `<div class="dh"><h2>${W.toPackTitle}</h2><button class="menu" data-act="close" aria-label="${W.close}">✕</button></div>
   <div class="db"><p class="mute">${esc(c.name)}</p>
   <button class="optrow" data-topack="new" data-id="${esc(c.id)}"><span>${W.newHaul}</span><span class="mute">›</span></button>
   ${ps.map(pl => `<button class="optrow" data-topack="${esc(String(haulId(pl)))}" data-id="${esc(c.id)}"><span>${esc(haulName(pl))}</span><span class="mute">${esc(fd(pl.got || new Date(pl.at).toISOString().slice(0, 10)))} · ${W.nCards(haulCards(pl).length)}</span></button>`).join('')}</div>`;
  if (!$('#sheet').open) $('#sheet').showModal();
}
function putInPack(c, which) {
  const used = usedKids(), k = c.copies.slice().reverse().find(k => !used.has(k.id)); if (!k) return;
  let pl = which === 'new' ? null : haulOf(which);
  if (!pl) { pl = { at: Date.now(), at0: Date.now(), items: [] }; st.pulls = [pl, ...(st.pulls || [])]; }
  pl.items.push({ id: c.id, kid: k.id }); savePulls();
  $('#sheet').close(); toast(W.putInPack); if (peekId === c.id) drawPeek(c);
}
function toggleForTrade(c) {
  if (isForTrade(c)) c.copies.forEach(k => { delete k.spare; });
  else { const ks = c.copies.filter(k => !k.slab); (ks.length ? ks : c.copies).forEach(k => { k.spare = true; }); }
  putCard(c); toast(isForTrade(c) ? W.markedForTrade : W.unmarkedForTrade);
}
function holdSheet(c) {
  const names = (st.holdNames || []).slice(0, 8);
  $('#sheet').innerHTML = `<div class="dh"><h2>${W.holdTitle}</h2><button class="menu" data-act="close" aria-label="${W.close}">✕</button></div>
   <div class="db"><p>${W.holdNote(esc(c.name))}</p>
   <label class="search" style="margin:0"><input id="holdname" type="text" placeholder="${W.holdName}" autocomplete="off" autocorrect="off" enterkeyhint="done"></label>
   ${names.length ? `<p class="mono mute" style="margin-top:14px">${W.holdRecent}</p><div class="chips">${names.map(n => `<button class="chip" data-holdname="${esc(n)}">${esc(n)}</button>`).join('')}</div>` : ''}</div>
   <div class="foot"><button data-act="close">${W.cancel}</button><button class="pri" data-act="holdsave" data-id="${esc(c.id)}">${W.holdSave}</button></div>`;
  if (!$('#sheet').open) $('#sheet').showModal();
  const i = $('#holdname'); i.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); $('[data-act=holdsave]').click(); } };
  setTimeout(() => i.focus(), 60);
}
function holdIt(c, name) {
  name = String(name || '').trim(); if (!name) return;
  c.hold = { name, at: Date.now() }; putCard(c);
  st.holdNames = [name, ...(st.holdNames || []).filter(n => n.toLowerCase() !== name.toLowerCase())].slice(0, 12); prefs();
  if ($('#sheet').open) $('#sheet').close();
  toast(W.heldToast(name)); afterTradeChange(c);
}
function afterTradeChange(c) {
  if (peekId === c.id && !$('#peek').hidden) return peekRedraw(c);
  keepScroll(() => render());
}
function drawPeek(c) {
  const e = $('#peek'); if (!e || !c || peekId !== c.id) return;
  const known = SDC[c.setId]?.prints?.[verKey({ id: c.id, localId: c.num })];
  const prints = known?.length ? PRINTS.filter(p => known.includes(p)) : printsOf(c), n = c.copies?.length || 0, last = n ? c.copies[n - 1] : null;
  const o = peekOpts[c.id] || (peekOpts[c.id] = { print: last?.print || wantsOf(c)[0] || prints[0] || 'normal', cond: last?.cond || 'NM' });
  e.innerHTML = `<div class="pk-top"><button class="pk-face" data-act="pkzoom" aria-label="${W.seeBig}">${cardFace(c, { heart: false })}<span class="mag" aria-hidden="true"><svg viewBox="0 0 24 24"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21"/></svg></span></button>
      <div class="pk-name"><h3>${esc(c.name)}</h3><span class="mono mute">${esc(c.setName || setName(c.setId) || '')} · ${esc(pad3(c.num))}</span>${priceFor(c, o.print) != null ? `<div style="margin-top:8px"><span class="worth">${W.rawPrice(money(priceFor(c, o.print)), prints.length > 1 ? W.printNames[o.print] : '')}</span></div>` : ''}</div>
      <button class="pk-heart" data-act="pkheart" aria-pressed="${!!c.heart}" aria-label="${c.heart ? W.heartOn : W.heartOff}">${heartSVG('pkh')}</button><button class="x" data-act="peekclose" aria-label="${W.close}">✕</button></div>
    <div class="pk-add">${n ? `<span class="own">${W.inCollection}</span><span class="sp"></span><div class="step"><button data-act="pkminus" aria-label="${W.oneLess}">−</button><b>${n}</b><button data-act="pkplus" aria-label="${W.oneMore}">+</button></div>`
      : `<button class="pri bigadd" data-act="pkplus">${W.addToCollection}</button>`}</div>
    ${prints.length > 1 ? `<div class="pk-row"><span class="mono mute">${W.print}</span><div class="chips">${prints.map(p => `<button class="chip" data-pkprint="${p}" aria-pressed="${o.print === p}">${W.printNames[p]}</button>`).join('')}</div></div>` : ''}
    <div class="pk-row"><span class="mono mute">${W.condition}</span><div class="chips">${W.conds.map(([v, l]) => `<button class="chip" data-pkcond="${v}" aria-pressed="${o.cond === v}" aria-label="${l}">${v}</button>`).join('')}</div></div>
    ${dexKeysOf(c)[0] ? `<div class="pk-row"><button class="chip ${favId(dexKeysOf(c)[0]) === c.id ? 'on' : ''}" data-act="pkface" aria-pressed="${favId(dexKeysOf(c)[0]) === c.id}">${favId(dexKeysOf(c)[0]) === c.id ? W.isFace : W.makeFace}</button></div>` : ''}
    ${n ? `<div class="pk-row">${tradeChips(c)}</div>` : ''}
    ${!n && c.heart && wantsOf(c).length ? `<p class="hint" style="margin:0 0 8px">${W.onWishList}</p>` : ''}
    <div class="pk-foot"><span class="hint">${n ? W.peekAppliesLast : W.peekAppliesNext}</span><span class="sp"></span><button class="lnk acc" data-card="${esc(c.id)}">${W.openCard}</button></div>`;
}
/* Redraw without the page moving: hold its height, put the scroll back at once. */
function keepScroll(fn) {
  const y = window.scrollY, m = $('main'); m.style.minHeight = m.offsetHeight + 'px';
  fn(); window.scrollTo(0, y); requestAnimationFrame(() => window.scrollTo(0, y));
  clearTimeout(keepScroll.t); keepScroll.t = setTimeout(() => { m.style.minHeight = ''; }, 800);
}
function peekRedraw(c) {
  keepScroll(() => { if (setView.redraw && (route().v === 'set' || route().v === 'binder')) setView.redraw(); else render(); });
  if (c) { peekId = c.id; $$(`[data-peek="${CSS.escape(c.id)}"]`).forEach(x => x.classList.add('peeked')); drawPeek(c); }
}

/* ---------- toast ---------- */
let tt, undoFn = null;
/* The toast shows above any open sheet or the scanner: it moves into the top open dialog (and is made again if a sheet redraw removed it). */
function toastEl() {
  let e = $('#toast');
  if (!e) { e = document.createElement('div'); e.className = 'toast'; e.id = 'toast'; e.setAttribute('role', 'status'); e.hidden = true; }
  const d = $$('dialog[open]').pop(), host = d || document.body;
  if (e.parentNode !== host) host.appendChild(e);
  return e;
}
function toast(t) { const e = toastEl(); e.textContent = t; e.hidden = false; clearTimeout(tt); tt = setTimeout(() => e.hidden = true, 2600); }
/* Tap-to-add keeps a trail, so Undo can walk back through several adds in a row. */
let addLog = [];
function undoAdds(text, again, open) {
  toastUndo(text, () => {
    const x = addLog.pop(); if (!x) return;
    const c = cards.get(x.id); if (c) { c.copies = c.copies.filter(k => k.id !== x.kid); tidy(c); }
    again();
    if (addLog.length) undoAdds(W.tookOutMore(x.name, addLog[addLog.length - 1].name), again); else toast(W.tookOut(x.name));
  }, open);
}
function toastUndo(t, fn, open) { const e = toastEl(); e.innerHTML = `<span>${esc(t)}</span><button type="button" data-act="undo">${W.undo}</button>${open ? `<button type="button" data-act="openadded" data-id="${esc(open)}">${W.openCard}</button>` : ''}`; e.hidden = false; undoFn = fn; clearTimeout(tt); tt = setTimeout(() => { e.hidden = true; undoFn = null; }, 7000); }

/* ---------- the card list online (TCGdex) ---------- */
const API = 'https://api.tcgdex.net/v2/en/';
const mem = new Map();
async function getJSON(url, ms = 12000) {
  if (mem.has(url)) return mem.get(url);
  const ctl = new AbortController(); const to = setTimeout(() => ctl.abort(), ms);
  try {
    const r = await fetch(url, { signal: ctl.signal });
    if (r.status === 404) return null;
    if (!r.ok) throw new Error('http ' + r.status);
    const j = await r.json(); mem.set(url, j); return j;
  } finally { clearTimeout(to); }
}
const api = p => getJSON(API + p);
const imgOf = (base, q = 'low') => typeof base !== 'string' ? '' : /^data:image\/(jpeg|webp|png);base64,[A-Za-z0-9+/=]+$/.test(base) ? base : /^https:\/\/assets\.tcgdex\.net\/[\w/.-]+$/.test(base) ? base + '/' + q + '.webp' : /^https:\/\/tcgplayer-cdn\.tcgplayer\.com\/product\/\d+_200w\.jpg$/.test(base) ? (q === 'high' ? base.replace('_200w', '_in_1000x1000') : base) : /^https:\/\/images\.pokemontcg\.io\/[\w/.-]+\.png$/.test(base) ? (q === 'high' ? base.replace(/\.png$/, '_hires.png') : base) : '';
const setIdOf = id => String(id).slice(0, String(id).lastIndexOf('-'));

/* Every set, kept on the phone for a week. */
let SETS = null;
/* Sets only TCGplayer has (a brand-new set before the card list catches up, trainer kits, McDonald's…), from the daily check. */
let TPSETS = [];
const GEMS = [[1, '2025-01-17'], [2, '2025-05-16'], [3, '2025-09-26'], [4, '2026-02-06'], [5, '2026-04-24'], [6, '2026-08-07'], [7, '2026-11-06'], [8, '2027']].map(([v, d]) => ({ id: 'gem' + v, name: W.gemName(v), date: d, code: 'CBB' + v + 'C' }));
const isGem = id => /^gem\d+$/.test(String(id));
const tpSetsP = getJSON(new URL('data/tpsets.json', location.href).href, 8000).then(j => { if (Array.isArray(j)) TPSETS = j; }).catch(() => {});
const withTp = list => list.concat(TPSETS.filter(t => !list.some(s => s.id === t.id) && !list.some(s => norm(s.name) === norm(t.name))).map(t => ({ id: t.id, name: t.name, logo: '', symbol: '', official: 0, total: t.n || 0, tp: true })), GEMS.map(g => ({ id: g.id, name: g.name, logo: '', symbol: '', official: 0, total: 0, tp: true, releaseDate: g.date })));
async function allSets(force) {
  if (SETS && !force) return SETS;
  await tpSetsP;
  try { const c = JSON.parse(localStorage.getItem(LK + '.sets') || 'null'); if (c && !force && Date.now() - c.at < 7 * 864e5) return SETS = withTp(c.list.filter(s => !s.tp)); } catch (e) {}
  const list = await api('sets');
  if (!Array.isArray(list)) throw new Error('no sets');
  const base = list.map(s => ({ id: s.id, name: s.name, logo: s.logo || '', symbol: s.symbol || '', official: s.cardCount?.official || 0, total: s.cardCount?.total || 0 }));
  try { localStorage.setItem(LK + '.sets', JSON.stringify({ at: Date.now(), list: base })); } catch (e) {}
  return SETS = withTp(base);
}
const setName = id => (SETS || []).find(s => s.id === id)?.name || '';
/* Set details (era, date, card list), cached in memory; the service worker keeps them offline. */
const SETMETA = (() => { try { return JSON.parse(localStorage.getItem(LK + '.setmeta') || '{}'); } catch (e) { return {}; } })();
async function setDetail(id) {
  let s;
  if (isGem(id)) {
    const g = GEMS.find(x => x.id === id);
    s = g ? { id, name: g.name, releaseDate: g.date, serie: { id: 'cbb', name: W.gemSeries }, cardCount: { official: 0, total: 0 }, cards: [] } : null;
  } else if (String(id).startsWith('tp-')) {
    await tpSetsP; const t = TPSETS.find(x => x.id === id);
    s = t ? { id, name: t.name, releaseDate: t.date || '', serie: { id: t.s || '', name: t.sn || '' }, cardCount: { official: 0, total: t.n || 0 }, cards: [] } : null;
  } else s = await api('sets/' + encodeURIComponent(id));
  if (s) {
    SETMETA[id] = { name: s.name, serie: s.serie?.id || '', serieName: s.serie?.name || '', date: s.releaseDate || '', official: s.cardCount?.official || 0, total: s.cardCount?.total || 0, logo: s.logo || '', all: SETMETA[id]?.all || 0 };
    try { localStorage.setItem(LK + '.setmeta', JSON.stringify(SETMETA)); } catch (e) {}
  }
  return s;
}
/* Turn a full card from the list into what we keep. */
async function fromApi(d) {
  const sid = d.set?.id || setIdOf(d.id);
  if (!SETMETA[sid]) { try { await setDetail(sid); } catch (e) {} }
  const m = SETMETA[sid] || {};
  return {
    id: d.id, name: d.name, num: String(d.localId ?? ''), setId: sid, setName: d.set?.name || m.name || '', official: d.set?.cardCount?.official || m.official || 0,
    serie: m.serie || '', serieName: m.serieName || '', setDate: m.date || '', img: d.image || (SDC[sid]?.img?.[numK(d.localId)] ? `https://tcgplayer-cdn.tcgplayer.com/product/${+SDC[sid].img[numK(d.localId)]}_200w.jpg` : ''), dex: Array.isArray(d.dexId) ? d.dexId : [], types: d.types || [],
    cat: d.category || '', hp: +d.hp || 0, moves: [...(d.abilities || []), ...(d.attacks || [])].map(x => x?.name).filter(Boolean), rarity: d.rarity || '', illus: d.illustrator || '', variants: d.variants || { normal: true }, price: priceOf(d), priceAt: today(),
  };
}
const PRICEKEY = { normal: ['normal', 'unlimited'], holo: ['holofoil', 'unlimited-holofoil'], reverse: ['reverse-holofoil'], firstEdition: ['1st-edition-holofoil', '1st-edition'] };
function priceOf(d) {
  const t = d.pricing?.tcgplayer; if (!t) return null;
  const o = {};
  for (const k in PRICEKEY) for (const v of PRICEKEY[k]) if (t[v]?.marketPrice != null) { o[k] = t[v].marketPrice; break; }
  return Object.keys(o).length ? o : null;
}
/* Raw (ungraded) market price. The daily check's TCGplayer prices come first; the price saved with the card is the fallback. */
const promoPrice = c => { if (!c.promo) return null; const r = (SDC[c.setId]?.related || []).find(x => x.s === c.promo && numK(x.n) === numK(c.num)); return r?.m || null; };
/* A card's TCGplayer prices from the daily check. Second versions are matched loosely too ("&" vs "and"). */
function valueOf(c) {
  const v = SDC[c.setId]?.value; if (!v || c.promo) return null;
  const k = verKey(c); if (v[k]) return v[k];
  const i = k.indexOf('_'); if (i < 0) return null;
  const base = k.slice(0, i + 1), loose = x => x.replace(/and/g, '').replace(/[^a-z0-9]/g, ''), suf = loose(k.slice(i + 1));
  for (const kk in v) if (kk.startsWith(base) && loose(kk.slice(base.length)) === suf) return v[kk];
  return null;
}
const pricesOf = c => valueOf(c) || promoPrice(c) || c.price || (c.myPrice ? { normal: c.myPrice } : null) || (c.twin?.v && Object.keys(c.twin.v).length ? c.twin.v : null);
const isEst = c => !!(c.twin?.v && !valueOf(c) && !promoPrice(c) && !c.price && !c.myPrice && Object.keys(c.twin.v).length);
/* The card's TCGplayer page (live listings), or a TCGplayer search when the app doesn't know the product. */
function tcgUrl(c) {
  const sd = SDC[c.setId], pid = (c.promo ? (sd?.related || []).find(x => x.s === c.promo && numK(x.n) === numK(c.num))?.p : sd?.img?.[numK(c.num)]) || (String(c.img || '').match(/product\/(\d+)_/) || [])[1];
  return pid ? `https://www.tcgplayer.com/product/${+pid}` : `https://www.tcgplayer.com/search/pokemon/product?q=${encodeURIComponent([c.name, c.setName].filter(Boolean).join(' '))}`;
}
/* Check now: fetch the newest prices for this card's set and the card itself, then say whether anything changed. */
async function priceNow(c, btn) {
  if (btn) { btn.disabled = true; btn.textContent = W.checking; }
  const p0 = wantsOf(c)[0] || c.copies?.[0]?.print || printsOf(c)[0] || 'normal', before = priceFor(c, p0);
  const url = new URL('data/sets/' + encodeURIComponent(c.setId) + '.json', location.href).href;
  try { const r = await fetch(url + '?t=' + Date.now(), { cache: 'no-store' }); if (r.ok) { const j = await r.json(); SDC[c.setId] = j; mem.set(url, j); } } catch (e) {}
  try { const r = await fetch(new URL('data/priced.json', location.href).href + '?t=' + Date.now(), { cache: 'no-store' }); if (r.ok) PRICED = (await r.json()).at || PRICED; } catch (e) {}
  if (!c.promo || !promoPrice(c)) try { mem.delete(API + 'cards/' + encodeURIComponent(c.id)); const d = await api('cards/' + encodeURIComponent(c.id)); const pr = d && priceOf(d); if (pr) { c.price = pr; c.priceAt = today(); if (cards.has(c.id)) putCard(c); } } catch (e) {}
  const after = priceFor(c, p0);
  render();
  toast(after == null ? W.priceNone : before == null || Math.abs(after - before) >= 0.01 ? W.priceNew(money(after)) : W.priceSame(PRICED ? fd(PRICED.slice(0, 10)) : ''));
}
function priceFor(c, print) { const o = pricesOf(c); return o ? (o[print] ?? o.normal ?? o.holo ?? o.reverse ?? o.firstEdition ?? null) : null; }
// What a pile of your cards is worth: every copy you own, slabs left out.
function worthOf(list) { let t = 0, n = 0; for (const c of list) for (const k of c.copies || []) { const v = copyValue(c, k); if (v != null) { t += v; n++; } } return n ? t : null; }
// Load the daily price lists for every set you own cards from, then redraw once.
let valuesAsked = false;
function loadValues() {
  const ids = [...new Set(owned().map(c => c.setId))].filter(id => id && !(id in SDC));
  if (!ids.length || valuesAsked) return; valuesAsked = true;
  Promise.all(ids.map(id => setData(id))).then(() => { valuesAsked = false; if (['index', 'binder', 'trade'].includes(route().v)) render(); });
}
const worthLine = (t, extra = '') => t == null ? '' : `<span class="worth">${W.worth(money(t))}${extra}</span>`;
const gapsData = () => getJSON(new URL('data/gaps.json', location.href).href, 8000).catch(() => null);
/* What the daily check knows about one set: missing cards, promos, which prints each card comes in, and the full count. */
const SDC = {};
const setData = id => getJSON(new URL('data/sets/' + encodeURIComponent(id) + '.json', location.href).href, 8000).catch(() => null).then(j => (SDC[id] = j));
/* When the prices were last refreshed. Coming back to the app after a few hours fetches the newest prices again. */
let PRICED = '', dataAt = Date.now();
const pricedP = () => getJSON(new URL('data/priced.json', location.href).href, 8000).then(j => { PRICED = j?.at || ''; }).catch(() => {});
pricedP();
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible' || Date.now() - dataAt < 3 * 36e5) return;
  dataAt = Date.now(); for (const k of [...mem.keys()]) if (k.includes('/data/sets/') || k.includes('/data/priced')) mem.delete(k);
  for (const k in SDC) delete SDC[k]; pricedP().then(() => { if (!document.querySelector('dialog[open]')) keepScroll(render); });
});
let COUNTS = {};
// Promos you added before they were kept with their set: move them now.
const movePromos = () => getJSON(new URL('data/promo-parents.json', location.href).href, 8000).then(j => {
  if (!j) return; let moved = 0;
  for (const c of cards.values()) { const to = j[c.id]; if (to && c.setId !== to) { c.setId = to; c.promo = setIdOf(c.id); c.setName = SETMETA[to]?.name || setName(to) || c.setName; putCard(c); moved++; } }
  if (moved && ['sets', 'binder', 'index'].includes(route().v)) render();
}).catch(() => {});
// Sets whose cards already live inside another set's page (e.g. 30th Classic Collection inside 30th Celebration).
let FOLDED = {};
// Era + release date per set (from the daily check), for putting cards from many sets in order.
const gemInfo = () => { for (const g of GEMS) SETINFO[g.id] = SETINFO[g.id] || { s: 'cbb', sn: W.gemSeries, d: g.date, a: g.code }; };
let SETINFO = {}; gemInfo();
const setInfoP = getJSON(new URL('data/setinfo.json', location.href).href, 8000).then(j => { if (j) SETINFO = j; gemInfo(); }).catch(() => {});
const setDateOf = id => SETINFO[id]?.d || SETMETA[id]?.date || '';
const setEraOf = id => ERAS[SETINFO[id]?.s || SETMETA[id]?.serie] || SETINFO[id]?.sn || SETMETA[id]?.serieName || W.otherCards;
// The years a series ran, e.g. "2023–2026", from the release dates of its sets.
function seriesYears(name) { const ys = Object.keys(SETINFO).filter(id => setEraOf(id) === name).map(id => +setDateOf(id).slice(0, 4)).filter(Boolean); if (!ys.length) return ''; const a = Math.min(...ys), b = Math.max(...ys); return a === b ? String(a) : a + '–' + b; }
// Oldest first; cards without a known date go last, in the order of the set list.
/* Mixed bags (misc promos, blister exclusives) carry the date of their latest card, not a release date: they go after real sets. */
const realDate = sid => String(sid).startsWith('tp-') && setEraOf(sid) === W.otherCards ? '' : setDateOf(sid) || '';
const bySetDate = (a, b) => (setDateOf(a) || '9999').localeCompare(setDateOf(b) || '9999') || (SETS || []).findIndex(x => x.id === a) - (SETS || []).findIndex(x => x.id === b);
getJSON(new URL('data/folded.json', location.href).href, 8000).then(j => { if (j) { FOLDED = j; if (route().v === 'sets') render(); } }).catch(() => {});
getJSON(new URL('data/counts.json', location.href).href, 8000).then(j => { if (j) { COUNTS = j; if (route().v === 'sets' || route().v === 'binder') render(); } }).catch(() => {});
const numK = v => String(v || '').toUpperCase().replace(/\s+/g, '').replace(/^([A-Z]*)0+(?=\d)/, '$1');
// The key the daily check uses for a card: its number, plus the version for second versions.
const verKey = c => { const id = String(c.id), i = id.indexOf('_', id.lastIndexOf('-')); return numK(c.localId ?? c.num) + (i > 0 ? id.slice(i) : ''); };
// How many versions of a card you have: each print counts, a second version counts once.
function ownedVersions(c, prints) {
  const m = cards.get(c.id); if (!m?.copies?.length) return 0;
  if (String(c.id).includes('_') || !prints) return 1;
  const got = new Set(m.copies.map(k => k.print)); let n = 0; for (const p of prints) if (got.has(p)) n++;
  return Math.max(1, n);
}
const SUBSET = /classic collection|trainer gallery|galarian gallery|shiny vault|radiant collection/i;
/* The id of a card the card list doesn't have (filled in from TCGplayer), the same everywhere it shows. */
function gapCid(sid, n, v, name, width) {
  const num = width && /^\d+$/.test(n) ? String(n).padStart(width, '0') : String(n);
  return [sid + '-' + num + (v ? '_' + norm(v + (SUBSET.test(v) ? ' ' + name : '')).replace(/ /g, '') : ''), num];
}
/* Promos printed for a set's release but numbered in a promo set (e.g. "(30th Celebration)"). */
async function relatedOf(id) {
  const list = (await setData(id))?.related || (await gapsData())?.related?.[id] || [];
  const seen = new Set();
  return list.filter(r => !seen.has(r.s + '-' + r.n) && seen.add(r.s + '-' + r.n)).sort((a, b) => String(a.n).localeCompare(String(b.n), 'en', { numeric: true })).map(r => {
    const cid = r.s + '-' + r.n, m = SETMETA[id] || {};
    // A promo belongs with the set it was made for, so it's counted and found there.
    const own = cards.get(cid); if (own && (own.setId !== id || !own.promo)) { own.setId = id; own.setName = m.name || own.setName; own.promo = r.s; putCard(own); }
    if (!cards.has(cid) && !EXTRA.has(cid)) EXTRA.set(cid, { id: cid, name: r.name, num: String(r.n), setId: id, promo: r.s, setName: m.name || setName(id) || '', official: 0, serie: m.serie || '', serieName: m.serieName || '', setDate: m.date || '', img: `https://tcgplayer-cdn.tcgplayer.com/product/${+r.p}_200w.jpg`, dex: [], types: [], cat: '', rarity: r.r || '', illus: '', variants: { holo: true }, price: r.m || null, priceAt: today() });
    const c = cards.get(cid) || EXTRA.get(cid);
    return { id: cid, localId: String(r.n), name: c.name, image: c.img };
  });
}
/* New sets can be missing their last cards (secret rares) in the main card list.
   A second free list (pokemontcg.io) fills the gap; those cards are kept like any other. */
const EXTRA = new Map();
const PTCG = 'https://api.pokemontcg.io/v2/';
async function fillGaps(id, s, have) {
  if (isGem(id)) return [];
  const key = LK + '.gap.' + id;
  let got = null;
  try { const c = JSON.parse(localStorage.getItem(key) || 'null'); if (c && Date.now() - c.at < 3 * 864e5) got = c.list; } catch (e) {}
  // First the list this app keeps itself, checked against TCGplayer every day.
  const mine = (await setData(id))?.gaps || (await gapsData())?.gaps?.[id];
  if (mine?.length) got = mine.map(x => ({ num: String(x.n), v: x.v || '', name: x.name, image: `https://tcgplayer-cdn.tcgplayer.com/product/${+x.p}_200w.jpg`, hp: 0, rarity: x.r || '', illus: '', dex: [], types: [], cat: '' }));
  if (!got) {
    const name = String(s.name || '').replace(/["\\]/g, '');
    const sets = await getJSON(PTCG + 'sets?q=' + encodeURIComponent(`name:"${name}"`) + '&select=id,name', 10000);
    const ps = (sets?.data || []).find(x => norm(x.name) === norm(name));
    got = [];
    if (ps) {
      const j = await getJSON(PTCG + 'cards?q=' + encodeURIComponent('set.id:' + ps.id) + '&pageSize=250&select=id,name,number,images,hp,rarity,artist,nationalPokedexNumbers,types,supertype', 20000);
      got = (j?.data || []).map(x => ({ num: String(x.number || ''), name: x.name || '', image: x.images?.small || '', hp: +x.hp || 0, rarity: x.rarity || '', illus: x.artist || '', dex: x.nationalPokedexNumbers || [], types: x.types || [], cat: x.supertype || '' }));
    }
    try { localStorage.setItem(key, JSON.stringify({ at: got.length ? Date.now() : Date.now() - 3 * 864e5 + 36e5, list: got })); } catch (e) {}
  }
  const strip0 = v => String(v).replace(/^0+(?=\d)/, '').toUpperCase();
  const known = new Set(have.map(c => strip0(c.localId)));
  const width = have.find(c => /^0\d/.test(c.localId))?.localId.length || 0;
  const out = [], dex = DEX || [];
  for (const x of got) {
    if (!x.dex?.length && dex.length) { let bn = 0, bs = 0; for (let i = 0; i < dex.length; i++) { if (!dex[i]) continue; const sc = nameScore(dex[i], x.name.replace(/\b(ex|EX|GX|V|VMAX|VSTAR)\b/g, '')); if (sc > bs) { bs = sc; bn = i + 1; } } if (bs >= 0.9) { x.dex = [bn]; x.cat = 'Pokemon'; } }
    if (!x.num || !x.image || (!x.v && known.has(strip0(x.num)))) continue;
    const [cid, num] = gapCid(id, x.num, x.v, x.name, width);
    if (x.v && have.some(c => c.id === cid)) continue;
    const nm = x.v && x.v !== x.name ? `${x.name} (${x.v})` : x.name;
    EXTRA.set(cid, { id: cid, name: nm, num, setId: id, setName: s.name || '', official: s.cardCount?.official || 0, serie: s.serie?.id || '', serieName: s.serie?.name || '', setDate: s.releaseDate || '', img: x.image, dex: x.dex, types: x.types, cat: /pok/i.test(x.cat) ? 'Pokemon' : x.cat, rarity: x.rarity, illus: x.illus, hp: x.hp, variants: { normal: true }, price: null, priceAt: today() });
    out.push({ id: cid, localId: num, name: nm, image: x.image, sub: SUBSET.test(x.v || '') });
    if (x.v) for (const old of cards.values()) {
      const f = FOLDED[old.setId]; if (!f || f.into !== id || !norm(x.v).startsWith(norm(f.v)) || numK(old.num) !== numK(x.num) || norm(old.name).split(" ")[0] !== norm(x.name).split(" ")[0] || cards.has(cid) && cards.get(cid) === old) continue;
      const into = cards.get(cid) || Object.assign(clone(old), { id: cid, num, setId: id, setName: SETMETA[id]?.name || old.setName, name: nm, copies: [] });
      into.copies.push(...old.copies); into.heart = into.heart || old.heart; if (old.want && !into.want) into.want = old.want;
      drop(old.id); putCard(into); break;
    }
  }
  return out;
}
async function fullCard(id) {
  if (cards.has(id)) return cards.get(id);
  if (EXTRA.has(id)) return Object.assign({}, EXTRA.get(id), { copies: [], want: false, heart: false });
  const d = await api('cards/' + encodeURIComponent(id));
  if (d && !d.image) await setData(d.set?.id || setIdOf(d.id));
  return d ? Object.assign(await fromApi(d), { copies: [], want: false, heart: false }) : null;
}
async function ensureCard(id) {
  const c = cards.get(id) || await fullCard(id);
  if (!c) return null;
  if (!c.added) c.added = Date.now();
  return c;
}

/* ---------- creatures (national order) ---------- */
let DEX = null; // index 0 = No. 1
const HYPHEN = new Set(['ho-oh', 'porygon-z', 'jangmo-o', 'hakamo-o', 'kommo-o', 'chi-yu', 'ting-lu', 'chien-pao', 'wo-chien']);
const ODD = { 'mr-mime': 'Mr. Mime', 'mime-jr': 'Mime Jr.', 'mr-rime': 'Mr. Rime', 'nidoran-f': 'Nidoran♀', 'nidoran-m': 'Nidoran♂', farfetchd: "Farfetch'd", sirfetchd: "Sirfetch'd", 'type-null': 'Type: Null', flabebe: 'Flabébé' };
const cap = w => w.charAt(0).toUpperCase() + w.slice(1);
const nice = n => ODD[n] || (HYPHEN.has(n) ? n.split('-').map((w, i) => i ? (w === 'o' ? 'o' : w.length === 1 ? w.toUpperCase() : cap(w)) : cap(w)).join('-') : n.split('-').map(cap).join(' '));
async function dexList() {
  if (DEX) return DEX;
  try { const c = JSON.parse(localStorage.getItem(LK + '.dex') || 'null'); if (Array.isArray(c) && c.length > 800) return DEX = c.map(x => /^(Jangmo|Hakamo|Kommo)-O$/.test(x) ? x.slice(0, -1) + 'o' : x); } catch (e) {}
  const j = await getJSON('https://pokeapi.co/api/v2/pokemon-species?limit=2000', 20000);
  const out = [];
  for (const r of j?.results || []) { const n = +(r.url.match(/\/(\d+)\/?$/) || [])[1]; if (n) out[n - 1] = nice(r.name); }
  if (out.length < 800) throw new Error('short list');
  DEX = Array.from(out, x => x || '');
  try { localStorage.setItem(LK + '.dex', JSON.stringify(DEX)); } catch (e) {}
  return DEX;
}
const regionOf = n => REGIONS.find(r => n >= r[1] && n <= r[2])?.[0] || '';
const owned = () => [...cards.values()].filter(c => c.copies.length);
/* Only regular cards fill a Pokédex spot: illustration rares and full arts don't. Shiny, gold and holo cards do. */
const ART_RARE = /illustration|ultra|full art|trainer gallery|galarian gallery|character (super )?rare|rainbow/i;
const dexCard = c => !ART_RARE.test(c.rarity || '') && !/\b(full art|alternate art|alt art)\b/i.test(c.name || '');
/* Regional forms are their own Pokédex spots, right after the regular one ("52-alolan" = Alolan Meowth). */
const FORMLIST = {
  alolan: [19, 20, 26, 27, 28, 37, 38, 50, 51, 52, 53, 74, 75, 76, 88, 89, 103, 105],
  galarian: [52, 77, 78, 79, 80, 83, 110, 122, 144, 145, 146, 199, 222, 263, 264, 554, 555, 562, 618],
  hisuian: [58, 59, 100, 101, 157, 211, 215, 503, 549, 570, 571, 628, 705, 706, 713, 724],
  paldean: [128, 194]
};
const formsOf = n => Object.keys(FORMLIST).filter(f => FORMLIST[f].includes(n));
const FORMCOUNT = Object.values(FORMLIST).reduce((a, l) => a + l.length, 0);
const formOfName = nm => ['alolan', 'galarian', 'hisuian', 'paldean'].find(r => norm(nm).split(' ').includes(r)) || '';
const NAMEDEX = new Map();
function nameDex(c) {
  if (!DEX || c.cat === 'Trainer' || c.cat === 'Energy') return [];
  const nm = String(c.name || ''); if (NAMEDEX.has(nm)) return NAMEDEX.get(nm);
  const out = [];
  for (const part of nm.replace(/\([^)]*\)/g, ' ').split(/\s*&\s*/)) {
    const p = ' ' + norm(part) + ' '; let best = 0, len = 0;
    DEX.forEach((d, i) => { const k = norm(d); if (k && k.length > len && p.includes(' ' + k + ' ')) { best = i + 1; len = k.length; } });
    if (best && !out.includes(best)) out.push(best);
  }
  NAMEDEX.set(nm, out); return out;
}
const dexNums = c => c.dex?.length && !/&/.test(c.name || '') ? c.dex : [...new Set([...(c.dex || []), ...nameDex(c)])];
const dexKeysOf = c => dexNums(c).map(n => { const f = formOfName(c.name); return f && formsOf(n).includes(f) ? n + '-' + f : n; });
const splitKey = k => { const [a, f] = String(k).split('-'); return { n: +a, form: f || '' }; };
function foundMap() { const m = new Map(); for (const c of owned().filter(dexCard)) for (const n of dexKeysOf(c)) { if (!m.has(n)) m.set(n, []); m.get(n).push(c); } return m; }
/* The picture for a Pokédex spot: the card you picked (any of yours), else a regular one. */
function faceOf(k, list) { const ch = st.fav[k] && cards.get(st.fav[k]); return ch?.copies?.length && dexKeysOf(ch).includes(k) ? ch : favOf(k, list); }
function favOf(n, list) {
  if (st.fav[n]) { const f = list.find(c => c.id === st.fav[n]); if (f) return f; }
  return list.find(c => c.heart) || list.slice().sort((a, b) => (a.added || 0) - (b.added || 0))[0];
}
const firstGot = list => { let best = ''; for (const c of list) for (const k of c.copies) { const g = k.got || ''; if (g && (!best || g < best)) best = g; } return best; };

/* ---------- grouping and order ---------- */
const ERA_ORDER = ['WOTC era', 'EX era', 'Diamond & Pearl Series', 'Platinum Series', 'HeartGold & SoulSilver Series', 'Black & White Series', 'XY Series', 'Sun & Moon Series', 'Sword & Shield Series', 'Scarlet & Violet Series', 'Mega Evolution Series', 'Trainer kits', 'Pocket', 'Other'];
const eraOf = c => ERAS[c.serie] || c.serieName || 'Other';
const colorOf = c => c.cat === 'Trainer' ? 'Trainer' : c.cat === 'Energy' ? 'Energy' : (c.types || [])[0] || 'Colorless';
const numKey = c => (parseInt(c.num) || 0) * 1000 + (String(c.num).replace(/\d+/g, '').charCodeAt(0) || 0);
const dexKey = c => (c.dex || [])[0] || 99999;
function groupKey(c, g) {
  switch (g) {
    case 'set': { const d = parseInt(String(c.setDate || '').replace(/-/g, '').padEnd(8, '0')) || 0; return [d ? String(99999999 - d).padStart(8, '0') : 'z', c.setName || setName(c.setId) || c.setId]; } // newest sets first
    case 'type': { const t = colorOf(c); const i = TYPES.indexOf(t); return [pad3(i < 0 ? (t === 'Trainer' ? 90 : 95) : i), t]; }
    case 'era': { const e = eraOf(c), i = ERA_ORDER.indexOf(e); return [i < 0 ? '999' : pad3(98 - i), e]; } // newest series first
    case 'region': { const n = dexKey(c); const i = REGIONS.findIndex(r => n >= r[1] && n <= r[2]); return [pad3(i < 0 ? 99 : i), i < 0 ? 'Trainers and energy' : REGIONS[i][0]]; }
    case 'artist': return [norm(c.illus) || '~', c.illus || 'Unknown illustrator'];
    case 'value': { const v = unitVal(c), i = v == null ? 5 : v >= 20 ? 0 : v >= 10 ? 1 : v >= 5 ? 2 : v >= 1 ? 3 : 4; return [String(i), W.valBands[i]]; }
    case 'added': { const d = new Date(c.added || 0); return [String(9e15 - d.getTime()).padStart(16, '0').slice(0, 9), SMN[d.getMonth()] + ' ' + d.getFullYear()]; }
    default: return ['', ''];
  }
}
function sortCards(list, g) {
  const within = (a, b) => g === 'value' ? (unitVal(b) ?? -1) - (unitVal(a) ?? -1) || dexKey(a) - dexKey(b) : g === 'added' ? (b.added || 0) - (a.added || 0) : g === 'set' ? numKey(a) - numKey(b) : dexKey(a) - dexKey(b) || String(a.setDate).localeCompare(String(b.setDate)) || numKey(a) - numKey(b);
  return list.slice().sort((a, b) => { const ka = groupKey(a, g)[0], kb = groupKey(b, g)[0]; return ka < kb ? -1 : ka > kb ? 1 : within(a, b); });
}
function grouped(list, g) {
  const out = [];
  for (const c of sortCards(list, g)) { const [, label] = groupKey(c, g); const last = out[out.length - 1]; if (g !== 'dex' && (!last || last.label !== label)) out.push({ label, items: [c] }); else if (last) last.items.push(c); else out.push({ label: '', items: [c] }); }
  return out;
}

/* ---------- bits of markup ---------- */
const heartSVG = (cls = 'heart') => `<svg class="${cls}" aria-hidden="true"><use href="#hrt"/></svg>`;
const qtyOf = c => c.copies.length;
/* A card's picture: your own first, then the card list's, then TCGplayer's (from the daily check). */
const setParent = sid => String(sid).replace(/(sv|tg|gg)$/, ''); // Shiny Vault, Trainer Gallery, Galarian Gallery live with their main set at TCGplayer
const tcgPic = (sid, num) => { const p = SDC[sid]?.img?.[numK(num)] || SDC[setParent(sid)]?.img?.[numK(num)]; return p ? `https://tcgplayer-cdn.tcgplayer.com/product/${+p}_200w.jpg` : ''; };
const picOf = c => (c.id && PICS.get(c.id)) || c.img || c.image || (c.id ? tcgPic(c.setId || c.sid || setIdOf(c.id), c.num ?? c.localId) : '');
/* Fill in pictures the card list doesn't have, from TCGplayer's, before a list is drawn. */
async function withPictures(list) {
  if (!Array.isArray(list)) return list;
  const need = [...new Set(list.filter(c => c && !c.image && !PICS.has(c.id)).flatMap(c => [setIdOf(c.id), setParent(setIdOf(c.id))]).filter(id => id && !POCKET.test(id) && !(id in SDC)))].slice(0, 40);
  if (need.length) await Promise.all(need.map(id => setData(id)));
  for (const c of list) if (c && !c.image) c.image = PICS.get(c.id) || tcgPic(setIdOf(c.id), c.localId);
  return list;
}
window.picFail = async im => {
  if (im.dataset.tried || !im.dataset.s) { im.remove(); return; }
  im.dataset.tried = 1;
  const ps = [im.dataset.s, setParent(im.dataset.s)].filter(x => !(x in SDC)); if (ps.length) await Promise.all(ps.map(setData));
  const u = tcgPic(im.dataset.s, im.dataset.n);
  if (u && !im.src.includes(u)) im.src = im.dataset.q === 'high' ? hiRes(u) : u; else im.remove();
};
/* The Pokémon on a card, by national number: from the card's own data, else from its name. */
const artOf = n => `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${n}.png`;
let DEXIX = null;
function monOf(c) {
  const d = Array.isArray(c.dex) ? c.dex[0] : Array.isArray(c.dexId) ? c.dexId[0] : c.dex;
  if (d) return +d;
  if (!DEX || !c.name) return 0;
  if (!DEXIX) { DEXIX = new Map(); DEX.forEach((nm, i) => nm && DEXIX.set(nm.toLowerCase(), i + 1)); }
  const w = String(c.name).toLowerCase().replace(/^(dark|light|shining|radiant|alolan|galarian|hisuian|paldean|team \S+'s|\S+'s|m|mega)\s+/, '');
  for (let k = Math.min(3, w.split(' ').length); k > 0; k--) { const n = DEXIX.get(w.split(' ').slice(0, k).join(' ')); if (n) return n; }
  return 0;
}
function cardFace(c, o = {}) {
  const src = imgOf(picOf(c), o.q || 'low');
  const cls = ['cd', o.miss ? 'miss' : '', o.wanted ? 'wanted' : ''].join(' ');
  const sid = c.setId || c.sid || (c.id ? setIdOf(c.id) : ''), num = c.num ?? c.localId ?? '';
  // When a picture won't load (the card list names one it doesn't have yet), TCGplayer's is tried next.
  const inner = src ? `<img src="${src}" alt="" loading="lazy" decoding="async" data-s="${esc(sid)}" data-n="${esc(num)}" data-q="${o.q || 'low'}" onerror="picFail(this)">` : '';
  // No picture yet: show the little Pokémon instead of repeating the name.
  const mon = !o.label && monOf(c);
  const ph = mon ? `<span class="ph mon"><img class="art" src="${artOf(mon)}" alt="" loading="lazy" onerror="this.remove()"></span>` : `<span class="ph">${esc(o.label || (o.miss ? (c.num ? pad3(c.num) : '') : c.name || ''))}</span>`;
  const qty = o.qty && qtyOf(c) > 1 ? `<span class="qty">×${qtyOf(c)}</span>` : '';
  const spare = o.stk && c.copies?.some(k => k.spare) ? `<span class="stk">${W.forTrade}</span>` : '';
  return `<span class="${cls}" ${o.miss && src ? `style="opacity:.32"` : ''}>${ph}${inner}${qty}${spare}${c.heart && o.heart !== false ? heartSVG() : ''}</span>`;
}
/* The small line under a card: what helps tell it apart in the list it's in. */
function capOf(c, ctx) {
  const set = c.setName || setName(c.setId) || '', num = c.num != null && c.num !== '' ? pad3(c.num) : '';
  if (ctx === 'set') return [num, c.rarity && !/^(common|uncommon|none)$/i.test(c.rarity) ? c.rarity : ''].filter(Boolean).join(' · ');
  if (ctx === 'artist') return [set, setDateOf(c.setId).slice(0, 4)].filter(Boolean).join(' · ');
  return [set, num].filter(Boolean).join(' · ');
}
function tile(c, o = {}) {
  return `<button class="tile" data-card="${esc(c.id)}">${cardFace(c, Object.assign({ qty: true, stk: true }, o))}<div class="t">${esc(c.name)}</div><div class="n">${esc(o.sub || capOf(c))}</div>${o.price && unitVal(c) != null ? `<div class="n tprice"><b>${money(unitVal(c))}</b></div>` : ''}</button>`;
}
function row(c, right) {
  return `<button class="lr" data-card="${esc(c.id)}">${cardFace(c, { heart: false })}<div><h3>${esc(c.name)}</h3><span class="mono mute">${esc((c.setName || setName(c.setId)) + ' · ' + pad3(c.num))}</span></div><span class="r">${right ?? (qtyOf(c) ? `<span class="own">${W.have(qtyOf(c))}</span>` : c.want ? `<span class="nown">${W.wanted}</span>` : '')}</span></button>`;
}

/* ---------- routing ---------- */
const route = () => { const h = decodeURIComponent(location.hash.slice(1)); const [v, ...rest] = h.split('/'); return { v: v || 'index', arg: rest.join('/') }; };
let lastRoute = '';
function render() {
  migrateHauls();
  const r = route();
  if (selMode && r.v !== 'binder') endSel();
  if (peekId && r.v !== peekRoute) closePeek();
  const key = r.v + '/' + r.arg;
  if (r.v === 'cards') { location.replace('#' + (st.cardsSub === 'sets' || st.cardsSub === 'packs' ? st.cardsSub : 'binder')); return; }
  if (r.v === 'binder' || r.v === 'sets' || r.v === 'packs') { if (st.cardsSub !== r.v) { st.cardsSub = r.v; prefs(); } }
  const lt = lastTab(), tab = { find: 'find', index: 'index', dex: 'index', binder: 'cards', card: lt === 'binder' || lt === 'sets' || lt === 'packs' ? 'cards' : lt, set: 'cards', sets: 'cards', packs: 'cards', trade: 'trade', artist: 'cards' }[r.v] || 'index';
  $$('nav.bar [data-go]').forEach(a => a.toggleAttribute('aria-current', a.id === 'n-' + tab));
  if (['index', 'binder', 'sets', 'packs', 'trade', 'find'].includes(r.v)) sessionStorage.setItem('cs.tab', r.v);
  const fn = { find: findView, index: indexView, dex: dexView, binder: binderView, card: cardView, sets: setsView, packs: packsView, set: setView, trade: tradeView, artist: artistView }[r.v] || indexView;
  fn(r.arg);
  drawPackBar();
  if (key !== lastRoute) { window.scrollTo(0, 0); lastRoute = key; }
}
const lastTab = () => sessionStorage.getItem('cs.tab') || 'index';
const head = h => { $('#head').innerHTML = `<div class="appname">${W.app}</div>` + h; };
const main = h => { $('#main').innerHTML = h; };
const backBtn = (label = '‹ Back') => `<button class="back" data-act="back">${esc(label)}</button>`;

/* ---------- Index: every creature, found or not ---------- */
async function indexView() {
  const fm = foundMap();
  head(`<div class="hrow"><h1><button class="tx" data-act="owner" style="font:inherit;letter-spacing:inherit">${esc(W.dexTitle(st.owner))}</button></h1><button class="menu" data-act="menu" aria-label="Backup and settings">⋯</button></div>${st.owner ? '' : `<button class="plain" data-act="owner" style="margin-top:4px">${W.addName}</button>`}<div id="dexcount"></div><label class="search"><span aria-hidden="true">⌕</span><input id="dexq" type="search" placeholder="${W.findMon}" value="${esc(dq)}" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="search"></label><div id="qbar" class="qbar"></div>`);
  let dex;
  try { dex = await dexList(); } catch (e) { main(`<div class="empty"><p>${W.dexOffline}</p></div>`); return; }
  if (route().v !== 'index') return;
  const total = dex.length, found = [...fm.keys()].filter(n => typeof n === 'number' && n <= total).length, formsFound = [...fm.keys()].filter(k => typeof k === 'string').length;
  loadValues();
  $('#dexcount').innerHTML = `<div class="row" style="margin-top:12px"><div style="font-size:18px">${W.found(found, total)}${worthLine(worthOf(owned()))}<div class="hint" style="font-size:13px;margin-top:2px">${W.formsFound(formsFound, FORMCOUNT)}</div></div><span class="sp"></span>
    <select id="region" aria-label="Region" style="width:auto;min-height:36px;font-size:14px"><option value="">${W.allRegions}</option>${REGIONS.map(r => `<option ${st.region === r[0] ? 'selected' : ''}>${r[0]}</option>`).join('')}</select></div>
    <div class="prog"><i style="width:${(found / total * 100).toFixed(1)}%"></i></div>
    <div class="chips" style="margin-top:12px">${[['all', W.fAll], ['found', W.fFound], ['looking', W.fLooking], ['heart', '♥']].map(([k, l]) => `<button class="chip" data-dexf="${k}" aria-pressed="${st.dexf === k}">${l}</button>`).join('')}</div>
    ${st.region ? '' : `<div class="regbars">${REGIONS.filter(r => r[1] <= total).map(([nm, a, b]) => { const e = Math.min(b, total), n = [...fm.keys()].filter(k => typeof k === 'number' && k >= a && k <= e).length, of = e - a + 1; return `<button class="regbar" data-reg="${esc(nm)}"><span>${nm}</span><i><b style="width:${(n / of * 100).toFixed(1)}%"></b></i><em>${n}/${of}</em></button>`; }).join('')}</div>`}
    <div class="row dexacts"><button class="lnk" data-act="randomcard">${W.randomCard}</button><span class="sp"></span><button class="lnk" data-act="sharemissing">${W.shareMissing}</button></div>`;
  const regs = st.region ? REGIONS.filter(r => r[0] === st.region) : REGIONS.filter(r => r[1] <= total);
  let h = '';
  for (const [name, a, b] of regs) {
    let cells = '', fr = 0;
    for (let n = a; n <= Math.min(b, total); n++) {
      const list = fm.get(n); if (list) fr++;
      const fav = list && faceOf(n, list);
      if (st.dexf === 'found' && !list) continue;
      if (st.dexf === 'looking' && list) continue;
      if (st.dexf === 'heart' && !(list && list.some(c => c.heart))) continue;
      cells += list
        ? `<button class="tile" data-dex="${n}">${cardFace(fav, { heart: list.some(c => c.heart) })}<div class="t">${esc(dex[n - 1])}</div><div class="n">No. ${pad3(n)}</div></button>`
        : `<button class="tile" data-dex="${n}"><span class="cd miss"><img class="art" loading="lazy" src="${artOf(n)}" alt="" onerror="this.remove()"></span><div class="t mute" style="font-weight:500">${esc(dex[n - 1])}</div><div class="n">No. ${pad3(n)}</div></button>`;
      for (const f of formsOf(n)) {
        const k = n + '-' + f, fl = fm.get(k), ff = fl && faceOf(k, fl), nm = W.formName(f) + ' ' + dex[n - 1];
        if (st.dexf === 'found' && !fl || st.dexf === 'looking' && fl || st.dexf === 'heart' && !(fl && fl.some(c => c.heart))) continue;
        cells += fl
          ? `<button class="tile" data-dex="${k}">${cardFace(ff, { heart: fl.some(c => c.heart) })}<div class="t">${esc(nm)}</div><div class="n">No. ${pad3(n)}</div></button>`
          : `<button class="tile" data-dex="${k}"><span class="cd miss"><img class="art" loading="lazy" src="${artOf(n)}" alt="" onerror="this.remove()"></span><div class="t mute" style="font-weight:500">${esc(nm)}</div><div class="n">No. ${pad3(n)}</div></button>`;
      }
    }
    if (!cells) continue;
    h += `<div class="band" data-band="${esc(name)}"><span class="mono">${name}<b>${fr} of ${Math.min(b, total) - a + 1}</b></span></div><div class="grid g4 dex">${cells}</div>`;
  }
  main(h + `<p class="hint" style="padding:6px 18px 20px">${W.dexNote}</p>`);
  const mons = dex.map((nm, i) => ({ id: String(i + 1), name: nm }));
  indexView.jump = () => typeJump({ q: dq, list: mons, open: true, match: (c, q) => { const t = q.trim().replace(/^(no\.?|#)\s*/i, ''); return /^\d+$/.test(t) ? +t === +c.id : norm(c.name).includes(norm(t)); }, within: 'main', attr: 'data-dex' });
  if (dq) indexView.jump();
}
let dq = '';

/* ---------- one creature ---------- */
async function dexView(arg) {
  const { n, form } = splitKey(arg), key = form ? n + '-' + form : n; let dex = [];
  try { dex = await dexList(); } catch (e) {}
  const base = dex[n - 1] || 'No. ' + pad3(n), name = form ? W.formName(form) + ' ' + base : base;
  const mine = sortCards(owned().filter(c => dexKeysOf(c).includes(key)), 'set');
  const dexMine = mine.filter(dexCard), chosen = st.fav[key] && mine.find(c => c.id === st.fav[key]), fav = chosen || (dexMine.length && favOf(key, dexMine)) || mine[0];
  head(`<div class="hrow">${backBtn('‹ ' + W.dexTitle(st.owner))}<span class="sp"></span><span class="mono mute">No. ${pad3(n)} · ${form ? W.formName(form) : regionOf(n)}</span></div>
    <div class="monhead"><img class="monart" src="${artOf(n)}" alt="" onerror="this.remove()"><div><h1 style="font-size:34px">${esc(name)}</h1>
    <p class="mute" style="margin-top:6px">${mine.length ? [firstGot(mine) ? W.foundOn(fd(firstGot(mine))) : '', mine.length + (mine.length === 1 ? ' card' : ' cards'), (k => k + (k === 1 ? ' set' : ' sets'))(new Set(mine.map(c => c.setId)).size)].filter(Boolean).join(' · ') : W.noCardsYet}</p></div></div>`);
  let h = '';
  // The card that stands for this Pokémon in your Pokédex, then every one you have: tap one to swap it in, change it or remove it.
  if (fav) h += `<div class="sec" style="border:0"><span class="mono">${W.inYourDex}</span><div class="row" style="gap:16px;align-items:flex-start"><button class="tile" data-peek="${esc(fav.id)}" style="width:42%;max-width:220px">${cardFace(fav, { q: 'high' })}</button>
    <div class="hint">${esc(fav.setName)}<br>${pad3(fav.num)}${fav.official ? '/' + pad3(fav.official) : ''}${fav.illus ? '<br>' + W.art + ' ' + esc(fav.illus) : ''}</div></div>
    ${mine.length > 1 ? `<p class="mono" style="margin-top:16px">${W.yoursN(mine.length)}</p><p class="hint" style="margin:2px 0 8px">${W.yoursHint}</p><div class="recent yours" style="padding:2px 0 8px">${mine.map(c => `<button class="rc ${c.id === fav.id ? 'face' : ''}" data-face="${esc(c.id)}" data-key="${esc(key)}" aria-label="${esc(c.name)}" aria-pressed="${c.id === fav.id}">${cardFace(c, { qty: true })}</button>`).join('')}</div>` : ''}</div>`;
  // Every card of this Pokémon ever made, newest series first: yours in full color, the rest faded.
  const drawAll = (list, note) => {
    const byId = new Map(); for (const c of mine) byId.set(c.id, { id: c.id, localId: c.num, name: c.name, image: c.img, sid: c.setId });
    for (const c of list || []) if (holdable(c) && !byId.has(c.id)) byId.set(c.id, { id: c.id, localId: c.localId, name: c.name, image: c.image, sid: cards.get(c.id)?.setId || setIdOf(c.id) });
    const every = [...byId.values()].sort((a, b) => (realDate(b.sid) || '0').localeCompare(realDate(a.sid) || '0') || bySetDate(a.sid, b.sid) || String(a.localId).localeCompare(String(b.localId), 'en', { numeric: true }));
    // Regional forms (Alolan, Galarian…) share a Pokédex number: a switch shows one form at a time.
    const forms = ['', ...formsOf(n)];
    const all = every.filter(c => { const f = formOfName(c.name); return (formsOf(n).includes(f) ? f : '') === form; });
    const formSeg = forms.length > 1 ? `<div class="seg" style="display:flex;margin:6px 0 10px">${forms.map(f => `<button style="flex:1" data-go="dex/${f ? n + '-' + f : n}" aria-pressed="${form === f}">${esc(f ? W.formName(f) : base)}</button>`).join('')}</div>` : '';
    const bands = new Map(); for (const c of all) { const e = setEraOf(c.sid); if (!bands.has(e)) bands.set(e, []); bands.get(e).push(c); }
    const have = all.filter(c => cards.get(c.id)?.copies?.length).length;
    $('#dexall').innerHTML = `<span class="mono">${W.everyCard(esc(name))}</span>${formSeg}${all.length ? `<p class="hint" style="margin:2px 0 4px">${W.haveOfEvery(have, all.length)}</p>${tapRow()}${[...bands.entries()].sort((x, y) => (x[0] === W.otherCards) - (y[0] === W.otherCards)).map(([e, cs]) => `<div class="band" style="margin:16px 0 8px"><span class="mono">${esc(e)}${seriesYears(e) ? ` <span class="mute">${seriesYears(e)}</span>` : ''}<b>${cs.filter(c => cards.get(c.id)?.copies?.length).length} of ${cs.length}</b></span></div><div class="grid g4" style="padding:0">${cs.map(c => {
      const m = cards.get(c.id), own = m?.copies?.length, yr = setDateOf(c.sid).slice(0, 4);
      return `<button class="tile ${peekId === c.id ? 'peeked' : ''}" data-peek="${esc(c.id)}">${own ? cardFace(m, { qty: true }) : cardFace({ id: c.id, img: c.image, num: c.localId, name: c.name, dex: [n] }, { miss: true, wanted: !!m?.want })}<div class="t ${own ? '' : 'mute'}" style="${own ? '' : 'font-weight:500'}">${esc(setName(c.sid) || m?.setName || c.sid)}</div><div class="n">${esc([norm(c.name) !== norm(name) ? c.name : '', c.localId, yr, !own && m?.want ? W.wantShort : ''].filter(Boolean).join(' · '))}</div></button>`;
    }).join('')}</div>`).join('')}` : `<p class="hint">${note || ''}</p>`}`;
  };
  h += `<div class="sec" id="dexall"><span class="mono">${W.everyCard(esc(name))}</span><p class="hint"><span class="spin"></span> ${W.searching}</p></div>`;
  main(h);
  dexView.redraw = null;
  try {
    // By Pokédex number, plus by name: some newer cards in the card list carry no number yet ("Mew ex", but not "Mewtwo").
    const [byNum, byName] = await Promise.all([api('cards?dexId=eq:' + n).catch(() => []), api('cards?name=' + encodeURIComponent(name)).catch(() => [])]);
    const own = new RegExp('^' + name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?![a-z])', 'i');
    let list = (Array.isArray(byNum) ? byNum : []).concat((Array.isArray(byName) ? byName : []).filter(c => own.test(c.name || '')));
    // Plus cards only TCGplayer lists (Classic Collection, trainer kits, McDonald's…), from the search list.
    await Promise.race([findIndex(), new Promise(r => setTimeout(r, 5000))]);
    if (FIND) for (const sid in FIND) if (!POCKET.test(sid) && !FOLDED[sid]) for (const g of gapEntries(sid)) if (own.test(g.name)) list.push({ id: g.id, localId: g.localId, name: g.name, image: g.image });
    list = [...new Map(list.map(c => [c.id, c])).values()];
    await withPictures(list);
    if (route().v !== 'dex' || route().arg !== String(arg)) return;
    if (!SETS) { try { await allSets(); } catch (e) {} }
    await setInfoP;
    drawAll(list);
    dexView.redraw = () => { if (route().v === 'dex' && route().arg === String(arg)) drawAll(list); };
  } catch (e) { if (mine.length) drawAll([], W.offline); else { const m = $('#dexall'); if (m) m.innerHTML = `<span class="mono">${W.everyCard(esc(name))}</span><p class="hint">${W.offline}</p>`; } }
}

const tapRow = () => `<p class="hint" style="margin:2px 0 12px">${W.peekHint}</p>`;
/* ---------- Binder: your cards, many ways ---------- */
function matchQ(c, q) {
  if (!q || !q.trim()) return true;
  findIndex().then(j => { if (j && !matchQ.drawn) { matchQ.drawn = true; if (route().v === 'binder') drawBinder(); } });
  return cardMatches(parseQuery(q), { setId: c.setId, num: c.num, name: c.name, extra: [c.setName, c.illus, c.rarity, colorOf(c), eraOf(c), c.cat, ...(c.types || [])] });
}
function binderTools(extra = '') {
  return `<div class="tools"><div class="seg" role="group" aria-label="${W.show}">${W.looks.map(([k, l]) => `<button data-look="${k}" aria-pressed="${st.look === k}">${l}</button>`).join('')}</div>${extra}</div>`;
}
/* Which binder is open: all your cards, a set, or one you made. */
function binderName(k) {
  if (k.startsWith('set:')) { const id = k.slice(4); return SETMETA[id]?.name || setName(id) || id; }
  if (k.startsWith('b:')) return binders.get(k.slice(2))?.name || W.allCards;
  return W.allCards;
}
function binderCards(b) {
  const r = b.rule || {}, all = owned();
  switch (r.k) {
    case 'color': return all.filter(c => colorOf(c) === r.v);
    case 'illus': return all.filter(c => c.illus === r.v);
    case 'region': return all.filter(c => regionOf(dexKey(c)) === r.v);
    case 'era': return all.filter(c => eraOf(c) === r.v);
    case 'heart': return all.filter(c => c.heart);
    default: { const ids = new Set(b.ids || []); return all.filter(c => ids.has(c.id)); }
  }
}
const cardSeg = v => `<div class="seg cardseg" role="group">${[['binder', W.myCards], ['sets', W.sets], ['packs', W.haulsTab]].map(([k, l]) => `<button data-go="${k}" aria-pressed="${v === k}">${l}</button>`).join('')}</div>`;
const switcher = k => `<button class="switch" data-act="pickbinder"><span class="mono mute">${W.binderOpen}</span><b>${esc(binderName(k))}</b><span class="chev">▾</span></button>`;
let picking = false;
function binderView() {
  let k = st.binder || 'all';
  if (k.startsWith('set:')) { k = st.binder = 'all'; prefs(); }
  if (k.startsWith('b:') && !binders.has(k.slice(2))) k = st.binder = 'all';
  if (k.startsWith('set:')) { setView(k.slice(4), true); return; }
  const b = k.startsWith('b:') ? binders.get(k.slice(2)) : null;
  const all = b ? binderCards(b) : owned();
  loadValues();
  head(`<div class="hrow"><h1>${W.cards}</h1><button class="menu" data-act="menu" aria-label="Backup and settings">⋯</button></div>${(() => { const n = all.reduce((n, c) => n + c.copies.length, 0); return n ? `${cardSeg('binder')}<div class="hsub"><span class="mute">${W.nCards(n)}</span>${worthLine(worthOf(all))}</div>` : cardSeg('binder'); })()}
    ${switcher(k)}
    <label class="search"><span aria-hidden="true">⌕</span><input id="q" type="search" placeholder="${W.doIHave}" value="${esc(st.q)}" autocomplete="off" enterkeyhint="search"></label><div id="qbar" class="qbar"></div>${repeatBar()}`);
  drawBinder();
}
/* Type a few letters, land on the card. Names that start with what you typed come first, then any card that fits
   (number, set, attack…). ‹ › or Enter step through the rest; the page keeps its order. */
const tj = { q: '', at: 0, hits: [], go: null };
function typeJump(o) {
  const q = (o.q || '').trim(), bar = $('#qbar');
  if (bar) bar.classList.remove('float'); document.body.classList.remove('qfloat');
  if (!q) { tj.q = ''; tj.hits = []; if (bar) bar.innerHTML = ''; return; }
  const w = norm(q), rank = c => { const nm = norm(c.name || ''); return nm.startsWith(w) ? 0 : (' ' + nm).includes(' ' + w) ? 1 : 2; };
  // Names that start with what you typed come first, then names with a word that does, then everything else; page order within each.
  const hits = o.list.map((c, i) => [c, i]).filter(([c]) => o.match(c, q)).sort((a, b) => rank(a[0]) - rank(b[0]) || a[1] - b[1]);
  if (q !== tj.q) { tj.q = q; tj.at = 0; }
  tj.hits = hits; tj.go = o;
  if (!bar) return;
  if (!hits.length) { bar.innerHTML = `<span class="mute">${W.noneHere(esc(q))}</span><span class="sp"></span><button class="lnk" data-act="search" data-q="${esc(q)}">${W.searchAll}</button>`; return; }
  tj.at = (tj.at + hits.length) % hits.length;
  const [c, i] = hits[tj.at];
  bar.innerHTML = `${o.open ? `<button class="lnk" data-dex="${esc(c.id)}"><b>${esc(c.name)}</b></button>` : `<b>${esc(c.name)}</b>`}<span class="mono mute">${tj.at + 1} of ${hits.length}</span><span class="sp"></span>${hits.length > 1 ? `<button data-act="tjprev" aria-label="${W.prev}">‹</button><button data-act="tjnext" aria-label="${W.next}">›</button>` : ''}<button class="qx" data-act="tjclear" aria-label="${W.close}">✕</button>`;
  if (hits.length > 1) { bar.classList.add('float'); document.body.classList.add('qfloat'); }
  if (st.look === 'pages' && o.pageKey) { const p = Math.floor(i / 6); if ((st.page[o.pageKey] || 0) !== p) { st.page[o.pageKey] = p; o.redraw(); return; } }
  const t = $(`${o.within} [${o.attr}="${CSS.escape(c.id)}"]`); if (!t) return;
  window.scrollTo({ top: t.getBoundingClientRect().top + window.scrollY - window.innerHeight * 0.35, behavior: 'smooth' });
  t.classList.remove('flash'); void t.offsetWidth; t.classList.add('flash');
}
function tjStep(d) { if (!tj.go || !tj.hits.length) return; tj.at += d; typeJump(tj.go); }
function drawBinder() {
  const k = st.binder || 'all', b = k.startsWith('b:') ? binders.get(k.slice(2)) : null;
  const all = b ? binderCards(b) : owned();
  const edit = b ? `<div class="row pad" style="padding-bottom:0">${b.rule.k === 'pick' ? `<button class="${picking ? 'pri' : ''}" data-act="pickcards">${picking ? W.donePicking : W.pickCards}</button>` : `<span class="hint" style="flex:1">${esc(W.ruleNote(b.rule))}</span>`}<span class="sp"></span><button class="plain" data-act="editbinder" data-id="${esc(b.id)}">${W.editBinder}</button></div>` : '';
  if (b && picking) {
    const ids = new Set(b.ids || []);
    main(edit + `<p class="hint pad">${W.pickNote}</p><div class="grid">${sortCards(owned(), 'dex').filter(c => matchQ(c, st.q)).map(c => `<button class="tile ${ids.has(c.id) ? '' : 'off'}" data-pickin="${esc(c.id)}">${cardFace(c, { heart: false })}${ids.has(c.id) ? '<span class="tick">✓</span>' : ''}<div class="t">${esc(c.name)}</div><div class="n">${esc(c.setName)} · ${pad3(c.num)}</div></button>`).join('')}</div>`);
    return;
  }
  if (!all.length) { main(edit + (b ? `<div class="empty"><p>${b.rule.k === 'pick' ? W.emptyPick : W.emptyRule}</p></div>` : `<div class="empty"><p>${W.emptyBinder}</p><div class="row"><button class="pri" data-act="add">${W.addTitle}</button></div></div>`)); return; }
  // The search box filters: only cards that fit what you typed stay on the page.
  const q = (st.q || '').trim(), res = q ? all.filter(c => matchQ(c, q)) : all;
  const qb = $('#qbar'); if (qb) { qb.classList.remove('float'); qb.innerHTML = q ? (res.length ? `<span class="mono mute">${W.nCards(res.length)} · ${esc(W.filteredBy(q))}</span>` : `<span class="mute">${W.noneHere(esc(q))}</span><span class="sp"></span><button class="lnk" data-act="search" data-q="${esc(q)}">${W.searchAll}</button>`) : ''; }
  const tools = binderTools(`<select id="group" aria-label="Order">${W.groups.map(([g, l]) => `<option value="${g}" ${st.group === g ? 'selected' : ''}>${l}</option>`).join('')}</select>`);
  main(edit + tools + `<div class="chips" style="padding:0 18px 4px"><button class="chip" data-act="bprice" aria-pressed="${showPrice()}">${W.showPrices}</button><button class="chip" data-act="selmode" aria-pressed="${selMode}">${W.selectChip}</button></div>` + layout(res, st.group, 'binder:' + k));
  drawBinder.jump = null; markSel();
}
/* Select mode on My cards: tap cards to pick them, then act on all of them at once. */
let selMode = false; const sel = new Set();
function endSel() { selMode = false; sel.clear(); document.body.classList.remove('selecting'); $('#selbar')?.remove(); }
function markSel() {
  if (!selMode) return;
  document.body.classList.add('selecting');
  $$('main [data-card]').forEach(el => el.classList.toggle('sel', sel.has(el.dataset.card)));
  let bar = $('#selbar'); if (!bar) { bar = document.createElement('div'); bar.id = 'selbar'; bar.className = 'selbar'; document.body.appendChild(bar); }
  const shown = [...new Set($$('main [data-card]').map(el => el.dataset.card))], all = shown.length && shown.every(id => sel.has(id)), n = sel.size;
  bar.innerHTML = `<div class="row"><b>${W.selN(n)}</b><span class="sp"></span><button class="lnk" data-act="selall">${all ? W.selNone : W.selAll(shown.length)}</button><button data-act="seldone">${W.done}</button></div>
   <div class="selacts"><button data-act="seltrade" ${n ? '' : 'disabled'}>${W.selTrade}</button><button data-act="selnotrade" ${n ? '' : 'disabled'}>${W.selNoTrade}</button><button data-act="selbinder" ${n ? '' : 'disabled'}>${W.selBinder}</button><button data-act="selrm" ${n ? '' : 'disabled'}>${W.selRemove}</button></div>`;
}
function selBinderSheet() {
  const pick = [...binders.values()].filter(b => (b.rule?.k || 'pick') === 'pick').sort((a, b) => a.name.localeCompare(b.name));
  $('#sheet').innerHTML = `<div class="dh"><h2>${W.selBinderTitle(sel.size)}</h2><button class="menu" data-act="close" aria-label="${W.close}">✕</button></div><div class="db">
   ${pick.map(b => `<button class="addrow" data-selto="${esc(b.id)}"><span><b>${esc(b.name)}</b><span>${W.nCards(binderCards(b).length)}</span></span><i aria-hidden="true">›</i></button>`).join('')}
   <div class="tnew" style="margin-top:10px"><label class="search" style="margin:0"><input id="selnew" type="text" maxlength="40" placeholder="${W.binderNameHint}" autocomplete="off" enterkeyhint="done"></label><button class="pri" data-act="selnewok">${W.newBinderShort}</button></div></div>`;
  $('#sheet').showModal();
  $('#selnew').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); $('[data-act=selnewok]').click(); } };
}
function selIntoBinder(b) {
  const before = (b.ids || []).slice(); b.ids = [...new Set([...before, ...sel])]; putBinder(b);
  const n = sel.size; $('#sheet').close(); endSel(); keepScroll(render);
  toastUndo(W.selToBinder(n, b.name), () => { b.ids = before; putBinder(b); keepScroll(render); });
}
function binderPicker() {
  const sets = setStats().sort((a, b) => String(b.date).localeCompare(String(a.date)));
  const cur = st.binder || 'all';
  const peek = list => list.length ? `<span class="bthumbs">${sortCards(list, 'added').slice(0, 7).map(c => cardFace(c, { heart: false })).join('')}${list.length > 7 ? `<span class="more mono">+${list.length - 7}</span>` : ''}</span>` : '';
  const opt = (k, name, sub, list) => `<button class="lr bpick" data-binder="${esc(k)}" style="grid-template-columns:1fr auto"><div><h3>${esc(name)}</h3>${sub ? `<span class="mono mute">${esc(sub)}</span>` : ''}${peek(list || [])}</div><span class="r">${cur === k ? '●' : ''}</span></button>`;
  $('#sheet').innerHTML = `<div class="dh"><h2>${W.binders}</h2><button class="menu" data-act="close" aria-label="Close">✕</button></div>
   <div style="padding-bottom:calc(20px + env(safe-area-inset-bottom))">${opt('all', W.allCards, W.nCards(owned().length), owned())}
   <div class="band"><span class="mono">${W.yourBinders}</span></div>${[...binders.values()].sort((a, b) => a.name.localeCompare(b.name)).map(b => { const l = binderCards(b); return opt('b:' + b.id, b.name, W.nCards(l.length), l); }).join('') || `<p class="hint" style="padding:0 18px">${W.noBinders}</p>`}
   <div class="pad"><button data-act="newbinder">${W.newBinder}</button></div>
   ${(st.pulls || []).length ? `<div class="band"><span class="mono">${W.yourHauls}</span></div><button class="lr bpick" data-act="packs" style="grid-template-columns:1fr auto"><div><h3>${W.yourHauls}</h3><span class="mono mute">${W.haulsN(st.pulls.length)}</span></div><span class="r">›</span></button>` : ''}</div>`;
  $('#sheet').showModal();
}
function binderSheet(id) {
  const b = id ? binders.get(id) : { name: '', rule: { k: 'pick' } };
  const all = owned(), uniq = f => [...new Set(all.map(f).filter(Boolean))].sort();
  const choices = { color: [...TYPES, 'Trainer', 'Energy'].filter(t => all.some(c => colorOf(c) === t)), illus: uniq(c => c.illus), region: REGIONS.map(r => r[0]), era: ERA_ORDER.filter(e => all.some(c => eraOf(c) === e)) };
  const sel = k => `<select name="v_${k}" aria-label="${W.ruleKinds[k]}">${choices[k].map(v => `<option ${b.rule.k === k && b.rule.v === v ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select>`;
  $('#sheet').innerHTML = `<form id="bf"><div class="dh"><h2>${id ? W.editBinder : W.newBinder.replace('+ ', '')}</h2><button type="button" class="menu" data-act="close" aria-label="Close">✕</button></div><div class="db">
   <label class="f">${W.binderNameL}<input name="name" required maxlength="40" value="${esc(b.name)}" placeholder="${W.binderNameHint}" autocomplete="off"></label>
   <div><span class="mono mute">${W.whatGoesIn}</span><div class="opts" style="margin-top:8px">${Object.keys(W.ruleKinds).map(k => `<label class="rule"><input type="radio" name="k" value="${k}" ${b.rule.k === k ? 'checked' : ''}><span>${W.ruleKinds[k]}</span>${choices[k] && choices[k].length ? sel(k) : ''}</label>`).join('')}</div></div>
   ${id ? `<button type="button" class="plain" data-act="delbinder" data-id="${esc(id)}">${W.deleteBinder}</button>` : ''}</div>
   <div class="foot"><button type="button" data-act="close">${W.cancel}</button><button class="pri" type="submit">${W.save}</button></div></form>`;
  $('#sheet').showModal();
  $('#bf').onsubmit = e => {
    e.preventDefault(); const fm = new FormData(e.target), k = fm.get('k') || 'pick';
    const nb = Object.assign(b, { id: b.id || mkid('b'), name: fm.get('name').trim() || W.untitled, rule: k === 'pick' || k === 'heart' ? { k } : { k, v: fm.get('v_' + k) || '' }, ids: b.ids || [] });
    putBinder(nb); st.binder = 'b:' + nb.id; prefs(); picking = !id && k === 'pick';
    $('#sheet').close(); if (route().v === 'binder') binderView(); else location.hash = 'binder';
  };
}
/* A card the card lists don't have yet: type its number and name, add your own photo. */
async function ownCardSheet(setId, pre = {}) {
  const m = SETMETA[setId] || {}, gem = isGem(setId);
  const dexN = DEX || await dexList().catch(() => []);
  const PR = ['normal', 'reverse', 'holo'];
  $('#sheet').innerHTML = `<form id="ocf"><div class="dh"><h2>${W.notListedTitle}</h2><button type="button" class="menu" data-act="close" aria-label="${W.close}">✕</button></div><div class="db">
   <p class="hint">${gem ? W.gemNote : W.notListedNote(esc(m.name || setName(setId) || setId))}</p>${pre.zh ? `<p class="mono mute">${esc(W.gemReadAs(pre.zh))}</p>` : ''}
   <div class="row" style="gap:12px;align-items:flex-start"><label class="f" style="width:96px">${W.numberL}<input name="num" required maxlength="12" inputmode="text" autocomplete="off" placeholder="${gem ? '001' : '145'}" value="${esc(pre.num || '')}"></label>
   <label class="f" style="flex:1">${W.nameL}<input name="name" required maxlength="60" autocomplete="off" placeholder="Pikachu ex" list="dexnames" value="${esc(pre.name || '')}"></label>${gem ? `<label class="f" style="width:64px">${W.hpL}<input name="hp" maxlength="3" inputmode="numeric" autocomplete="off" value="${pre.hp || ''}"></label>` : ''}</div><datalist id="dexnames">${dexN.map(n => `<option value="${esc(n)}">`).join('')}</datalist>
   <div><span class="mono mute">${W.photoL}</span><div class="row" style="margin-top:6px;gap:12px"><span class="pk-face" id="ocpic" style="width:64px">${cardFace({ name: '' }, { heart: false })}</span><label class="plain" style="cursor:pointer;border:1.5px solid var(--ink);padding:8px 12px;background:var(--card)">${W.takePhoto}<input type="file" accept="image/*" name="pic" hidden></label><button type="button" id="ocpaste">${W.picPaste}</button></div></div>
   <div><span class="mono mute">${W.print}</span><div class="chips" style="margin-top:6px">${PR.map((p, i) => `<label class="chip"><input type="radio" name="print" value="${p}" ${i ? '' : 'checked'} hidden><span>${W.printNames[p]}</span></label>`).join('')}</div></div>
   <div><span class="mono mute">${W.condition}</span><div class="chips" style="margin-top:6px">${W.conds.map(([v, l]) => `<label class="chip"><input type="radio" name="cond" value="${v}" ${v === 'NM' ? 'checked' : ''} hidden><span>${v}</span></label>`).join('')}</div></div>
   </div><div class="foot"><button type="button" data-act="close">${W.cancel}</button><button class="pri" type="submit">${W.addToCollection}</button></div></form>`;
  $('#sheet').showModal();
  let pic = pre.pic || '';
  const f = $('#ocf');
  if (pic) $('#ocpic').innerHTML = cardFace({ img: pic, name: '' }, { heart: false });
  const mark = () => f.querySelectorAll('label.chip').forEach(l => l.setAttribute('aria-pressed', l.querySelector('input').checked));
  const usePic = async blob => {
    try {
      const bmp = await createImageBitmap(blob);
      const k = Math.min(1, 360 / bmp.width), c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
      c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height); pic = c.toDataURL('image/jpeg', 0.82);
      $('#ocpic').innerHTML = cardFace({ img: pic, name: '' }, { heart: false });
    } catch (err) { toast(W.photoFail); }
  };
  f.onchange = e => { mark(); if (e.target.name === 'pic' && e.target.files?.[0]) usePic(e.target.files[0]); };
  // A picture copied from a web page or another app.
  $('#ocpaste').onclick = async () => {
    try { for (const it of await navigator.clipboard.read()) { const t = it.types.find(x => x.startsWith('image/')); if (t) return usePic(await it.getType(t)); } toast(W.picNone); } catch (e) { toast(W.picNone); }
  };
  f.addEventListener('paste', e => { const it = [...(e.clipboardData?.items || [])].find(x => x.type.startsWith('image/')); if (it) { e.preventDefault(); usePic(it.getAsFile()); } });
  mark();
  f.onsubmit = async e => {
    e.preventDefault(); const fm = new FormData(f);
    const raw = String(fm.get('num') || '').trim().toUpperCase().replace(/\s+/g, ''), name = String(fm.get('name') || '').trim();
    if (!raw || !name) return;
    const num = gem ? String(fm.get('num') || '').trim().replace(/\s+/g, ' ') : /^\d+$/.test(raw) ? raw.padStart(3, '0') : raw;
    const id = setId + '-' + (gem ? num.toUpperCase().replace(/[^0-9A-Z]/g, '') : num);
    const dex = DEX || await dexList().catch(() => []);
    let n = 0, bs = 0; for (let i = 0; i < dex.length; i++) { const sc = nameScore(dex[i], name); if (sc > bs) { bs = sc; n = i + 1; } }
    const c = cards.get(id) || { id, name, num, setId, setName: m.name || setName(setId) || '', official: m.official || 0, serie: m.serie || '', serieName: m.serieName || '', setDate: m.date || '', img: '', dex: bs >= 0.85 ? [n] : [], types: [], cat: bs >= 0.85 ? 'Pokemon' : '', rarity: '', illus: '', variants: { normal: true, reverse: true, holo: true }, price: null, priceAt: today(), copies: [], want: false, heart: false, added: Date.now(), custom: true };
    c.name = name; if (pic) c.img = pic;
    if (gem) { c.hp = +fm.get('hp') || c.hp || 0; scanSetCache.delete(setId); }
    c.copies.push({ id: mkid('k'), print: fm.get('print') || 'normal', cond: fm.get('cond') || 'NM', got: today(), added: Date.now() });
    putCard(c); buzz(true); $('#sheet').close();
    setView.redraw?.(); toastUndo(W.fillAdded(name, c.copies.length), () => { c.copies.pop(); tidy(c); setView.redraw?.(); });
  };
}
/* Link a card (say, a Chinese one) to the same card in English; its price becomes an estimate. */
async function twinPrice(id) {
  await setData(setIdOf(id)).catch(() => null);
  const t = cards.get(id) || EXTRA.get(id) || await fullCard(id).catch(() => null);
  if (!t) return null;
  const v = pricesOf(t) && !t.twin ? Object.assign({}, pricesOf(t)) : {}, any = Object.values(v).find(x => x > 0);
  // A print the English card doesn't list gets its closest price, so every copy has an estimate.
  if (any) for (const p of ['normal', 'holo', 'reverse']) if (!(v[p] > 0)) v[p] = any;
  return { t, v };
}
function twinSheet(cid) {
  const c = cards.get(cid); if (!c) return;
  $('#sheet').innerHTML = `<div class="dh"><h2>${W.twinTitle}</h2><button class="menu" data-act="close" aria-label="${W.close}">✕</button></div><div class="db">
   <p class="hint">${W.twinHint}</p><label class="search" style="margin:0"><span aria-hidden="true">⌕</span><input id="twq" type="search" value="${esc(c.twin?.name || '')}" autocomplete="off" autocorrect="off" spellcheck="false"></label><div id="twres" class="grid" style="padding:10px 0 0"></div></div>`;
  $('#sheet').showModal();
  let seq = 0;
  const go = async () => {
    const q = $('#twq').value.trim(), my = ++seq;
    if (q.length < 2) { $('#twres').innerHTML = ''; return; }
    await Promise.all([allSets().catch(() => {}), setInfoP, findIndex().catch(() => null)]);
    if (my !== seq || !FIND) return;
    const o = parseQuery(q); let list = searchIndex(o);
    if (!list.length && o.words.length) { o.fuzzy = true; list = searchIndex(o); }
    list = list.filter(x => x.id !== cid && !isGem(setIdOf(x.id))).slice(0, 30);
    $('#twres').innerHTML = list.length ? list.map(x => `<button class="tile" data-twinon="${esc(x.id)}" data-for="${esc(cid)}">${cardFace({ id: x.id, img: x.image || x.img, num: x.localId ?? x.num, name: x.name }, { heart: false })}<div class="n">${esc(x.name)}</div><div class="n mute">${esc(setName(setIdOf(x.id)) || '')} · ${esc(String(x.localId ?? x.num ?? ''))}</div></button>`).join('') : `<p class="hint">${W.noResults}</p>`;
  };
  let tm; $('#twq').oninput = () => { clearTimeout(tm); tm = setTimeout(go, 250); };
  go(); setTimeout(() => $('#twq')?.focus(), 50);
}
async function twinOn(cid, tid) {
  const c = cards.get(cid); if (!c) return;
  const r = await twinPrice(tid); if (!r) { toast(W.offline); return; }
  const was = c.twin;
  c.twin = { id: tid, name: r.t.name, setName: r.t.setName || setName(setIdOf(tid)) || '', v: r.v, at: Date.now() };
  putCard(c); $('#sheet').close(); render();
  toastUndo(W.twinSaved(c.twin.name), () => { if (was) c.twin = was; else delete c.twin; putCard(c); render(); });
}
/* Keep the estimate fresh: look again once a day when the card page opens. */
async function twinRefresh(c) {
  if (!c.twin || Date.now() - (c.twin.at || 0) < 864e5) return;
  const r = await twinPrice(c.twin.id); if (!r) return;
  const changed = JSON.stringify(r.v) !== JSON.stringify(c.twin.v);
  c.twin.v = r.v; c.twin.at = Date.now(); putCard(c);
  if (changed && route().v === 'card' && route().arg === c.id) render();
}
/* Change any card's details, including which set it's in. */
async function editCardSheet(cid) {
  const c = cards.get(cid); if (!c) return;
  const sets = (await allSets().catch(() => [])).filter(x => !POCKET.test(x.id) && !FOLDED[x.id]);
  const label = x => x.name + (SETINFO[x.id]?.a ? ' (' + SETINFO[x.id].a + ')' : '');
  const cur = sets.find(x => x.id === c.setId);
  $('#sheet').innerHTML = `<form id="ecf"><div class="dh"><h2>${W.editTitle}</h2><button type="button" class="menu" data-act="close" aria-label="${W.close}">✕</button></div><div class="db">
   <label class="f">${W.nameL}<input name="name" required maxlength="60" autocomplete="off" value="${esc(c.name)}"></label>
   <div class="row" style="gap:12px"><label class="f" style="flex:1">${W.numberL}<input name="num" maxlength="12" autocomplete="off" value="${esc(String(c.num ?? ''))}"></label><label class="f" style="width:72px">${W.hpL}<input name="hp" maxlength="3" inputmode="numeric" autocomplete="off" value="${c.hp || ''}"></label></div>
   <label class="f">${W.setL}<input name="set" list="ecsets" autocomplete="off" value="${esc(cur ? label(cur) : c.setName || '')}"></label><datalist id="ecsets">${sets.map(x => `<option value="${esc(label(x))}">`).join('')}</datalist>
   <label class="f">${W.rarityL}<input name="rarity" maxlength="40" autocomplete="off" value="${esc(c.rarity || '')}"></label>
   </div><div class="foot"><button type="button" data-act="close">${W.cancel}</button><button class="pri" type="submit">${W.save}</button></div></form>`;
  $('#sheet').showModal();
  $('#ecf').onsubmit = e => {
    e.preventDefault(); const fm = new FormData($('#ecf'));
    const typed = String(fm.get('set') || '').trim();
    const to = sets.find(x => label(x) === typed) || sets.find(x => norm(x.name) === norm(typed));
    if (!to) { toast(W.setUnknown); return; }
    const was = { name: c.name, num: c.num, hp: c.hp, rarity: c.rarity, setId: c.setId, setName: c.setName, official: c.official, serie: c.serie, serieName: c.serieName, setDate: c.setDate, moved: c.moved };
    c.name = String(fm.get('name') || '').trim() || c.name;
    c.num = String(fm.get('num') || '').trim();
    c.hp = +fm.get('hp') || 0; c.rarity = String(fm.get('rarity') || '').trim();
    if (to.id !== c.setId) {
      const m = SETMETA[to.id] || {};
      c.setId = to.id; c.setName = to.name; c.official = m.official || to.official || 0; c.serie = m.serie || SETINFO[to.id]?.s || ''; c.serieName = m.serieName || SETINFO[to.id]?.sn || ''; c.setDate = m.date || setDateOf(to.id) || '';
      c.moved = setIdOf(c.id) !== to.id; scanSetCache.clear();
    }
    putCard(c); $('#sheet').close(); render();
    toastUndo(W.detailsSaved, () => { Object.assign(c, was); if (!was.moved) delete c.moved; putCard(c); render(); });
  };
}
/* Prices on My cards: when you turn them on, or when the order is by value. */
const showPrice = () => !!st.bprice;
function layout(list, g, pkey) {
  if (st.look === 'pages') {
    const s = sortCards(list, g), per = 6, pages = Math.max(1, Math.ceil(s.length / per));
    const p = Math.min(st.page[pkey] || 0, pages - 1);
    const slice = s.slice(p * per, p * per + per);
    const label = g !== 'dex' && slice[0] ? groupKey(slice[0], g)[1] : '';
    return `${label ? `<div class="band"><span class="mono">${esc(label)}</span></div>` : '<div style="height:8px"></div>'}<div class="page">${slice.map(c => tile(c, Object.assign(showPrice() ? { price: true } : {}, g === 'set' ? { sub: capOf(c, 'set') } : {}))).join('')}${'<span></span>'.repeat(per - slice.length)}</div>${pnav(p, pages, pkey)}`;
  }
  const groups = grouped(list, g);
  return groups.map(gr => (gr.label ? `<div class="band"><span class="mono">${esc(gr.label)}<b>${gr.items.length}</b></span></div>` : '') +
    (st.look === 'list' ? `<div>${gr.items.map(c => row(c, `<span class="mono">${esc((() => { const u = [...new Set(c.copies.map(k => k.slab ? k.slab.co + ' ' + k.slab.grade : k.cond).filter(Boolean))]; return u.slice(0, 2).join(' · ') + (u.length > 2 ? ' +' + (u.length - 2) : ''); })())}</span>${showPrice() && unitVal(c) != null ? `<br><b class="price">${money(unitVal(c))}</b>` : ''}`)).join('')}</div>` : `<div class="grid">${gr.items.map(c => tile(c, g === 'set' ? Object.assign({ sub: capOf(c, 'set') }, showPrice() ? { price: true } : {}) : showPrice() ? { price: true } : {})).join('')}</div>`)).join('');
}
const pnav = (p, pages, key) => pages > 1 ? `<div class="pnav"><button data-pg="${key}" data-to="${p - 1}" ${p ? '' : 'disabled'} aria-label="Previous page">‹</button><span class="mono">${W.page(p + 1, pages)}</span><button data-pg="${key}" data-to="${p + 1}" ${p < pages - 1 ? '' : 'disabled'} aria-label="Next page">›</button></div>` : '';

function artistView(arg) {
  const list = owned().filter(c => c.illus === arg);
  head(`<div class="hrow">${backBtn()}</div><h1 style="margin-top:10px">${esc(arg)}</h1><p class="mute" style="margin-top:6px">${list.length} of your cards</p>`);
  main(`<div class="grid" style="padding-top:16px">${sortCards(list, 'set').map(c => tile(c, { sub: capOf(c, 'artist') })).join('')}</div><div id="artmore" class="sec"></div>`);
  api('cards?illustrator=eq:' + encodeURIComponent(arg)).then(withPictures).then(all => {
    if (!Array.isArray(all) || route().v !== 'artist') return;
    const miss = all.filter(c => holdable(c) && !cards.get(c.id)?.copies?.length);
    if (miss.length) $('#artmore').innerHTML = `<span class="mono">More by ${esc(arg)}</span>${tapRow()}<div class="grid g4" style="padding:0">${miss.slice(0, 80).map(c => `<button class="tile" data-peek="${esc(c.id)}">${cardFace(c, { heart: false })}<div class="t" style="font-weight:500">${esc(c.name)}</div><div class="n">${esc(setName(setIdOf(c.id)))}</div></button>`).join('')}</div>`;
  }).catch(() => {});
}

/* ---------- one card ---------- */
const PRINTS = ['normal', 'holo', 'reverse', 'firstEdition'];
const printsOf = c => PRINTS.filter(p => c.variants?.[p]).concat(PRINTS.filter(p => !c.variants?.[p] && c.copies?.some(k => k.print === p)));
const wantsOf = c => Array.isArray(c.want) ? c.want : c.want ? [printsOf(c)[0] || 'normal'] : [];
let shown = null; // a card not yet in the collection, shown from the list
async function cardView(id) {
  let c = cards.get(id);
  if (c?.twin) twinRefresh(c);
  head(`<div class="hrow">${backBtn()}<span class="sp"></span></div>`);
  if (!c) {
    main(`<p class="hint pad"><span class="spin"></span> ${W.searching}</p>`);
    try { c = shown?.id === id ? shown : await fullCard(id); } catch (e) { main(`<div class="empty"><p>${W.offline}</p></div>`); return; }
    if (!c) { main(`<div class="empty"><p>${W.noResults}</p></div>`); return; }
    shown = c;
    if (route().arg !== id) return;
  }
  const dex = DEX || [];
  const n = (c.dex || [])[0];
  const prints = printsOf(c), wants = wantsOf(c);
  const reg = n ? regionOf(n) : '';
  main(`<div class="hero"><button class="tile" data-act="heart" data-id="${esc(c.id)}" aria-label="${c.heart ? W.heartOn : W.heartOff}">${cardFace(c, { q: 'high', heart: false })}${c.heart ? heartSVG('heart big') : ''}</button>
    <div style="flex:1"><h2>${esc(c.name)}</h2><p class="mute">${esc(c.setName)}<br>${esc(pad3(c.num))}${c.official ? '/' + pad3(c.official) : ''}${c.rarity ? ' · ' + esc(c.rarity) : ''}</p>
    ${c.illus ? `<p style="margin-top:10px;font-size:14px">${W.art} <button class="lnk" data-go="artist/${esc(encodeURIComponent(c.illus))}">${esc(c.illus)}</button></p>` : ''}
    <p style="margin-top:12px"><button class="chip" data-act="heart" data-id="${esc(c.id)}" aria-pressed="${!!c.heart}">♥ ${c.heart ? W.heartOn : 'Favorite?'}</button></p>
    ${PICS.has(c.id) ? `<p class="picrow"><button class="lnk" data-act="picadd" data-id="${esc(c.id)}">${W.picChange}</button> · <button class="lnk" data-act="picrm" data-id="${esc(c.id)}">${W.picRemove}</button></p>` : !imgOf(picOf(c)) ? `<div class="picadd"><p class="hint">${W.noPic}</p><div class="row" style="gap:8px;margin-top:6px"><button data-act="picadd" data-id="${esc(c.id)}">${W.picAdd}</button>${navigator.clipboard?.read ? `<button data-act="picpaste" data-id="${esc(c.id)}">${W.picPaste}</button>` : ''}</div></div>` : ''}</div></div>
    <div class="sec">${c.copies?.length ? `<div class="row"><span class="own" style="font-size:12px;padding:6px 10px">${W.inCollection}</span><span class="sp"></span><div class="step"><button data-act="minus" data-id="${esc(c.id)}" aria-label="${W.oneLess}">−</button><b>${c.copies.length}</b><button data-act="plus" data-id="${esc(c.id)}" aria-label="${W.oneMore}">+</button></div></div>
      <div style="margin-top:12px">${tradeChips(c)}</div><p class="hint" style="margin-top:12px">${W.detailsHint}</p>${c.copies.map(k => copyCard(c, k)).join('')}`
      : `<button class="pri bigadd" data-act="plus" data-id="${esc(c.id)}">${W.addToCollection}</button>`}</div>
    <div class="sec"><span class="mono">${W.prints}</span><div class="chips">${prints.map(p => {
      const have = c.copies?.some(k => k.print === p), w = wants.includes(p);
      const v = pricesOf(c)?.[p];
      return `<button class="chip ${w && !have ? 'want' : ''}" data-print="${p}" data-id="${esc(c.id)}" aria-pressed="${have}">${W.printNames[p]}${have ? ' ✓' : w ? ' · want' : ''}${v != null ? ` <span class="cv">${isEst(c) ? '≈ ' : ''}${money(v)}</span>` : ''}</button>`;
    }).join('')}</div>${isEst(c) ? `<p class="hint" style="margin-top:6px">${W.estNote(esc(c.twin.name + (c.twin.setName ? ', ' + c.twin.setName : '')))}</p>` : pricesOf(c) && !(c.myPrice && pricesOf(c).normal === c.myPrice && !c.price) ? `<p class="hint" style="margin-top:6px">${PRICED ? W.rawNoteAt(fd(PRICED.slice(0, 10))) : W.rawNote}</p>` : c.myPrice ? `<p class="hint" style="margin-top:6px">${W.myPriceNote(money(c.myPrice))}</p>` : `<p class="hint" style="margin-top:6px">${W.noPriceYet}</p>`}
    <div class="row" style="gap:8px;margin-top:8px;flex-wrap:wrap"><button data-act="pricenow" data-id="${esc(c.id)}">${W.checkPriceNow}</button><button data-act="tcgopen" data-id="${esc(c.id)}">${W.seeTcg}</button>${c.copies?.length ? `<button class="lnk" data-act="myprice" data-id="${esc(c.id)}">${c.myPrice ? W.myPriceEdit : W.myPriceSet}</button>` : ''}</div><p class="hint" style="margin-top:8px">Tap a print you don't own to add it to Wants.</p></div>
    ${c.copies?.length ? `<div class="sec"><span class="mono">${W.inBinders}</span><div class="chips">${[...binders.values()].filter(b => b.rule.k === 'pick').map(b => `<button class="chip" data-inb="${esc(b.id)}" data-id="${esc(c.id)}" aria-pressed="${(b.ids || []).includes(c.id)}">${esc(b.name)}</button>`).join('')}<button class="chip" data-act="newbinder">${W.newBinder}</button></div></div>` : ''}
    <div class="sec"><span class="mono">${W.details}</span><dl class="dl">
      <dt>${W.set}</dt><dd><button class="lnk" data-go="set/${esc(encodeURIComponent(c.setId))}">${esc(c.setName)}</button></dd>
      <dt>${W.era}</dt><dd>${esc(eraOf(c))}${c.setDate ? ' · ' + c.setDate.slice(0, 4) : ''}</dd>
      <dt>${W.color}</dt><dd>${esc(colorOf(c))}</dd>
      ${n ? `<dt>${W.region}</dt><dd>${esc(reg)} · No. ${pad3(n)}</dd>` : ''}
      ${c.twin ? `<dt>${W.twinL}</dt><dd><button class="lnk" data-go="card/${esc(encodeURIComponent(c.twin.id))}">${esc(c.twin.name)}</button> <span class="mute">${esc(c.twin.setName || '')}</span></dd>` : ''}
    </dl>${cards.has(c.id) ? `<div class="row" style="gap:8px;margin-top:12px;flex-wrap:wrap"><button data-act="editcard" data-id="${esc(c.id)}">${W.editDetails}</button>${c.twin ? `<button data-act="twinpick" data-id="${esc(c.id)}">${W.twinChange}</button><button class="lnk" data-act="twinrm" data-id="${esc(c.id)}">${W.twinRemove}</button>` : isGem(c.setId) ? `<button data-act="twinpick" data-id="${esc(c.id)}">${W.twinLink}</button>` : ''}</div>` : ''}${n ? `<p style="margin-top:12px"><button class="lnk acc" data-go="dex/${n}">${W.seeCreature(esc(dex[n - 1] || c.name))}</button></p>` : ''}</div>`);
}
function copyCard(c, k) {
  const facts = [[W.where, k.where], [W.got, [fd(k.got), k.from].filter(Boolean).join(' · ')], [W.note, k.note]].filter(x => x[1]);
  return `<button class="copy" data-copy="${esc(k.id)}" data-id="${esc(c.id)}">${k.slab ? `<div class="slabl"><span>${esc(k.slab.co)} · ${esc(k.slab.grade)}</span><span>${k.slab.cert ? '#' + esc(k.slab.cert) : ''}</span></div>` : ''}
    <div class="row"><b>${W.printNames[k.print] || ''}</b><span class="sp"></span>${k.spare ? `<span class="lbl">${W.forTrade}</span>` : ''}${k.slab ? '' : `<span class="nown" style="border-style:solid;color:var(--ink)">${esc(k.cond || 'NM')}</span>`}</div>
    ${facts.length ? `<dl class="dl" style="margin-top:8px">${facts.map(([a, b]) => `<dt>${a}</dt><dd>${esc(b)}</dd>`).join('')}</dl>` : ''}</button>`;
}

/* ---------- copy form ---------- */
let editing = null;
async function copySheet(id, cid) {
  let c = cards.get(id) || (shown?.id === id ? shown : null);
  if (!c) c = await ensureCard(id);
  if (!c) return;
  const k = cid ? c.copies.find(x => x.id === cid) : { print: wantsOf(c)[0] || printsOf(c)[0] || 'normal', cond: 'NM', got: '' };
  editing = { c, cid };
  const sl = k.slab || {};
  $('#sheet').innerHTML = `<form id="cf" method="dialog"><div class="dh"><h2>${cid ? W.copyTitle : W.newCopy}</h2><button type="button" class="menu" data-act="close" aria-label="Close">✕</button></div>
   <div class="db"><p class="mute" style="margin-top:-6px">${esc(c.name)} · ${esc(c.setName)} ${esc(pad3(c.num))}</p>
   <div><span class="mono mute">${W.print}</span><div class="picks" style="margin-top:6px">${printsOf(c).concat(printsOf(c).length ? [] : ['normal']).map(p => `<label><input type="radio" name="print" value="${p}" ${k.print === p ? 'checked' : ''}><span>${W.printNames[p]}</span></label>`).join('')}</div></div>
   <div><span class="mono mute">${W.condition}</span><div class="picks" style="margin-top:6px">${W.conds.map(([v, l]) => `<label title="${l}"><input type="radio" name="cond" value="${v}" ${(k.cond || 'NM') === v ? 'checked' : ''}><span>${v}</span></label>`).join('')}<label><input type="checkbox" name="slab" ${k.slab ? 'checked' : ''}><span>${W.graded}</span></label></div></div>
   <div id="slabf" class="two" ${k.slab ? '' : 'hidden'}><label class="f">${W.company}<select name="co">${W.companies.map(x => `<option ${sl.co === x ? 'selected' : ''}>${x}</option>`).join('')}</select></label><label class="f">${W.grade}<input name="grade" inputmode="decimal" value="${esc(sl.grade || '')}" placeholder="10"></label><label class="f" style="grid-column:1/-1">${W.cert}<input name="cert" inputmode="numeric" value="${esc(sl.cert || '')}"></label></div>
   <label class="f">${W.where}<input name="where" value="${esc(k.where || '')}" placeholder="${W.whereHint}"></label>
   <div class="two"><label class="f">${W.got}<input name="got" value="${esc(k.got || '')}" placeholder="2024 or 2024-03"></label><label class="f">${W.paid}<input name="paid" inputmode="decimal" value="${esc(k.paid ?? '')}" placeholder="$"></label></div>
   <label class="f">${W.from}<input name="from" value="${esc(k.from || '')}" placeholder="${W.fromHint}"></label>
   <label class="row" style="font-weight:600"><input type="checkbox" name="spare" ${k.spare ? 'checked' : ''} style="width:22px;min-height:22px"> ${W.spare}<span class="hint" style="font-weight:400">${W.spareHint}</span></label>
   <label class="f">${W.note}<textarea name="note">${esc(k.note || '')}</textarea></label>
   ${cid ? `<button type="button" class="plain" data-act="rmcopy">${W.remove}</button>` : ''}</div>
   <div class="foot"><button type="button" data-act="close">${W.cancel}</button><button type="submit" class="pri">${W.save}</button></div></form>`;
  $('#sheet').showModal();
  $('#cf [name=slab]').onchange = e => $('#slabf').hidden = !e.target.checked;
  $('#cf').onsubmit = e => { e.preventDefault(); saveCopy(); };
}
const looseDate = s => { s = String(s || '').trim(); return /^\d{4}(-\d{2}(-\d{2})?)?$/.test(s) ? s : s === '' ? '' : null; };
function saveCopy() {
  const f = $('#cf'), fm = new FormData(f), { c, cid } = editing;
  const got = looseDate(fm.get('got'));
  if (got === null) { toast('Write the date as a year, like 2024. You can also add the month and day, like 2024-03-15.'); return; }
  const paid = String(fm.get('paid') || '').replace(/[^0-9.]/g, '');
  const k = {
    id: cid || mkid('k'), print: fm.get('print') || 'normal', cond: fm.get('cond') || 'NM', where: fm.get('where').trim(), got, from: fm.get('from').trim(),
    paid: paid ? +paid : null, spare: !!fm.get('spare'), note: fm.get('note').trim(), added: Date.now(),
    slab: fm.get('slab') ? { co: fm.get('co'), grade: fm.get('grade').trim(), cert: fm.get('cert').trim() } : null,
  };
  if (!c.added) c.added = Date.now();
  if (cid) { const i = c.copies.findIndex(x => x.id === cid); k.added = c.copies[i].added; c.copies[i] = k; } else c.copies.push(k);
  c.want = wantsOf(c).filter(p => p !== k.print); if (!c.want.length) c.want = false;
  putCard(c); shown = null;
  $('#sheet').close(); render();
  toast(cid ? 'Saved.' : W.added(c.copies.length));
}
function removeCopy() {
  const { c, cid } = editing; const before = clone(c);
  c.copies = c.copies.filter(x => x.id !== cid); tidy(c);
  $('#sheet').close(); render();
  toastUndo(W.removed, () => { putCard(before); render(); });
}
/* One tap from search or a scan: a copy in near mint, nothing else asked. */
async function quickAdd(id, print) {
  const c = await ensureCard(id); if (!c) return null;
  const p = print || wantsOf(c)[0] || printsOf(c)[0] || 'normal';
  c.copies.push({ id: mkid('k'), print: p, cond: 'NM', got: today(), added: Date.now() });
  c.want = wantsOf(c).filter(x => x !== p); if (!c.want.length) c.want = false;
  putCard(c);
  return c;
}
async function toggleWant(id, print) {
  const c = await ensureCard(id); if (!c) return;
  let w = wantsOf(c);
  w = w.includes(print) ? w.filter(x => x !== print) : w.concat(print);
  c.want = w.length ? w : false;
  tidy(c); shown = cards.has(id) ? null : c;
  render();
  toast(w.includes(print) ? 'Added to your wants.' : 'Taken off your wants.');
}

/* ---------- Sets ---------- */
/* How many cards a set has in all: numbered, secret and filled-in ones. */
function allOf(id, official) {
  const m = SETMETA[id] || {}, x = (SETS || []).find(v => v.id === id) || {};
  return COUNTS[id]?.versions || m.all || Math.max(m.total || 0, x.total || 0, m.official || 0, x.official || 0, official || 0);
}
function setStats() {
  const m = new Map();
  for (const c of owned()) { if (c.promo) continue; if (!m.has(c.setId)) m.set(c.setId, { id: c.setId, name: c.setName, n: 0, of: allOf(c.setId, c.official), date: c.setDate, era: eraOf(c) }); m.get(c.setId).n += COUNTS[c.setId] && !String(c.id).includes('_') ? Math.max(1, new Set(c.copies.map(k => k.print).filter(p => !SDC[c.setId]?.prints || (SDC[c.setId].prints[verKey({ id: c.id, localId: c.num })] || ['normal']).includes(p))).size) : 1; }
  return [...m.values()];
}
function setRow(s) {
  const meta = SETMETA[s.id] || {}, logo = imgOf(meta.logo || (SETS || []).find(x => x.id === s.id)?.logo || '', '').replace(/\/\.webp$/, '.webp');
  s.of = s.of || allOf(s.id, s.official);
  const done = s.of && s.n >= s.of;
  return `<button class="lr setrow" data-go="set/${esc(encodeURIComponent(s.id))}"><span class="logo">${logo ? `<img src="${logo}" alt="" loading="lazy" onerror="this.replaceWith(Object.assign(document.createElement('b'),{textContent:${esc(JSON.stringify((SETINFO[s.id]?.a || '').split(' ')[0] || ''))}}))">` : `<b>${esc((SETINFO[s.id]?.a || '').split(' ')[0] || '')}</b>`}</span><div class="sr"><h3>${esc(s.name)}${done ? ` <span class="lbl">${W.complete}</span>` : ''}</h3>${s.of ? `<div class="sbar"><i style="width:${Math.min(100, s.n / s.of * 100).toFixed(1)}%"></i></div>` : ''}</div><span class="r"><b>${s.n}</b>${s.of ? '<br>of ' + s.of : ''}</span></button>`;
}
function setsView() {
  head(`<div class="hrow"><h1>${W.cards}</h1><button class="menu" data-act="menu" aria-label="Backup and settings">⋯</button></div>${cardSeg('sets')}
    <label class="search"><span aria-hidden="true">⌕</span><input id="setq" type="search" placeholder="${W.findSet}" autocomplete="off"></label>`);
  main('<div id="setlist"></div>');
  drawSets('');
  Promise.all([allSets(), setInfoP]).then(() => { if (route().v === 'sets') drawSets($('#setq')?.value || ''); }).catch(() => {});
}
function drawSets(q) {
  const out = $('#setlist'); if (!out) return;
  const mine = new Map(setStats().map(s => [s.id, s]));
  const all = (SETS || []).filter(s => !POCKET.test(s.id) && !FOLDED[s.id]).slice().reverse();
  const hit = s => !q || norm(q).split(' ').every(w => (' ' + norm([s.name, s.id, SETINFO[s.id]?.a, setEraOf(s.id), setDateOf(s.id).slice(0, 4)].join(' ')) + ' ').includes(' ' + w));
  let h = '';
  if (!q) {
    // Your sets, most complete first.
    const pct = x => x.of ? x.n / x.of : 0;
    if (mine.size) h += `<div class="band"><span class="mono">${W.yourSets}<b>${mine.size}</b></span></div><div>${[...mine.values()].sort((a, b) => pct(b) - pct(a) || b.n - a.n).map(setRow).join('')}</div>`;
  }
  const list = all.filter(hit);
  // Every set, grouped by series (newest first), each heading with the years it ran, plus a jump line to each series.
  const g0 = new Map(); for (const x of list) { const e = setEraOf(x.id); if (!g0.has(e)) g0.set(e, []); g0.get(e).push(x); }
  const rank = e => { const i = ERA_ORDER.indexOf(e); return i < 0 || ['Trainer kits', 'Pocket', 'Other'].includes(e) ? -1 - Math.max(0, i) : i; };
  const groups = new Map([...g0.entries()].sort((a, b) => rank(b[0]) - rank(a[0])).map(([e, xs]) => [e, xs.sort((a, b) => (setDateOf(b.id) || '').localeCompare(setDateOf(a.id) || ''))]));
  const row = x => setRow(mine.get(x.id) || { id: x.id, name: x.name, n: 0, of: allOf(x.id, x.official) });
  h += `<div class="band" id="allsets"><span class="mono">${W.allSets}<b>${list.length || ''}</b></span></div>` + (SETS ? (list.length ? `${!q && groups.size > 1 ? `<div class="jump"><span class="mono mute jlabel">${W.jumpTo}</span><div class="jstrip">${[...groups.keys()].map(e => `<button class="jword" data-serjump="${esc(e)}">${esc(e.replace(/ (Series|era)$/, ''))}</button>`).join('')}</div></div>` : ''}${[...groups.entries()].map(([e, xs]) => `<div class="band ser" data-ser="${esc(e)}"><span class="mono">${esc(e)}${seriesYears(e) ? ` <span class="mute">${seriesYears(e)}</span>` : ''}<b>${xs.length}</b></span></div><div>${xs.map(row).join('')}</div>`).join('')}` : `<p class="hint pad">${W.noResults}</p>`) : `<p class="hint pad"><span class="spin"></span> ${W.searching}</p>`);
  out.innerHTML = h;
}
/* A set as binder pages, with faded pockets for the cards you're missing. */
// "Yours ≈ $X · Whole set ≈ $Y": one of every version, promos too when they're shown.
function setWorth(id, sd, promos) {
  const mine = worthOf(owned().filter(c => c.setId === id));
  let whole = 0, n = 0;
  for (const o of Object.values(sd?.value || {})) for (const v of Object.values(o)) { whole += v; n++; }
  if (st.master) for (const r of sd?.related || []) { const v = r.m && Object.values(r.m)[0]; if (v != null) { whole += v; n++; } }
  if (mine == null && !n) return '';
  return `<div class="worths">${mine != null ? `<span class="worth">${W.mineWorth(money(mine))}</span>` : ''}${n ? `<span class="worth soft">${W.wholeWorth(money(whole))}</span>` : ''}</div>`;
}
/* Find a card inside one set: any mix of name, number (4, 004, 4/102, TG12), illustrator, rarity or version. */
let setQ = { id: '', q: '' };
function inSetMatch(c, q) {
  const m = cards.get(c.id) || EXTRA.get(c.id) || {};
  const num = String(c.localId ?? m.num ?? '');
  return cardMatches(parseQuery(q, { sets: false }), { setId: m.setId || setIdOf(c.id), num, name: c.name || m.name, official: m.official, extra: [m.illus || c.illustrator, m.rarity || c.rarity, c.v || m.v] });
}
/* Jump menu on set pages: colors and rarities, each one a section of the page. */
let setGroup = { id: '', by: '', to: '' };
const RAR_ORDER = ['Special Illustration Rare', 'Hyper Rare', 'Secret Rare', 'Rainbow Rare', 'Mega Hyper Rare', 'Mega Attack Rare', 'Illustration Rare', 'Shiny Ultra Rare', 'Ultra Rare', 'Shiny Rare', 'Black White Rare', 'ACE SPEC Rare', 'Double Rare', 'Amazing Rare', 'Radiant Rare', 'Prism Rare', 'Holo Rare', 'Rare', 'Uncommon', 'Common', 'Promo', 'Classic Collection'];
const typeWord = t => TYPES.includes(t) ? t : /energy/i.test(t || '') ? 'Energy' : t ? 'Trainer' : '';
function cardSort(sd) {
  return {
    rarity: c => { const m = cards.get(c.id) || EXTRA.get(c.id); return (!m?.promo && sd?.rarity?.[verKey(c)]) || m?.rarity || (m?.promo ? 'Promo' : ''); },
    type: c => { const m = cards.get(c.id) || EXTRA.get(c.id); const t = !m?.promo && sd?.type?.[verKey(c)]; return t ? typeWord(t) : m && (m.types?.length || m.cat) ? colorOf(m) : ''; },
  };
}
const groupOrder = (by, k) => by === 'type' ? ((i => i < 0 ? 50 : i)([...TYPES, 'Trainer', 'Energy'].indexOf(k))) : ((i => i < 0 ? 15.5 : i)(RAR_ORDER.indexOf(k)));
/* Master set order: by card number; a card's other versions (stamps, errors) right after it; numbered subsets after the main run. */
function masterSort(a) {
  const k = c => String(c.localId ?? c.num ?? '');
  return a.sort((x, y) => (x.sub ? 1 : 0) - (y.sub ? 1 : 0) || (/^\d/.test(k(x)) ? 0 : 1) - (/^\d/.test(k(y)) ? 0 : 1) || k(x).localeCompare(k(y), 'en', { numeric: true }) || (String(x.id).length - String(y.id).length));
}
/* Set page order: master set order (default), or by value, name, rarity, color, or the ones you have first. */
const topPrice = c => { const sid = setIdOf(c.id), m = cards.get(c.id) || EXTRA.get(c.id); const o = (!m?.promo && SDC[sid]?.value?.[verKey({ id: c.id, localId: c.localId ?? c.num })]) || m?.price; return o ? Math.max(...Object.values(o).filter(v => typeof v === 'number')) : -1; };
function setSorted(list, sd) {
  const k = st.setSort || 'master'; if (k === 'master') return list;
  const by = cardSort(sd), pos = new Map(list.map((c, i) => [c.id, i])), tie = (a, b) => pos.get(a.id) - pos.get(b.id);
  const f = {
    value: (a, b) => topPrice(b) - topPrice(a) || tie(a, b),
    name: (a, b) => String(a.name).localeCompare(String(b.name)) || tie(a, b),
    rarity: (a, b) => groupOrder('rarity', by.rarity(a)) - groupOrder('rarity', by.rarity(b)) || tie(a, b),
    color: (a, b) => groupOrder('type', by.type(a)) - groupOrder('type', by.type(b)) || tie(a, b),
    mine: (a, b) => (cards.get(b.id)?.copies?.length ? 1 : 0) - (cards.get(a.id)?.copies?.length ? 1 : 0) || tie(a, b),
    missing: (a, b) => (cards.get(a.id)?.copies?.length ? 1 : 0) - (cards.get(b.id)?.copies?.length ? 1 : 0) || tie(a, b)
  }[k];
  return f ? list.slice().sort(f) : list;
}
async function setView(id, inBinder) {
  const meta = SETMETA[id] || {};
  head(`<div class="hrow">${inBinder ? `<h1>${W.binder}</h1><button class="menu" data-act="menu" aria-label="Backup and settings">⋯</button>` : backBtn('‹ ' + W.sets)}</div>${inBinder ? switcher('set:' + id) : `<h1 style="margin-top:10px" id="setname">${esc(meta.name || setName(id) || id)}</h1>`}<div id="setcount"></div>
    <p class="hint" style="margin-top:12px">${W.peekHint}</p>`);
  main(`<p class="hint pad"><span class="spin"></span> ${W.searching}</p>`);
  let s;
  try { s = await setDetail(id); } catch (e) { main(`<div class="empty"><p>${W.offline}</p></div>`); return; }
  const here = () => inBinder ? route().v === 'binder' && st.binder === 'set:' + id : route().v === 'set' && route().arg === id;
  if (!s || !here()) return;
  if ($('#setname')) $('#setname').textContent = s.name;
  // Sets that belong together (a main set and its gallery, classic or promo add-on) count as one master set.
  const base = n => String(n || '').split(/:| - | Trainer Gallery| Galarian Gallery| Shiny Vault| Classic Collection/)[0].trim().toLowerCase();
  const partners = (await allSets().catch(() => [])).filter(x => x.id !== id && base(x.name) && base(x.name) === base(s.name) && !POCKET.test(x.id) && !FOLDED[x.id]);
  const extra = [];
  const sd = await setData(id);
  if (setParent(id) !== id && !(setParent(id) in SDC)) await setData(setParent(id));
  const promos = await relatedOf(id).catch(() => []);
  // Master set order: the main set (with its secret cards), then its subsets (gallery, classic collection), then promos.
  if (st.master && partners.length) for (const x of partners.sort((a, b) => String(a.releaseDate || '').localeCompare(String(b.releaseDate || '')))) { const d = await setDetail(x.id).catch(() => null); if (d) extra.push({ name: d.name, cards: masterSort((d.cards || []).filter(c => c && !POCKET.test(setIdOf(c.id)))) }); }
  if (st.master && promos.length) extra.push({ name: W.promosFor, cards: masterSort(promos) });
  if (!here()) return;
  // Every card shows, even ones the card list has no picture for (TCGplayer's picture is used when there is one).
  const tcgImg = (c, sid) => c.image || tcgPic(sid, c.localId);
  const mainCards = (s.cards || []).filter(c => c && !POCKET.test(setIdOf(c.id))).map(c => c.image ? c : Object.assign({}, c, { image: tcgImg(c, id) }));
  const mine0 = new Set(mainCards.map(c => c.id));
  const addOwn = () => { for (let i = mainCards.length - 1; i >= 0; i--) { const o = cards.get(mainCards[i].id); if (o?.moved && o.setId !== id) { mainCards.splice(i, 1); mine0.delete(o.id); } } for (const c of cards.values()) if ((c.custom || c.moved) && c.setId === id && !mine0.has(c.id)) { mine0.add(c.id); mainCards.push({ id: c.id, localId: c.num, name: c.name, image: c.img }); } masterSort(mainCards); };
  addOwn();
  let full, list;
  if (setQ.id !== id) setQ = { id, q: '' };
  if (setGroup.id !== id) setGroup = { id, by: '', to: '' };
  const lists = () => { full = mainCards.concat(...extra.map(x => x.cards)); list = inBinder || st.setMine ? full.filter(c => cards.get(c.id)?.copies?.length) : full; list = setSorted(list, sd); };
  lists();
  const off = s.cardCount?.official || mainCards.length;
  const count = () => {
    const P = sd?.prints, cnt = sd?.count;
    const extraCards = full.filter(c => !mainCards.includes(c)), mainOnly = full.filter(c => mainCards.includes(c));
    const total = cnt ? cnt.versions : mainOnly.length || off;
    if (SETMETA[id] && SETMETA[id].all !== mainCards.length) { SETMETA[id].all = mainCards.length; try { localStorage.setItem(LK + '.setmeta', JSON.stringify(SETMETA)); } catch (e) {} }
    const haveAll = cnt ? mainOnly.reduce((a, c) => a + ownedVersions(c, P?.[verKey(c)]), 0) : mainOnly.filter(c => cards.get(c.id)?.copies?.length).length;
    const haveExtra = extraCards.filter(c => cards.get(c.id)?.copies?.length).length;
    const line = cnt && cnt.versions > cnt.cards ? W.versionsLine(cnt.cards, cnt.versions - cnt.cards) : mainCards.length > off ? W.splitLine(off, mainCards.filter(c => !c.id.includes('_') && !/^E/i.test(String(c.localId ?? c.num))).length - off, mainCards.filter(c => c.id.includes('_')).length, mainCards.filter(c => !c.id.includes('_') && /^E/i.test(String(c.localId ?? c.num))).length) : '';
    $('#setcount').innerHTML = `<div class="row" style="margin-top:10px"><span class="mute">${esc(ERAS[s.serie?.id] || s.serie?.name || '')}${s.releaseDate ? ' · ' + s.releaseDate.slice(0, 4) : ''}</span><span class="sp"></span><span style="font-size:18px"><b>${haveAll}</b> <span class="mute">of ${total}</span></span></div><div class="prog"><i style="width:${Math.min(100, haveAll / total * 100).toFixed(1)}%"></i></div>${setWorth(id, sd, promos)}${line ? `<p class="hint" style="margin-top:6px">${line}</p>` : ''}${extraCards.length ? `<p class="hint" style="margin-top:4px">${W.extrasLine(haveExtra, extraCards.length)}</p>` : ''}
      ${partners.length || promos.length ? `<div class="row" style="margin-top:10px;gap:8px;flex-wrap:wrap"><button class="chip" data-act="master" aria-pressed="${!!st.master}">${st.master ? '✓ ' : ''}${W.masterSet}</button>${partners.map(x => `<button class="chip" data-go="set/${esc(encodeURIComponent(x.id))}">${esc(x.name)} ›</button>`).join('')}</div>` : ''}`;
  };
  const act = c => `data-peek="${esc(c.id)}"`;
  const pocket = c => {
    const mine = cards.get(c.id), have = mine?.copies?.length;
    return `<button class="tile ${peekId === c.id ? 'peeked' : ''}" ${act(c)}>${have ? cardFace(mine, { qty: true, stk: true }) : cardFace({ id: c.id, img: c.image, num: c.localId, name: c.name, dex: c.dexId }, { miss: true, wanted: !!mine?.want })}<div class="t ${have ? '' : 'mute'}" style="${have ? '' : 'font-weight:500'}">${esc(c.name)}</div><div class="n">${pad3(c.localId)}${!have && mine?.want ? ' · want' : ''}${st.setSort === 'value' && topPrice(c) >= 0 ? ' · ' + money(topPrice(c)) : ''}</div></button>`;
  };
  const per = 6, key = 'set:' + id;
  const by = cardSort(sd);
  // One quiet strip: color dots, then rarities, each in the order they first appear in the set (so each tap goes further down).
  const jumpRow = () => {
    const first = { type: new Map(), rarity: new Map() };
    list.forEach((c, i) => { for (const b of ['type', 'rarity']) { const k = by[b](c); if (k && !first[b].has(k)) first[b].set(k, i); } });
    const order = b => [...first[b].entries()].sort((x, y) => x[1] - y[1]).map(x => x[0]);
    const dots = order('type').filter(k => TYPE_COLORS[k]), words = order('type').filter(k => !TYPE_COLORS[k]), rars = order('rarity').filter(k => !/^(common|uncommon|rare)$/i.test(k));
    if (dots.length + words.length < 2 && !rars.length) return '';
    return `<span class="mono mute jlabel">${W.jumpTo}</span><div class="jstrip">${dots.map(k => `<button class="jdot" data-jump="type|${esc(k)}" aria-label="${esc(W.colorWord(k))}" style="background:${TYPE_COLORS[k]}"></button>`).join('')}${words.map(k => `<button class="jword" data-jump="type|${esc(k)}">${esc(W.colorWord(k))}</button>`).join('')}${rars.length ? `<span class="jsep"></span>${rars.map(k => `<button class="jword" data-jump="rarity|${esc(k)}" aria-label="${esc(W.rarityWord(k))}">${esc(W.rarityShort(k))}</button>`).join('')}` : ''}</div>`;
  };
  const draw = () => {
    if ($('#jump')) $('#jump').innerHTML = jumpRow();
    if (false) {
      const g = new Map(); for (const c of list) { const k = by[setGroup.by](c) || W.otherCards; if (!g.has(k)) g.set(k, []); g.get(k).push(c); }
      $('#setbody').innerHTML = [...g.entries()].sort((a, b) => groupOrder(setGroup.by, a[0]) - groupOrder(setGroup.by, b[0])).map(([k, cs]) => `<div class="band" data-sec="${esc(k)}"><span class="mono">${setGroup.by === 'type' ? `<i class="dot" style="background:${TYPE_COLORS[k] || '#d9dcdf'}"></i>${esc(W.colorWord(k))}` : esc(W.rarityWord(k))}<b>${cs.length}</b></span><button class="lnk jtop" data-act="jumptop">${W.jumpTop}</button></div><div class="grid">${cs.map(pocket).join('')}</div>`).join('');
      return;
    }
    const pages = Math.max(1, Math.ceil(list.length / per));
    if (st.look === 'pages') { const p = Math.min(st.page[key] || 0, pages - 1); const sl = list.slice(p * per, p * per + per); $('#setbody').innerHTML = `<div class="page">${sl.map(pocket).join('')}</div>${pnav(p, pages, key)}`; }
    else if (st.look === 'list') $('#setbody').innerHTML = `<div style="padding-top:8px">${list.map(c => { const m = cards.get(c.id), have = m?.copies?.length; return `<button class="lr ${peekId === c.id ? 'peeked' : ''}" ${act(c)}>${have ? cardFace(m, { heart: false }) : cardFace({ id: c.id, img: c.image, num: c.localId }, { miss: true })}<div><h3 class="${have ? '' : 'mute'}" style="${have ? '' : 'font-weight:500'}">${esc(c.name)}</h3><span class="mono mute">${pad3(c.localId)}</span></div><span class="r">${have ? `<span class="own">${W.have(have)}</span>` : m?.want ? `<span class="nown">${W.wanted}</span>` : ''}</span></button>`; }).join('')}</div>`;
    else $('#setbody').innerHTML = `<div class="grid">${list.map(pocket).join('')}</div>`;
    if (!list.length && inBinder && !setQ.q.trim()) $('#setbody').innerHTML = `<div class="empty"><p>${W.setBinderEmpty}</p><button data-go="set/${esc(encodeURIComponent(id))}">${W.openSetPage} ›</button></div>`;
    if (isGem(id) && !inBinder) $('#setbody').insertAdjacentHTML('beforeend', `<div class="empty" style="padding-top:18px">${full.length ? '' : `<p>${W.gemEmpty}</p>`}<button data-act="owncard" data-id="${esc(id)}">${W.gemAdd}</button></div>`);
    typeJump({ q: setQ.q, list, match: inSetMatch, within: '#setbody', attr: 'data-peek', pageKey: key, redraw: draw });
  };
  main(binderTools(inBinder ? '' : `<div class="seg" role="group" aria-label="${W.show}">${[[false, W.wholeSet], [true, W.onlyMine]].map(([v, l]) => `<button data-setmine="${v}" aria-pressed="${!!st.setMine === v}">${l}</button>`).join('')}</div>`) + `<div class="tools" style="padding-top:0"><select id="setsort" aria-label="${W.sortBy}">${W.setSorts.map(([k, l]) => `<option value="${k}" ${(st.setSort || 'master') === k ? 'selected' : ''}>${l}</option>`).join('')}</select></div><div id="jump" class="jump"></div><label class="search setq"><span aria-hidden="true">⌕</span><input id="insetq" type="search" placeholder="${W.findInSet}" value="${esc(setQ.q)}" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="search"></label><div id="qbar" class="qbar"></div><div id="setbody"></div>`);
  // Like a link to an anchor: the page stays in number order and scrolls to the first matching card.
  setView.jump = v => {
    const [b, k] = String(v || '').split('|'); if (!k) return;
    const i = list.findIndex(c => by[b](c) === k); if (i < 0) return;
    const c = list[i];
    if (st.look === 'pages') { st.page[key] = Math.floor(i / per); draw(); }
    const t = $(`#setbody [data-peek="${CSS.escape(c.id)}"]`); if (!t) return;
    window.scrollTo({ top: t.getBoundingClientRect().top + window.scrollY - 70, behavior: 'smooth' });
    t.classList.remove('flash'); void t.offsetWidth; t.classList.add('flash');
  };
  $("#insetq").oninput = e => { setQ.q = e.target.value; typeJump({ q: setQ.q, list, match: inSetMatch, within: '#setbody', attr: 'data-peek', pageKey: key, redraw: draw }); if (!FIND) findIndex().then(j => { if (j && here() && setQ.q.trim()) { lists(); draw(); } }); };
  setView.redraw = () => { if (!here()) return; addOwn(); lists(); count(); draw(); }; setView.redraw();
  // Then fill in any cards the main list doesn't have yet.
  const gaps = await fillGaps(id, s, mainCards).catch(() => []);
  const fresh = gaps.filter(g => !mainCards.some(c => c.id === g.id));
  if (fresh.length && here()) { mainCards.push(...fresh); masterSort(mainCards); setView.redraw(); }
}

/* ---------- Trade: spares, wants, and the only place money shows ---------- */
/* Trade: what you can trade (marked "For trade", plus any doubles), what you want, and what it's worth.
   Both lists can be filtered and sorted, and the trade list can be shared as a picture or a PDF. */
const availOf = c => Math.max(c.copies.filter(k => k.spare).length, c.copies.length - 1);
const unitVal = c => { const k = c.copies.find(k => !k.slab); return k ? priceFor(c, k.print) : c.want ? priceFor(c, wantsOf(c)[0]) : null; };
let tq = '';
/* "Special" = anything past a plain common, uncommon, rare or holo: illustration rares, gold, full art, shiny, ex and so on. */
const specialCard = c => !/^(common|uncommon|rare|rare holo|holo rare|none|promo|)$/i.test(String(c.rarity || '').trim());
function tradeSort(list, k) {
  if (k === 'name') return list.slice().sort((a, b) => String(a.name).localeCompare(String(b.name)) || dexKey(a) - dexKey(b));
  if (k === 'value') return list.slice().sort((a, b) => (unitVal(b) ?? -1) - (unitVal(a) ?? -1));
  return sortCards(list, k || 'dex');
}
function tradeLists() {
  const avail = owned().filter(c => availOf(c) > 0 || c.hold), wants = [...cards.values()].filter(c => c.want);
  return { avail, wants };
}
function tradeShown() {
  const { avail, wants } = tradeLists(), list = st.tradeTab === 'wants' ? wants : avail;
  const f = st.tf || {};
  return tradeSort(list.filter(c => (!tq.trim() || matchQ(c, tq)) && (!(f.min || (f.over1 ? 1 : 0)) || (unitVal(c) ?? 0) >= (f.min || 1)) && (!f.special || specialCard(c)) && (!f.art || !dexCard(c)) && (!f.held || c.hold)), st.tsort || 'dex');
}
function tradeView() {
  if (st.tradeTab === 'spares') st.tradeTab = 'avail';
  const t = st.tradeTab || 'avail';
  const { avail, wants } = tradeLists();
  loadValues();
  head(`<div class="hrow"><h1>${W.trade}</h1><button class="menu" data-act="menu" aria-label="Backup and settings">⋯</button></div>
    <div class="seg" style="margin-top:14px;display:flex">${[['avail', W.forTradeTab, avail.length], ['wants', W.wants, wants.length], ['value', W.value, '']].map(([k, l, n]) => `<button style="flex:1" data-trade="${k}" aria-pressed="${t === k}">${l}${n !== '' ? ' ' + n : ''}</button>`).join('')}</div>`);
  if (t === 'value') return valueTab();
  const list = t === 'wants' ? wants : avail;
  if (!list.length) { const n = t === 'avail' ? owned().reduce((a, c) => a + c.copies.filter(k => !k.spare && !k.slab).length, 0) : 0; main(`<div class="empty"><p>${t === 'wants' ? W.noWants : W.noSpares}</p>${n ? `<div class="row"><button class="pri" data-act="tradeall">${W.tradeAll(n, false)}</button></div>` : ''}</div>`); return; }
  main(`<p class="hint pad" style="padding-bottom:4px">${t === 'wants' ? W.wantsNote : W.availNote}</p>
    <div class="tools"><label class="search tfilter"><span aria-hidden="true">⌕</span><input id="tq" type="search" placeholder="${W.filterHint}" value="${esc(tq)}" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="done"></label></div>
    <div class="chips" style="padding:8px 18px 0">${[['art', W.fullArtOnly], ['special', W.specialOnly], ...(t === 'avail' ? [['held', W.heldChip]] : [])].map(([k, l]) => `<button class="chip" data-tf="${k}" aria-pressed="${!!(st.tf || {})[k]}">${l}</button>`).join('')}</div>
    <div class="tools" style="padding-top:6px"><select id="tmin" aria-label="${W.priceFilter}">${W.minPrices.map(([v, l]) => `<option value="${v}" ${(+(st.tf || {}).min || ((st.tf || {}).over1 ? 1 : 0)) === v ? 'selected' : ''}>${l}</option>`).join('')}</select><select id="tsort" aria-label="${W.sortBy}">${W.tradeSorts.map(([k, l]) => `<option value="${k}" ${(st.tsort || 'dex') === k ? 'selected' : ''}>${l}</option>`).join('')}</select></div>${t === 'avail' ? `<div class="tools" style="padding-top:6px"><button class="pri" data-act="sharetrades" style="flex:1">${W.shareTrades}</button></div>` : ''}
    ${t === 'avail' ? `<div class="row" style="padding:2px 18px 6px"><button class="lnk acc" data-act="tradenight">${W.tradeNightOpen}</button></div><div id="ups"></div>` : ''}
    <div id="tlist"></div>`);
  drawTradeList();
  if (t === 'avail') {
    const seenAny = st.seenVal && Object.keys(st.seenVal).length, ups = seenAny ? priceUps(avail) : [];
    if (!seenAny) priceSeen(avail);
    // New cards get a starting price quietly; the ones that went up stay marked until you say Got it.
    else { st.seenVal = Object.assign({}, st.seenVal); for (const c of avail) if (st.seenVal[c.id] == null && unitVal(c) != null) st.seenVal[c.id] = unitVal(c); prefs(); }
    if (ups.length) $('#ups').innerHTML = `<div class="upnote"><b>${W.upsTitle(ups.length)}</b><span>${ups.slice(0, 3).map(u => `${esc(u.c.name)} ${money(u.from)} → ${money(u.to)}`).join(' · ')}${ups.length > 3 ? ' …' : ''}</span><button class="lnk" data-act="upsok">${W.gotIt}</button></div>`;
  }
}
function drawTradeList() {
  const box = $('#tlist'); if (!box) return;
  const t = st.tradeTab, list = tradeShown();
  const notYet = t === 'avail' ? owned().filter(c => c.copies.some(k => !k.spare && !k.slab)) : [];
  const allBtn = notYet.length ? `<div style="padding:6px 18px 10px"><button data-act="tradeall">${W.tradeAll(notYet.reduce((a, c) => a + c.copies.filter(k => !k.spare && !k.slab).length, 0), owned().some(c => c.copies.some(k => k.spare)))}</button></div>` : '';
  box.innerHTML = allBtn + (list.length ? `<p class="mono mute" style="padding:4px 18px 6px">${W.nCards(list.length)}${tq.trim() ? ' · ' + esc(W.filteredBy(tq.trim())) : ''}</p>` : '') + (list.length ? list.map(c => {
    const v = unitVal(c);
    const right = t === 'wants' ? `<span class="mono">${wantsOf(c).map(p => W.printNames[p]).join(' · ')}</span>${v != null ? `<br><span class="price">${money(v)}</span>` : ''}`
      : `${c.hold ? `<span class="heldtag">${W.heldFor(esc(c.hold.name))}</span><br>` : ''}<b class="price">×${Math.max(availOf(c), 1)}</b>${v != null ? `<br><span class="price mute">${money(v)}</span>` : ''}${st.seenVal && st.seenVal[c.id] != null && v != null && v >= st.seenVal[c.id] * 1.2 && v - st.seenVal[c.id] >= 0.5 ? `<br><span class="upchip">↑ ${W.upFrom(money(st.seenVal[c.id]))}</span>` : ''}`;
    return row(c, right);
  }).join('') : `<p class="hint pad">${W.noFilterMatch}</p>`);
}
/* Share: every card shown starts picked. Tap a card to leave it out (or back in). */
let tpick = null;
const tradePicked = () => { const l = tradeShown(); return tpick ? l.filter(c => tpick.has(c.id)) : l; };
let tpq = '';
function shareTradesSheet(keep) {
  const list = tradeShown();
  if (!keep || !tpick) { tpick = new Set(list.filter(c => !c.hold).map(c => c.id)); tpq = ''; }
  $('#sheet').innerHTML = `<div class="dh"><h2>${W.shareTrades}</h2><button class="menu" data-act="close" aria-label="${W.close}">✕</button></div>
   <div class="db"><p>${W.pickNote2}</p>
   <label class="search" style="margin:0"><span aria-hidden="true">⌕</span><input id="tpq" type="search" placeholder="${W.pickFind}" value="${esc(tpq)}" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="done"></label>
   <label class="row" style="margin:12px 0 4px;gap:10px;font-weight:600"><input type="checkbox" id="tprice" ${st.tprice ? 'checked' : ''} style="width:22px;min-height:22px"> ${W.showPrices}</label>
   <div id="tpgrid"></div></div>
   <div class="foot"><button data-act="tradepdf">${W.sharePdf}</button><button class="pri" data-act="tradepic">${W.sharePic}</button></div><p class="hint" id="sharemsg" style="padding:0 18px"></p>`;
  if (!$('#sheet').open) $('#sheet').showModal();
  $('#tpq').oninput = e => { tpq = e.target.value; drawPickGrid(); };
  $('#tprice').onchange = e => { st.tprice = e.target.checked; prefs(); drawPickGrid(); };
  drawPickGrid();
}
function drawPickGrid() {
  const list = tradeShown(), shown = tpq.trim() ? list.filter(c => matchQ(c, tpq)) : list, n = list.filter(c => tpick.has(c.id)).length;
  $('#tpgrid').innerHTML = `<div class="row" style="margin:4px 0 10px;flex-wrap:wrap;gap:6px 14px"><span class="mono mute">${W.nPicked(n, list.length)}</span><span class="sp"></span><button class="lnk" data-act="tpickall">${tpq.trim() ? W.pickThese : W.pickAll}</button><button class="lnk" data-act="tpicknone">${tpq.trim() ? W.leaveThese : W.pickNone}</button></div>
   <div class="grid g4" style="padding:0">${shown.map(c => `<button class="tile ${tpick.has(c.id) ? '' : 'off'}" data-tpick="${esc(c.id)}">${cardFace(c, { heart: false })}${tpick.has(c.id) ? '<span class="tick">✓</span>' : ''}<div class="t">${esc(c.name)}</div><div class="n">${c.hold ? esc(W.heldFor(c.hold.name)) : `${esc(pad3(c.num))} · ×${availOf(c)}`}</div>${st.tprice && unitVal(c) != null ? `<div class="n"><b>${money(unitVal(c))}</b></div>` : ''}</button>`).join('') || `<p class="hint">${W.noFilterMatch}</p>`}</div>`;
  $$('#sheet .foot button').forEach(b => b.disabled = !n);
}
const tradeTitle = () => (st.owner ? W.ownersTrades(st.owner) : W.myTrades);
/* A picture of every card you can trade: a grid of cards with name, set, number and how many. */
const loadImg = src => new Promise(ok => { if (!src) return ok(null); const im = new Image(); im.crossOrigin = 'anonymous'; im.onload = () => ok(im); im.onerror = () => ok(null); im.src = src + (src.includes('?') ? '&' : '?') + 'share=1'; setTimeout(() => ok(null), 15000); });
async function tradePictures(list) {
  const W0 = 1200, cols = 5, gap = 18, pad = 36, cw = Math.floor((W0 - pad * 2 - gap * (cols - 1)) / cols), ch = Math.round(cw * 88 / 63), rowH = ch + (st.tprice ? 106 : 78);
  const perImg = cols * 26, out = [];
  const css = getComputedStyle(document.documentElement), bg = css.getPropertyValue('--bg').trim() || '#eceff1', ink = css.getPropertyValue('--ink').trim() || '#14171a', mute = css.getPropertyValue('--mute').trim() || '#666d73', acc = css.getPropertyValue('--acct').trim() || '#5b49c4';
  const imgs = [];
  for (let i = 0; i < list.length; i += 8) { imgs.push(...await Promise.all(list.slice(i, i + 8).map(async c => (await loadImg(imgOf(picOf(c), 'low'))) || (monOf(c) ? Object.assign((await loadImg(artOf(monOf(c)))) || {}, { art: true }) : null)))); const m = $('#sharemsg'); if (m) m.textContent = W.makingPic(Math.min(i + 8, list.length), list.length); }
  for (let p = 0; p < list.length; p += perImg) {
    const part = list.slice(p, p + perImg), rows = Math.ceil(part.length / cols), top = p ? 70 : 140;
    const cv = document.createElement('canvas'); cv.width = W0; cv.height = top + rows * rowH + 60;
    const g = cv.getContext('2d'); g.fillStyle = bg; g.fillRect(0, 0, cv.width, cv.height);
    g.fillStyle = ink; g.textBaseline = 'top';
    if (!p) { g.font = '700 46px system-ui, sans-serif'; g.fillText(tradeTitle(), pad, 40); g.font = '400 24px system-ui, sans-serif'; g.fillStyle = mute; g.fillText(`${W.nCards(list.reduce((n, c) => n + availOf(c), 0))} · ${new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}`, pad, 96); }
    else { g.font = '400 24px system-ui, sans-serif'; g.fillStyle = mute; g.fillText(`${tradeTitle()} · ${W.partOf(p / perImg + 1, Math.ceil(list.length / perImg))}`, pad, 28); }
    part.forEach((c, i) => {
      const x = pad + (i % cols) * (cw + gap), y = top + Math.floor(i / cols) * rowH, im = imgs[p + i];
      g.save(); g.beginPath(); g.roundRect ? g.roundRect(x, y, cw, ch, 10) : g.rect(x, y, cw, ch); g.clip();
      if (im && !im.art) g.drawImage(im, x, y, cw, ch); else if (im && im.width) { g.fillStyle = '#dfe3e6'; g.fillRect(x, y, cw, ch); g.drawImage(im, x + cw * .1, y + (ch - cw * .8) / 2, cw * .8, cw * .8); } else { g.fillStyle = '#d9dde1'; g.fillRect(x, y, cw, ch); g.fillStyle = mute; g.font = '600 20px system-ui, sans-serif'; g.textAlign = 'center'; g.fillText(c.name.slice(0, 18), x + cw / 2, y + ch / 2 - 10); g.textAlign = 'left'; }
      g.restore();
      const n = availOf(c);
      if (n > 1) { g.fillStyle = acc; g.fillRect(x + cw - 62, y + 8, 54, 34); g.fillStyle = '#fff'; g.font = '700 22px system-ui, sans-serif'; g.textAlign = 'center'; g.fillText('×' + n, x + cw - 35, y + 14); g.textAlign = 'left'; }
      const fit = (t, w) => { while (t.length > 1 && g.measureText(t).width > w) t = t.slice(0, -2) + '…'; return t; };
      g.fillStyle = ink; g.font = '600 21px system-ui, sans-serif'; g.fillText(fit(c.name, cw), x, y + ch + 10);
      g.fillStyle = mute; g.font = '400 17px system-ui, sans-serif'; g.fillText(fit(`${c.setName || setName(c.setId)} · ${pad3(c.num)}`, cw), x, y + ch + 38);
      if (st.tprice && unitVal(c) != null) { g.fillStyle = ink; g.font = '700 19px system-ui, sans-serif'; g.fillText(money(unitVal(c)), x, y + ch + 64); }
    });
    out.push(cv);
  }
  return out;
}
async function shareTradePic() {
  const list = tradePicked(); if (!list.length) return;
  const m = $('#sharemsg'), btns = $$('#sheet .opts button, #sheet .foot button'); btns.forEach(b => b.disabled = true);
  try { await photoReady(await tradePictures(list), 'trades', tradeTitle()); }
  catch (e) { if (m) m.textContent = W.picFailed; btns.forEach(b => b.disabled = false); }
}
/* Pictures to keep: small JPEGs (900 px wide). The phone only lets a page open Save to Photos right after a tap,
   so the pictures are made first, then one tap on "Save to Photos" opens the share sheet. */
let photoFiles = [];
async function photoReady(cvs, base, title) {
  const day = today();
  photoFiles = await Promise.all(cvs.map((cv, i) => new Promise(ok => {
    const k = Math.min(1, 900 / cv.width), sm = document.createElement('canvas'); sm.width = Math.round(cv.width * k); sm.height = Math.round(cv.height * k);
    const g = sm.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(cv, 0, 0, sm.width, sm.height);
    sm.toBlob(b => ok(new File([b], `${base}-${day}${cvs.length > 1 ? '-' + (i + 1) : ''}.jpg`, { type: 'image/jpeg' })), 'image/jpeg', 0.8);
  })));
  const kb = Math.round(photoFiles.reduce((a, f) => a + f.size, 0) / 1024);
  const urls = photoFiles.map(f => URL.createObjectURL(f));
  $('#sheet').innerHTML = `<div class="dh"><h2>${esc(title)}</h2><button class="menu" data-act="close" aria-label="${W.close}">✕</button></div>
   <div class="db"><div class="photoprev">${urls.map(u => `<img src="${u}" alt="">`).join('')}</div>
   <p class="hint">${W.photoInfo(photoFiles.length, kb)}</p>
   <div class="opts"><button class="pri" data-act="savephoto">${W.saveToPhotos}</button></div><p class="hint" id="sharemsg">${W.photoHow}</p></div>`;
  if (!$('#sheet').open) $('#sheet').showModal();
  photoReady.title = title;
}
function savePhoto() {
  const files = photoFiles, m = $('#sharemsg'); if (!files.length) return;
  if (navigator.canShare && navigator.canShare({ files })) {
    navigator.share({ files }).then(() => { if (m) m.textContent = W.photoSaved; }).catch(e => { if (m && e?.name !== 'AbortError') m.textContent = W.photoHold; });
  } else {
    for (const f of files) { const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; document.body.append(a); a.click(); a.remove(); }
    if (m) m.textContent = W.photoHold;
  }
}
/* A printable page of the same list. Print, then pick "Save as PDF" (on iPhone: Share, then Print, then pinch out). */
function shareTradePdf() {
  const list = tradePicked(); let pr = $('#print'); if (!pr) { pr = document.createElement('div'); pr.id = 'print'; document.body.appendChild(pr); }
  pr.innerHTML = `<h1>${esc(tradeTitle())}</h1><p>${W.nCards(list.reduce((n, c) => n + availOf(c), 0))} · ${new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}</p><div class="pgrid">${list.map(c => `<div class="pc"><img src="${esc(imgOf(picOf(c), 'low'))}" alt="">${availOf(c) > 1 ? `<b class="pq">×${availOf(c)}</b>` : ''}<div class="pn">${esc(c.name)}</div><div class="ps">${esc((c.setName || setName(c.setId)) + ' · ' + pad3(c.num))}</div>${st.tprice && unitVal(c) != null ? `<div class="pn">${money(unitVal(c))}</div>` : ''}</div>`).join('')}</div>`;
  $('#sheet').close();
  document.body.classList.add('printing');
  const done = () => { document.body.classList.remove('printing'); window.removeEventListener('afterprint', done); };
  window.addEventListener('afterprint', done);
  const imgs = [...pr.querySelectorAll('img')];
  Promise.race([Promise.all(imgs.map(i => i.complete ? 1 : new Promise(r => { i.onload = i.onerror = r; }))), new Promise(r => setTimeout(r, 8000))]).then(() => window.print());
}
const copyValue = (c, k) => k.slab ? null : priceFor(c, k.print);
function valueTab() {
  const rows = [];
  loadValues();
  let total = 0, paid = 0, priced = 0;
  for (const c of owned()) for (const k of c.copies) { const v = k.slab ? null : copyValue(c, k); if (v != null) { total += v; priced++; } if (k.paid) paid += k.paid; rows.push({ c, k, v }); }
  rows.sort((a, b) => (b.v || 0) - (a.v || 0));
  main(`<div class="pad"><div class="row"><span class="mono mute">${W.valueTotal}</span><span class="sp"></span><b class="price" style="font-size:18px">≈ ${money(total)}</b></div>
    <div class="row" style="margin-top:6px"><span class="mono mute">${W.paidTotal}</span><span class="sp"></span><span class="price">${paid ? money(paid) : W.noPrice}</span></div>
    <p class="hint" style="margin-top:10px">${W.valueNote(st.priceAt ? fd(st.priceAt) : '')} Slabs aren't priced.</p>
    <p style="margin-top:12px"><button data-act="prices" id="pricebtn">${W.checkPrices}</button></p></div>
    <div>${rows.filter(r => r.v != null).slice(0, 60).map(({ c, k, v }) => row(c, `<span class="price">${money(v)}</span><br><span class="mono">${W.printNames[k.print]} · ${esc(k.cond || '')}</span>`)).join('')}</div>`);
}
async function refreshPrices() {
  const b = $('#pricebtn'); if (b) { b.disabled = true; b.textContent = W.checking; }
  const list = owned(); let n = 0, fail = 0;
  for (let i = 0; i < list.length; i += 6) {
    await Promise.all(list.slice(i, i + 6).map(async c => {
      try { mem.delete(API + 'cards/' + encodeURIComponent(c.id)); const d = await api('cards/' + encodeURIComponent(c.id)); if (d) { c.price = priceOf(d); c.priceAt = today(); putCard(c); n++; } } catch (e) { fail++; }
    }));
    if (b) b.textContent = `${W.checking} ${Math.min(i + 6, list.length)} / ${list.length}`;
  }
  if (n) { st.priceAt = today(); prefs(); }
  if (route().v === 'trade') tradeView();
  toast(fail && !n ? W.offline : 'Prices checked.');
}

/* ---------- sealed things ---------- */
/* Sealed: things you haven't opened. Open one and it becomes a box in My haul, with its packs ready for cards. */
const sealedPrice = x => { if (!x.p || !SEALED) return null; const o = SEALED[x.psid], it = o?.l.find(y => +y[0] === +x.p); return it && it[2] != null ? +it[2] : null; };
function sealedSheet(id, keep) {
  const isNew = !id, x = id ? sealed.get(id) : keep && sealedSheet.isNew && sealedSheet.cur ? sealedSheet.cur : { id: mkid('s'), qty: 1, packs: 1, added: Date.now() };
  sealedSheet.cur = x; sealedSheet.isNew = isNew;
  const pr = sealedPrice(x), places = haulPlaces();
  $('#sheet').innerHTML = `<div class="dh"><h2>${isNew ? W.addSealed : esc(x.name || W.sealed)}</h2><button class="menu" data-act="sealeddone" aria-label="${W.close}">✕</button></div><div class="db">
   ${!isNew ? `<button class="pri" data-act="sealedopen">${x.qty > 1 ? W.openOneOf(x.qty) : W.openIt}</button><p class="hint" style="margin-top:-4px">${W.openItHint}</p>` : ''}
   <div><span class="mono mute">${W.boxProduct}</span>
   ${x.p ? `<div class="boxprod"><img src="${packThumb(x.p)}" alt="" onerror="this.remove()"><div><b>${esc(x.pname || '')}</b><span class="mono mute">${esc([x.pset, pr != null ? '≈ ' + money(pr) + ' ' + W.each : ''].filter(Boolean).join(' · '))}</span><button class="lnk" data-act="sprodrm">${W.boxProdRm}</button></div></div>`
   : `<label class="search" style="margin:8px 0 0"><span aria-hidden="true">⌕</span><input id="boxpq" type="search" placeholder="${W.boxProductFind}" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="search"></label><div id="boxpres"></div>`}</div>
   <label class="f">${W.haulName}<input id="sname" type="text" value="${esc(x.name || '')}" placeholder="${W.sealedHint}" autocomplete="off" enterkeyhint="done"></label>
   <div class="pk-row"><span class="mono mute" style="width:auto">${W.qty}</span><span class="sp"></span><div class="stepper"><button data-act="sqty" data-n="-1">−</button><b>${x.qty || 1}</b><button data-act="sqty" data-n="1">+</button></div></div>
   <div class="pk-row"><span class="mono mute" style="width:auto">${W.packsInside}</span><span class="sp"></span><div class="stepper"><button data-act="spacks" data-n="-1">−</button><b>${x.packs || 1}</b><button data-act="spacks" data-n="1">+</button></div></div>
   <div class="row" style="gap:12px;align-items:flex-end"><label class="f" style="flex:1">${W.boxGot}<input id="sgot" type="date" value="${esc(/^\d{4}-\d\d-\d\d$/.test(x.got || '') ? x.got : '')}" max="${today()}"></label><label class="f" style="width:110px">${W.paidEachLabel}<input id="spaid" type="text" inputmode="decimal" value="${x.paid ? esc(String(x.paid)) : ''}" placeholder="$" autocomplete="off" enterkeyhint="done"></label></div>
   <div><span class="mono mute">${W.boxWhere}</span><label class="search" style="margin:8px 0 0"><input id="swhere" type="text" placeholder="${W.packWhereHint}" value="${esc(x.where || '')}" autocomplete="off" enterkeyhint="done"></label>
   ${places.length ? `<div class="chips" style="margin-top:8px">${places.map(w => `<button class="chip" data-swhere="${esc(w)}" aria-pressed="${x.where === w}">${esc(w)}</button>`).join('')}</div>` : ''}</div>
   <label class="f">${W.boxNote}<textarea id="snote" rows="2">${esc(x.note || '')}</textarea></label>
   ${!isNew ? `<button class="plain" data-act="rmsealed" data-id="${esc(x.id)}">${W.sealedRemove}</button>` : ''}</div>
   <div class="foot"><span></span><button class="pri" data-act="sealeddone">${isNew ? W.save : W.done}</button></div>`;
  if (!$('#sheet').open) $('#sheet').showModal();
  const save = () => { if (!sealedSheet.isNew) putSealed(x); };
  const on = (sel, f) => { const e = $(sel); if (!e) return; e.onchange = () => { f(e.value); save(); }; if (e.tagName === 'INPUT') e.onkeydown = ev => { if (ev.key === 'Enter') { ev.preventDefault(); e.blur(); } }; };
  on('#sname', v => { x.name = v.trim(); });
  on('#sgot', v => { x.got = /^\d{4}-\d\d-\d\d$/.test(v) ? v : ''; });
  on('#spaid', v => { const n = parseFloat(String(v).replace(/[^0-9.]/g, '')); x.paid = n > 0 ? +n.toFixed(2) : null; });
  on('#swhere', v => { x.where = v.trim(); });
  on('#snote', v => { x.note = v.trim(); });
  const q = $('#boxpq');
  if (q) {
    const draw = () => {
      if (!$('#boxpres')) return;
      const ws = norm(q.value).split(' ').filter(Boolean), out = [];
      if (ws.length && SEALED) for (const [sid, o] of Object.entries(SEALED)) { for (const it of o.l) { const t = ' ' + norm(it[1] + ' ' + o.n) + ' '; if (ws.every(w => t.includes(w))) out.push([it, o.n, sid]); } if (out.length > 40) break; }
      $('#boxpres').innerHTML = !ws.length ? '' : SEALED ? (out.length ? out.slice(0, 30).map(([it, sn, sid]) => `<button class="boxprod pick" data-sprod="${it[0]}" data-sid="${esc(sid)}"><img src="${packThumb(it[0])}" alt="" loading="lazy" onerror="this.style.visibility='hidden'"><div><b>${esc(it[1])}</b><span class="mono mute">${esc([sn, it[2] != null ? '≈ ' + money(it[2]) : ''].filter(Boolean).join(' · '))}</span></div></button>`).join('') : `<p class="hint">${W.boxProdNone}</p>`) : `<p class="hint"><span class="spin"></span> ${W.searching}</p>`;
    };
    q.oninput = draw; sealedP().then(draw);
  } else sealedP().then(() => { if (sealedSheet.cur === x && $('#sheet').open && x.p && sealedPrice(x) != null && !pr) sealedSheet(sealedSheet.isNew ? null : x.id, true); });
}
const packsGuess = n => { const t = norm(n), m = t.match(/\b(\d+)\s*(booster )?packs?\b/); if (m) return +m[1]; if (/elite trainer/.test(t)) return 9; if (/booster bundle/.test(t)) return 6; if (/booster box/.test(t)) return 36; if (/3 pack|three pack/.test(t)) return 3; if (/\btin\b/.test(t)) return /mini/.test(t) ? 2 : 3; if (/ultra premium/.test(t)) return 16; if (/super premium/.test(t)) return 12; if (/premium collection/.test(t)) return 6; if (/blister/.test(t)) return /3/.test(t) ? 3 : 1; return 1; };
/* Open one: a new box in My haul with the same details, and the scanner bar ready for pack 1. */
function openSealed(x) {
  const now = Date.now(), pl = { at: now, at0: now, items: [], n: Math.max(1, x.packs || 1), name: x.name || x.pname || '', got: x.got || '', where: x.where || '', paid: x.paid || 0, note: x.note || '', opened: true };
  for (const k of ['p', 'pname', 'pset', 'psid']) if (x[k] != null) pl[k] = x[k];
  st.pulls = [pl, ...(st.pulls || [])]; savePulls();
  if ((x.qty || 1) > 1) { x.qty--; putSealed(x); } else drop(x.id);
  $('#sheet').close();
  st.pack = { at: now, haul: haulId(pl), pk: 1 }; prefs(); drawPackBar(); toast(W.openedSealed(pl.name || W.haul));
  if (route().v === 'packs') keepScroll(render);
}

/* ---------- search every card ---------- */
let sT = null, findQ = '';
/* Search tab: the same search as the Add sheet, always one tap away. */
function findView() {
  head(`<div class="hrow"><h1>${W.searchTab}</h1><button class="menu" data-act="menu" aria-label="Backup and settings">⋯</button></div>
    <label class="search"><span aria-hidden="true">⌕</span><input id="sq" type="search" placeholder="${W.searchHint}" value="${esc(findQ)}" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="search"></label>`);
  main(`<p class="hint pad" id="shint"${findQ.trim() ? ' hidden' : ''}>${W.searchNum}</p><div id="sres"></div>`);
  const i = $('#sq');
  i.oninput = () => { findQ = i.value; $('#shint').hidden = !!findQ.trim(); clearTimeout(sT); sT = setTimeout(() => runSearch(i.value), 400); };
  i.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); i.blur(); clearTimeout(sT); runSearch(i.value); } };
  if (findQ.trim()) runSearch(findQ); else if (!('ontouchstart' in window)) i.focus();
}
function searchSheet(q = '') {
  const row = (act, t, sub) => `<button class="addrow" data-act="${act}"><span><b>${t}</b><span>${sub}</span></span><i aria-hidden="true">›</i></button>`;
  const seen = new Map(); for (const c of owned().sort((a, b) => (b.added || 0) - (a.added || 0))) if (!seen.has(c.setId) && seen.size < 4) seen.set(c.setId, c.setName);
  $('#dlg').innerHTML = `<div class="dh"><h2>${W.addTitle}</h2><button class="menu" data-act="close" aria-label="Close">✕</button></div>
   <div class="pad"><button class="pri addscan" data-act="scan">${scanList.length ? W.scanFinish(listCount()) : W.scanOne}</button>
   <label class="search" style="margin:12px 0 0"><span aria-hidden="true">⌕</span><input id="sq" type="search" placeholder="${W.addSearch}" value="${esc(q)}" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="search"></label>
   <div id="addmore"${q ? ' hidden' : ''}>
    <p class="mono mute addhd">${W.packsHead}</p>
    ${st.pack ? row('close', st.pack.solo ? W.packOpen1 : W.packOpen, W.packOpenHint) : row('openany', W.openAny, W.openAnyHint) + `<div id="openpick" class="openpick" hidden><p class="hint">${W.openWhat}</p>${row('packstart1', W.openKindPack, W.newPackHint)}${row('packblister', W.openKindBlister, W.openKindBlisterHint)}${row('packstart', W.openKindBox, W.newHaulHint3)}</div>`}
    <p class="mono mute addhd">${W.setsHead}</p>
    <div class="chips">${[...seen].map(([id, n]) => `<button class="chip" data-fill="${esc(id)}">${esc(n)}</button>`).join('')}<button class="chip" data-act="fillset">${W.everySet}</button></div>
   </div></div><div id="sres"></div>`;
  $('#dlg').showModal();
  const i = $('#sq'); if (q) i.focus();
  i.oninput = () => { $('#addmore').hidden = !!i.value.trim(); clearTimeout(sT); sT = setTimeout(() => runSearch(i.value), 450); };
  i.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); i.blur(); clearTimeout(sT); runSearch(i.value); } };
  if (q) runSearch(q);
}
/* One way to read a search, used by every search box: "pikachu 60 hp base set 58/102", "TG12", "obf 125", "charizard burning darkness". */
function parseQuery(q, o0 = {}) {
  let s = ' ' + String(q).replace(/[,;]+/g, ' ') + ' ';
  const o = { hp: 0, num: '', of: '', bare: false, set: null, name: '', words: [] };
  const h = s.match(/\s(?:hp\s*(\d{2,3})|(\d{2,3})\s*hp)(?=\s)/i);
  if (h) { o.hp = +(h[1] || h[2]); s = s.replace(h[0], ' '); }
  const n = s.match(/\s(?:no\.?\s*|#)?([a-z]{0,4}\d{1,3}[a-z]?)\s*\/\s*([a-z]{0,4}\d{1,3})(?=\s)/i) || s.match(/\s(?:no\.?\s*|#)?((?:tg|gg|sv|rc|swsh|sm|xy|bw|h)\d{1,3}|\d{1,3})(?=\s)/i);
  if (n) { o.num = n[1].toUpperCase(); o.of = (n[2] || '').toUpperCase(); o.bare = /^\s*\d+\s*$/.test(n[0]); s = s.replace(n[0], ' '); }
  const words = ' ' + norm(s) + ' ';
  if (o0.sets !== false) for (const x of SETS || []) {
    if (POCKET.test(x.id)) continue;
    const ab = norm(SETINFO[x.id]?.a || '').split(' ').filter(a => a.length >= 3);
    const k = norm(x.name), id = norm(x.id);
    const hit = (k.length >= 3 && words.includes(' ' + k + ' ')) ? k : (id.length >= 3 && words.includes(' ' + id + ' ')) ? id : ab.find(a => words.includes(' ' + a + ' ')) || '';
    if (hit && (!o.set || hit.length > o.setHit.length)) { o.set = x; o.setHit = hit; }
  }
  o.name = (o.set ? words.replace(' ' + o.setHit + ' ', ' ') : words).trim();
  o.words = o.name.split(' ').filter(Boolean);
  // A lone number like "60" could be the card number or its HP.
  if (o.bare && !o.of && +o.num >= 10 && !o.hp) o.hpOrNum = true;
  return o;
}
/* The search list the daily check writes: every card's name, HP, attacks and abilities. Loaded once, when a search needs it. */
let FIND = null, findP = null;
const findIndex = () => findP || (findP = getJSON(new URL('data/find.json', location.href).href, 20000).then(j => (FIND = j && typeof j === 'object' ? j : null)).catch(() => { findP = null; return null; }));
function findEntry(setId, num) {
  const S = FIND?.[setId]; if (!S) return null;
  let e = S.c[num];
  if (e == null) { const k = numK(num); for (const x in S.c) if (numK(x) === k) { e = S.c[x]; num = x; break; } }
  if (e == null) return null;
  const [name, hp, mv, id, img] = e.split('|');
  const tp = /^p\d+$/.test(img || '') ? `https://tcgplayer-cdn.tcgplayer.com/product/${img.slice(1)}_200w.jpg` : '';
  return { localId: num, name, hp: +hp || 0, moves: mv ? mv.split('~') : [], id: id || setId + '-' + num, image: img === '-' ? '' : tp || img || (S.b ? S.b + num : '') };
}
/* Does one card fit the search? Every word has to land somewhere: name, attack or ability, set, illustrator, rarity, color… */
/* Cards of one set that only TCGplayer lists, from the search list, ready to open and add. */
function gapEntries(sid) {
  const S = FIND?.[sid]; if (!S?.g) return [];
  const keys = Object.keys(S.c), width = keys.find(k => /^0\d/.test(k))?.length || 0, known = new Set(keys.map(numK));
  const m = SETMETA[sid] || {};
  return S.g.map(row => {
    const [n, v, name, p, r] = row.split('|');
    if (!v && known.has(numK(n))) return null;
    const [id, num] = gapCid(sid, n, v, name, width);
    const nm = v && v !== name ? `${name} (${v})` : name, img = `https://tcgplayer-cdn.tcgplayer.com/product/${+p}_200w.jpg`;
    if (!cards.has(id) && !EXTRA.has(id)) EXTRA.set(id, { id, name: nm, num, setId: sid, setName: m.name || setName(sid) || '', official: m.official || 0, serie: m.serie || SETINFO[sid]?.s || '', serieName: m.serieName || SETINFO[sid]?.sn || '', setDate: m.date || setDateOf(sid), img, dex: [], types: [], cat: '', rarity: '', illus: '', variants: { normal: true }, price: null, priceAt: today() });
    return { id, localId: num, name: nm, image: img, setId: sid, gap: true, rarity: r || v || '' };
  }).filter(Boolean);
}
/* Close enough for a misspelling: one letter off in short words, two in long ones ("palia" finds Palkia). */
function nearWord(w, hay) {
  if (w.length < 4) return false;
  const max = w.length >= 7 ? 2 : 1;
  const dist = (a, b) => { let prev = Array.from({ length: b.length + 1 }, (_, i) => i); for (let i = 1; i <= a.length; i++) { const cur = [i]; for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); prev = cur; } return prev[b.length]; };
  return hay.split(' ').some(h => h && Math.abs(h.length - w.length) <= max + 3 && (dist(w, h) <= max || (h.length > w.length + max && dist(w, h.slice(0, w.length)) <= max)));
}
function cardMatches(o, c) {
  const e = c.gap ? null : findEntry(c.setId, c.num);
  const hp = e?.hp || c.hp || 0, num = numK(c.num);
  if (o.set && c.setId !== o.set.id) return false;
  if (o.hp && hp !== o.hp) return false;
  if (o.num) {
    const isNum = num.toLowerCase() === numK(o.num).toLowerCase();
    if (!(isNum || (o.hpOrNum && hp === +o.num))) return false;
  }
  if (!o.words.length) return true;
  const sm = SETMETA[c.setId], si = SETINFO[c.setId];
  const hay = ' ' + norm([c.name, e?.name, ...(e?.moves || []), ...(c.moves || []), sm?.name || setName(c.setId), c.setId, si?.a, ...(c.extra || [])].filter(Boolean).join(' ')) + ' ';
  const hit = w => hay.includes(' ' + w) || (o.fuzzy && !/\d/.test(w) && nearWord(w, hay));
  if (o.loose && o.words.length > 1) { const nm = ' ' + norm([c.name, e?.name].join(' ')) + ' ', n = o.words.filter(hit).length; return n >= o.words.length - 1 && o.words.some(w => nm.includes(' ' + w)); }
  return o.words.every(hit);
}
/* Every card that fits, from the search list. Best fits first: the name says it all, then newest sets. */
function searchIndex(o) {
  const out = [];
  for (const sid in FIND) {
    if (POCKET.test(sid) || FOLDED[sid] || (o.set && sid !== o.set.id)) continue;
    for (const num in FIND[sid].c) {
      const e = findEntry(sid, num);
      if (!cardMatches(o, { setId: sid, num, name: e.name })) continue;
      const nm = ' ' + norm(e.name) + ' ';
      out.push({ id: e.id, localId: num, name: e.name, image: e.image, _n: o.words.filter(w => nm.includes(' ' + w)).length, _d: realDate(sid), _m: e.moves });
    }
    for (const g of gapEntries(sid)) {
      if (!cardMatches(o, { setId: sid, num: g.localId, name: g.name, gap: true, extra: [g.rarity] })) continue;
      const nm = ' ' + norm(g.name) + ' ';
      out.push(Object.assign(g, { _n: o.words.filter(w => nm.includes(' ' + w)).length, _d: realDate(sid), _m: [] }));
    }
  }
  return out.sort((a, b) => b._n - a._n || a._d.localeCompare(b._d) * -1 || (parseInt(a.localId) || 0) - (parseInt(b.localId) || 0));
}
function numVariants(num) {
  const m = String(num).match(/^([A-Z]*)(\d+)([A-Z]?)$/i); if (!m) return [num];
  const d = String(+m[2]); return [...new Set([m[1] + d + m[3], m[1] + d.padStart(2, '0') + m[3], m[1] + d.padStart(3, '0') + m[3]])];
}
async function runSearch(q) {
  q = q.trim(); const out = $('#sres'); if (!out) return;
  if (q.length < 2) { out.innerHTML = ''; return; }
  out.innerHTML = `<p class="hint pad"><span class="spin"></span> ${W.searching}</p>`;
  try {
    await Promise.all([allSets().catch(() => {}), setInfoP, Promise.race([findIndex(), new Promise(r => setTimeout(r, 6000))])]);
    if (!FIND) findIndex().then(j => { if (j && $('#sq')?.value.trim() === q) runSearch(q); });
    const o = parseQuery(q);
    const nums = o.num ? numVariants(o.num) : [];
    let list, moveHit = '';
    let near = false;
    if (FIND) {
      list = searchIndex(o);
      if (!list.length && o.words.length) { o.fuzzy = true; list = searchIndex(o); near = list.length > 0; }
      // Still nothing: let one word miss ("palkia x gold" finds Palkia LV.X), best fits first.
      if (!list.length && o.words.length > 1) { o.loose = true; list = searchIndex(o); near = list.length > 0; o.loose = false; }
      // Words that aren't in the card's name were found in an attack or ability: say which.
      const top = list[0];
      if (top && top._n < o.words.length) { const nm = ' ' + norm(top.name) + ' '; const rest = o.words.filter(w => !nm.includes(' ' + w)); moveHit = (top._m || []).find(m => rest.every(w => (' ' + norm(m) + ' ').includes(' ' + w))) || ''; if (moveHit) o.name = o.words.filter(w => nm.includes(' ' + w)).join(' '); }
    } else if (!o.name && o.set) {
      const sd = await setDetail(o.set.id);
      list = (sd?.cards || []).map(c => Object.assign({}, c, { id: c.id }));
      if (nums.length) list = list.filter(c => nums.includes(String(c.localId).toUpperCase()));
      if (o.hp) { const full = await Promise.all(list.slice(0, 60).map(c => api('cards/' + encodeURIComponent(c.id)).catch(() => null))); list = list.filter((c, i) => !full[i] || full[i].hp === o.hp); }
    } else {
      const p = [];
      if (o.name) p.push('name=' + encodeURIComponent(o.name));
      if (o.hp) p.push('hp=eq:' + o.hp);
      if (nums.length) p.push('localId=' + nums.map(encodeURIComponent).join('|'));
      if (!p.length) { out.innerHTML = `<p class="hint pad">${W.noResults}</p>`; return; }
      list = await api('cards?' + p.join('&'));
      if (!Array.isArray(list)) list = [];
      if (o.set) list = list.filter(c => setIdOf(c.id) === o.set.id);
    }
    list = FIND ? list : (await withPictures(list)).filter(holdable); // the search list keeps cards with no picture too: you can add your own
    if (o.of && !FIND) list = list.filter(c => { const sx = (SETS || []).find(x => x.id === setIdOf(c.id)); const of = parseInt(o.of.replace(/\D/g, '')); return !sx || /[A-Z]/.test(o.of) || sx.official === of || sx.total === of; });
    if ($('#sq')?.value.trim() !== q) return;
    const tags = [o.name && W.qName(o.name), o.hp && W.qHP(o.hp), o.set && W.qSet(o.set.name), moveHit && W.qMove(moveHit), o.num && (o.hpOrNum ? W.qNumOrHP(o.num) : W.qNum(o.num + (o.of ? '/' + o.of : '')))].filter(Boolean);
    out.innerHTML = (tags.length > 1 || moveHit ? `<div class="understood">${tags.map(t => `<span>${esc(t)}</span>`).join('')}</div>` : '') +
      (list.length ? `<p class="hint" style="padding:0 18px 6px">${near ? W.nearResults(list.length) : W.results(list.length)}</p>` + (FIND ? list : list.slice().reverse()).slice(0, 150).map(c => resultRow(c)).join('') : `<p class="hint pad">${W.noResults}</p>`);
  } catch (e) { out.innerHTML = `<p class="hint pad">${W.offline}</p>`; }
}
function recentSets() {
  const seen = new Map(); for (const c of owned().sort((a, b) => (b.added || 0) - (a.added || 0))) if (!seen.has(c.setId) && seen.size < 4) seen.set(c.setId, c.setName);
  return seen.size ? `<p class="mono mute" style="margin-top:14px">${W.recentSets}</p><div class="chips" style="margin-top:6px">${[...seen].map(([id, n]) => `<button class="chip" data-fill="${esc(id)}">${esc(n)}</button>`).join('')}</div>` : '';
}
function resultRow(c) {
  const mine = cards.get(c.id), n = mine?.copies?.length || 0, sid = setIdOf(c.id);
  return `<div class="lr" style="cursor:default"><button class="tile" data-card="${esc(c.id)}" style="width:42px">${cardFace(c, { heart: false })}</button><button class="tile" data-card="${esc(c.id)}"><h3>${esc(c.name)}</h3><span class="mono mute">${esc(setName(sid) || sid)} · ${esc(c.localId)}</span></button>
    <span class="row">${n ? `<span class="own">${W.have(n)}</span>` : ''}<button data-quick="${esc(c.id)}" aria-label="Add one" style="min-height:36px;padding:4px 10px">+</button></span></div>`;
}

/* ---------- scanning: read the name and number, find the card ---------- */
let worker = null, stream = null, running = false, feedImg = null, scanSession = 0, scanPaused = false, busy = false;
async function reader() {
  if (!worker) {
    if (!window.Tesseract) await new Promise(r => { const t = setInterval(() => { if (window.Tesseract) { clearInterval(t); r(); } }, 100); });
    worker = await Tesseract.createWorker('eng', 1, { workerPath: 'vendor/tesseract/worker.min.js', corePath: 'vendor/tesseract', langPath: 'vendor/tesseract', gzip: true, workerBlobURL: false });
  }
  return worker;
}
function guideBox() {
  if (trk.sure && trk.vbox) return Object.assign({}, trk.vbox);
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
/* A strip of the card, stretched to full contrast so dim rooms still read.
   flip: for light type on dark art, keep only the brightest marks and turn them dark. */
function strip(box, fx, fy, fw, fh, outH, flip) {
  const sw = box.w * fw, sh = box.h * fh, k = outH / sh;
  const c = document.createElement('canvas'); c.width = Math.round(sw * k); c.height = outH;
  const x = c.getContext('2d', { willReadFrequently: true });
  x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
  blit(x, box.src, box.x + box.w * fx, box.y + box.h * fy, sw, sh, 0, 0, c.width, c.height);
  try {
    const im = x.getImageData(0, 0, c.width, c.height), p = im.data, hist = new Uint32Array(256);
    for (let i = 0; i < p.length; i += 4) { const v = (p[i] * 299 + p[i + 1] * 587 + p[i + 2] * 114) / 1000 | 0; p[i] = v; hist[v]++; }
    const n = p.length / 4; let lo = 0, hi = 255, acc = 0;
    for (let v = 0; v < 256; v++) { acc += hist[v]; if (acc > n * 0.03) { lo = v; break; } }
    acc = 0; for (let v = 255; v >= 0; v--) { acc += hist[v]; if (acc > n * 0.03) { hi = v; break; } }
    const g = 255 / Math.max(24, hi - lo);
    for (let i = 0; i < p.length; i += 4) { let v = Math.max(0, Math.min(255, (p[i] - lo) * g)); if (flip) v = v > 185 ? 0 : 255; p[i] = p[i + 1] = p[i + 2] = v; }
    x.putImageData(im, 0, 0);
  } catch (e) {}
  return c;
}
function lev(a, b) {
  const m = a.length, n = b.length; if (!m || !n) return m + n;
  let prev = Array.from({ length: n + 1 }, (_, i) => i);
  for (let i = 1; i <= m; i++) { const cur = [i]; for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); prev = cur; }
  return prev[n];
}
const sim = (a, b) => (!a || !b) ? 0 : 1 - lev(a, b) / Math.max(a.length, b.length);
/* How well a card name shows up in what the camera read. */
function nameScore(cardName, text) {
  const words = norm(text).split(' ').filter(Boolean), want = norm(cardName).split(' ').filter(Boolean);
  if (!words.length || !want.length) return 0;
  let best = 0;
  for (let len = 1; len <= Math.min(4, words.length); len++) for (let i = 0; i + len <= words.length; i++) {
    const s = sim(words.slice(i, i + len).join(' '), want.join(' '));
    const s1 = sim(words.slice(i, i + len).join(' '), want[0]) * (want.length > 1 ? 0.92 : 1);
    best = Math.max(best, s, s1);
  }
  return best;
}
/* "58/102", "SVI EN 058/198", "SWSH050", "SVP 012", "TG12/TG30" */
function readNumber(t) {
  const up = String(t).toUpperCase().replace(/[O]/g, '0');
  const g = up.match(/\b(TG|GG|SV|RC)\s*(\d{1,3})\s*\/\s*(TG|GG|SV|RC)\s*(\d{1,3})/);
  if (g) return { num: g[1] + g[2], total: 0, sub: g[1] };
  const m = up.match(/(\d{1,3})\s*[\/|\\]\s*(\d{2,3})/) || up.match(/(?<![A-Z0-9])(\d{1,3})\s*[1LI]\s*([1-9]\d{1,2})(?![A-Z0-9])/);
  if (m) return { num: String(+m[1]), total: +m[2] };
  const p = up.match(/\b(SWSH|SVP|SV|SM|XY|BW|DP|HGSS)\s*-?\s*(\d{1,3})\b/);
  if (p) return { promo: p[1], num: p[2] };
  /* The slash was lost: 4102 is most likely 4/102. */
  for (const r of [...up.matchAll(/(?<![A-Z0-9])(\d{3,6})(?![A-Z0-9])/g)].reverse()) for (const tl of [3, 2]) { const a = r[1].slice(0, -tl), b = r[1].slice(-tl); if (a && a.length <= 3 && b[0] !== '0' && +b <= 350 && !/^(19|20)\d\d$/.test(r[1]) && +a <= +b + 60) return { num: String(+a), total: +b, loose: true }; }
  return null;
}
const PROMO = { SWSH: 'swshp', SVP: 'svp', SV: 'svp', SM: 'smp', XY: 'xyp', BW: 'bwp', DP: 'dpp', HGSS: 'hgssp' };
/* Hit points: "60 HP" on older cards, "HP 60" on newer ones. */
function readHP(t) { const m = String(t).toUpperCase().replace(/O/g, '0').replace(/H\s*[PFR]\b/g, 'HP').match(/(\d{2,3})\s*HP|HP\s*(\d{2,3})/); const v = m && +(m[1] || m[2]); return v && v >= 30 && v <= 400 && v % 10 === 0 ? v : 0; }
function readIllus(t) { const m = String(t).match(/Il+us\.?\s*([A-Za-z][A-Za-z .'-]{2,30})/i); return m ? m[1].replace(/\s+[\d\W].*$/, '').trim() : ''; }
/* Digital-only cards from the phone game have no card to hold. */
const POCKET = /^(A\d+[a-z]?|B\d+[a-z]?|P-A|P-B)$/i;
const holdable = c => c && c.image && !POCKET.test(setIdOf(c.id));

/* A tiny fingerprint of a picture: 16 by 22 greys, evened out for light. */
function sigOf(src, x, y, w, h) {
  const c = document.createElement('canvas'); c.width = 16; c.height = 22;
  const g = c.getContext('2d', { willReadFrequently: true }); blit(g, src, x, y, w, h, 0, 0, 16, 22);
  const p = g.getImageData(0, 0, 16, 22).data, v = new Float32Array(352); let m = 0;
  for (let i = 0; i < 352; i++) { v[i] = (p[i * 4] * 3 + p[i * 4 + 1] * 6 + p[i * 4 + 2]) / 10; m += v[i]; }
  m /= 352; let sd = 0; for (let i = 0; i < 352; i++) { v[i] -= m; sd += v[i] * v[i]; }
  sd = Math.sqrt(sd / 352) || 1; for (let i = 0; i < 352; i++) v[i] /= sd;
  return v;
}
/* The card's overall color (Meowth is white, Alolan Meowth dark, Galarian Meowth steel gray): red, green and blue shares plus brightness. */
function colOf(src, x, y, w, h) {
  const c = document.createElement('canvas'); c.width = 12; c.height = 16;
  const g = c.getContext('2d', { willReadFrequently: true }); blit(g, src, x, y, w, h, 0, 0, 12, 16);
  const p = g.getImageData(0, 0, 12, 16).data; let r = 0, gg = 0, b = 0;
  for (let i = 0; i < p.length; i += 4) { r += p[i]; gg += p[i + 1]; b += p[i + 2]; }
  const n = p.length / 4, s = (r + gg + b) || 1;
  return [r / s, gg / s, b / s, (r + gg + b) / n / 765];
}
const colCache = new Map();
const sigCache = new Map();
function sigOfCard(c) {
  if (sigCache.has(c.id)) return sigCache.get(c.id);
  const p = new Promise(ok => {
    const src = imgOf(c.image || c.img, 'low'); if (!src) return ok(null);
    const i = new Image(); i.crossOrigin = 'anonymous';
    i.onload = () => { try { const v = sigOf(i, 0, 0, i.naturalWidth, i.naturalHeight); colCache.set(c.id, colOf(i, 0, 0, i.naturalWidth, i.naturalHeight)); ok(v); } catch (e) { ok(null); } };
    i.onerror = () => ok(null); i.src = src;
  });
  sigCache.set(c.id, p); return p;
}
const within = (p, ms) => Promise.race([p, new Promise(r => setTimeout(() => r(null), ms))]);
/* Compare the camera picture with each candidate. Returns them closest first, and whether the first is a clear winner. */
async function byPicture(list, box) {
  if (!box || list.length < 2 || list.length > 60) return { list, clear: false };
  let cam, camC; try { cam = sigOf(box.src, box.x, box.y, box.w, box.h); camC = colOf(box.src, box.x, box.y, box.w, box.h); } catch (e) { return { list, clear: false }; }
  // Shape of the picture, plus its color: look-alike forms of one Pokémon differ most in color.
  const colD = id => { const k = colCache.get(id); if (!k) return 0; return (Math.abs(k[0] - camC[0]) + Math.abs(k[1] - camC[1]) + Math.abs(k[2] - camC[2])) * 4 + Math.abs(k[3] - camC[3]) * 0.6; };
  const scored = await within(Promise.all(list.map(async c => { const s = await sigOfCard(c); if (!s) return { c, d: 9 }; let d = 0; for (let i = 0; i < 352; i++) d += Math.abs(s[i] - cam[i]); return { c, d: d / 352 + colD(c.id) }; })), 4000);
  if (!scored) return { list, clear: false };
  scored.sort((a, b) => a.d - b.d);
  return { list: scored.map(x => x.c), clear: scored[0].d < 0.75 && scored[0].d < scored[1].d * 0.88 };
}

/* Regional forms print the region before the name: "Alolan Meowth", "Galarian Meowth". */
const FORMS = ['alolan', 'galarian', 'hisuian', 'paldean'];
const regionRead = t => { const ws = norm(t).split(' '); return FORMS.find(r => ws.some(w => w.length >= 5 && sim(w, r) >= 0.72)) || ''; };
const regionOfName = n => FORMS.find(r => norm(n).split(' ').includes(r)) || '';
function byRegion(list, reg) {
  // Region word read: only that form. Not read: keep every form (the word is easy to miss), plain one first; color and picture decide.
  if (!reg) return list.filter(c => !regionOfName(c.name)).concat(list.filter(c => regionOfName(c.name)));
  const keep = list.filter(c => regionOfName(c.name) === reg);
  return keep.length ? keep : list;
}
async function identify(nameText, numText, box, numOnly) {
  if (scanSet) return identifyInSet(nameText, numText, box, numOnly);
  const reg = regionRead(nameText);
  const n = readNumber(numText), hp = readHP(nameText + ' ' + numText), illus = readIllus(numText);
  const sets = await allSets();
  let cands = [];
  if (n?.total) {
    const ss = sets.filter(s => (s.official === n.total || s.total === n.total) && !POCKET.test(s.id)).slice(-14);
    const got = await Promise.all(ss.map(s => api(`sets/${encodeURIComponent(s.id)}/${encodeURIComponent(n.num)}`).catch(() => null).then(d => d || api(`sets/${encodeURIComponent(s.id)}/${pad3(n.num)}`).catch(() => null))));
    cands = got.filter(Boolean);
  } else if (n?.promo) {
    const d = await api(`sets/${PROMO[n.promo]}/${n.promo}${pad3(n.num)}`).catch(() => null);
    if (d) cands = [d];
  }
  cands = cands.map(d => ({ d, s: nameScore(d.name, nameText) + (hp && d.hp === hp ? 0.15 : 0) + (reg && regionOfName(d.name) !== reg ? -0.3 : 0) })).sort((a, b) => b.s - a.s);
  if (cands.length && (cands[0].s >= 0.7 || (cands.length === 1 && cands[0].s >= 0.45))) return { best: cands[0].d, others: cands.slice(1).filter(x => x.s >= 0.5).map(x => x.d) };
  // Only the number was read (say, the camera was close on the corner): one match is it, a few are choices.
  if (numOnly && cands.length) {
    const ds = cands.map(x => x.d).filter(holdable);
    if (ds.length === 1) return { best: ds[0], others: [] };
    if (ds.length) return { pick: ds.slice(0, 24), name: '', hp, total: ds.length, num: n.num + (n.total ? '/' + n.total : '') };
  }
  // No clear number: find the name, then narrow by HP, illustrator, number and the picture itself.
  const dex = DEX || await dexList().catch(() => []);
  let bestName = '', bs = 0;
  for (const nm of dex) { const s = nameScore(nm, nameText); if (s > bs) { bs = s; bestName = nm; } }
  if (bs < 0.78) return null;
  const q = 'cards?name=' + encodeURIComponent(bestName);
  const nums = n?.num ? numVariants(n.num) : [];
  // Cards only TCGplayer lists (like the Classic Collection) are in the search list, not the card list: add them as choices.
  await Promise.race([findIndex(), new Promise(r => setTimeout(r, 3000))]);
  const gapC = FIND ? searchIndex({ words: norm(bestName).split(' '), hp: 0, num: '', set: null }).filter(c => c.gap) : [];
  // "Palkia LV.X" read in full: that special card (and others like it) go first, to tap.
  const fullName = c => { const want = norm(c.name.replace(/\s*\([^)]*\)\s*$/, '')), ws = norm(nameText).split(' ').filter(Boolean), n = want.split(' ').length; let b = 0; for (let i = 0; i + n <= ws.length; i++) b = Math.max(b, sim(ws.slice(i, i + n).join(' '), want)); return b; };
  const gapHit = gapC.filter(c => norm(c.name.replace(/\s*\([^)]*\)\s*$/, '')) !== norm(bestName) && fullName(c) >= 0.8);
  if (gapHit.length) return { pick: gapHit.concat(gapC.filter(c => !gapHit.includes(c))).slice(0, 24), name: bestName, hp, total: gapC.length };
  const tries = [];
  if (hp && nums.length) tries.push(`${q}&hp=eq:${hp}&localId=${nums.map(encodeURIComponent).join('|')}`);
  if (hp && illus) tries.push(`${q}&hp=eq:${hp}&illustrator=${encodeURIComponent(illus)}`);
  if (hp) tries.push(`${q}&hp=eq:${hp}`);
  if (nums.length) tries.push(`${q}&localId=${nums.map(encodeURIComponent).join('|')}`);
  tries.push(q);
  for (const p of tries) {
    let list = await api(p).catch(() => null);
    if (!Array.isArray(list)) continue;
    list = byRegion((await withPictures(list)).filter(holdable).reverse().concat(gapC), reg);
    if (!list.length) continue;
    const pic = await byPicture(list, box);
    if (pic.list[0]?.gap) return { pick: pic.list.slice(0, 24), name: bestName, hp, total: list.length };
    if (list.length === 1 || pic.clear) { const d = await api('cards/' + encodeURIComponent(pic.list[0].id)).catch(() => null); if (d) return { best: d, others: pic.list.slice(1, 6) }; }
    return { pick: pic.list.slice(0, 24), name: bestName, hp, total: list.length };
  }
  if (gapC.length) { const pic = await byPicture(gapC, box); return { pick: pic.list.slice(0, 24), name: bestName, hp, total: gapC.length }; }
  return null;
}
/* Scan only one set (say, a pack you're opening): match against that set's own card list. */
let scanSet = sessionStorage.getItem('cs.scanset') || '';
const scanSetCache = new Map();
const scanSetLabel = () => scanSet ? W.scanSetOn(setName(scanSet) || SETMETA[scanSet]?.name || scanSet) : W.scanSetAny;
async function scanSetList(id) {
  if (scanSetCache.has(id)) return scanSetCache.get(id);
  const s = await setDetail(id).catch(() => null); if (!s) return [];
  const main = (s.cards || []).filter(c => c && !POCKET.test(setIdOf(c.id))).map(c => c.image ? c : Object.assign({}, c, { image: tcgPic(id, c.localId) }));
  const gaps = await fillGaps(id, s, main).catch(() => []);
  const base = n => String(n || '').split(/:| - | Trainer Gallery| Galarian Gallery| Shiny Vault| Classic Collection/)[0].trim().toLowerCase();
  const partners = (await allSets().catch(() => [])).filter(x => x.id !== id && base(x.name) && base(x.name) === base(s.name) && !POCKET.test(x.id) && !FOLDED[x.id]);
  const more = [];
  for (const x of partners.slice(0, 4)) { const d = await setDetail(x.id).catch(() => null); if (d) more.push(...(d.cards || []).map(c => c.image ? c : Object.assign({}, c, { image: tcgPic(x.id, c.localId) }))); }
  const own = [...cards.values()].filter(c => (c.custom || c.moved) && c.setId === id).map(c => ({ id: c.id, localId: c.num, name: c.name, image: c.img, custom: true }));
  const list = main.concat(gaps, more).filter(c => c.image).concat(own);
  scanSetCache.set(id, list);
  return list;
}
async function identifyInSet(nameText, numText, box, numOnly) {
  const list = await scanSetList(scanSet); if (!list.length) return null;
  const reg = regionRead(nameText), n = readNumber(numText);
  const full = async c => EXTRA.has(c.id) ? null : await api('cards/' + encodeURIComponent(c.id)).catch(() => null);
  const done = async (hits, name) => {
    if (!hits.length) return null;
    const pic = await byPicture(hits, box);
    if (hits.length === 1 || pic.clear) { const d = await full(pic.list[0]); if (d) return { best: d, others: pic.list.slice(1, 6) }; }
    return { pick: pic.list.slice(0, 24), name, hp: 0, total: hits.length, num: n ? n.num + (n.total ? '/' + n.total : '') : '' };
  };
  // The number is the surest thing inside one set.
  if (n?.num) {
    const want = numVariants(n.num).map(v => String(v).replace(/^0+(?=\d)/, '').toUpperCase());
    const hits = list.filter(c => want.includes(String(c.localId).replace(/^0+(?=\d)/, '').toUpperCase()));
    if (hits.length) {
      const named = hits.map(c => ({ c, s: nameScore(c.name, nameText) })).filter(x => x.s >= 0.5).sort((a, b) => b.s - a.s).map(x => x.c);
      return done(named.length ? named : hits, '');
    }
  }
  if (numOnly) return null;
  // Then the name, with more room for misreads, since there are far fewer cards to mix up.
  const sc = list.map(c => ({ c, s: nameScore(c.name.replace(/\s*\([^)]*\)\s*$/, ''), nameText) })).sort((a, b) => b.s - a.s);
  if (!sc.length || sc[0].s < 0.6) return null;
  const top = sc[0].s, hits = byRegion(sc.filter(x => x.s >= top - 0.05).map(x => x.c), reg);
  return done(hits, hits[0].name);
}
function scanSetSheet() {
  let el = $('#scan .setpick');
  if (!el) { el = document.createElement('div'); el.className = 'setpick'; $('#scan').appendChild(el); }
  scanPaused = true;
  const recent = [...new Set([...cards.values()].filter(c => c.copies.length).sort((a, b) => Math.max(...b.copies.map(k => k.at || 0)) - Math.max(...a.copies.map(k => k.at || 0))).map(c => c.setId).filter(Boolean))].slice(0, 5);
  el.innerHTML = `<div class="dh"><h2>${W.scanSetTitle}</h2><button class="menu" data-act="scansetclose" aria-label="${W.close}">✕</button></div>
   <div class="db"><p class="hint">${W.scanSetHint}</p><label class="search" style="margin:0"><span aria-hidden="true">⌕</span><input id="ssq" type="search" placeholder="${W.findSet}" autocomplete="off" autocorrect="off" spellcheck="false"></label>
   <div id="sslist"></div></div>`;
  const draw = () => {
    const q = norm($('#ssq').value || ''), sets = (SETS || []).filter(x => !POCKET.test(x.id) && !FOLDED[x.id]);
    const hit = x => !q || q.split(' ').every(w => (' ' + norm([x.name, x.id, SETINFO[x.id]?.a, setDateOf(x.id).slice(0, 4)].join(' ')) + ' ').includes(' ' + w));
    const row = x => `<button class="lr" style="grid-template-columns:1fr auto" data-scanseton="${esc(x.id)}" aria-pressed="${scanSet === x.id}"><div><h3>${esc(x.name)}</h3><span class="mono mute">${esc([SETINFO[x.id]?.a, setDateOf(x.id).slice(0, 4)].filter(Boolean).join(' · '))}</span></div><span>${scanSet === x.id ? '✓' : ''}</span></button>`;
    const shown = q ? sets.filter(hit).slice(0, 40) : sets.filter(x => recent.includes(x.id)).sort((a, b) => recent.indexOf(a.id) - recent.indexOf(b.id)).concat(sets.filter(x => !recent.includes(x.id)).sort((a, b) => setDateOf(b.id).localeCompare(setDateOf(a.id))).slice(0, 30));
    $('#sslist').innerHTML = `<button class="lr" style="grid-template-columns:1fr auto" data-scanseton="" aria-pressed="${!scanSet}"><div><h3>${W.scanSetAny}</h3></div><span>${scanSet ? '' : '✓'}</span></button>${shown.map(row).join('')}`;
  };
  allSets().then(draw).catch(draw); draw();
  $('#ssq').oninput = draw;
}
function setScanSet(id) {
  scanSet = id || ''; sessionStorage.setItem('cs.scanset', scanSet);
  $('#scan .setpick')?.remove();
  const b = $('#scan .setb'); if (b) { b.textContent = scanSetLabel(); b.classList.toggle('on', !!scanSet); }
  if (scanSet) scanSetList(scanSet).catch(() => {});
  scanPaused = false; resumeScan();
}
/* The top of the card (name + HP) does most of the work; the small print at the bottom only breaks ties. */
async function readTop(box, careful) {
  const w = await reader();
  await w.setParameters({ tessedit_pageseg_mode: '6' });
  const bands = careful ? [[-0.04, 0.22, 320], [-0.07, 0.3, 360], [0, 0.14, 300]] : [[-0.04, 0.22, 230]];
  let t = '';
  for (const [fy, fh, H] of bands) t += (await w.recognize(strip(box, -0.04, fy, 1.08, fh, H))).data.text + '\n';
  return t;
}
async function readBottom(box, careful) {
  const w = await reader();
  // The small print sits anywhere in a tall corner band, so read it as scattered text.
  await w.setParameters({ tessedit_pageseg_mode: '11' });
  const H = careful ? 480 : 360;
  const parts = [];
  for (const [fx, fw] of [[-0.03, 0.58], [0.45, 0.58]]) parts.push((await w.recognize(strip(box, fx, 0.8, fw, 0.25, H))).data.text);
  let bot = parts.join('\n');
  if (careful && !readNumber(bot)) {
    await w.setParameters({ tessedit_pageseg_mode: '6' });
    for (const [fy, fh, flip] of [[0.86, 0.13], [0.9, 0.12], [0.86, 0.13, true]]) {
      for (const [fx, fw] of [[0.45, 0.58], [-0.03, 0.58]]) bot += '\n' + (await w.recognize(strip(box, fx, fy, fw, fh, 260, flip))).data.text;
      if (readNumber(bot)) break;
    }
  }
  return bot;
}
/* Read everything in the frame as scattered text, for when the card is held close or only part of it shows. */
async function readWhole(box) {
  const w = await reader();
  await w.setParameters({ tessedit_pageseg_mode: '11' });
  // The whole picture, not just the frame: the number may sit just outside it.
  const [VW, VH] = srcSize(box.src), all = VW && VH ? { src: box.src, x: 0, y: 0, w: VW, h: VH } : box, H = Math.min(1600, Math.max(900, all.h));
  let t = (await w.recognize(strip(all, 0, 0, 1, 1, H))).data.text;
  if (!readNumber(t)) t += '\n' + (await w.recognize(strip(box, 0, 0, 1, 1, 1000))).data.text;
  if (!readNumber(t)) t += '\n' + (await w.recognize(strip(all, 0, 0, 1, 1, H, true))).data.text;
  return t;
}
// Name + HP + picture first. Only if that leaves more than one card, read the bottom corners too.
async function readAndFind(box, careful, top) {
  const nameText = top || await readTop(box, careful);
  const first = await identify(nameText, '', box);
  if (first?.best) return first;
  const bot = await readBottom(box, careful);
  const second = await identify(nameText, bot, box);
  if (second?.best || second?.pick || !careful) return second?.best ? second : second || first;
  // Nothing yet: read the whole frame for a number like 4/102.
  const whole = await readWhole(box);
  if (readNumber(whole)) { const third = await identify(nameText + '\n' + whole, whole, box, true); if (third) return third; }
  return first;
}
let lastKey = '', stable = 0, misses = 0, present = '', pickTries = 0, lastCareful = 0, carefulId = '';
const nameKey = t => norm(String(t).split('\n').filter(l => /[a-z]{3}/i.test(l)).slice(0, 2).join(' ')).replace(/\b\w{1,2}\b/g, '').trim();
/* A name that clearly reads as a real one (in the chosen set, or any Pokémon) doesn't need a second look before searching. */
function clearName(t) {
  const list = scanSet && scanSetCache.get(scanSet);
  if (list) return list.some(c => nameScore(c.name.replace(/\s*\([^)]*\)\s*$/, ''), t) >= 0.8);
  return !!DEX && DEX.some(nm => nm && nameScore(nm, t) >= 0.88);
}
async function tick() {
  if (busy) return;
  const box = guideBox();
  if (!box.w || (!feedImg && !$('#video').videoWidth)) return;
  const w = await reader();
  await w.setParameters({ tessedit_pageseg_mode: '6' });
  const top = await w.recognize(strip(box, -0.04, -0.04, 1.08, 0.22, 280));
  const key = nameKey(top.data.text);
  if (key.length < 3) {
    if (++misses >= 3) { present = ''; lastKey = ''; stable = 0; flash(''); }
    // A card is in view (or something fills the frame) but the name won't read: try the slow, careful read every few seconds.
    if (misses >= 4 && Date.now() - lastCareful > 3500) {
      lastCareful = Date.now(); scanMsg(W.reading);
      const res = await readAndFind(box, true);
      if (!running || busy || scanPaused) return;
      if (res?.best) { if (res.best.id === carefulId) return; carefulId = res.best.id; await foundIt(res.best, res.others, true); }
      else if (res?.pick) { present = 'careful'; misses = 0; flash('unsure'); buzz(false); showPick(res.pick, res.name, res); }
    }
    return;
  }
  misses = 0; carefulId = '';
  if (present && sim(key, present) >= 0.65) return; // the same card is still in view
  stable = sim(key, lastKey) >= 0.65 ? stable + 1 : 1; lastKey = key;
  if (stable < 2 && !clearName(top.data.text)) return;
  scanMsg(W.reading);
  const res = await readAndFind(box, pickTries > 0, pickTries > 0 ? '' : top.data.text);
  if (!running || busy) return;
  if (res?.best) { present = key; pickTries = 0; await foundIt(res.best, res.others, true); }
  else if (res?.pick && ++pickTries >= 2) { present = key; pickTries = 0; flash('unsure'); buzz(false); showPick(res.pick, res.name, res); }
  else if (!res && stable >= 2 && Date.now() - lastCareful > 3500) {
    // The quick read keeps failing on the same thing: try the slow, careful read (it also looks for the number anywhere).
    lastCareful = Date.now();
    const r2 = await readAndFind(box, true);
    if (!running || busy || scanPaused) return;
    if (r2?.best) { if (r2.best.id === carefulId) return; carefulId = r2.best.id; present = key; await foundIt(r2.best, r2.others, true); }
    else if (r2?.pick) { present = key; flash('unsure'); buzz(false); showPick(r2.pick, r2.name, r2); }
    else scanMsg(W.unsure);
  }
}
let zhWorker = null, ZH = null;
async function zhReader() {
  if (!zhWorker) { await reader(); zhWorker = await Tesseract.createWorker('chi_sim', 1, { workerPath: 'vendor/tesseract/worker.min.js', corePath: 'vendor/tesseract', langPath: 'vendor/tesseract', gzip: true, workerBlobURL: false }); }
  return zhWorker;
}
const ZHFORMS = [['阿罗拉', 'Alolan'], ['伽勒尔', 'Galarian'], ['洗翠', 'Hisuian'], ['帕底亚', 'Paldean'], ['超级', 'Mega']];
/* A Chinese name on the card, turned into the English Pokémon name. */
async function zhName(t) {
  if (!ZH) ZH = await getJSON(new URL('data/zhnames.json', location.href).href, 8000).catch(() => null);
  const dex = DEX || await dexList().catch(() => []);
  const txt = String(t).replace(/\s+/g, ''), han = txt.replace(/[^\u4e00-\u9fff]/g, '');
  if (!ZH || han.length < 2) return null;
  let bi = -1, bs = 0;
  ZH.forEach((z, i) => {
    let sc = han.includes(z) ? 1 + z.length / 10 : 0;
    if (!sc && z.length >= 2) { const a = [...z]; const hit = a.filter(ch => han.includes(ch)).length; sc = hit / a.length >= 0.67 && hit >= 2 ? hit / a.length : 0; }
    if (sc > bs) { bs = sc; bi = i; }
  });
  if (bi < 0 || !dex[bi]) return null;
  const form = ZHFORMS.find(f => han.includes(f[0]));
  const lat = String(t).replace(/[\u4e00-\u9fff]/g, ' '), ex = /(^|[^a-z])ex(?![a-z])/i.test(lat) ? ' ex' : /V\s*MAX/i.test(lat) ? ' VMAX' : /V\s*STAR/i.test(lat) ? ' VSTAR' : '';
  return { en: (form ? form[1] + ' ' : '') + dex[bi] + ex, zh: ZH[bi], n: bi + 1 };
}
function cropPic(box) {
  const k = Math.min(1, 360 / box.w), c = document.createElement('canvas'); c.width = Math.round(box.w * k); c.height = Math.round(box.h * k);
  c.getContext('2d').drawImage(box.src, box.x, box.y, box.w, box.h, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.82);
}
const gemDigits = v => String(v || '').split('/')[0].replace(/\D/g, '');
async function gemRead(box, still) {
  const zw = await zhReader();
  await zw.setParameters({ tessedit_pageseg_mode: '6' });
  const top = (await zw.recognize(strip(box, -0.04, -0.04, 1.08, 0.22, 280))).data.text;
  const bot = await readBottom(box, true);
  const nm = await zhName(top), hp = readHP(top + ' ' + bot), n = readNumber(bot);
  const list = await scanSetList(scanSet);
  let hits = [];
  if (n?.num) hits = list.filter(c => { const d = gemDigits(c.localId); return d && (+d === +n.num || +d.slice(-2) === +n.num); });
  if (nm) { const named = (hits.length ? hits : list).filter(c => nameScore(c.name, nm.en) >= 0.8); if (named.length || !hits.length) hits = named; }
  if (hits.length) {
    const pic = await byPicture(hits, box);
    if (hits.length === 1 || pic.clear) { const d = cards.get(pic.list[0].id) || await ensureCard(pic.list[0].id).catch(() => null); if (d) return { best: d, others: pic.list.slice(1, 6) }; }
    return { pick: pic.list.slice(0, 24), name: nm?.en || '', hp: 0, total: hits.length, num: '' };
  }
  if (!nm && !n?.num && !still) return null;
  return { fresh: { num: n?.num ? n.num + (n.total ? '/' + n.total : '') : '', hp, name: nm?.en || '', zh: nm?.zh || '', pic: cropPic(box), none: !nm && !n?.num } };
}
let gemFresh = null;
function showFresh(f) {
  gemFresh = f; scanPaused = true; flash('unsure'); buzz(false); scanMsg('');
  const bits = [f.name, f.num && W.numberL + ' ' + f.num, f.hp && 'HP ' + f.hp].filter(Boolean).join(' · ');
  $('#scanfoot').innerHTML = `<div class="found">${cardFace({ img: f.pic, name: '' }, { heart: false })}<div><h3>${W.gemNew}</h3><p class="mono mute" style="margin-top:4px">${esc(f.none ? W.gemNoRead : bits)}</p>
   <div class="acts" style="margin-top:8px"><button class="pri" data-act="gemfresh">${W.gemAddIt}</button><button data-act="gemskip">${W.gemSkip}</button></div></div></div>`;
}
async function gemTick() {
  if (Date.now() - lastCareful < 2500) return;
  const box = guideBox();
  if (!box.w || (!feedImg && !$('#video').videoWidth)) return;
  lastCareful = Date.now(); scanMsg(W.reading);
  const r = await gemRead(box);
  if (!running || busy || scanPaused || !r) return;
  if (r.best) { if (r.best.id === carefulId) return; carefulId = r.best.id; await foundIt(r.best, r.others, true); }
  else if (r.pick) { flash('unsure'); buzz(false); showPick(r.pick, r.name, r); }
  else if (r.fresh) showFresh(r.fresh);
}
async function loop(sess) {
  while (running && sess === scanSession) {
    if (!scanPaused && !busy) { try { await (isGem(scanSet) ? gemTick() : tick()); if (!scanPaused && !busy && !$('.guide.hit')) scanMsg(W.pointCard); } catch (e) { scanMsg(navigator.onLine === false ? W.offline : W.pointCard); } }
    await new Promise(r => setTimeout(r, 280));
  }
}
/* The shutter: freeze the picture, then read it slowly and carefully. */
async function shutter() {
  if (busy || !running) return;
  busy = true; scanPaused = false;
  const fr = $('#freeze'), btn = $('.shutter');
  try {
    // Freeze the whole frame exactly as it was on screen (no zooming in), and read the part inside the box.
    const box = guideBox(), [VW, VH] = srcSize(box.src);
    const c = document.createElement('canvas'); c.width = VW; c.height = VH;
    c.getContext('2d').drawImage(box.src, 0, 0, VW, VH);
    const still = { src: c, x: box.x, y: box.y, w: box.w, h: box.h };
    fr.src = c.toDataURL('image/jpeg', 0.85); fr.hidden = false;
    btn.disabled = true; scanMsg(W.readingSlow); $('#scanfoot').innerHTML = '';
    const res = isGem(scanSet) ? await gemRead(still, true) : await readAndFind(still, true);
    if (res?.best) await foundIt(res.best, res.others);
    else if (res?.pick) { buzz(false); showPick(res.pick, res.name, res); }
    else if (res?.fresh) showFresh(res.fresh);
    else { buzz(false); flash('unsure'); scanMsg(W.unsureStill); }
  } catch (e) { scanMsg(navigator.onLine === false ? W.offline : W.unsureStill); }
  finally { if (fr) fr.hidden = true; if (btn) btn.disabled = false; busy = false; present = lastKey; }
}
const scanMsg = t => { const e = $('#scanmsg'); if (e) e.textContent = t; };
const flash = k => { const g = $('.guide'); if (g) g.className = 'guide' + (k ? ' ' + k : ''); const t = $('.track'); if (t) t.classList.toggle('hit', k === 'hit'); };
/* Find the card in the picture, like a card-shaped outline that follows it: strong straight edges left, right, top and bottom,
   around the box, in a card's shape. Runs on a small copy of the picture several times a second. */
const trk = { x: 0, y: 0, w: 0, h: 0, hits: 0, miss: 0, sure: false, vbox: null };
function findCardEdges(g, W0, H0, R) {
  const col = new Float32Array(W0), row = new Float32Array(H0);
  for (let y = Math.max(1, R.y0); y < Math.min(H0 - 1, R.y1); y++) for (let x = Math.max(1, R.x0); x < Math.min(W0 - 1, R.x1); x++) {
    const i = y * W0 + x;
    col[x] += Math.abs(g[i + 1] - g[i - 1]);
    row[y] += Math.abs(g[i + W0] - g[i - W0]);
  }
  const peak = (a, from, to) => { let b = -1, v = 0; for (let i = Math.max(1, Math.ceil(from)); i < Math.min(a.length - 1, to); i++) if (a[i] > v) { v = a[i]; b = i; } return [b, v]; };
  const mid = (a, from, to) => { const xs = Array.from(a.slice(Math.max(0, Math.round(from)), Math.min(a.length, Math.round(to)))).sort((p, q) => p - q); return xs[xs.length >> 1] || 1; };
  const cx = (R.x0 + R.x1) / 2, cy = (R.y0 + R.y1) / 2, gw = R.gw, gh = R.gh;
  const [l, lv] = peak(col, R.x0, cx - gw * 0.3), [r, rv] = peak(col, cx + gw * 0.3, R.x1);
  const [t, tv] = peak(row, R.y0, cy - gh * 0.3), [b, bv] = peak(row, cy + gh * 0.3, R.y1);
  const mc = mid(col, R.x0, R.x1), mr = mid(row, R.y0, R.y1);
  if (l < 0 || r < 0 || t < 0 || b < 0) return null;
  const w = r - l, h = b - t, sharp = Math.min(lv / mc, rv / mc, tv / mr, bv / mr);
  const shape = w / h;
  return { x: l, y: t, w, h, ok: sharp > 1.7 && shape > 0.6 && shape < 0.86 && w > gw * 0.45 };
}
async function trackLoop(sess) {
  const cv = document.createElement('canvas'), cx = cv.getContext('2d', { willReadFrequently: true });
  while (running && sess === scanSession) {
    await new Promise(r => setTimeout(r, 140));
    const el = $('.track'), gd = $('.guide'), v = $('#video') || $('#feed');
    if (!el || !gd || !v || busy || scanPaused) continue;
    try {
      const [VW, VH] = srcSize(v); if (!VW || !VH) continue;
      const rr = v.getBoundingClientRect(), scale = Math.max(rr.width / VW, rr.height / VH);
      const ox = (VW * scale - rr.width) / 2, oy = (VH * scale - rr.height) / 2;
      const k = 200 / rr.width, W0 = 200, H0 = Math.round(rr.height * k);
      cv.width = W0; cv.height = H0;
      cx.drawImage(v, ox / scale, oy / scale, rr.width / scale, rr.height / scale, 0, 0, W0, H0);
      const px = cx.getImageData(0, 0, W0, H0).data, g = new Uint8ClampedArray(W0 * H0);
      for (let i = 0, j = 0; j < g.length; i += 4, j++) g[j] = (px[i] * 3 + px[i + 1] * 6 + px[i + 2]) / 10;
      const gr = gd.getBoundingClientRect(), gx = (gr.left - rr.left) * k, gy = (gr.top - rr.top) * k, gw = gr.width * k, gh = gr.height * k;
      const R = { x0: Math.round(gx - gw * 0.3), x1: Math.round(gx + gw * 1.3), y0: Math.round(gy - gh * 0.22), y1: Math.round(gy + gh * 1.22), gw, gh };
      const f = findCardEdges(g, W0, H0, R);
      if (f?.ok) {
        trk.miss = 0; trk.hits++;
        const a = trk.hits < 2 ? 1 : 0.5;
        for (const q of ['x', 'y', 'w', 'h']) trk[q] += (f[q] / k - trk[q]) * a;
      } else { trk.miss++; if (trk.miss > 3) trk.hits = 0; }
      trk.sure = trk.hits >= 3;
      if (trk.hits >= 2) {
        el.hidden = false; gd.classList.add('soft');
        el.style.cssText = `left:${trk.x + rr.left}px;top:${trk.y + rr.top}px;width:${trk.w}px;height:${trk.h}px`;
        trk.vbox = { src: v, x: (trk.x + ox) / scale, y: (trk.y + oy) / scale, w: trk.w / scale, h: trk.h / scale };
      } else if (trk.miss > 3) { el.hidden = true; gd.classList.remove('soft'); trk.vbox = null; }
    } catch (e) {}
  }
  trk.hits = 0; trk.sure = false; trk.vbox = null;
}
let actx, scanCount = 0;
function gotSign() {
  const cam = $('#scan .cam'); if (!cam) return;
  let el = $('#scan .gotit'); if (!el) { el = document.createElement('div'); el.className = 'gotit'; el.innerHTML = '<span>✓</span>'; cam.appendChild(el); }
  el.classList.remove('on'); void el.offsetWidth; el.classList.add('on');
  const tr = $('#tray .trayhd'); if (tr) { tr.classList.remove('bump'); void tr.offsetWidth; tr.classList.add('bump'); }
}
let hapEl = null;
function tap() {
  if (st.haptic === false) return;
  if (navigator.vibrate) { navigator.vibrate(35); return; }
  // Safari on iPhone: flipping a switch control gives a light haptic tap.
  try {
    if (!hapEl) { hapEl = document.createElement('label'); hapEl.setAttribute('aria-hidden', 'true'); hapEl.style.cssText = 'position:fixed;left:-99px;top:0;width:1px;height:1px;overflow:hidden;opacity:0'; hapEl.innerHTML = '<input type="checkbox" switch tabindex="-1">'; document.body.appendChild(hapEl); }
    hapEl.click();
  } catch (e) {}
}
function buzz(ok) {
  tap(); if (ok) setTimeout(tap, 120);
  if (!st.sound) return;
  try { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); const o = actx.createOscillator(), g = actx.createGain(); o.frequency.value = ok ? 880 : 330; g.gain.setValueAtTime(0.1, actx.currentTime); g.gain.exponentialRampToValueAtTime(0.001, actx.currentTime + 0.12); o.connect(g).connect(actx.destination); o.start(); o.stop(actx.currentTime + 0.13); } catch (e) {}
}
/* Which back lens the scanner uses. iPhones name them "Back Ultra Wide Camera" (focuses up close),
   "Back Camera" (the main one) and "Back Dual Wide / Triple Camera" (switches by itself).
   Close-up is the default when the phone has it. You can change it on the scanner; the choice is kept. */
const camSize = { width: { ideal: 1920 }, height: { ideal: 1080 } };
const LENS = {
  close: l => /ultra ?wide/i.test(l) && /back|rear/i.test(l),
  normal: l => /back camera|rear camera|camera.*back|facing back/i.test(l) && !/dual|triple|ultra|tele|wide|macro/i.test(l),
  auto: l => /dual|triple/i.test(l) && /back|rear/i.test(l)
};
let lenses = {}, lensNow = '';
const getCam = v => navigator.mediaDevices.getUserMedia({ audio: false, video: { ...v, ...camSize } });
async function openCamera(want) {
  localStorage.removeItem('cardsection.v1.cam');
  let s = await getCam({ facingMode: { ideal: 'environment' } });
  try {
    const devs = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'videoinput' && d.label);
    lenses = {}; for (const k of Object.keys(LENS)) { const d = devs.find(d => LENS[k](d.label)); if (d?.deviceId) lenses[k] = d.deviceId; }
    let k = want || localStorage.getItem('cardsection.v1.lens') || 'close';
    if (!lenses[k]) k = lenses.close ? 'close' : lenses.auto ? 'auto' : lenses.normal ? 'normal' : '';
    if (k && s.getVideoTracks()[0].getSettings?.().deviceId !== lenses[k]) {
      s.getTracks().forEach(t => t.stop());
      s = await getCam({ deviceId: { exact: lenses[k] } });
    }
    // A close-up lens without autofocus (older phones) can't focus on a card: use the normal one instead.
    if (k === 'close' && !want && !localStorage.getItem('cardsection.v1.lens')) {
      const fm = s.getVideoTracks()[0].getCapabilities?.().focusMode;
      if (Array.isArray(fm) && !fm.some(m => /continuous|auto/.test(m)) && (lenses.normal || lenses.auto)) {
        k = lenses.normal ? 'normal' : 'auto'; s.getTracks().forEach(t => t.stop()); s = await getCam({ deviceId: { exact: lenses[k] } });
      }
    }
    lensNow = k;
  } catch (e) { if (!s.active) s = await getCam({ facingMode: { ideal: 'environment' } }); lensNow = ''; }
  return s;
}
function camReady() {
  const tr = stream.getVideoTracks()[0], caps = tr.getCapabilities?.() || {};
  const l = $('#scan .light'); if (l) { l.hidden = !caps.torch; l.setAttribute('aria-pressed', 'false'); }
  if ((caps.focusMode || []).includes('continuous')) tr.applyConstraints({ advanced: [{ focusMode: 'continuous' }] }).catch(() => {});
  const b = $('#scan .lensb'), n = Object.keys(lenses).length;
  if (b) { b.hidden = n < 2 || !lensNow; b.textContent = W.lensNames[lensNow] || ''; }
}
async function nextLens() {
  const ks = Object.keys(LENS).filter(k => lenses[k]); if (ks.length < 2) return;
  const k = ks[(ks.indexOf(lensNow) + 1) % ks.length];
  localStorage.setItem('cardsection.v1.lens', k);
  if (stream) stream.getTracks().forEach(t => t.stop());
  try { stream = await openCamera(k); $('#video').srcObject = stream; await $('#video').play(); camReady(); toast(W.lensSet(W.lensNames[lensNow])); } catch (e) { scanMsg(W.noCamera); }
}
async function openScan() {
  scanSession++; scanCount = 0; present = ''; lastKey = ''; stable = 0; misses = 0; pickTries = 0; scanPaused = false; busy = false;
  $('#scan').innerHTML = `<div class="cam">${TEST ? '<img class="feed" id="feed" alt="">' : '<video id="video" playsinline muted autoplay></video>'}<img class="feed" id="freeze" alt="" hidden><div class="guide"></div><div class="track" hidden></div></div>
   <div class="scantop"><div class="seg scanmode">${[['add', W.modeAdd], ['check', W.modeCheck]].map(([k, l]) => `<button data-scanmode="${k}" aria-pressed="${scanMode === k}">${l}</button>`).join('')}</div><span class="sp"></span><button class="light" data-act="light" aria-pressed="false" hidden>${W.light}</button><button data-act="typeit">${W.typeInstead}</button><button data-act="closescan">${W.done}</button></div>
   <div class="scannote"><b>${W.protoTitle}</b> ${W.protoNote} <button class="lnk" data-act="scantosets">${W.protoSets}</button></div>
   <p class="scanmsg" id="scanmsg">${W.starting}</p><div class="scanfoot"><div id="scanfoot"></div><div class="shutrow"><button class="lensb" data-act="lens" hidden></button><button class="setb" data-act="scanset">${esc(scanSetLabel())}</button><span class="scount" hidden></span><button class="soundb" data-act="scansound" aria-pressed="${!!st.sound}" aria-label="${W.soundLabel}">${st.sound ? W.soundOn : W.soundOff}</button><button class="shutter" data-act="shutter" aria-label="${W.shutter}"><span></span></button><span class="mono">${W.shutter}</span></div></div><div class="tray" id="tray" hidden></div>`;
  $('#scan').showModal(); closeScan.warned = false; drawTray();
  try { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); actx.resume(); } catch (e) {}
  try {
    if (!TEST) {
      stream = await openCamera();
      $('#video').srcObject = stream; await $('#video').play();
      camReady();
    }
    await reader(); allSets().catch(() => {}); dexList().catch(() => {}); if (scanSet) { $('#scan .setb')?.classList.add('on'); scanSetList(scanSet).catch(() => {}); }
    running = true; scanMsg(W.pointCard); loop(scanSession); trackLoop(scanSession);
  } catch (e) { scanMsg(W.noCamera); }
}
function closeScan(force) {
  if (!force && scanList.length && !closeScan.warned && $('#scan').open) { closeScan.warned = true; trayOpen(true); toast(W.trayUnsaved); return; }
  running = false; busy = false; scanSession++; if (stream) { stream.getTracks().forEach(t => t.stop()); stream = null; } if ($('#scan').open) $('#scan').close(); render(); }
/* Found: add it straight away, with Undo, the print to change, and other versions to swap to. */
let lastScan = null;
let scanMode = 'add';
let lastAddAt = 0;
async function foundIt(d, others, auto) {
  if (scanMode === 'check') return checkIt(d);
  // The same card read again soon after it was added is the same card still in view, not a second copy.
  if (auto && lastScan && lastScan.id === d.id && Date.now() - lastAddAt < 20000) {
    lastAddAt = Date.now(); flash('hit'); scanMsg(W.scanSame);
    const a = $('#scanfoot .found .acts'); if (a && !a.querySelector('[data-act=scanagain]')) a.insertAdjacentHTML('afterbegin', `<button data-act="scanagain" data-id="${esc(d.id)}">${W.addAnother}</button>`);
    return;
  }
  const c = await ensureCard(d.id).catch(() => null); if (!c) { scanMsg(W.offline); return; }
  const it = addToList(c, others);
  lastAddAt = Date.now(); flash('hit'); buzz(true); scanMsg(''); gotSign();
  const have = cards.get(c.id)?.copies?.length || 0;
  $('#scanfoot').innerHTML = `<div class="found">${cardFace(c, { heart: false })}<div><h3>${esc(c.name)}</h3><p class="mono mute" style="margin-top:4px">${esc(c.setName)} · ${esc(pad3(c.num))}${c.official ? '/' + pad3(c.official) : ''}</p><p style="margin-top:6px"><span class="own">${W.inList}</span> <span class="mono mute">${have ? W.youHaveN(have) : W.newToYou}</span></p></div>
   <div class="acts">${it.prints.length > 1 ? `<div class="picks" style="width:100%">${it.prints.map(p => `<label><input type="radio" name="sp" value="${p}" ${p === it.print ? 'checked' : ''} data-reprint="${esc(it.key)}"><span>${W.printNames[p]}</span></label>`).join('')}</div>` : ''}<button data-act="scanundo">${W.undo}</button>${others && others.length ? `<button class="lnk" data-act="showothers">${W.otherVersions(Math.min(5, others.length))}</button>` : ''}<span class="sp"></span><button class="x" data-act="scanhide" aria-label="${W.close}">✕</button></div>
   ${others && others.length ? `<div class="others" hidden style="grid-column:1/-1"><p class="hint" style="margin-bottom:6px">${W.otherVersion}</p><div class="grid g4" style="padding:0;grid-template-columns:repeat(5,minmax(0,1fr))">${others.slice(0, 5).map(o => `<button class="tile" data-swap="${esc(o.id)}">${cardFace(o, { heart: false })}<div class="n">${esc(setName(setIdOf(o.id)) || setIdOf(o.id))} ${esc(o.localId || '')}</div></button>`).join('')}</div></div>` : ''}</div>`;
}
/* Check mode: say whether you have it, without adding it. */
async function checkIt(d) {
  flash('hit'); buzz(true); scanMsg('');
  const c = cards.get(d.id) || await ensureCard(d.id).then(x => x).catch(() => null) || d;
  const mine = cards.get(d.id), n = mine?.copies?.length || 0, dexN = (c.dex || [])[0];
  const fm = foundMap(), newDex = !n && dexN && !fm.has(dexN) && dexCard(c);
  const say = n > 1 ? W.chkDouble(n) : n === 1 ? W.chkHave : newDex ? W.chkNewDex : mine?.want ? W.chkWanted : W.chkNeed;
  const cls = n > 1 ? 'chk dbl' : n === 1 ? 'chk have' : 'chk need';
  const v = priceFor(c, wantsOf(c)[0] || printsOf(c)[0] || 'normal');
  $('#scanfoot').innerHTML = `<div class="found">${cardFace(c, { heart: false })}<div><span class="${cls}">${say}</span><h3 style="margin-top:6px">${esc(c.name)}</h3><p class="mono mute" style="margin-top:4px">${esc(c.setName || '')} · ${esc(pad3(c.num || ''))}${v != null ? ' · ' + money(v) : ''}</p></div>
   <div class="acts"><button class="pri" data-act="chkadd" data-id="${esc(d.id)}">${W.addAnyway}</button><button data-act="scannext">${W.nextCard}</button></div></div>`;
  scanPaused = true;
}
function undoScan() {
  if (!lastScan) return;
  const it = scanList.find(x => x.key === lastScan.key);
  if (it) { if (it.n > 1) it.n--; else scanList.splice(scanList.indexOf(it), 1); saveSL(); }
  lastScan = null; drawTray();
}
/* ---------- the scan list: cards wait here until you save them ---------- */
let scanList = (() => { try { const l = JSON.parse(localStorage.getItem(LK + '.scanlist') || '[]'); return Array.isArray(l) ? l : []; } catch (e) { return []; } })();
const saveSL = () => { try { localStorage.setItem(LK + '.scanlist', JSON.stringify(scanList)); } catch (e) {} };
const listCount = () => scanList.reduce((a, x) => a + (x.n || 1), 0);
function addToList(c, others) {
  const prints = printsOf(c).length ? printsOf(c) : ['normal'];
  const it = { key: mkid('s'), id: c.id, name: c.name, setName: c.setName || '', num: c.num || '', official: c.official || 0, img: c.img || '', prints, print: wantsOf(c)[0] || prints[0], n: 1, at: Date.now(),
    others: (others || []).slice(0, 5).map(o => ({ id: o.id, name: o.name || '', localId: o.localId ?? o.num ?? '', image: o.image || o.img || '' })) };
  scanList.push(it); saveSL(); lastScan = { id: c.id, key: it.key }; drawTray();
  return it;
}
function trayOpen(on) {
  const t = $('#tray'); if (!t) return;
  t.classList.toggle('open', !!on); $('#scan').classList.toggle('trayup', on);
  if (on) scanPaused = true; else if (!$('#scanfoot [data-scanpick]') && scanMode === 'add') { scanPaused = false; }
}
function drawTray() {
  const t = $('#tray'); if (!t) return;
  const n = listCount(), open = t.classList.contains('open'), y = t.querySelector('.traybody')?.scrollTop || 0;
  $('#scan').classList.toggle('hastray', !!n);
  const c = $('#scan .scount'); if (c) c.hidden = true;
  if (!n) { t.hidden = true; t.classList.remove('open'); $('#scan').classList.remove('trayup'); return; }
  t.hidden = false;
  const pick = [...binders.values()].filter(b => (b.rule?.k || 'pick') === 'pick').sort((a, b) => a.name.localeCompare(b.name));
  if (st.scanTo && !binders.has(st.scanTo)) st.scanTo = '';
  const to = st.scanTo ? binders.get(st.scanTo) : null;
  t.innerHTML = `<div class="trayhd"><span class="grab"></span><div class="trayline"><div><b>${W.trayTitle(n)}</b><span>${open ? W.trayDragDown : W.trayDragUp}</span></div><div class="traythumbs">${scanList.slice(-4).reverse().map(x => cardFace(x, { heart: false })).join('')}</div></div></div>
   <div class="traybody">${scanList.slice().reverse().map(x => `<div class="trow"><button class="tthumb" data-tzoom="${esc(x.key)}">${cardFace(x, { heart: false })}</button><div class="tmid"><b>${esc(x.name)}</b><span class="mono mute">${esc(x.setName)} · ${esc(pad3(x.num))}${x.official ? '/' + pad3(x.official) : ''}</span>
     ${x.prints.length > 1 ? `<select data-tprint="${esc(x.key)}" aria-label="${W.printL}">${x.prints.map(p => `<option value="${p}" ${p === x.print ? 'selected' : ''}>${W.printNames[p]}</option>`).join('')}</select>` : `<span class="mono mute">${W.printNames[x.print] || ''}</span>`}
     ${x.others?.length ? `<button class="lnk" data-tother="${esc(x.key)}">${W.wrongCard}</button>` : ''}</div>
     <div class="stepper"><button data-tn="-1" data-key="${esc(x.key)}" aria-label="${x.n > 1 ? W.oneLess : W.remove}">${x.n > 1 ? '−' : '✕'}</button><b>${x.n}</b><button data-tn="1" data-key="${esc(x.key)}" aria-label="${W.oneMore}">+</button></div></div>
     ${x.others?.length ? `<div class="tothers" data-for="${esc(x.key)}" hidden><p class="hint">${W.otherVersion}</p><div class="grid g4" style="padding:0">${x.others.map(o => `<button class="tile" data-tswap="${esc(x.key)}" data-id="${esc(o.id)}">${cardFace(o, { heart: false })}<div class="n">${esc(setName(setIdOf(o.id)) || setIdOf(o.id))} ${esc(o.localId)}</div></button>`).join('')}</div></div>` : ''}`).join('')}</div>
   <div class="trayfoot"><span class="mono mute">${W.saveTo}</span>
    <div class="chips"><button class="chip" data-scanto="" aria-pressed="${!to}">${W.saveToAll}</button>${pick.map(b => `<button class="chip" data-scanto="${esc(b.id)}" aria-pressed="${to === b}">${esc(b.name)}</button>`).join('')}<button class="chip" data-act="scantonew">${W.newBinderChip}</button></div>
    <div class="tnew" hidden><label class="search" style="margin:0"><input id="tnewname" type="text" maxlength="40" placeholder="${W.binderNameHint}" autocomplete="off" enterkeyhint="done"></label><button data-act="scantonewok">${W.add}</button></div>
    <button class="chip" data-act="traytrade" aria-pressed="${!!st.scanTrade}" style="align-self:flex-start">${st.scanTrade ? '✓ ' : ''}${W.alsoForTrade}</button>
    <p class="hint">${to ? W.saveToHintB(esc(to.name)) : W.saveToHint}${st.scanTrade ? ' ' + W.forTradeHint : ''}</p>
    <div class="row"><button class="lnk" data-act="trayclear">${W.trayClear}</button><span class="sp"></span><button class="pri" data-act="traysave">${W.traySave(n)}</button></div></div>`;
  t.querySelector('.traybody').scrollTop = y;
  const hd = t.querySelector('.trayhd'); let y0 = null, h0 = 0, moved = false;
  hd.onpointerdown = e => { y0 = e.clientY; h0 = t.getBoundingClientRect().height; moved = false; try { hd.setPointerCapture(e.pointerId); } catch (x) {} t.style.transition = 'none'; };
  hd.onpointermove = e => { if (y0 == null) return; const dy = e.clientY - y0; if (Math.abs(dy) > 6) moved = true; if (moved) t.style.height = Math.max(76, Math.min(innerHeight * 0.88, h0 - dy)) + 'px'; };
  const end = e => { if (y0 == null) return; const dy = e.clientY - y0; y0 = null; t.style.transition = ''; t.style.height = ''; trayOpen(moved ? dy < 0 : !t.classList.contains('open')); drawTray(); };
  hd.onpointerup = end; hd.onpointercancel = end;
  const nm = $('#tnewname'); if (nm) nm.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); newScanBinder(); } };
}
function newScanBinder() {
  const v = ($('#tnewname')?.value || '').trim(); if (!v) return;
  const b = { id: mkid('b'), name: v, rule: { k: 'pick' }, ids: [] }; putBinder(b); st.scanTo = b.id; prefs(); drawTray();
}
/* Save: every card goes into the collection; with a binder picked, it also goes into that binder. */
async function commitScanList() {
  const list = scanList.slice(); if (!list.length) return;
  const b = st.scanTo ? binders.get(st.scanTo) : null, made = [], left = [];
  const btn = $('[data-act=traysave]'); if (btn) { btn.disabled = true; btn.textContent = W.saving; }
  for (const it of list) {
    let ok = 0;
    for (let i = 0; i < (it.n || 1); i++) { const c = await quickAdd(it.id, it.print).catch(() => null); if (!c) break; ok++; if (st.scanTrade) { c.copies[c.copies.length - 1].spare = true; putCard(c); } made.push([c.id, c.copies[c.copies.length - 1].id]); }
    if (ok < (it.n || 1)) left.push({ ...it, n: (it.n || 1) - ok });
  }
  const bIds = b ? (b.ids || []).slice() : null;
  if (b) { b.ids = [...new Set([...(b.ids || []), ...list.filter(x => !left.some(l => l.key === x.key && l.n === x.n)).map(x => x.id)])]; putBinder(b); }
  scanList = left; saveSL(); lastScan = null; trayOpen(false); drawTray(); buzz(true);
  if (left.length) toast(W.offline);
  toastUndo(b ? W.savedToB(made.length, b.name) : W.savedN(made.length), () => {
    for (const [cid, kid] of made) { const c = cards.get(cid); if (c) { c.copies = c.copies.filter(k => k.id !== kid); tidy(c); } }
    if (b) { b.ids = bIds; putBinder(b); }
    scanList = list; saveSL(); drawTray(); if (!$('#scan').open) keepScroll(render);
  });
  if (!$('#scan').open) keepScroll(render);
}
/* Look-alike choices: say what makes each one different (Reverse Holo, Holo Rare, a stamp...). */
function pickLabel(c, name) {
  const nm = String(c.name || ''), base = String(name || '').toLowerCase();
  const extra = (nm.match(/\(([^)]+)\)/) || [])[1] || (base && nm.toLowerCase().startsWith(base) ? nm.slice(base.length).trim() : base && nm.toLowerCase() !== base ? nm : '');
  const sid = setIdOf(c.id), m = cards.get(c.id) || EXTRA.get(c.id);
  const rar = m?.rarity || c.rarity || SDC[sid]?.rarity?.[verKey({ id: c.id, localId: c.localId ?? c.num })] || '';
  return [extra, rar].filter(Boolean).filter((x, i, a) => a.findIndex(y => y.toLowerCase() === x.toLowerCase()) === i).join(' · ') || nm;
}
function showPick(list, name, extra = {}) {
  scanPaused = true; scanMsg('');
  $('#scanfoot').innerHTML = `<div class="found" style="grid-template-columns:1fr;max-height:42dvh;overflow:auto"><div class="row"><h3>${W.pickOne}</h3><span class="sp"></span><button data-act="scannext">${W.tryAgain}</button></div><p class="hint">${esc(name ? W.pickNote(name, extra.hp, extra.total || list.length) : W.pickNum(extra.num || ''))}</p><div class="grid g4" style="padding:0">${list.map(c => `<button class="tile" data-scanpick="${esc(c.id)}">${cardFace(c, { heart: false })}<div class="t">${esc(pickLabel(c, name))}</div><div class="n">${esc(setName(setIdOf(c.id)) || setIdOf(c.id))} · ${esc(c.localId ?? c.num ?? '')}</div></button>`).join('')}</div></div>`;
}
function resumeScan() { $('#scanfoot').innerHTML = ''; flash(''); present = ''; carefulId = ''; stable = 0; scanPaused = false; scanMsg(W.pointCard); }

/* ---------- menu, backup ---------- */
function ownerSheet() {
  $('#sheet').innerHTML = `<form id="of"><div class="dh"><h2>${W.yourName}</h2><button type="button" class="menu" data-act="close" aria-label="Close">✕</button></div><div class="db">
   <label class="f">${W.yourNameL}<input name="n" value="${esc(st.owner)}" maxlength="24" autocomplete="given-name" placeholder="${W.yourNameHint}"></label><p class="hint">${W.yourNameNote}</p></div>
   <div class="foot"><button type="button" data-act="close">${W.cancel}</button><button class="pri" type="submit">${W.save}</button></div></form>`;
  $('#sheet').showModal(); $('#of [name=n]').focus();
  $('#of').onsubmit = e => { e.preventDefault(); st.owner = new FormData(e.target).get('n').trim(); prefs(); $('#sheet').close(); render(); };
}
/* The help page, opened from the Help button at the top of each tab. */
function helpSheet() {
  $('#sheet').innerHTML = `<div class="dh"><h2>${W.helpTitle}</h2><button class="menu" data-act="helpdone" aria-label="Close">✕</button></div><div class="db">
   <dl class="help">${W.help.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('')}</dl>
   <p class="mute" style="margin-top:18px">${W.protoApp}</p></div>
   <div class="foot"><button class="pri" data-act="helpdone">${W.close}</button></div>`;
  $('#sheet').showModal();
}
/* A short note on first open. */
function introSheet() {
  $('#sheet').innerHTML = `<div class="db intro"><h2>${W.introTitle}</h2><p>${W.introBeta}</p><ul>${W.introSteps.map(x => `<li>${x}</li>`).join('')}</ul><p>${W.introWhy}</p><p class="mute">${W.introHelp}</p><label class="nointro"><input type="checkbox" id="nointro"> ${W.dontShow}</label></div>
   <div class="foot"><button type="button" data-act="helpsave">${W.saveCopyNow}</button><button class="pri" data-act="helpdone" autofocus>${W.gotIt}</button></div>`;
  $('#sheet').showModal();
}
function lookSheet() {
  const sh = $('#sheet');
  const draw = () => {
    sh.innerHTML = `<div class="dh"><h2>${W.lookTitle}</h2><button class="menu" data-act="close" aria-label="${esc(W.close || 'Close')}">✕</button></div>
    <div class="db"><p class="hint">${W.lookHint}</p><div class="skins">${W.skins.map(([k, name, sw]) => `<button class="skinpick" data-skin="${k}" aria-pressed="${st.skin === k}"><span class="sw">${sw.map(c => `<i style="background:${c}"></i>`).join('')}</span>${esc(name)}</button>`).join('')}</div></div>`;
    sh.querySelectorAll('[data-skin]').forEach(b => b.onclick = e => { e.stopPropagation(); st.skin = b.dataset.skin; applySkin(st.skin); prefs(); draw(); });
  };
  draw(); if (!sh.open) sh.showModal();
}
function menuSheet() {
  $('#sheet').innerHTML = `<div class="dh"><h2>${W.menuTitle}</h2><button class="menu" data-act="close" aria-label="Close">✕</button></div><div class="db">
   <p class="hint">${W.saveNote}${st.lastBackup ? ' Last copy: ' + fd(new Date(st.lastBackup).toISOString().slice(0, 10)) + '.' : ''}</p>
   <div class="opts"><button data-act="backup">${W.saveCopy}</button><button data-act="settings">${W.settings}</button><button data-act="help">${W.helpTitle}</button></div>
   <p class="hint">${W.install}</p><input type="file" id="rf" accept=".json,application/json" hidden></div>`;
  $('#sheet').showModal();
  $('#rf').onchange = e => restore(e.target.files[0]);
}
/* Settings: the things you set once (your name, the look) and restoring a saved copy. */
function settingsSheet() {
  const skin = (W.skins.find(x => x[0] === (st.skin || 'classic')) || [])[1] || '';
  $('#sheet').innerHTML = `<div class="dh"><h2>${W.settings}</h2><button class="menu" data-act="close" aria-label="${W.close}">✕</button></div><div class="db">
   <button class="optrow" data-act="owner"><span>${W.yourName}</span><span class="mute">${esc(st.owner || W.notSet)} ›</span></button>
   <button class="optrow" data-act="looks"><span>${W.lookRow}</span><span class="mute">${esc(skin)} ›</span></button>
   <button class="optrow" data-act="sethaptic"><span>${W.hapticRow}</span><span class="mute">${st.haptic === false ? W.off : W.on}</span></button>
   <button class="optrow" data-act="setsound"><span>${W.soundRow}</span><span class="mute">${st.sound ? W.on : W.off}</span></button>
   <button class="optrow" data-act="restore"><span>${W.restore}</span><span class="mute">›</span></button>
   <p class="hint">${W.restoreHint}</p><input type="file" id="rf" accept=".json,application/json" hidden></div>`;
  if (!$('#sheet').open) $('#sheet').showModal();
  $('#rf').onchange = e => restore(e.target.files[0]);
}
function backup() {
  const data = { app: 'card-section', v: 1, at: new Date().toISOString(), cards: [...cards.values()], sealed: [...sealed.values()], binders: [...binders.values()], pics: Object.fromEntries(PICS), fav: st.fav, pulls: st.pulls || [], places: st.places || [], boxes: st.boxes || [] };
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: 'application/json' }));
  a.download = 'all-the-poke-backup-' + today() + '.json'; document.body.append(a); a.click(); a.remove();
  st.lastBackup = Date.now(); prefs(); toast('Copy saved.');
}
/* Your own picture of a card: from Photos, the camera, a file or the clipboard. Kept small, on this phone and in backups. */
function pickPic(id, after) {
  const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*';
  i.onchange = () => i.files[0] && savePic(id, i.files[0], after);
  i.click();
}
async function pastePic(id) {
  try {
    for (const it of await navigator.clipboard.read()) { const t = it.types.find(x => x.startsWith('image/')); if (t) { await savePic(id, await it.getType(t)); return; } }
    toast(W.picNone);
  } catch (e) { toast(W.picNone); }
}
async function savePic(id, blob, after) {
  try {
    const url = URL.createObjectURL(blob);
    const im = await new Promise((ok, no) => { const x = new Image(); x.onload = () => ok(x); x.onerror = no; x.src = url; });
    const k = Math.min(1, 700 / im.naturalHeight, 500 / im.naturalWidth);
    const cv = document.createElement('canvas'); cv.width = Math.round(im.naturalWidth * k); cv.height = Math.round(im.naturalHeight * k);
    cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height); URL.revokeObjectURL(url);
    putPic(id, cv.toDataURL('image/jpeg', 0.85)); toast(W.picSaved); if (after) after(); else render();
  } catch (e) { toast(W.picNone); }
}
document.addEventListener('paste', e => {
  const r = route(); if (r.v !== 'card') return;
  const f = [...(e.clipboardData?.items || [])].find(x => x.type.startsWith('image/'));
  if (f) { e.preventDefault(); savePic(r.arg, f.getAsFile()); }
});
async function restore(file) {
  if (!file) return;
  try {
    const d = JSON.parse(await file.text());
    if (d.app !== 'card-section' || !Array.isArray(d.cards)) throw 0;
    for (const c of d.cards) if (c && typeof c.id === 'string' && Array.isArray(c.copies)) putCard(c);
    for (const x of d.sealed || []) if (x && typeof x.id === 'string') putSealed(x);
    for (const x of d.binders || []) if (x && typeof x.id === 'string' && x.rule) putBinder(x);
    for (const [id, u] of Object.entries(d.pics || {})) if (typeof u === 'string' && imgOf(u)) putPic(id, u);
    if (d.fav && typeof d.fav === 'object') { st.fav = Object.assign({}, st.fav, d.fav); prefs(); }
    if (Array.isArray(d.pulls)) { const seen = new Set((st.pulls || []).map(p => p.at)); st.pulls = [...(st.pulls || []), ...d.pulls.filter(p => !seen.has(p.at))].sort((a, b) => b.at - a.at).slice(0, 400); if (Array.isArray(d.places)) st.places = d.places; st.haulV = 0; if (Array.isArray(d.boxes)) { const have = new Set((st.boxes || []).map(b => b.id)); st.boxes = [...(st.boxes || []), ...d.boxes.filter(b => !have.has(b.id))]; } prefs(); }
    $('#sheet').close(); render(); toast(W.restored(d.cards.length));
  } catch (e) { toast(W.badFile); }
}

/* Swipe a binder page left or right to turn it. */
let swX = 0, swY = 0, swOn = null;
// Swipe left/right in the big card view; swipe down closes it.
let zX = null, zY = 0;
document.addEventListener('touchstart', e => { zX = e.target.closest('#zoom') ? e.touches[0].clientX : null; zY = e.touches[0].clientY; }, { passive: true });
document.addEventListener('touchend', e => { if (zX == null) return; const dx = e.changedTouches[0].clientX - zX, dy = e.changedTouches[0].clientY - zY; zX = null; if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) zoomStep(dx < 0 ? 1 : -1); else if (dy > 90 && Math.abs(dy) > Math.abs(dx) * 1.5) zoomClose(); }, { passive: true });
document.addEventListener('touchstart', e => { swOn = e.target.closest('.page'); if (swOn) { swX = e.touches[0].clientX; swY = e.touches[0].clientY; } }, { passive: true });
document.addEventListener('touchend', e => {
  if (!swOn) return; const dx = e.changedTouches[0].clientX - swX, dy = e.changedTouches[0].clientY - swY; const pg = swOn; swOn = null;
  if (Math.abs(dx) < 60 || Math.abs(dy) > Math.abs(dx) * 0.6) return;
  const btns = pg.parentElement?.querySelectorAll('.pnav button[data-to]'); if (!btns?.length) return;
  const b = dx < 0 ? btns[btns.length - 1] : btns[0]; if (!b.disabled) { b.click(); }
}, { passive: true });

/* ---------- taps ---------- */
document.addEventListener('click', async e => {
  const t = e.target.closest('button,a,[data-card],[data-dex]'); if (!t) return;
  const d = t.dataset;
  if (selMode && d.card && route().v === 'binder' && t.closest('main')) { sel.has(d.card) ? sel.delete(d.card) : sel.add(d.card); markSel(); return; }
  if (d.act === 'undo') { $('#toast').hidden = true; if (undoFn) { const f = undoFn; undoFn = null; f(); } return; }
  if (d.act === 'openadded') { $('#toast').hidden = true; undoFn = null; location.hash = 'card/' + encodeURIComponent(d.id); return; }
  if (d.act === 'back') { history.length > 1 ? history.back() : (location.hash = lastTab()); return; }
  if (d.act === 'close') { t.closest('dialog')?.close(); return; }
  if (d.act === 'menu') return menuSheet();
  if (d.act === 'settings') return settingsSheet();
  if (d.act === 'looks') return lookSheet();
  if (d.act === 'backup') return backup();
  if (d.act === 'restore') return $('#rf').click();
  if (d.go) { if ($('#dlg').open) $('#dlg').close(); location.hash = d.go; return; }
  if (d.act === 'add') return searchSheet();
  if (d.act === 'scan') { if ($('#dlg').open) $('#dlg').close(); return openScan(); }
  if (d.act === 'fillset') { $('#dlg').close(); st.tapAdd = true; prefs(); location.hash = 'sets'; setTimeout(() => $('#setq')?.focus(), 80); return; }
  if (d.fill) { if ($('#dlg').open) $('#dlg').close(); st.tapAdd = true; prefs(); location.hash = 'set/' + encodeURIComponent(d.fill); return; }
  if (d.act === 'tapadd') { st.tapAdd = !st.tapAdd; prefs(); const y = window.scrollY; if (route().v === 'set' || route().v === 'binder') { t.setAttribute('aria-pressed', st.tapAdd); $('#taphint').textContent = st.tapAdd ? W.tapOn : W.tapOff; setView.redraw?.(); } else render(); setTimeout(() => window.scrollTo(0, y), 60); return; }
  if (d.act === 'pickbinder') return binderPicker();
  if (d.act === 'owner') return ownerSheet();
  if (d.act === 'help') return helpSheet();
  if (d.act === 'helpdone') { const nb = $('#nointro'); if (!nb || nb.checked) { st.introV = 1; prefs(); } else st.introSeen = 1; $('#sheet').close(); return; }
  if (d.act === 'helpsave') { const nb = $('#nointro'); if (!nb || nb.checked) { st.introV = 1; prefs(); } else st.introSeen = 1; $('#sheet').close(); return backup(); }
  if (d.binder) { st.binder = d.binder; st.q = ''; picking = false; prefs(); $('#sheet').close(); if (route().v === 'binder') binderView(); else location.hash = 'binder'; window.scrollTo(0, 0); return; }
  if (d.act === 'newbinder') return binderSheet();
  if (d.act === 'editbinder') return binderSheet(d.id);
  if (d.act === 'delbinder') { const b = binders.get(d.id); drop(d.id); st.binder = 'all'; prefs(); $('#sheet').close(); binderView(); toastUndo(W.binderGone, () => { putBinder(b); st.binder = 'b:' + b.id; prefs(); binderView(); }); return; }
  if (d.act === 'pickcards') { picking = !picking; drawBinder(); return; }
  if (d.pickin) { const b = binders.get((st.binder || '').slice(2)); if (!b) return; const s = new Set(b.ids || []); s.has(d.pickin) ? s.delete(d.pickin) : s.add(d.pickin); b.ids = [...s]; putBinder(b); const y = window.scrollY; drawBinder(); window.scrollTo(0, y); return; }
  if (d.inb) { const b = binders.get(d.inb); if (!b) return; const s = new Set(b.ids || []); s.has(d.id) ? s.delete(d.id) : s.add(d.id); b.ids = [...s]; putBinder(b); render(); return; }
  if (d.act === 'master') { st.master = !st.master; prefs(); const y = window.scrollY; render(); setTimeout(() => window.scrollTo(0, y), 300); return; }
  if (d.act === 'owncard') return ownCardSheet(d.id);
  if (d.setmine) { st.setMine = d.setmine === 'true'; prefs(); const y = window.scrollY; render(); setTimeout(() => window.scrollTo(0, y), 60); return; }
  if (d.peek) { if (peekId === d.peek && !$('#peek').hidden) return closePeek(); return openPeek(d.peek); }
  if (d.act === 'peekclose') return closePeek();
  if (d.jump !== undefined && setView.jump) return setView.jump(d.jump);
  if (d.serjump !== undefined) { const t = $$('[data-ser]').find(e => e.dataset.ser === d.serjump); if (t) window.scrollTo({ top: t.getBoundingClientRect().top + window.scrollY - 12, behavior: 'smooth' }); return; }
  if (d.act === 'jumptop') { const j = $('#jump'); if (j) window.scrollTo({ top: j.getBoundingClientRect().top + window.scrollY - 12, behavior: 'smooth' }); return; }
  if (d.act === 'zoomclose') return zoomClose();
  if (d.act === 'zoomprev') return zoomStep(-1);
  if (d.act === 'zoomnext') return zoomStep(1);
  if (d.act === 'zoomheart') { const id = zoomList[zoomAt], c = await ensureCard(id); if (!c) return toast(W.offline); toggleHeart(c); buzz(true); drawZoom(); if (peekId === id) { shown = c; drawPeek(c); } if (c.heart && c.wantByHeart) toast(W.addedToWishList); return; }
  if (d.act === 'pkzoom') { const c = shown?.id === peekId ? shown : cards.get(peekId); if (c) zoomCard(c); return; }
  if (d.act === 'pkheart') { const c = await ensureCard(peekId); if (!c) return toast(W.offline); toggleHeart(c); shown = c; buzz(true); peekRedraw(c); if (c.heart && c.wantByHeart) toast(W.addedToWishList); return; }
  if (d.act === 'pkplus' || d.act === 'pkminus' || d.pkprint || d.pkcond) {
    const id = peekId; if (!id) return;
    let c = cards.get(id) || (shown?.id === id ? shown : null);
    const o = peekOpts[id] || (peekOpts[id] = { print: 'normal', cond: 'NM' });
    if (d.pkprint) o.print = d.pkprint;
    if (d.pkcond) o.cond = d.pkcond;
    if (d.act === 'pkplus') { c = await ensureCard(id); if (!c) return toast(W.offline); c.copies.push({ id: mkid('k'), print: o.print, cond: o.cond, got: today(), added: Date.now() }); c.want = wantsOf(c).filter(x => x !== o.print); if (!c.want.length) c.want = false; putCard(c); buzz(true); }
    else if (d.act === 'pkminus') { if (!c?.copies?.length) return; c.copies.pop(); tidy(c); shown = c; }
    else if (c?.copies?.length) { const k = c.copies[c.copies.length - 1]; if (d.pkprint) k.print = o.print; if (d.pkcond) k.cond = o.cond; putCard(c); }
    if (d.act) return peekRedraw(c);
    return drawPeek(c);
  }
  if (d.fadd) {
    t.style.opacity = '.5';
    const c = await quickAdd(d.fadd).catch(() => null); t.style.opacity = '';
    if (!c) return toast(W.offline);
    const again = () => keepScroll(() => { if (route().v === 'set' || route().v === 'binder') setView.redraw?.(); else render(); });
    buzz(true); again();
    addLog.push({ id: c.id, kid: c.copies[c.copies.length - 1].id, name: c.name });
    undoAdds(W.fillAdded(c.name, c.copies.length), again, c.id);
    return;
  }
  if (d.fminus) {
    const c = cards.get(d.fminus); if (!c?.copies?.length) return;
    const k = c.copies.pop(); tidy(c); addLog = addLog.filter(x => x.kid !== k.id);
    const again = () => keepScroll(() => setView.redraw?.());
    again(); toastUndo(W.tookOut(c.name), () => { const m = cards.get(c.id) || c; m.copies.push(k); putCard(m); cards.set(m.id, m); again(); });
    return;
  }
  if (d.act === 'search') { $('#sheet').open && $('#sheet').close(); if ($('#dlg').open) $('#dlg').close(); findQ = d.q || ''; if (route().v === 'find') findView(); else location.hash = 'find'; return; }
  if (d.act === 'closescan') return closeScan();
  if (d.act === 'pricenow') { const c = cards.get(d.id) || EXTRA.get(d.id) || await ensureCard(d.id).catch(() => null); if (c) await priceNow(c, t); return; }
  if (d.act === 'tcgopen') { const c = cards.get(d.id) || EXTRA.get(d.id) || await ensureCard(d.id).catch(() => null); if (c) window.open(tcgUrl(c), '_blank', 'noopener'); return; }
  if (d.act === 'editcard') { editCardSheet(d.id); return; }
  if (d.act === 'twinpick') { twinSheet(d.id); return; }
  if (d.act === 'twinrm') { const c = cards.get(d.id); if (!c?.twin) return; const was = c.twin; delete c.twin; putCard(c); render(); toastUndo(W.twinGone, () => { c.twin = was; putCard(c); render(); }); return; }
  if (d.act === 'myprice') { const c = cards.get(d.id); if (!c) return; const box = t.closest('.row'); box.insertAdjacentHTML('afterend', `<div class="tnew" style="margin-top:8px"><label class="search" style="margin:0"><input id="mypricein" type="text" inputmode="decimal" placeholder="$" value="${c.myPrice || ''}" autocomplete="off" enterkeyhint="done"></label><button class="pri" data-act="mypriceok" data-id="${esc(c.id)}">${W.save}</button></div><p class="hint" style="margin-top:4px">${W.myPriceHint}</p>`); t.remove(); $('#mypricein').focus(); $('#mypricein').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); $('[data-act=mypriceok]').click(); } }; return; }
  if (d.act === 'mypriceok') { const c = cards.get(d.id); if (!c) return; const n = parseFloat(String($('#mypricein')?.value || '').replace(/[^0-9.]/g, '')); const was = c.myPrice; if (n > 0) c.myPrice = +n.toFixed(2); else delete c.myPrice; putCard(c); render(); toastUndo(c.myPrice ? W.myPriceSaved(money(c.myPrice)) : W.myPriceCleared, () => { if (was) c.myPrice = was; else delete c.myPrice; putCard(c); render(); }); return; }
  if (d.act === 'selmode') { if (selMode) { endSel(); keepScroll(render); } else { closePeek(); selMode = true; sel.clear(); keepScroll(render); } return; }
  if (d.act === 'seldone') { endSel(); keepScroll(render); return; }
  if (d.act === 'selall') { const shown = [...new Set($$('main [data-card]').map(el => el.dataset.card))]; if (shown.every(id => sel.has(id))) sel.clear(); else shown.forEach(id => sel.add(id)); markSel(); return; }
  if (d.act === 'seltrade' || d.act === 'selnotrade') {
    const on = d.act === 'seltrade', list = [...sel].map(id => cards.get(id)).filter(Boolean), was = list.map(c => clone(c));
    for (const c of list) { for (const k of c.copies) { if (on && !k.slab) k.spare = true; if (!on) delete k.spare; } putCard(c); }
    endSel(); buzz(true); keepScroll(render);
    toastUndo(on ? W.selTraded(list.length) : W.selUntraded(list.length), () => { for (const c of was) putCard(c); keepScroll(render); });
    return;
  }
  if (d.act === 'selbinder') { selBinderSheet(); return; }
  if (d.selto) { const b = binders.get(d.selto); if (b) selIntoBinder(b); return; }
  if (d.act === 'selnewok') { const v = ($('#selnew')?.value || '').trim(); if (!v) return $('#selnew')?.focus(); const b = { id: mkid('b'), name: v, rule: { k: 'pick' }, ids: [] }; putBinder(b); selIntoBinder(b); return; }
  if (d.act === 'selrm') { t.outerHTML = `<button class="danger" data-act="selrmyes">${W.selRemoveSure(sel.size)}</button>`; return; }
  if (d.act === 'selrmyes') {
    const list = [...sel].map(id => cards.get(id)).filter(Boolean), was = list.map(c => clone(c)), n = list.reduce((a, c) => a + c.copies.length, 0);
    for (const c of list) { c.copies = []; tidy(c); }
    endSel(); keepScroll(render);
    toastUndo(W.selRemoved(n), () => { for (const c of was) putCard(c); keepScroll(render); });
    return;
  }
  if (d.act === 'tradeall') { const was = owned().map(c => clone(c)); let n = 0; for (const c of owned()) { let ch = false; for (const k of c.copies) if (!k.spare && !k.slab) { k.spare = true; n++; ch = true; } if (ch) putCard(c); } buzz(true); keepScroll(render); toastUndo(W.tradeAllDone(n), () => { for (const c of was) putCard(c); keepScroll(render); }); return; }
  if (d.act === 'traytrade') { st.scanTrade = !st.scanTrade; prefs(); drawTray(); return; }
  if (d.tn) { const it = scanList.find(x => x.key === d.key); if (it) { it.n = (it.n || 1) + +d.tn; if (it.n < 1) { const i = scanList.indexOf(it); scanList.splice(i, 1); saveSL(); drawTray(); toastUndo(W.trayRemoved(it.name), () => { it.n = 1; scanList.splice(i, 0, it); saveSL(); drawTray(); }); return; } saveSL(); drawTray(); } return; }
  if (d.tother) { const o = $(`.tothers[data-for="${d.tother}"]`); if (o) o.hidden = !o.hidden; return; }
  if (d.tswap) { const it = scanList.find(x => x.key === d.tswap); const c = it && await ensureCard(d.id).catch(() => null); if (it && c) { const old = { id: it.id, name: it.name }; const ps = printsOf(c).length ? printsOf(c) : ['normal']; Object.assign(it, { id: c.id, name: c.name, setName: c.setName || '', num: c.num || '', official: c.official || 0, img: c.img || '', prints: ps, print: ps.includes(it.print) ? it.print : ps[0] }); it.others = it.others.filter(o => o.id !== c.id).concat([{ id: old.id, name: old.name, localId: '', image: '' }]).slice(0, 5); saveSL(); drawTray(); } return; }
  if (d.tzoom) { const o = $(`.tothers[data-for="${d.tzoom}"]`); if (o) o.hidden = !o.hidden; return; }
  if (d.scanto != null) { st.scanTo = d.scanto; prefs(); drawTray(); return; }
  if (d.act === 'scantonew') { const n = $('#tray .tnew'); if (n) { n.hidden = false; $('#tnewname').focus(); } return; }
  if (d.act === 'scantonewok') { newScanBinder(); return; }
  if (d.act === 'traysave') { await commitScanList(); return; }
  if (d.act === 'trayclear') { t.outerHTML = `<span class="row" style="gap:8px"><button data-act="trayclearno">${W.keepIt}</button><button class="danger" data-act="trayclearyes">${W.trayClearYes}</button></span>`; return; }
  if (d.act === 'trayclearno') { drawTray(); return; }
  if (d.act === 'trayclearyes') { const was = scanList; scanList = []; saveSL(); drawTray(); toastUndo(W.trayCleared, () => { scanList = was; saveSL(); drawTray(); }); return; }
  if (d.act === 'scantosets') { closeScan(true); location.hash = 'sets'; return; }
  if (d.act === 'lens') { nextLens(); return; }
  if (d.act === 'light') { const on = t.getAttribute('aria-pressed') !== 'true'; try { await stream.getVideoTracks()[0].applyConstraints({ advanced: [{ torch: on }] }); t.setAttribute('aria-pressed', on); } catch (e) {} return; }
  if (d.act === 'typeit') { closeScan(true); return searchSheet(); }
  if (d.act === 'scannext') return resumeScan();
  if (d.act === 'shutter') return shutter();
  if (d.act === 'scanundo') { undoScan(); $('#scanfoot').innerHTML = ''; flash(''); scanMsg(W.undone); return; }
  if (d.act === 'showothers') { const o = $('#scanfoot .others'); if (o) { o.hidden = !o.hidden; t.setAttribute('aria-expanded', !o.hidden); } return; }
  if (d.act === 'scanagain') { const it = lastScan && scanList.find(x => x.key === lastScan.key); if (it) { it.n++; saveSL(); drawTray(); flash('hit'); buzz(true); gotSign(); t.remove(); } else await foundIt({ id: d.id }, []); return; }
  if (d.act === 'gemskip') { $('#scanfoot').innerHTML = ''; gemFresh = null; scanPaused = false; flash(''); lastCareful = Date.now(); scanMsg(W.pointCard); return; }
  if (d.act === 'gemfresh' && gemFresh) {
    await ownCardSheet(scanSet, gemFresh);
    $('#sheet').addEventListener('close', () => { $('#scanfoot').innerHTML = ''; gemFresh = null; scanPaused = false; flash(''); lastCareful = Date.now(); scanMsg(W.pointCard); }, { once: true });
    return;
  }
  if (d.act === 'scanhide') { $('#scanfoot').innerHTML = ''; scanMsg(W.pointCard); return; }
  if (d.swap) { undoScan(); const x = await api('cards/' + encodeURIComponent(d.swap)).catch(() => null); if (x) await foundIt(x, []); return; }
  if (d.scanpick) {
    // Show the tap at once; cards that only TCGplayer lists are added from what the app already has.
    if (t.classList.contains('busy')) return;
    $$('[data-scanpick]').forEach(x => x.classList.toggle('busy', x === t)); scanMsg(W.adding);
    try { const ok = cards.has(d.scanpick) || EXTRA.has(d.scanpick) || await api('cards/' + encodeURIComponent(d.scanpick)).catch(() => null);
      if (!ok) { t.classList.remove('busy'); return scanMsg(W.offline); }
      scanPaused = false; await foundIt({ id: d.scanpick }, []);
    } catch (e) { t.classList.remove('busy'); scanMsg(W.offline); }
    return;
  }
  if (d.act === 'picadd') { pickPic(d.id); return; }
  if (d.act === 'picpaste') { pastePic(d.id); return; }
  if (d.act === 'picrm') { putPic(d.id, ''); render(); return; }
  if (d.act === 'fortrade') { const c = cards.get(d.id); if (c?.copies?.length) { toggleForTrade(c); buzz(true); afterTradeChange(c); } return; }
  if (d.act === 'hold') { const c = cards.get(d.id); if (!c) return; if (c.hold) { const was = c.hold; delete c.hold; putCard(c); afterTradeChange(c); toastUndo(W.unheld(was.name), () => { c.hold = was; putCard(c); afterTradeChange(c); }); } else holdSheet(c); return; }
  if (d.holdname != null) { const i = $('#holdname'); if (i) i.value = d.holdname; return; }
  if (d.act === 'holdsave') { const c = cards.get(d.id), v = $('#holdname')?.value; if (c && v?.trim()) holdIt(c, v); else $('#holdname')?.focus(); return; }
  if (d.act === 'pkface') { const c = cards.get(peekId); if (c && dexKeysOf(c)[0]) { st.fav[dexKeysOf(c)[0]] = c.id; prefs(); toast(W.faceSet); peekRedraw(c); if (route().v === 'dex') keepScroll(render); } return; }
  if (d.act === 'tjprev') { tjStep(-1); return; }
  if (d.act === 'tjclear') { const i = $('#q') || $('#insetq') || $('#dexq'); if (i) { i.value = ''; i.dispatchEvent(new Event('input', { bubbles: true })); } const b = $('#qbar'); if (b) { b.innerHTML = ''; b.classList.remove('float'); } document.body.classList.remove('qfloat'); tj.q = ''; tj.hits = []; return; }
  if (d.act === 'tjnext') { tjStep(1); return; }
  if (d.act === 'heart') { const c = await ensureCard(d.id); if (!c) return; toggleHeart(c); if (c.heart && c.wantByHeart) toast(W.addedToWishList); shown = cards.has(c.id) ? null : c; render(); return; }
  if (d.act === 'addcopy') return copySheet(d.id);
  if (d.act === 'plus') { const c = await quickAdd(d.id).catch(() => null); if (!c) return toast(W.offline); shown = null; buzz(true); render(); toastUndo(W.fillAdded(c.name, c.copies.length), () => { c.copies.pop(); tidy(c); render(); }); return; }
  if (d.act === 'minus') { const c = cards.get(d.id); if (!c?.copies.length) return; const before = clone(c); c.copies.pop(); tidy(c); if (!cards.has(c.id)) shown = c; render(); toastUndo(W.oneRemoved, () => { putCard(before); shown = null; render(); }); return; }
  if (d.act === 'rmcopy') return removeCopy();
  if (d.act === 'addsealed') return sealedSheet();
  if (d.act === 'sealeddone') { const a = document.activeElement; if (a && a.blur) a.blur(); const x = sealedSheet.cur; if (x && sealedSheet.isNew) { if (!x.name && !x.pname) { toast(W.sealedNeedName); return; } if (!x.name) x.name = x.pname; putSealed(x); } $('#sheet').close(); if (route().v === 'packs') keepScroll(render); return; }
  if (d.act === 'sealedopen') { if (sealedSheet.cur) openSealed(sealedSheet.cur); return; }
  if (d.act === 'sqty' || d.act === 'spacks') { const x = sealedSheet.cur; if (x) { const k = d.act === 'sqty' ? 'qty' : 'packs'; x[k] = Math.max(1, Math.min(99, (x[k] || 1) + +d.n)); if (!sealedSheet.isNew) putSealed(x); sealedSheet(sealedSheet.isNew ? null : x.id, true); if (sealedSheet.isNew) {} } return; }
  if (d.swhere != null) { const x = sealedSheet.cur; if (x) { x.where = x.where === d.swhere ? '' : d.swhere; if (!sealedSheet.isNew) putSealed(x); sealedSheet(sealedSheet.isNew ? null : x.id, true); } return; }
  if (d.sprod) { const x = sealedSheet.cur; if (x) { const o = SEALED?.[d.sid], it = o?.l.find(y => String(y[0]) === d.sprod); x.p = +d.sprod; x.pname = it?.[1] || ''; x.pset = o?.n || ''; x.psid = d.sid; if (!x.name) x.name = x.pname; x.packs = packsGuess(x.pname); if (!sealedSheet.isNew) putSealed(x); sealedSheet(sealedSheet.isNew ? null : x.id, true); } return; }
  if (d.act === 'sprodrm') { const x = sealedSheet.cur; if (x) { delete x.p; delete x.pname; delete x.pset; delete x.psid; if (!sealedSheet.isNew) putSealed(x); sealedSheet(sealedSheet.isNew ? null : x.id, true); } return; }
  if (d.act === 'rmsealed') { const x = sealed.get(d.id); drop(d.id); $('#sheet').close(); render(); toastUndo(W.sealedRemoved, () => { putSealed(x); render(); }); return; }
  if (d.act === 'prices') return refreshPrices();
  if (d.sealed) return sealedSheet(d.sealed);
  if (d.copy) return copySheet(d.id, d.copy);
  if (d.print) { const c = cards.get(d.id) || shown; if (c?.copies?.some(k => k.print === d.print)) return copySheet(d.id); return toggleWant(d.id, d.print); }
  if (d.quick) { const c = await quickAdd(d.quick).catch(() => null); if (!c) return toast(W.offline); const r = t.closest('.lr'); if (r) r.outerHTML = resultRow({ id: c.id, name: c.name, localId: c.num, image: c.img }); toastUndo(W.added(c.copies.length), () => { c.copies.pop(); tidy(c); render(); }); return; }
  if (d.card) { if ($('#dlg').open) $('#dlg').close(); location.hash = 'card/' + encodeURIComponent(d.card); return; }
  if (d.dex) { location.hash = 'dex/' + d.dex; return; }
  if (d.look) { st.look = d.look; prefs(); if (route().v === 'set' || (st.binder || '').startsWith('set:') && route().v === 'binder') { $$('[data-look]').forEach(b => b.setAttribute('aria-pressed', b.dataset.look === st.look)); setView.redraw?.(); } else drawBinder(); return; }
  if (d.pg) { st.page[d.pg] = +d.to; prefs(); if (d.pg.startsWith('set:')) setView.redraw?.(); else drawBinder(); const n = $('.page'); if (n) window.scrollTo(0, Math.max(0, n.getBoundingClientRect().top + window.scrollY - 8)); return; }
  if (d.dexf) { st.dexf = d.dexf; prefs(); indexView(); return; }
  if (d.trade) { st.tradeTab = d.trade; tq = ''; prefs(); tradeView(); return; }
  if (d.tf) { st.tf = Object.assign({}, st.tf, { [d.tf]: !(st.tf || {})[d.tf] }); prefs(); t.setAttribute('aria-pressed', !!st.tf[d.tf]); drawTradeList(); return; }
  if (d.reg) { if (route().v === 'index') jumpRegion(d.reg); return; }
  if (d.act === 'randomcard') return randomCard();
  if (d.act === 'sharemissing') return shareMissingSheet();
  if (d.act === 'missingpic') return shareMissingPic();
  if (d.act === 'missingtext') return shareMissingText();
  if (d.act === 'openany') { const o = $('#openpick'); if (o) { o.hidden = !o.hidden; t.hidden = !o.hidden; } return; }
  if (d.act === 'packblister') { packStart(); st.pack.kind = 'blister'; prefs(); return; }
  if (d.act === 'packstart') { return packStart(); }
  if (d.act === 'tohaul') { if (pullSheet.cur) toHaulSheet(pullSheet.cur); return; }
  if (d.act === 'pkback0') { if (pullSheet.cur) pullSheet(pullSheet.cur, false); return; }
  if (d.tohaul) { if (pullSheet.cur) packIntoHaul(pullSheet.cur, d.tohaul); return; }
  if (d.act === 'packstart1') { return packStart(null, true); }
  if (d.act === 'haulmore') { if (pullSheet.cur) packStart(pullSheet.cur); return; }
  if (d.act === 'pkphoto2') { const pl = pullSheet.cur; if (pl) pickPic(packPhotoId(pl, d.pk), () => pullSheet(pl, true)); return; }
  if (d.act === 'pkphoto2rm') { const pl = pullSheet.cur; if (pl) { putPic(packPhotoId(pl, d.pk), ''); pullSheet(pl, true); } return; }
  if (d.pkimg2) { const pl0 = pullSheet.cur; if (pl0) putPic(packPhotoId(pl0, d.pk), ''); const pl = pullSheet.cur; if (pl) { pl.imgs = Object.assign({}, pl.imgs, { [d.pk]: +d.pkimg2 }); savePulls(); pullSheet(pl, true); } return; }
  if (d.pkmove != null) { const pl = pullSheet.cur, x = pl && pl.items[+d.pkmove]; if (x) { x.pk = (x.pk || 0) % (pl.n || 1) + 1; savePulls(); pullSheet(pl, true); toast(W.movedTo(x.pk)); } return; }
  if (d.act === 'packdone') return packDone();
  if (d.act === 'packcancel') { st.pack = null; prefs(); drawPackBar(); return; }
  if (d.pkimg) { const pl = pullSheet.cur; if (pl) { pl.img = +d.pkimg; if (pl.at0) putPic(packPicId(pl), ''); savePulls(); pullSheet(pl, true); } return; }
  if (d.act === 'pkphoto') { const pl = pullSheet.cur; if (pl) { if (!pl.at0) { pl.at0 = Date.now(); savePulls(); } pickPic(packPicId(pl), () => pullSheet(pl, true)); } return; }
  if (d.act === 'pkphotorm') { const pl = pullSheet.cur; if (pl && pl.at0) { putPic(packPicId(pl), ''); pullSheet(pl, true); } return; }
  if (d.boxoff != null) { const pl = pullSheet.cur; if (pl) { pl.off = d.boxoff === '1'; savePulls(); pullSheet(pl, true); } return; }
  if (d.hwhere != null) { const pl = pullSheet.cur; if (pl) { pl.where = pl.where === d.hwhere ? '' : d.hwhere; savePulls(); pullSheet(pl, true); } return; }
  if (d.boxprod) { const pl = pullSheet.cur; if (pl) { const o = SEALED?.[d.sid], it = o?.l.find(x => String(x[0]) === d.boxprod); pl.p = +d.boxprod; pl.pname = it?.[1] || ''; pl.pset = o?.n || ''; pl.psid = d.sid; pl.off = true; savePulls(); pullSheet(pl, true); } return; }
  if (d.act === 'boxprodrm') { const pl = pullSheet.cur; if (pl) { delete pl.p; delete pl.pname; delete pl.pset; delete pl.psid; savePulls(); pullSheet(pl, true); } return; }
  if (d.act === 'pkn') { const pl = pullSheet.cur; if (pl) { const was = pl.n || 1; pl.n = Math.max(1, Math.min(99, was + +d.n)); if (was === 1 && pl.n > 1) pl.items.forEach(x => { x.pk = x.pk || 1; }); savePulls(); pullSheet(pl, true); } return; }
  if (d.act === 'repeats') { repeatsSheet.back = pullSheet.cur && $('#sheet').open ? pullSheet.cur : null; repeatsSheet(); return; }
  if (d.act === 'repclose') { const b = repeatsSheet.back; repeatsSheet.back = null; if (b && (st.pulls || []).includes(b)) pullSheet(b, false); else { $('#sheet').close(); keepScroll(render); } return; }
  if (d.reprm || d.act === 'reprmall') {
    const l = d.reprm ? repeatCopies().filter(x => x.c.id === d.reprm && x.k.id === d.kid) : repeatCopies();
    const undo = removeCopies(l); repeatsSheet();
    toastUndo(l.length === 1 ? W.repeatRemoved : W.repeatsRemoved(l.length), () => { undo(); if ($('#sheet').open) repeatsSheet(); else keepScroll(render); });
    return;
  }
  if (d.repok) { const c = cards.get(d.repok), k = c?.copies.find(x => x.id === d.kid); if (k) { k.real = true; putCard(c); } repeatsSheet(); return; }
  if (d.act === 'pkaddday') { const pl = pullSheet.cur; if (pl) { const add = dayCopies(pl); pl.items.push(...add.map(({ c, k }) => ({ id: c.id, kid: k.id, pk: pullAddSheet.pk || 1 }))); savePulls(); toast(W.packAddedN(add.length)); pullAddSheet.redraw = null; pullSheet(pl, true); } return; }
  if (d.act === 'pkedit') { if (pullSheet.cur) pullSheet(pullSheet.cur, true); return; }
  if (d.act === 'pkeditdone') { const a = document.activeElement; if (a && a.blur) a.blur(); const pl = pullSheet.cur; if (pl) { if (!liveItems(pl).length && !pl.opened) { if (!pl.items.length) { st.pulls = (st.pulls || []).filter(x => x !== pl); prefs(); } pullSheet.cur = null; $('#sheet').close(); if (route().v === 'packs') render(); } else pullSheet(pl, false); } return; }
  if (d.pkrm != null) { const pl = pullSheet.cur; if (pl && (pl.n || 1) > 1 && pl.items[+d.pkrm]?.pk) { const x = pl.items[+d.pkrm], was = x.pk; x.pk = 0; savePulls(); pullSheet(pl, true); toastUndo(W.packOut, () => { x.pk = was; savePulls(); if ($('#sheet').open && pullSheet.cur === pl) pullSheet(pl, true); }); return; } if (pl) { const [x] = pl.items.splice(+d.pkrm, 1); savePulls(); pullSheet(pl, true); if (x) toastUndo(W.packRemoved, () => { pl.items.splice(+d.pkrm, 0, x); savePulls(); if ($('#sheet').open && pullSheet.cur === pl) pullSheet(pl, true); }); } return; }
  if (d.act === 'pkadd') { if (pullSheet.cur) pullAddSheet(pullSheet.cur, +d.pk || 1); return; }
  if (d.act === 'pkback') { pullAddSheet.redraw = null; if (pullSheet.cur) pullSheet(pullSheet.cur, true); return; }
  if (d.pkpick) { const pl = pullSheet.cur, c = cards.get(d.pkpick); if (pl && c) { const used = new Set(pl.items.map(x => x.kid)); const k = (d.kid && c.copies.find(k => k.id === d.kid && !used.has(k.id))) || c.copies.slice().reverse().find(k => !used.has(k.id)); if (k) { pl.items.push({ id: c.id, kid: k.id, pk: pullAddSheet.pk || 1 }); savePulls(); toast(W.packAdded(c.name)); } if (pullAddSheet.redraw) pullAddSheet.redraw(); else pullSheet(pl, true); } return; }
  if (d.act === 'pkdel') { const pl = pullSheet.cur; if (pl) t.closest('.delzone').innerHTML = `<p><b>${esc(W.delSure(haulName(pl)))}</b></p><p class="hint">${W.delSureHint}</p><div class="row" style="gap:8px"><button data-act="pkdelno">${W.keepIt}</button><button class="danger" data-act="pkdelyes">${W.delYes}</button></div>`; return; }
  if (d.act === 'pkdelno') { t.closest('.delzone').innerHTML = `<button class="plain" data-act="pkdel">${pullSheet.cur?.solo ? W.packDelete1 : W.haulDelete}</button>`; return; }
  if (d.act === 'pullback') { const g = st.pullsGone || [], pl = g[+d.i]; if (pl) { g.splice(+d.i, 1); delete pl.gone; st.pulls = [...(st.pulls || []), pl].sort((a, b) => b.at - a.at); savePulls(); toast(W.haulBack(haulName(pl))); if (g.length) goneSheet(); else $('#sheet').close(); keepScroll(render); } return; }
  if (d.act === 'gone') { goneSheet(); return; }
  if (d.act === 'pkdelyes') { const pl = pullSheet.cur; if (pl) { const g = { ...pl, gone: Date.now() }; st.pullsGone = [g, ...(st.pullsGone || [])].slice(0, 30); const was = (st.pulls || []).slice(); st.pulls = was.filter(x => x !== pl); prefs(); $('#sheet').close(); if (route().v === 'packs') render(); else location.hash = '#packs'; toastUndo(W.haulDeleted, () => { st.pulls = was; st.pullsGone = (st.pullsGone || []).filter(x => x !== g); prefs(); if (route().v === 'packs') keepScroll(render); }); } return; }
  if (d.pull !== undefined) { return pullSheet(haulOf(d.pull)); }
  if (d.act === 'topack') { const c = cards.get(d.id); if (c) toPackSheet(c); return; }
  if (d.topack) { const c = cards.get(d.id); if (c) putInPack(c, d.topack); return; }
  if (d.act === 'packfrom') { const pl = { at: Date.now(), at0: Date.now(), items: [] }; st.pulls = [pl, ...(st.pulls || [])]; savePulls(); pullSheet(pl, true); pullAddSheet(pl); return; }
  if (d.act === 'packs') { $('#sheet').open && $('#sheet').close(); if (route().v === 'packs') render(); else location.hash = '#packs'; return; }
  if (d.act === 'bprice') { st.bprice = !st.bprice; prefs(); keepScroll(() => drawBinder()); return; }
  if (d.pkzoom) { const ids = [...new Set($$('#sheet [data-pkzoom]').map(x => x.dataset.pkzoom))]; zoomList = ids; zoomAt = Math.max(0, ids.indexOf(d.pkzoom)); drawZoom(); return; }
  if (d.act === 'tradenight') return tradeNight();
  if (d.act === 'tngive') return tnGivePicker();
  if (d.tngive) { const c = cards.get(d.tngive); if (c) tn.give.push({ id: c.id, name: c.name, setId: c.setId, setName: c.setName, num: c.num, print: (c.copies.find(k => k.spare) || c.copies[0])?.print }); $('#sheet').close(); return tradeNight(); }
  if (d.tnadd) { const sid = d.s; if (!(sid in SDC)) await setData(sid); tn.get.push({ id: d.tnadd, name: d.n, setId: sid, setName: setName(sid), num: d.num, img: d.img }); return tradeNight(); }
  if (d.tnrm) { const [side, i] = d.tnrm.split(':'); tn[side].splice(+i, 1); return tradeNight(); }
  if (d.act === 'tnclear') { tn.give = []; tn.get = []; return tradeNight(); }
  if (d.act === 'tndone') return tnMake();
  if (d.act === 'upsok') { priceSeen(tradeLists().avail); $('#ups').innerHTML = ''; drawTradeList(); return; }
  if (d.act === 'scansound') { st.sound = !st.sound; prefs(); const b = $('#scan .soundb'); if (b) { b.textContent = st.sound ? W.soundOn : W.soundOff; b.setAttribute('aria-pressed', st.sound); } if (st.sound) buzz(true); return; }
  if (d.act === 'sethaptic') { st.haptic = st.haptic === false; prefs(); if (st.haptic) tap(); settingsSheet(); return; }
  if (d.act === 'setsound') { st.sound = !st.sound; prefs(); settingsSheet(); return; }
  if (d.act === 'scanset') { scanSetSheet(); return; }
  if (d.act === 'scansetclose') { $('#scan .setpick')?.remove(); scanPaused = false; resumeScan(); return; }
  if (d.scanseton != null) { setScanSet(d.scanseton); return; }
  if (d.face) { const k = /^\d+$/.test(d.key) ? +d.key : d.key, was = st.fav[k]; if (st.fav[k] === d.face) { toast(W.isFace); return; } st.fav[k] = d.face; prefs(); keepScroll(render); toastUndo(W.faceSet, () => { if (was) st.fav[k] = was; else delete st.fav[k]; prefs(); keepScroll(render); }); return; }
  if (d.twinon) { twinOn(d.for, d.twinon); return; }
  if (d.scanmode) { scanMode = d.scanmode; $$('[data-scanmode]').forEach(b => b.setAttribute('aria-pressed', b.dataset.scanmode === scanMode)); resumeScan(); return; }
  if (d.act === 'chkadd') { const c = await ensureCard(d.id).catch(() => null); if (c) { addToList(c, []); buzz(true); toast(W.addedToList(c.name)); } resumeScan(); return; }
  if (d.act === 'savephoto') return savePhoto();
  if (d.tpick) { tpick.has(d.tpick) ? tpick.delete(d.tpick) : tpick.add(d.tpick); return drawPickGrid(); }
  if (d.act === 'tpickall' || d.act === 'tpicknone') { const l = tradeShown().filter(c => !tpq.trim() || matchQ(c, tpq)); for (const c of l) d.act === 'tpickall' ? tpick.add(c.id) : tpick.delete(c.id); return drawPickGrid(); }
  if (d.act === 'sharetrades') return shareTradesSheet();
  if (d.act === 'tradepic') return shareTradePic();
  if (d.act === 'tradepdf') return shareTradePdf();
});
document.addEventListener('keydown', e => { if (e.key === 'Enter' && (e.target.id === 'q' || e.target.id === 'insetq' || e.target.id === 'dexq')) { e.preventDefault(); e.target.blur(); tjStep(0); } });
document.addEventListener('input', e => {
  if (e.target.id === 'tq') { tq = e.target.value; drawTradeList(); }
  if (e.target.id === 'dexq') { dq = e.target.value; indexView.jump?.(); }
  if (e.target.id === 'q') { st.q = e.target.value; drawBinder(); }
  if (e.target.id === 'setq') drawSets(e.target.value);
});
document.addEventListener('change', e => {
  if (e.target.dataset.reprint) { const it = scanList.find(x => x.key === e.target.dataset.reprint); if (it) { it.print = e.target.value; saveSL(); drawTray(); } }
  if (e.target.dataset.tprint) { const it = scanList.find(x => x.key === e.target.dataset.tprint); if (it) { it.print = e.target.value; saveSL(); } }
  if (e.target.id === 'setsort') { st.setSort = e.target.value; prefs(); if (setView.redraw) keepScroll(() => setView.redraw()); return; }
  if (e.target.id === 'tsort') { st.tsort = e.target.value; prefs(); drawTradeList(); }
  if (e.target.id === 'tmin') { st.tf = Object.assign({}, st.tf, { min: +e.target.value, over1: false }); prefs(); drawTradeList(); }
  if (e.target.id === 'group') { st.group = e.target.value; if (st.group === 'value') st.bprice = true; prefs(); drawBinder(); }
  if (e.target.id === 'region') { st.region = e.target.value; prefs(); indexView(); }
});
$('#scan').addEventListener('close', () => { if (running) closeScan(); });
$('#sheet').addEventListener('close', () => { if (route().v === 'packs' && String(lastRoute).startsWith('packs/')) keepScroll(render); });
window.addEventListener('hashchange', render);

/* ---------- start ---------- */
(async () => {
  try { for (const o of await loadAll()) { const k = o.kind_; delete o.kind_; if (k === 'sealed') sealed.set(o.id, o); else if (k === 'binder') { if (o.rule?.k === 'era') o.rule.v = ({ 'Original era': 'WOTC era', 'Neo era': 'WOTC era', 'e-Card era': 'WOTC era', 'Original Series': 'WOTC era', 'Neo Series': 'WOTC era', 'e-Card Series': 'WOTC era', 'EX Series': 'EX era' })[o.rule.v] || String(o.rule.v || '').replace(/ era$/, o.rule.v === 'EX era' || o.rule.v === 'WOTC era' ? ' era' : ' Series'); binders.set(o.id, o); } else if (k === 'card') cards.set(o.id, o); else if (k === 'pic' && o.u) PICS.set(o.id.slice(4), o.u); } } catch (e) {}
  movePromos();
  render();
  if (!st.introV && !TEST) setTimeout(introSheet, 400);
  allSets().catch(() => {});
  if (navigator.storage?.persist) navigator.storage.persist().catch(() => {});
  if ('serviceWorker' in navigator && !TEST && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
})();
if (TEST) window.__test = { feed: src => new Promise(r => { const i = $('#feed'); feedImg = i; i.onload = () => r(); i.src = src; }), cards, identify, readNumber, nameScore };

/* Back to top: shows once you have scrolled a good way down. */
(() => {
  const b = document.getElementById('totop'); if (!b) return;
  b.setAttribute('aria-label', W.toTop);
  let on = false;
  const check = () => { const v = window.scrollY > window.innerHeight * 1.2; if (v !== on) { on = v; b.classList.toggle('on', v); } };
  window.addEventListener('scroll', check, { passive: true }); window.addEventListener('hashchange', () => setTimeout(check, 50));
  b.onclick = () => window.scrollTo({ top: 0, behavior: 'smooth' });
})();
/* While the keyboard is up, the bottom bar steps aside so it doesn't float above the keys. */
/* Like a phone app: dragging the page puts the keyboard away, so the bottom bar comes back in one piece. */
let dragY = null;
document.addEventListener('touchstart', e => { dragY = e.touches[0].clientY; }, { passive: true });
document.addEventListener('touchmove', e => {
  const a = document.activeElement;
  if (dragY == null || !a || !a.matches?.('input,textarea') || a.closest('dialog') || e.target.closest?.('input,textarea')) return;
  if (Math.abs(e.touches[0].clientY - dragY) > 12) { a.blur(); dragY = null; }
}, { passive: true });
document.addEventListener('focusin', e => { if (e.target.matches('input:not([type=checkbox]):not([type=radio]),textarea')) document.body.classList.add('typing'); });
document.addEventListener('focusout', () => setTimeout(() => { if (!document.activeElement?.matches?.('input,textarea')) document.body.classList.remove('typing'); }, 50));

/* ---------- Pokédex extras: random card, region jump, share what you still need ---------- */
function randomCard() {
  const all = owned(); if (!all.length) return toast(W.noCardsYet2);
  const c = all[Math.floor(Math.random() * all.length)];
  zoomList = [c.id]; zoomAt = 0; drawZoom();
}
function jumpRegion(nm) {
  const b = $$('[data-band]').find(x => x.dataset.band === nm); if (!b) return;
  window.scrollTo({ top: b.getBoundingClientRect().top + window.scrollY - 12, behavior: 'smooth' });
}
async function missingList() {
  const dex = await dexList().catch(() => []), fm = foundMap(), total = dex.length;
  const regs = st.region ? REGIONS.filter(r => r[0] === st.region) : REGIONS.filter(r => r[1] <= total);
  const out = [];
  for (const [, a, b] of regs) for (let n = a; n <= Math.min(b, total); n++) if (!fm.has(n)) out.push({ n, name: dex[n - 1] || 'No. ' + pad3(n) });
  return out;
}
async function shareMissingSheet() {
  const list = await missingList();
  $('#sheet').innerHTML = `<div class="dh"><h2>${W.shareMissing}</h2><button class="menu" data-act="close" aria-label="${W.close}">✕</button></div>
   <div class="db"><p>${W.missingNote(list.length, st.region)}</p>
   <div class="opts"><button class="pri" data-act="missingpic">${W.sharePic}</button><button data-act="missingtext">${W.copyText}</button></div><p class="hint" id="sharemsg"></p></div>`;
  $('#sheet').showModal();
}
const spriteOf = n => `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${n}.png`;
async function shareFiles(cvs, base, title) {
  const day = today();
  const files = await Promise.all(cvs.map((cv, i) => new Promise(ok => cv.toBlob(b => ok(new File([b], `${base}-${day}${cvs.length > 1 ? '-' + (i + 1) : ''}.png`, { type: 'image/png' })), 'image/png'))));
  if (navigator.canShare && navigator.canShare({ files })) { try { await navigator.share({ files, title }); } catch (e) {} }
  else for (const f of files) { const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; document.body.append(a); a.click(); a.remove(); }
}
async function shareMissingPic() {
  const list = await missingList(); if (!list.length) return;
  const m = $('#sharemsg'), btns = $$('#sheet .opts button'); btns.forEach(b => b.disabled = true);
  try {
    const css = getComputedStyle(document.documentElement), bg = css.getPropertyValue('--bg').trim() || '#eceff1', ink = css.getPropertyValue('--ink').trim() || '#14171a', mute = css.getPropertyValue('--mute').trim() || '#666d73';
    const W0 = 1200, cols = 8, pad = 36, cw = (W0 - pad * 2) / cols, rowH = cw + 44, per = cols * 30, imgs = [];
    for (let i = 0; i < list.length; i += 16) { imgs.push(...await Promise.all(list.slice(i, i + 16).map(x => loadImg(spriteOf(x.n))))); if (m) m.textContent = W.makingPic(Math.min(i + 16, list.length), list.length); }
    const title = st.owner ? W.ownersNeeds(st.owner) : W.myNeeds, cvs = [];
    for (let p = 0; p < list.length; p += per) {
      const part = list.slice(p, p + per), top = p ? 70 : 140, cv = document.createElement('canvas');
      cv.width = W0; cv.height = top + Math.ceil(part.length / cols) * rowH + 40;
      const g = cv.getContext('2d'); g.fillStyle = bg; g.fillRect(0, 0, cv.width, cv.height); g.textBaseline = 'top'; g.imageSmoothingEnabled = false;
      if (!p) { g.fillStyle = ink; g.font = '700 46px system-ui, sans-serif'; g.fillText(title, pad, 40); g.fillStyle = mute; g.font = '400 24px system-ui, sans-serif'; g.fillText(`${W.nPokemon(list.length)}${st.region ? ' · ' + st.region : ''} · ${new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}`, pad, 96); }
      else { g.fillStyle = mute; g.font = '400 24px system-ui, sans-serif'; g.fillText(`${title} · ${W.partOf(p / per + 1, Math.ceil(list.length / per))}`, pad, 28); }
      part.forEach((x, i) => {
        const cx = pad + (i % cols) * cw, cy = top + Math.floor(i / cols) * rowH, im = imgs[p + i];
        if (im) g.drawImage(im, cx + 8, cy, cw - 16, cw - 16);
        g.textAlign = 'center'; g.fillStyle = ink; g.font = '600 16px system-ui, sans-serif';
        let t = x.name; while (t.length > 1 && g.measureText(t).width > cw - 6) t = t.slice(0, -2) + '…';
        g.fillText(t, cx + cw / 2, cy + cw - 10); g.fillStyle = mute; g.font = '400 14px system-ui, sans-serif'; g.fillText('No. ' + pad3(x.n), cx + cw / 2, cy + cw + 10); g.textAlign = 'left';
      });
      cvs.push(cv);
    }
    await photoReady(cvs, 'still-need', title); return;
  } catch (e) { if (m) m.textContent = W.picFailed2; }
  btns.forEach(b => b.disabled = false);
}
async function shareMissingText() {
  const list = await missingList(), title = st.owner ? W.ownersNeeds(st.owner) : W.myNeeds;
  const text = `${title}${st.region ? ' (' + st.region + ')' : ''}:\n` + list.map(x => `${pad3(x.n)} ${x.name}`).join('\n');
  try { if (navigator.share) await navigator.share({ title, text }); else { await navigator.clipboard.writeText(text); toast(W.copied); } } catch (e) { try { await navigator.clipboard.writeText(text); toast(W.copied); } catch (e2) {} }
}

/* ---------- Pull log: log a pack, then see what you pulled ---------- */
/* ---------- Hauls: one record per thing you got (a pack, a tin, a box, a trade), with its cards ---------- */
const haulId = pl => pl.at0 || pl.at;
const haulOf = id => (st.pulls || []).find(x => String(haulId(x)) === String(id));
const liveItems = pl => pl.items.filter(x => cards.get(x.id)?.copies.some(k => k.id === x.kid));
const haulCards = pl => liveItems(pl).map(x => cards.get(x.id));
const haulValue = pl => liveItems(pl).reduce((a, x) => { const c = cards.get(x.id), k = c.copies.find(k => k.id === x.kid); return a + (copyValue(c, k) || 0); }, 0);
function haulName(pl) {
  if (pl.name) return pl.name;
  if (pl.pname) return pl.pname;
  const sid = packSet(haulCards(pl)), sn = setName(sid) || haulCards(pl)[0]?.setName || '';
  if (pl.solo) return sn ? W.setPack(sn) : W.pack1;
  return [sn, pl.kind].filter(Boolean).join(' · ') || W.haul;
}
const haulPlaces = () => [...new Set((st.pulls || []).map(x => (x.where || '').trim()).filter(Boolean))].slice(0, 6);
const usedKids = () => new Set((st.pulls || []).flatMap(x => x.items.map(i => i.kid)));
/* Older packs and boxes become hauls: each box with its packs turns into one haul. */
function migrateHauls() {
  if (!st.haulV) {
    const boxes = st.boxes || [], ps = (st.pulls || []).slice();
    for (const b of boxes) {
      const mine = ps.filter(pl => pl.box === b.id).sort((a, c) => a.at - c.at); if (!mine.length) continue;
      const h = mine[0]; h.items.forEach(x => { x.pk = 1; });
      mine.slice(1).forEach((o, i) => { o.items.forEach(x => { x.pk = i + 2; }); h.items.push(...o.items); ps.splice(ps.indexOf(o), 1); });
      h.n = Math.max(mine.length, h.n || 1);
      Object.assign(h, { name: b.name, got: b.got || h.got, where: h.where || b.where || '', note: [h.note, b.note].filter(Boolean).join(' · ') });
      for (const k of ['p', 'pname', 'pset', 'psid', 'off', 'maker']) if (b[k] != null) h[k] = b[k];
    }
    for (const pl of ps) { delete pl.box; if (!pl.at0) pl.at0 = pl.at; }
    st.pulls = ps.sort((a, b) => b.at - a.at); st.haulV = 2; prefs(); return;
  }
  if (st.haulV === 2) { for (const pl of st.pulls || []) if ((pl.n || 1) <= 1 && !pl.name && !pl.p && !pl.got && !pl.paid) pl.solo = true; st.haulV = 3; prefs(); }
  if (st.haulV === 1 && cards.size) {
    // Hauls made from several packs lost which card was in which pack: split them again where there's a clear break between adds.
    for (const pl of st.pulls || []) {
      const n = pl.n || 1; if (n < 2 || pl.items.some(x => x.pk)) continue;
      const t = x => cards.get(x.id)?.copies.find(k => k.id === x.kid)?.added || 0;
      const its = pl.items.slice().sort((a, b) => t(a) - t(b));
      if (its.some(x => !t(x))) continue;
      const gaps = its.slice(1).map((x, i) => [t(x) - t(its[i]), i + 1]).filter(g => g[0] > 120000).sort((a, b) => b[0] - a[0]).slice(0, n - 1).map(g => g[1]).sort((a, b) => a - b);
      if (gaps.length !== n - 1) continue;
      let pk = 1; its.forEach((x, i) => { if (gaps.includes(i)) pk++; x.pk = pk; });
      pl.items = its;
    }
    st.haulV = 2; prefs(); migrateHauls();
  }
}
function packStart(haul, solo) {
  st.pack = { at: Date.now() }; if (solo) st.pack.solo = true; if (haul) { st.pack.haul = haulId(haul); const used = new Set(liveItems(haul).map(it => pkOf(haul, it))); let pk = 1; while (pk <= (haul.n || 1) && used.has(pk)) pk++; st.pack.pk = pk; }
  prefs(); if ($('#dlg').open) $('#dlg').close(); if ($('#sheet').open) $('#sheet').close(); drawPackBar(); toast(haul ? W.haulAdding(haulName(haul)) : solo ? W.packStarted1 : W.packStarted);
}
function packCards() {
  if (!st.pack) return [];
  const out = [];
  for (const c of owned()) for (const k of c.copies) if ((k.added || 0) >= st.pack.at) out.push({ c, k });
  return out;
}
function drawPackBar() {
  let b = $('#packbar');
  if (!st.pack) { if (b) b.hidden = true; document.body.classList.remove('packing'); return; }
  if (!b) { b = document.createElement('div'); b.id = 'packbar'; b.className = 'packbar'; document.body.appendChild(b); }
  const n = packCards().length, h = st.pack.haul && haulOf(st.pack.haul);
  b.hidden = false; document.body.classList.add('packing');
  b.innerHTML = `<span><b>${h ? esc(W.addingTo(haulName(h))) : st.pack.solo ? W.packOpen1 : W.packOpen}</b> · ${W.nCards(n)}</span><span class="sp"></span><button class="lnk" data-act="packcancel">${W.cancel}</button><button class="pri" data-act="packdone">${W.done}</button>`;
}
function packDone() {
  const got = packCards(), h = st.pack.haul && haulOf(st.pack.haul), pk = st.pack.pk || 1;
  const items = got.map(({ c, k }) => ({ id: c.id, kid: k.id, pk }));
  if (h) { if ((h.n || 1) === 1 && pk > 1) h.items.forEach(x => { x.pk = x.pk || 1; }); h.items.push(...items); if (items.length) h.n = Math.max(h.n || 1, pk); st.pack = null; savePulls(); drawPackBar(); pullSheet(h, false); return; }
  const solo = !!st.pack.solo, pl = { at: st.pack.at, at0: st.pack.at, end: Date.now(), items, n: 1 };
  if (solo) pl.solo = true;
  if (st.pack.kind === 'blister') pl.name = W.blisterName;
  st.pulls = [pl, ...(st.pulls || [])].slice(0, 400);
  st.pack = null; prefs(); drawPackBar();
  if (solo && got.length) { pullSheet(pl, false); return; }
  // A new haul opens ready to fill in. Nothing added yet (opened before logging): pick the cards you already added.
  pullSheet(pl, true); if (!got.length) pullAddSheet(pl, 1);
}
/* Which pack of a haul a card is in: 1, 2, 3… or 0 for "not in a pack" (only when a haul has several packs). */
const pkOf = (pl, x) => (pl.n || 1) <= 1 ? 1 : Math.min(x.pk || 0, pl.n || 1);
function pullSheet(pl, edit) {
  if (!pl) return;
  if (edit === undefined) edit = pullSheet.cur === pl && pullSheet.edit;
  pullSheet.cur = pl; pullSheet.edit = !!edit;
  const items = pl.items.map((x, n) => ({ n, x, c: cards.get(x.id), k: cards.get(x.id)?.copies.find(k => k.id === x.kid) })).filter(x => x.c && x.k);
  items.forEach(it => { it.v = copyValue(it.c, it.k); });
  const total = items.reduce((a, it) => a + (it.v || 0), 0);
  const best = items.slice().sort((a, b) => (b.v || 0) - (a.v || 0))[0];
  const opened = new Date(pl.at).toISOString().slice(0, 10), N = pl.n || 1;
  const tile = it => edit
    ? `<button class="tile" data-pkrm="${it.n}" aria-label="${esc(W.packRemove(it.c.name))}">${cardFace(it.c, { heart: false })}<span class="tick" style="background:var(--coral)">✕</span><div class="t">${esc(it.c.name)}</div><div class="n">${esc(W.printNames[it.k.print] || '')}</div></button>`
    : `<button class="tile" data-pkzoom="${esc(it.c.id)}">${cardFace(it.c, { heart: false })}<div class="t">${esc(it.c.name)}</div><div class="n">${esc(W.printNames[it.k.print] || '')}${it.v != null ? ' · ' + money(it.v) : ''}</div></button>`;
  const grid = list => `<div class="grid" style="padding:0">${list.map(tile).join('')}</div>`;
  // One section per pack, with its picture, its cards and what they're worth.
  let packs = '';
  if (N > 1) {
    for (let i = 1; i <= N; i++) {
      const l = items.filter(it => pkOf(pl, it.x) === i), v = l.reduce((a, it) => a + (it.v || 0), 0), sid = packSet(l.map(it => it.c)), img = (pl.imgs || {})[i];
      packs += `<div class="packsec"><div class="packhd">${packFace(pl, i, l.map(it => it.c), sid)}<div><b>${W.packN(i)}</b><span class="mono mute">${W.nCards(l.length)}${v ? ` · <em class="${pl.paid ? (v >= pl.paid / N ? 'up' : 'dn') : ''}">≈ ${money(v)}</em>` : ''}${pl.paid ? ' · ' + W.paidEach(money(pl.paid / N)) : ''}</span>${edit ? packImgPicks(pl, i, sid) : ''}</div></div>
        ${l.length ? grid(l) : `<p class="hint">${W.packNone}</p>`}${edit ? `<button class="lnk" data-act="pkadd" data-pk="${i}">${W.packAddTo(i)}</button>` : ''}</div>`;
    }
    const loose = items.filter(it => !pkOf(pl, it.x));
    if (loose.length) packs += `<div class="packsec"><div class="packhd"><div><b>${W.notInPack}</b><span class="mono mute">${W.nCards(loose.length)}</span>${edit ? `<p class="hint" style="margin:2px 0 0">${W.notInPackHint}</p>` : ''}</div></div>${edit ? `<div class="grid" style="padding:0">${loose.map(it => `<button class="tile" data-pkmove="${it.n}">${cardFace(it.c, { heart: false })}<div class="t">${esc(it.c.name)}</div><div class="n">${W.tapToMove}</div></button>`).join('')}</div>` : grid(loose)}</div>`;
  } else packs = (edit ? `<p class="hint" style="margin:4px 0 8px">${W.packRmHint}</p>` : '') + grid(items) + (edit ? `<button style="margin-top:12px" data-act="pkadd" data-pk="1">${W.packAddCard}</button>` : '');
  const maker = pl.off === false ? (pl.maker || W.makerOther) : pl.p ? W.officialShort : '';
  const row = (l, v) => v ? `<div class="hrowf"><span class="mono mute">${l}</span><span>${v}</span></div>` : '';
  const vsPaid = pl.paid ? (total >= pl.paid ? 'up' : 'dn') : '';
  $('#sheet').innerHTML = `<div class="dh"><h2>${edit ? (pl.solo ? W.editPack1 : W.editHaul) : esc(haulName(pl))}</h2><button class="menu" data-act="${edit ? 'pkeditdone' : 'close'}" aria-label="${W.close}">✕</button></div>
   <div class="db">${edit ? haulForm(pl) + `<div><span class="mono mute">${W.packCardsEdit}</span>${repeatBar(new Set(pl.items.map(x => x.kid)))}${packs}</div>
   <div class="delzone"><button class="plain" data-act="pkdel">${pl.solo ? W.packDelete1 : W.haulDelete}</button></div>`
   : `${row(W.haulWhat, esc([pl.pname && pl.pname !== haulName(pl) ? pl.pname : '', maker, N > 1 ? W.packsN(N) : ''].filter(Boolean).join(' · ')))}
   ${row(W.haulBought, esc([pl.got ? fd(pl.got) : '', pl.where].filter(Boolean).join(' · ')))}
   ${row(W.haulOpened, esc(fd(opened)))}
   ${pl.note ? row(W.boxNote, esc(pl.note)) : ''}
   ${repeatBar(new Set(pl.items.map(x => x.kid)))}<div class="hstats" style="margin:12px 0 6px"><div class="hstat"><span class="mono mute">${W.haulPaid}</span>${pl.paid ? `<b>${money(pl.paid)}</b>` : `<button class="lnk" data-act="pkedit">${W.addPaid}</button>`}</div><div class="hstat"><span class="mono mute">${W.cardsWorth(items.length)}</span><b class="${vsPaid}">${total ? '≈ ' + money(total) : W.noPrice}</b></div>${pl.paid && total ? `<div class="hstat"><span class="mono mute">${total >= pl.paid ? W.ahead : W.behind}</span><b class="${vsPaid}">${(total >= pl.paid ? '+' : '−') + money(Math.abs(total - pl.paid))}</b></div>` : ''}</div>
   ${best && best.v ? `<p>${W.bestPull(esc(best.c.name), money(best.v))}</p>` : ''}
   ${!pl.got && !pl.where && !pl.paid && !pl.name ? `<p class="hint">${W.haulAddDetails}</p>` : ''}${packs}`}</div>
   <div class="foot">${edit ? `<span></span><button class="pri" data-act="pkeditdone">${W.done}</button>` : pl.solo ? `<button data-act="tohaul">${W.addToHaul}</button><button class="pri" data-act="pkedit">${W.edit}</button>` : `<button data-act="haulmore">${W.openAnother}</button><button class="pri" data-act="pkedit">${W.edit}</button>`}</div>`;
  if (!$('#sheet').open) $('#sheet').showModal();
  if (edit) haulFormWire(pl);
}
const packPhotoId = (pl, i) => 'pack:' + haulId(pl) + ':' + i;
function toHaulSheet(pl) {
  const hs = livePulls().filter(x => !x.solo && x !== pl).slice(0, 10);
  $('#sheet').innerHTML = `<div class="dh"><h2>${W.addToHaul}</h2><button class="menu" data-act="pkback0" aria-label="${W.close}">✕</button></div>
   <div class="db"><p class="mute">${esc(haulName(pl))} · ${W.nCards(liveItems(pl).length)}</p>
   <button class="optrow" data-tohaul="new"><span>${W.newHaulFrom}</span><span class="mute">›</span></button>
   ${hs.map(h => `<button class="optrow" data-tohaul="${esc(String(haulId(h)))}"><span>${esc(haulName(h))}</span><span class="mute">${esc(fd(h.got || new Date(h.at).toISOString().slice(0, 10)))} · ${W.packsN(h.n || 1)}</span></button>`).join('')}</div>`;
  if (!$('#sheet').open) $('#sheet').showModal();
}
function packIntoHaul(pl, id) {
  if (id === 'new') { delete pl.solo; pl.n = 1; pl.items.forEach(x => { x.pk = 1; }); savePulls(); pullSheet(pl, true); return; }
  const h = haulOf(id); if (!h) return;
  const was = JSON.stringify({ h: { items: h.items, n: h.n, imgs: h.imgs } }), wasPulls = (st.pulls || []).slice();
  if ((h.n || 1) === 1) h.items.forEach(x => { x.pk = x.pk || 1; });
  const pk = (h.items.length ? (h.n || 1) + 1 : 1);
  h.items.push(...pl.items.map(x => ({ id: x.id, kid: x.kid, pk })));
  h.n = Math.max(h.n || 1, pk); if (pl.img) h.imgs = Object.assign({}, h.imgs, { [pk]: pl.img });
  st.pulls = (st.pulls || []).filter(x => x !== pl); savePulls(); pullSheet(h, false);
  toastUndo(W.packMoved(haulName(h)), () => { const o = JSON.parse(was).h; Object.assign(h, o); st.pulls = wasPulls; savePulls(); if (route().v === 'packs') keepScroll(render); if ($('#sheet').open) $('#sheet').close(); });
}
function packImgPicks(pl, i, sid) {
  const ch = [...new Set([...packChoices(sid), pl.p].filter(Boolean))], own = PICS.has(packPhotoId(pl, i)), cur = own ? 'own' : ((pl.imgs || {})[i] || ch[0]);
  return `<div class="packpicks sm">${ch.map(p => `<button class="packpick" data-pkimg2="${p}" data-pk="${i}" aria-pressed="${cur === p}"><img src="${packThumb(p)}" alt="" loading="lazy" onerror="this.parentNode.remove()"></button>`).join('')}${own ? `<button class="packpick" aria-pressed="true"><img src="${PICS.get(packPhotoId(pl, i))}" alt=""></button>` : ''}</div>
   <p class="picrow" style="margin-top:4px"><button class="lnk" data-act="pkphoto2" data-pk="${i}">${own ? W.picChange : W.packPhoto}</button>${own ? ` · <button class="lnk" data-act="pkphoto2rm" data-pk="${i}">${W.picRemove}</button>` : ''}</p>`;
}
const packFace = (pl, i, l, sid) => PICS.has(packPhotoId(pl, i)) ? `<span class="packpic"><img src="${PICS.get(packPhotoId(pl, i))}" alt=""></span>` : packPic(sid, l, (pl.imgs || {})[i] ? { img: pl.imgs[i] } : null);
function haulForm(pl) {
  const places = haulPlaces(), opened = new Date(pl.at).toISOString().slice(0, 10);
  return `<label class="f">${W.haulName}<input id="hname" type="text" value="${esc(pl.name || '')}" placeholder="${esc(haulName(pl))}" autocomplete="off" enterkeyhint="done"></label>
   ${pl.solo ? '' : `<div><span class="mono mute">${W.boxProduct}</span>
   ${pl.p ? `<div class="boxprod"><img src="${packThumb(pl.p)}" alt="" onerror="this.remove()"><div><b>${esc(pl.pname || '')}</b><span class="mono mute">${esc(pl.pset || '')}</span><button class="lnk" data-act="boxprodrm">${W.boxProdRm}</button></div></div>`
   : `<p class="hint" style="margin:4px 0 8px">${W.boxProductHint}</p><label class="search" style="margin:0"><span aria-hidden="true">⌕</span><input id="boxpq" type="search" placeholder="${W.boxProductFind}" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="search"></label><div id="boxpres"></div>`}</div>
   <div><span class="mono mute">${W.boxMaker}</span><div class="chips" style="flex-wrap:wrap;margin-top:8px;overflow:visible"><button class="chip" data-boxoff="1" aria-pressed="${pl.off !== false}">${W.makerOfficial}</button><button class="chip" data-boxoff="0" aria-pressed="${pl.off === false}">${W.makerOther}</button></div>
   ${pl.off === false ? `<label class="search" style="margin:8px 0 0"><input id="boxmaker" type="text" placeholder="${W.makerHint}" value="${esc(pl.maker || '')}" autocomplete="off" enterkeyhint="done"></label>` : ''}</div>
   <div class="pk-row"><span class="mono mute" style="width:auto">${W.packCount}</span><span class="sp"></span><div class="stepper"><button data-act="pkn" data-n="-1" aria-label="−">−</button><b>${pl.n || 1}</b><button data-act="pkn" data-n="1" aria-label="+">+</button></div></div>`}
   <div class="row" style="gap:12px;align-items:flex-end"><label class="f" style="flex:1">${W.boxGot}<input id="hgot" type="date" value="${esc(pl.got || '')}" max="${today()}"></label><label class="f" style="width:110px">${W.haulPaid}<input id="hpaid" type="text" inputmode="decimal" value="${pl.paid ? esc(String(pl.paid)) : ''}" placeholder="$" autocomplete="off" enterkeyhint="done"></label></div>
   <div><span class="mono mute">${W.boxWhere}</span><label class="search" style="margin:8px 0 0"><input id="hwhere" type="text" placeholder="${W.packWhereHint}" value="${esc(pl.where || '')}" autocomplete="off" enterkeyhint="done"></label>
   ${places.length ? `<div class="chips" style="margin-top:8px">${places.map(w => `<button class="chip" data-hwhere="${esc(w)}" aria-pressed="${pl.where === w}">${esc(w)}</button>`).join('')}</div>` : ''}</div>
   <label class="f">${W.haulOpened}<input id="pdate" type="date" value="${opened}" max="${today()}"></label>
   ${packPicRow(pl, haulCards(pl))}
   <label class="f">${W.boxNote}<textarea id="hnote" rows="2" placeholder="${W.boxNoteHint}">${esc(pl.note || '')}</textarea></label>`;
}
function haulFormWire(pl) {
  const on = (sel, f) => { const e = $(sel); if (!e) return; e.onchange = () => { f(e.value); savePulls(); }; if (e.tagName === 'INPUT') e.onkeydown = ev => { if (ev.key === 'Enter') { ev.preventDefault(); e.blur(); } }; };
  on('#hname', v => { pl.name = v.trim(); });
  on('#boxmaker', v => { pl.maker = v.trim(); });
  on('#hgot', v => { pl.got = /^\d{4}-\d\d-\d\d$/.test(v) ? v : ''; });
  on('#hpaid', v => { const n = parseFloat(String(v).replace(/[^0-9.]/g, '')); pl.paid = n > 0 ? +n.toFixed(2) : 0; });
  on('#hwhere', v => { pl.where = v.trim(); });
  on('#hnote', v => { pl.note = v.trim(); });
  on('#pdate', v => { if (/^\d{4}-\d\d-\d\d$/.test(v)) pl.at = new Date(v + 'T12:00:00').getTime(); });
  const q = $('#boxpq');
  if (q) {
    const draw = () => {
      const ws = norm(q.value).split(' ').filter(Boolean), out = [];
      if (ws.length && SEALED) for (const [sid, o] of Object.entries(SEALED)) { for (const [pid, nm] of o.l) { const t = ' ' + norm(nm + ' ' + o.n) + ' '; if (ws.every(w => t.includes(w))) out.push([pid, nm, o.n, sid]); } if (out.length > 40) break; }
      if (!$('#boxpres')) return;
      $('#boxpres').innerHTML = !ws.length ? '' : SEALED ? (out.length ? out.slice(0, 30).map(([pid, nm, sn, sid]) => `<button class="boxprod pick" data-boxprod="${pid}" data-sid="${esc(sid)}"><img src="${packThumb(pid)}" alt="" loading="lazy" onerror="this.style.visibility='hidden'"><div><b>${esc(nm)}</b><span class="mono mute">${esc(sn)}</span></div></button>`).join('') : `<p class="hint">${W.boxProdNone}</p>`) : `<p class="hint"><span class="spin"></span> ${W.searching}</p>`;
    };
    q.oninput = draw; sealedP().then(draw);
  }
}
let SEALED = null;
const sealedP = () => SEALED ? Promise.resolve(SEALED) : getJSON(new URL('data/sealed.json', location.href).href, 15000).then(j => (SEALED = j || {})).catch(() => (SEALED = {}));
function packPicRow(pl, list) {
  const sids = [...new Set(list.map(c => c.setId))], ch = [...new Set([pl.p, ...sids.flatMap(packChoices)].filter(Boolean))], own = pl.at0 && PICS.has(packPicId(pl)), cur = own ? 'own' : (pl.img || ch[0] || '');
  return `<div class="pk-row" style="display:block"><span class="mono mute">${W.packPicture}</span>
   <p class="hint" style="margin:4px 0 0">${W.haulPicHint}</p><div class="packpicks">${ch.map(p => `<button class="packpick" data-pkimg="${p}" aria-pressed="${cur === p}"><img src="${packThumb(p)}" alt="" loading="lazy" onerror="this.parentNode.remove()"></button>`).join('')}${own ? `<button class="packpick" aria-pressed="true"><img src="${PICS.get(packPicId(pl))}" alt=""></button>` : ''}</div>
   <p class="picrow" style="margin-top:6px"><button class="lnk" data-act="pkphoto">${own ? W.picChange : W.packPhoto}</button>${own ? ` · <button class="lnk" data-act="pkphotorm">${W.picRemove}</button>` : ''}</p></div>`;
}
const savePulls = () => { st.pulls = (st.pulls || []).slice().sort((a, b) => b.at - a.at); prefs(); };
/* Add cards you already have to a haul: your cards, newest first, with a search box. */
function pullAddSheet(pl, pk) {
  pk = pk || 1; pullAddSheet.pk = pk;
  let q = '';
  const inPack = new Set(pl.items.map(x => x.kid));
  const draw = () => {
    const used = usedKids(), list = [];
    for (const c of owned()) if (!q.trim() || matchQ(c, q)) for (const k of c.copies) if (!inPack.has(k.id) && !used.has(k.id)) list.push({ c, k });
    list.sort((a, b) => (b.k.added || 0) - (a.k.added || 0));
    let day = '';
    $('#pkaddgrid').innerHTML = list.length ? list.slice(0, 120).map(({ c, k }) => { const d = k.added ? new Date(k.added) : null, dl = d ? d.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' }) : W.noDate; const h = dl !== day ? `${day ? '</div>' : ''}<p class="mono mute" style="margin:12px 0 6px">${esc(dl)}</p><div class="grid" style="padding:0">` : ''; day = dl; return h + `<button class="tile" data-pkpick="${esc(c.id)}" data-kid="${esc(k.id)}">${cardFace(c, { heart: false })}<div class="t">${esc(c.name)}</div><div class="n">${d ? esc(d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })) : ''}</div></button>`; }).join('') + '</div>' : `<p class="hint">${W.noFilterMatch}</p>`;
  };
  const day = dayCopies(pl);
  $('#sheet').innerHTML = `<div class="dh"><h2>${(pl.n || 1) > 1 ? W.packAddTo(pk) : W.packAddCard}</h2><button class="menu" data-act="pkback" aria-label="${W.close}">✕</button></div>
   <div class="db">${day.length ? `<button data-act="pkaddday">${W.packAddDay(day.length, fd(new Date(pl.at).toISOString().slice(0, 10)))}</button>` : ''}<p class="hint">${W.packAddHint}</p><label class="search" style="margin:0"><span aria-hidden="true">⌕</span><input id="pkq" type="search" placeholder="${W.filterHint}" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="done"></label><div id="pkaddgrid"></div></div>
   <div class="foot"><span></span><button class="pri" data-act="pkback">${W.done}</button></div>`;
  $('#pkq').oninput = e => { q = e.target.value; draw(); };
  pullAddSheet.redraw = () => { inPack.clear(); pl.items.forEach(x => inPack.add(x.kid)); draw(); };
  draw();
}
/* Likely repeat scans: another copy of the same card added within 20 seconds of the one before it. */
function repeatCopies(only) {
  const out = [];
  for (const c of owned()) {
    const ks = c.copies.filter(k => k.added && !k.slab).sort((a, b) => a.added - b.added);
    for (let i = 1; i < ks.length; i++) if (!ks[i].real && ks[i].src === 'scan' && ks[i].added - ks[i - 1].added < 20000 && (!only || only.has(ks[i].id))) out.push({ c, k: ks[i], gap: ks[i].added - ks[i - 1].added });
  }
  return out.sort((a, b) => b.k.added - a.k.added);
}
const repeatBar = only => { const n = repeatCopies(only).length; return n ? `<button class="repbar" data-act="repeats">${W.repeatsBar(n)}</button>` : ''; };
function repeatsSheet() {
  const l = repeatCopies();
  const back = repeatsSheet.back;
  $('#sheet').innerHTML = `<div class="dh"><h2>${W.repeatsTitle}</h2><button class="menu" data-act="repclose" aria-label="${W.close}">✕</button></div><div class="db">
   ${l.length ? `<p class="hint">${W.repeatsHint}</p><button class="pri" data-act="reprmall">${W.repeatsRmAll(l.length)}</button>
   ${l.map(({ c, k, gap }) => `<div class="reprow">${cardFace(c, { heart: false })}<div><b>${esc(c.name)}</b><span class="mono mute">${esc(capOf(c))}</span><span class="mono mute">${W.repeatsWhen(Math.max(1, Math.round(gap / 1000)), new Date(k.added).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }))} · ${W.youHaveN(c.copies.length)}</span><div class="row" style="gap:8px;margin-top:8px"><button class="pri" data-reprm="${esc(c.id)}" data-kid="${esc(k.id)}">${W.repeatRm}</button><button data-repok="${esc(c.id)}" data-kid="${esc(k.id)}">${W.repeatKeep}</button></div></div></div>`).join('')}`
   : `<p>${W.repeatsNone}</p>`}</div>
   <div class="foot"><span></span><button class="pri" data-act="repclose">${W.done}</button></div>`;
  if (!$('#sheet').open) $('#sheet').showModal();
  repeatsSheet.back = back;
}
/* Take copies out of the collection and out of any haul, with one Undo for all of them. */
function removeCopies(list) {
  const before = new Map(), pulls = JSON.stringify(st.pulls || []);
  for (const { c, k } of list) { const cur = cards.get(c.id); if (!cur) continue; if (!before.has(c.id)) before.set(c.id, clone(cur)); cur.copies = cur.copies.filter(x => x.id !== k.id); tidy(cur); }
  const gone = new Set(list.map(x => x.k.id));
  for (const pl of st.pulls || []) pl.items = pl.items.filter(x => !gone.has(x.kid));
  savePulls();
  return () => { for (const c of before.values()) putCard(c); st.pulls = JSON.parse(pulls); savePulls(); };
}
/* Cards added the same day as a haul and not in any haul yet: for packs opened before they were logged. */
function dayCopies(pl) {
  const d0 = new Date(pl.at); d0.setHours(0, 0, 0, 0); const a = d0.getTime(), b = a + 864e5;
  const used = usedKids(), out = [];
  for (const c of owned()) for (const k of c.copies) if ((k.added || 0) >= a && (k.added || 0) < b && !used.has(k.id)) out.push({ c, k });
  return out;
}
/* A haul's picture: the product, the pack art you picked, your photo, else the set's booster pack, the set logo, or the best card. */
let PACKIMG = {};
getJSON(new URL('data/packimg.json', location.href).href, 8000).then(j => { if (j) PACKIMG = j; }).catch(() => {});
const packSet = items => { const n = new Map(); for (const c of items) n.set(c.setId, (n.get(c.setId) || 0) + 1); return [...n.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || ''; };
const packChoices = sid => { const v = PACKIMG[sid] || PACKIMG[setParent(sid)]; return v == null ? [] : [].concat(v).map(Number).filter(Boolean); };
const packThumb = p => `https://tcgplayer-cdn.tcgplayer.com/product/${+p}_200w.jpg`;
const packPicId = pl => 'pack:' + pl.at0;
function packPic(sid, items, pl) {
  if (pl && pl.at0 && PICS.has(packPicId(pl))) return `<span class="packpic"><img src="${PICS.get(packPicId(pl))}" alt=""></span>`;
  const p = (pl && (pl.img || pl.p)) || packChoices(sid)[0];
  if (p) return `<span class="packpic"><img src="${packThumb(p)}" alt="" loading="lazy" onerror="this.parentNode.classList.add('nopic');this.remove()"></span>`;
  const logo = imgOf(SETMETA[sid]?.logo || (SETS || []).find(x => x.id === sid)?.logo || '', '').replace(/\/\.webp$/, '.webp');
  if (logo) return `<span class="packpic logo"><img src="${logo}" alt="" loading="lazy" onerror="this.remove()"></span>`;
  const best = items.slice().sort((a, b) => (unitVal(b) || 0) - (unitVal(a) || 0))[0];
  return best ? cardFace(best, { heart: false }) : '<span class="packpic"></span>';
}
const keepHaul = pl => pl.opened || pl === pullSheet.cur || (st.pack && st.pack.haul === haulId(pl));
const livePulls = () => (st.pulls || []).filter(pl => liveItems(pl).length || pl.opened);
/* Hauls: the third part of the Cards tab. One list, newest first, by month. */
/* Deleted boxes and packs stay here so you can bring them back. */
function goneSheet() {
  const g = st.pullsGone || [];
  $('#sheet').innerHTML = `<div class="dh"><h2>${W.goneTitle}</h2><button class="menu" data-act="close" aria-label="${W.close}">✕</button></div><div class="db"><p class="hint">${W.goneHint}</p>
   ${g.map((pl, i) => `<div class="reprow" style="grid-template-columns:1fr auto"><div><b>${esc(haulName(pl))}</b><span class="mono mute">${esc(W.deletedOn(fd(new Date(pl.gone).toISOString().slice(0, 10))))} · ${W.nCards(liveItems(pl).length)}</span></div><button class="pri" data-act="pullback" data-i="${i}">${W.putBack}</button></div>`).join('')}</div>`;
  if (!$('#sheet').open) $('#sheet').showModal();
}
function packsView() {
  if (sealed.size && !SEALED) sealedP().then(() => { if (route().v === 'packs') keepScroll(render); });
  if ((st.pulls || []).some(pl => !pl.items.length && !keepHaul(pl))) { st.pulls = st.pulls.filter(pl => pl.items.length || keepHaul(pl)); prefs(); }
  const ps = livePulls();
  head(`<div class="hrow"><h1>${W.cards}</h1><button class="menu" data-act="menu" aria-label="Backup and settings">⋯</button></div>${cardSeg('packs')}${ps.length ? `<div class="hsub"><span class="mute">${W.haulsN(ps.length)}</span></div>` : ''}`);
  const month = pl => (pl.got || new Date(pl.at).toISOString()).slice(0, 7);
  const sum = l => { const paid = l.reduce((a, pl) => a + (pl.paid || 0), 0), got = l.reduce((a, pl) => a + haulValue(pl), 0); return { paid, got }; };
  const nowM = new Date().toISOString().slice(0, 7), mine = ps.filter(pl => month(pl) === nowM), all = sum(ps), cur = sum(mine);
  const stat = (label, s) => `<div class="hstat"><span class="mono mute">${label}</span>${s.paid ? `<b>${W.paidX(money(s.paid))}</b>` : ''}<b class="${s.paid ? (s.got >= s.paid ? 'up' : 'dn') : ''}">${W.pulledX(money(s.got))}</b></div>`;
  let h = ps.length ? `<div class="hstats">${mine.length ? stat(W.thisMonth, cur) : ''}${stat(W.allTime, all)}</div>` : '';
  const sl = [...sealed.values()].sort((a, b) => (b.added || 0) - (a.added || 0));
  if (sl.length) h += `<div class="band"><span class="mono">${W.stillSealed}<b>${sl.reduce((a, x) => a + (x.qty || 1), 0)}</b></span></div>` + sl.map(x => { const pr = sealedPrice(x); return `<button class="haulrow" data-sealed="${esc(x.id)}">${x.p ? `<span class="packpic"><img src="${packThumb(x.p)}" alt="" loading="lazy" onerror="this.remove()"></span>` : '<span class="packpic"></span>'}<div><b>${esc(x.name || x.pname || W.sealed)}${x.qty > 1 ? ' ×' + x.qty : ''}</b><span class="mono mute">${esc([x.got ? fd(x.got) : '', x.where, x.paid ? money(x.paid) + (x.qty > 1 ? ' ' + W.each : '') : ''].filter(Boolean).join(' · '))}</span><span class="mono mute">${esc([W.packsN(x.packs || 1), pr != null ? '≈ ' + money(pr) + (x.qty > 1 ? ' ' + W.each : '') : ''].filter(Boolean).join(' · '))}</span></div></button>`; }).join('');
  let lastM = '';
  for (const pl of ps.slice().sort((a, b) => (month(b) + b.at).localeCompare(month(a) + a.at))) {
    const m = month(pl), items = haulCards(pl), v = haulValue(pl), sid = packSet(items);
    if (m !== lastM) { h += `<div class="band"><span class="mono">${esc(fd(m))}</span></div>`; lastM = m; }
    const cls = pl.paid ? (v >= pl.paid ? 'up' : 'dn') : '';
    h += `<button class="haulrow" data-pull="${esc(String(haulId(pl)))}">${packPic(sid, items, pl)}<div><b>${esc(haulName(pl))}</b><span class="mono mute">${esc([pl.solo ? W.pack1 : '', fd(pl.got || new Date(pl.at).toISOString().slice(0, 10)), pl.where, pl.off === false ? (pl.maker || W.makerOther) : '', pl.paid ? money(pl.paid) : ''].filter(Boolean).join(' · '))}</span><span class="mono mute">${esc([pl.n > 1 ? W.packsN(pl.n) : '', W.nCards(items.length)].filter(Boolean).join(' · '))}${v ? ` · <em class="${cls}">≈ ${money(v)}</em>` : ''}</span></div></button>`;
  }
  main(`<div class="opts" style="padding:14px 18px 18px">${ps.length || sealed.size ? '' : `<p>${W.noHauls}</p>`}<div class="row" style="gap:10px"><button class="pri" style="flex:1" data-act="packstart1">${W.newPack1}</button><button style="flex:1" data-act="packstart">${W.newHaul}</button></div><div class="row" style="margin-top:10px"><button class="lnk" data-act="packfrom">${W.packFrom}</button><span class="sp"></span><button class="lnk" data-act="addsealed">${W.addSealed}</button></div>${repeatBar()}</div>${h}${(st.pullsGone || []).length ? `<div class="opts" style="padding:18px"><button class="lnk" data-act="gone">${W.goneLink((st.pullsGone || []).length)}</button></div>` : ''}<div style="height:24px"></div>`);
}

/* ---------- Trade night: what you give, what you get, and both totals ---------- */
const tn = { give: [], get: [] };
const tnVal = x => { const c = cards.get(x.id) || x; return priceFor(c, x.print || 'normal'); };
function tradeNight() {
  const sum = l => l.reduce((a, x) => a + (tnVal(x) || 0), 0), g = sum(tn.give), r = sum(tn.get), diff = r - g;
  const line = (x, side, i) => `<div class="tnrow"><span class="tnpic">${cardFace(cards.get(x.id) || x, { heart: false })}</span><div><b>${esc(x.name)}</b><span class="mono mute">${esc(x.setName || setName(x.setId) || '')} · ${esc(pad3(x.num || ''))}</span></div><span class="price">${tnVal(x) != null ? money(tnVal(x)) : '–'}</span><button class="tnx" data-tnrm="${side}:${i}" aria-label="${W.remove}">✕</button></div>`;
  $('#dlg').innerHTML = `<div class="dh"><h2>${W.tradeNight}</h2><button class="menu" data-act="close" aria-label="${W.close}">✕</button></div>
   <div class="tnsum"><div><span class="mono mute">${W.youGive}</span><b>${money(g)}</b></div><div><span class="mono mute">${W.youGet}</span><b>${money(r)}</b></div><div><span class="mono mute">${W.difference}</span><b class="${Math.abs(diff) < 1 ? '' : diff > 0 ? 'up' : 'down'}">${Math.abs(diff) < 1 ? W.even : (diff > 0 ? '+' : '−') + money(Math.abs(diff))}</b></div></div>
   <div class="sec" style="border:0"><div class="row"><span class="mono">${W.youGive} · ${tn.give.length}</span><span class="sp"></span><button data-act="tngive">${W.addFromTrades}</button></div>${tn.give.map((x, i) => line(x, 'give', i)).join('') || `<p class="hint" style="margin-top:8px">${W.tnGiveHint}</p>`}</div>
   <div class="sec"><span class="mono">${W.youGet} · ${tn.get.length}</span>
     <label class="search" style="margin-top:8px"><span aria-hidden="true">⌕</span><input id="tnq" type="search" placeholder="${W.tnFind}" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="search"></label><div id="tnres"></div>
     ${tn.get.map((x, i) => line(x, 'get', i)).join('') || `<p class="hint" style="margin-top:8px">${W.tnGetHint}</p>`}</div>
   <div class="foot"><button data-act="tnclear">${W.clearAll}</button><button class="pri" data-act="tndone" ${tn.give.length || tn.get.length ? '' : 'disabled'}>${W.makeTrade}</button></div>`;
  if (!$('#dlg').open) $('#dlg').showModal();
  let t0 = null;
  $('#tnq').oninput = e => { clearTimeout(t0); const q = e.target.value; t0 = setTimeout(() => tnSearch(q), 300); };
}
async function tnSearch(q) {
  const box = $('#tnres'); if (!box) return;
  if (q.trim().length < 2) { box.innerHTML = ''; return; }
  await Promise.all([allSets().catch(() => {}), findIndex()]);
  const list = FIND ? searchIndex(parseQuery(q)).slice(0, 12) : [];
  box.innerHTML = list.length ? list.map(c => `<button class="lr" data-tnadd="${esc(c.id)}" data-n="${esc(c.name)}" data-s="${esc(setIdOf(c.id))}" data-num="${esc(c.localId)}" data-img="${esc(c.image || '')}">${cardFace({ id: c.id, name: c.name, img: c.image, num: c.localId, setId: setIdOf(c.id) }, { heart: false })}<div><h3>${esc(c.name)}</h3><span class="mono mute">${esc(setName(setIdOf(c.id)) || '')} · ${esc(pad3(c.localId))}</span></div><span class="r">+</span></button>`).join('') : `<p class="hint">${W.noResults}</p>`;
}
function tnGivePicker() {
  const used = id => tn.give.filter(x => x.id === id).length;
  const list = tradeSort(owned().filter(c => availOf(c) - used(c.id) > 0), 'name');
  $('#sheet').innerHTML = `<div class="dh"><h2>${W.addFromTrades}</h2><button class="menu" data-act="close" aria-label="${W.close}">✕</button></div>
   <div>${list.length ? list.map(c => `<button class="lr" data-tngive="${esc(c.id)}">${cardFace(c, { heart: false })}<div><h3>${esc(c.name)}</h3><span class="mono mute">${esc(c.setName)} · ${esc(pad3(c.num))}</span></div><span class="r"><span class="price">${unitVal(c) != null ? money(unitVal(c)) : ''}</span><br><span class="mono">×${availOf(c) - used(c.id)}</span></span></button>`).join('') : `<p class="hint pad">${W.noSpares}</p>`}</div>`;
  $('#sheet').showModal();
}
async function tnMake() {
  // Each card you give: one copy leaves (a spare one first). Each card you get: one copy comes in.
  for (const x of tn.give) { const c = cards.get(x.id); if (!c?.copies?.length) continue; delete c.hold; let i = c.copies.findIndex(k => k.spare); if (i < 0) i = c.copies.length - 1; c.copies.splice(i, 1); tidy(c); }
  for (const x of tn.get) await quickAdd(x.id).catch(() => null);
  const n = [tn.give.length, tn.get.length]; tn.give = []; tn.get = [];
  $('#dlg').close(); toast(W.tradeDone(n[0], n[1])); render();
}

/* ---------- Price-up notes: doubles that went up since you last looked ---------- */
function priceUps(list) {
  const seen = st.seenVal || {}, ups = [];
  for (const c of list) { const v = unitVal(c), b = seen[c.id]; if (v != null && b != null && v >= b * 1.2 && v - b >= 0.5) ups.push({ c, from: b, to: v }); }
  return ups.sort((a, b) => (b.to - b.from) - (a.to - a.from));
}
function priceSeen(list) { st.seenVal = Object.assign({}, st.seenVal); for (const c of list) { const v = unitVal(c); if (v != null) st.seenVal[c.id] = v; } prefs(); }
