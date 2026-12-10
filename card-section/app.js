'use strict';
/* Pokémon Drawer: a personal trading card collection, kept on the phone. */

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
const cards = new Map(), sealed = new Map();
const LK = 'cardsection.v1';
const st = { look: 'pages', group: 'dex', region: '', dexf: 'all', q: '', page: {}, tradeTab: 'spares', priceAt: '', fav: {}, lastBackup: 0 };
try { Object.assign(st, JSON.parse(localStorage.getItem(LK + '.prefs') || '{}')); } catch (e) {}
const prefs = () => { try { localStorage.setItem(LK + '.prefs', JSON.stringify({ look: st.look, group: st.group, region: st.region, dexf: st.dexf, page: st.page, tradeTab: st.tradeTab, priceAt: st.priceAt, fav: st.fav, lastBackup: st.lastBackup })); } catch (e) {} };

let dbp = null;
function idb() { return dbp || (dbp = new Promise((ok, no) => { const r = indexedDB.open('cardsection', 1); r.onupgradeneeded = () => r.result.createObjectStore('items', { keyPath: 'id' }); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); })); }
async function tx(fn) { const d = await idb(); return new Promise((ok, no) => { const t = d.transaction('items', 'readwrite'); fn(t.objectStore('items')); t.oncomplete = () => ok(); t.onerror = () => no(t.error); t.onabort = () => no(t.error); }); }
function store(o, kind) { const c = clone(o); c.kind_ = kind; tx(s => s.put(c)).catch(() => toast(W.didntSave)); }
function putCard(c) { c.updated = Date.now(); cards.set(c.id, c); store(c, 'card'); }
function putSealed(x) { x.updated = Date.now(); sealed.set(x.id, x); store(x, 'sealed'); }
function drop(id) { cards.delete(id); sealed.delete(id); tx(s => s.delete(id)).catch(() => {}); }
async function loadAll() { const d = await idb(); return new Promise((ok, no) => { const r = d.transaction('items').objectStore('items').getAll(); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }); }
/* A card stays while you own it, want it or love it. */
function tidy(c) { if (!c.copies.length && !c.want && !c.heart) drop(c.id); else putCard(c); }

/* ---------- toast ---------- */
let tt, undoFn = null;
function toast(t) { const e = $('#toast'); e.textContent = t; e.hidden = false; clearTimeout(tt); tt = setTimeout(() => e.hidden = true, 2600); }
function toastUndo(t, fn) { const e = $('#toast'); e.innerHTML = `<span>${esc(t)}</span><button type="button" data-act="undo">${W.undo}</button>`; e.hidden = false; undoFn = fn; clearTimeout(tt); tt = setTimeout(() => { e.hidden = true; undoFn = null; }, 7000); }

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
const imgOf = (base, q = 'low') => typeof base === 'string' && /^https:\/\/assets\.tcgdex\.net\/[\w/.-]+$/.test(base) ? base + '/' + q + '.webp' : '';
const setIdOf = id => String(id).slice(0, String(id).lastIndexOf('-'));

/* Every set, kept on the phone for a week. */
let SETS = null;
async function allSets(force) {
  if (SETS && !force) return SETS;
  try { const c = JSON.parse(localStorage.getItem(LK + '.sets') || 'null'); if (c && !force && Date.now() - c.at < 7 * 864e5) return SETS = c.list; } catch (e) {}
  const list = await api('sets');
  if (!Array.isArray(list)) throw new Error('no sets');
  SETS = list.map(s => ({ id: s.id, name: s.name, logo: s.logo || '', symbol: s.symbol || '', official: s.cardCount?.official || 0, total: s.cardCount?.total || 0 }));
  try { localStorage.setItem(LK + '.sets', JSON.stringify({ at: Date.now(), list: SETS })); } catch (e) {}
  return SETS;
}
const setName = id => (SETS || []).find(s => s.id === id)?.name || '';
/* Set details (era, date, card list), cached in memory; the service worker keeps them offline. */
const SETMETA = (() => { try { return JSON.parse(localStorage.getItem(LK + '.setmeta') || '{}'); } catch (e) { return {}; } })();
async function setDetail(id) {
  const s = await api('sets/' + encodeURIComponent(id));
  if (s) {
    SETMETA[id] = { name: s.name, serie: s.serie?.id || '', serieName: s.serie?.name || '', date: s.releaseDate || '', official: s.cardCount?.official || 0, total: s.cardCount?.total || 0, logo: s.logo || '' };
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
    serie: m.serie || '', serieName: m.serieName || '', setDate: m.date || '', img: d.image || '', dex: Array.isArray(d.dexId) ? d.dexId : [], types: d.types || [],
    cat: d.category || '', rarity: d.rarity || '', illus: d.illustrator || '', variants: d.variants || { normal: true }, price: priceOf(d), priceAt: today(),
  };
}
const PRICEKEY = { normal: ['normal', 'unlimited'], holo: ['holofoil', 'unlimited-holofoil'], reverse: ['reverse-holofoil'], firstEdition: ['1st-edition-holofoil', '1st-edition'] };
function priceOf(d) {
  const t = d.pricing?.tcgplayer; if (!t) return null;
  const o = {};
  for (const k in PRICEKEY) for (const v of PRICEKEY[k]) if (t[v]?.marketPrice != null) { o[k] = t[v].marketPrice; break; }
  return Object.keys(o).length ? o : null;
}
async function fullCard(id) {
  if (cards.has(id)) return cards.get(id);
  const d = await api('cards/' + encodeURIComponent(id));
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
const nice = n => ODD[n] || (HYPHEN.has(n) ? n.split('-').map((w, i) => i ? (w.length === 1 ? w.toUpperCase() : w === 'o' ? 'o' : cap(w)) : cap(w)).join('-') : n.split('-').map(cap).join(' '));
async function dexList() {
  if (DEX) return DEX;
  try { const c = JSON.parse(localStorage.getItem(LK + '.dex') || 'null'); if (Array.isArray(c) && c.length > 800) return DEX = c; } catch (e) {}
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
function foundMap() { const m = new Map(); for (const c of owned()) for (const n of c.dex || []) { if (!m.has(n)) m.set(n, []); m.get(n).push(c); } return m; }
function favOf(n, list) {
  if (st.fav[n]) { const f = list.find(c => c.id === st.fav[n]); if (f) return f; }
  return list.find(c => c.heart) || list.slice().sort((a, b) => (a.added || 0) - (b.added || 0))[0];
}
const firstGot = list => { let best = ''; for (const c of list) for (const k of c.copies) { const g = k.got || ''; if (g && (!best || g < best)) best = g; } return best; };

/* ---------- grouping and order ---------- */
const ERA_ORDER = ['Original era', 'Neo era', 'e-Card era', 'EX era', 'Diamond & Pearl era', 'Platinum era', 'HeartGold & SoulSilver era', 'Black & White era', 'XY era', 'Sun & Moon era', 'Sword & Shield era', 'Scarlet & Violet era', 'Mega Evolution era', 'Trainer kits', 'Pocket', 'Other'];
const eraOf = c => ERAS[c.serie] || c.serieName || 'Other';
const colorOf = c => c.cat === 'Trainer' ? 'Trainer' : c.cat === 'Energy' ? 'Energy' : (c.types || [])[0] || 'Colorless';
const numKey = c => (parseInt(c.num) || 0) * 1000 + (String(c.num).replace(/\d+/g, '').charCodeAt(0) || 0);
const dexKey = c => (c.dex || [])[0] || 99999;
function groupKey(c, g) {
  switch (g) {
    case 'set': return [c.setDate || '9999', c.setName || setName(c.setId) || c.setId];
    case 'type': { const t = colorOf(c); const i = TYPES.indexOf(t); return [pad3(i < 0 ? (t === 'Trainer' ? 90 : 95) : i), t]; }
    case 'era': { const e = eraOf(c); return [pad3(ERA_ORDER.indexOf(e) < 0 ? 99 : ERA_ORDER.indexOf(e)), e]; }
    case 'region': { const n = dexKey(c); const i = REGIONS.findIndex(r => n >= r[1] && n <= r[2]); return [pad3(i < 0 ? 99 : i), i < 0 ? 'Trainers and energy' : REGIONS[i][0]]; }
    case 'artist': return [norm(c.illus) || '~', c.illus || 'Unknown illustrator'];
    case 'added': { const d = new Date(c.added || 0); return [String(9e15 - d.getTime()).padStart(16, '0').slice(0, 9), SMN[d.getMonth()] + ' ' + d.getFullYear()]; }
    default: return ['', ''];
  }
}
function sortCards(list, g) {
  const within = (a, b) => g === 'added' ? (b.added || 0) - (a.added || 0) : g === 'set' ? numKey(a) - numKey(b) : dexKey(a) - dexKey(b) || String(a.setDate).localeCompare(String(b.setDate)) || numKey(a) - numKey(b);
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
function cardFace(c, o = {}) {
  const src = imgOf(c.img || c.image, o.q || 'low');
  const cls = ['cd', o.miss ? 'miss' : '', o.wanted ? 'wanted' : ''].join(' ');
  const inner = src && !o.miss ? `<img src="${src}" alt="" loading="lazy" decoding="async" onerror="this.remove()">` : '';
  const ph = `<span class="ph">${esc(o.label || (o.miss ? (c.num ? pad3(c.num) : '') : c.name || ''))}</span>`;
  const qty = o.qty && qtyOf(c) > 1 ? `<span class="qty">×${qtyOf(c)}</span>` : '';
  const spare = o.stk && c.copies?.some(k => k.spare) ? `<span class="stk">${W.forTrade}</span>` : '';
  return `<span class="${cls}" ${o.miss && src ? `style="background:url(${src}) center/cover;opacity:.32"` : ''}>${ph}${inner}${qty}${spare}${c.heart && o.heart !== false ? heartSVG() : ''}</span>`;
}
function tile(c, o = {}) {
  return `<button class="tile" data-card="${esc(c.id)}">${cardFace(c, Object.assign({ qty: true, stk: true }, o))}<div class="t">${esc(c.name)}</div><div class="n">${esc(o.sub || (pad3(c.num) + (c.official ? '/' + pad3(c.official) : '') + ' · ' + (c.setName || setName(c.setId))))}</div></button>`;
}
function row(c, right) {
  return `<button class="lr" data-card="${esc(c.id)}">${cardFace(c, { heart: false })}<div><h3>${esc(c.name)}</h3><span class="mono mute">${esc((c.setName || setName(c.setId)) + ' · ' + pad3(c.num))}</span></div><span class="r">${right ?? (qtyOf(c) ? `<span class="own">${W.have(qtyOf(c))}</span>` : c.want ? `<span class="nown">${W.wanted}</span>` : '')}</span></button>`;
}

/* ---------- routing ---------- */
const route = () => { const h = decodeURIComponent(location.hash.slice(1)); const [v, ...rest] = h.split('/'); return { v: v || 'index', arg: rest.join('/') }; };
let lastRoute = '';
function render() {
  const r = route();
  if (st.fill && !(r.v === 'set' && r.arg === st.fill)) st.fill = '';
  const key = r.v + '/' + r.arg;
  const tab = { index: 'index', dex: 'index', binder: 'binder', card: lastTab(), set: 'sets', sets: 'sets', trade: 'trade', artist: 'binder' }[r.v] || 'index';
  $$('nav.bar [data-go]').forEach(a => a.toggleAttribute('aria-current', a.id === 'n-' + tab));
  if (['index', 'binder', 'sets', 'trade'].includes(r.v)) sessionStorage.setItem('cs.tab', r.v);
  const fn = { index: indexView, dex: dexView, binder: binderView, card: cardView, sets: setsView, set: setView, trade: tradeView, artist: artistView }[r.v] || indexView;
  fn(r.arg);
  if (key !== lastRoute) { window.scrollTo(0, 0); lastRoute = key; }
}
const lastTab = () => sessionStorage.getItem('cs.tab') || 'index';
const head = h => { $('#head').innerHTML = h; };
const main = h => { $('#main').innerHTML = h; };
const backBtn = (label = '‹ Back') => `<button class="back" data-act="back">${esc(label)}</button>`;

/* ---------- Index: every creature, found or not ---------- */
async function indexView() {
  const fm = foundMap();
  head(`<div class="hrow"><h1>${W.index}</h1><button class="menu" data-act="menu" aria-label="Backup and settings">⋯</button></div><div id="dexcount"></div>`);
  let dex;
  try { dex = await dexList(); } catch (e) { main(`<div class="empty"><p>${W.dexOffline}</p></div>`); return; }
  if (route().v !== 'index') return;
  const total = dex.length, found = [...fm.keys()].filter(n => n <= total).length;
  $('#dexcount').innerHTML = `<div class="row" style="margin-top:12px"><div style="font-size:18px">${W.found(found, total)}</div><span class="sp"></span>
    <select id="region" aria-label="Region" style="width:auto;min-height:36px;font-size:14px"><option value="">${W.allRegions}</option>${REGIONS.map(r => `<option ${st.region === r[0] ? 'selected' : ''}>${r[0]}</option>`).join('')}</select></div>
    <div class="prog"><i style="width:${(found / total * 100).toFixed(1)}%"></i></div>
    <div class="chips" style="margin-top:12px">${[['all', W.fAll], ['found', W.fFound], ['looking', W.fLooking], ['heart', '♥']].map(([k, l]) => `<button class="chip" data-dexf="${k}" aria-pressed="${st.dexf === k}">${l}</button>`).join('')}</div>`;
  const regs = st.region ? REGIONS.filter(r => r[0] === st.region) : REGIONS.filter(r => r[1] <= total);
  let h = '';
  if (st.dexf === 'all' && found) {
    const gaps = []; for (let n = 1; n <= total && gaps.length < 6; n++) if (!fm.has(n) && (!st.region || regionOf(n) === st.region)) gaps.push(n);
    if (gaps.length) h += `<div class="band"><span class="mono">${W.nextUp}</span></div><p class="hint" style="padding:0 18px 4px">${W.nextUpNote}</p><div class="chips" style="padding:6px 18px 4px">${gaps.map(n => `<button class="chip" data-dex="${n}">${pad3(n)} ${esc(dex[n - 1])}</button>`).join('')}</div>`;
  }
  for (const [name, a, b] of regs) {
    let cells = '', fr = 0;
    for (let n = a; n <= Math.min(b, total); n++) {
      const list = fm.get(n); if (list) fr++;
      const fav = list && favOf(n, list);
      if (st.dexf === 'found' && !list) continue;
      if (st.dexf === 'looking' && list) continue;
      if (st.dexf === 'heart' && !(list && list.some(c => c.heart))) continue;
      cells += list
        ? `<button class="tile" data-dex="${n}">${cardFace(fav, { heart: list.some(c => c.heart) })}<div class="t">${esc(dex[n - 1])}</div><div class="n">No. ${pad3(n)}</div></button>`
        : `<button class="tile" data-dex="${n}"><span class="cd miss"><span class="ph">${pad3(n)}</span></span><div class="t mute" style="font-weight:500">${esc(dex[n - 1])}</div><div class="n">&nbsp;</div></button>`;
    }
    if (!cells) continue;
    h += `<div class="band"><span class="mono">${name}<b>${fr} of ${Math.min(b, total) - a + 1}</b></span></div><div class="grid g4 dex">${cells}</div>`;
  }
  main(h + `<p class="hint" style="padding:6px 18px 20px">${W.dexNote}</p>`);
}

/* ---------- one creature ---------- */
async function dexView(arg) {
  const n = +arg; let dex = [];
  try { dex = await dexList(); } catch (e) {}
  const name = dex[n - 1] || 'No. ' + pad3(n);
  const mine = sortCards(owned().filter(c => (c.dex || []).includes(n)), 'set');
  const fav = mine.length && favOf(n, mine);
  head(`<div class="hrow">${backBtn('‹ ' + W.index)}<span class="sp"></span><span class="mono mute">No. ${pad3(n)} · ${regionOf(n)}</span></div>
    <h1 style="margin-top:10px;font-size:34px">${esc(name)}</h1>
    <p class="mute" style="margin-top:6px">${mine.length ? [firstGot(mine) ? W.foundOn(fd(firstGot(mine))) : '', mine.length + (mine.length === 1 ? ' card' : ' cards'), (k => k + (k === 1 ? ' set' : ' sets'))(new Set(mine.map(c => c.setId)).size)].filter(Boolean).join(' · ') : W.noCardsYet}</p>`);
  let h = '';
  if (fav) h += `<div class="sec" style="border:0"><span class="mono">${W.favorite}</span><div class="row" style="gap:16px;align-items:flex-start"><button class="tile" data-card="${esc(fav.id)}" style="width:42%;max-width:220px">${cardFace(fav, { q: 'high' })}</button>
    <div class="hint">${esc(fav.setName)}<br>${pad3(fav.num)}${fav.official ? '/' + pad3(fav.official) : ''}${fav.illus ? '<br>' + W.art + ' ' + esc(fav.illus) : ''}<br><br>${mine.length > 1 ? `<span style="color:var(--acct)">Tap ♥ on any card page, or pick below.</span>` : ''}</div></div></div>`;
  if (mine.length > 1) h += `<div class="sec"><span class="mono">${W.allYour(esc(name))}</span><div class="grid" style="padding:0">${mine.map(c => tile(c, { sub: (c.setName || '') + ' · ' + pad3(c.num) })).join('')}</div></div>`;
  h += `<div class="sec" id="dexmiss"><span class="mono">${W.notFoundYet}</span><p class="hint"><span class="spin"></span> ${W.searching}</p></div>`;
  main(h);
  try {
    let list = await api('cards?dexId=eq:' + n);
    if (!Array.isArray(list) || !list.length) list = await api('cards?name=' + encodeURIComponent(name));
    if (route().v !== 'dex' || +route().arg !== n) return;
    const have = new Set(mine.map(c => c.id));
    const miss = (list || []).filter(c => holdable(c) && !have.has(c.id));
    if (!SETS) { try { await allSets(); } catch (e) {} }
    $('#dexmiss').innerHTML = `<span class="mono">${W.notFoundYet}</span>${miss.length ? `<p class="hint" style="margin-bottom:10px">${W.notFoundNote(miss.length)}</p><div class="grid g4" style="padding:0">${miss.map(c => {
      const sid = setIdOf(c.id); const w = cards.get(c.id)?.want;
      return `<button class="tile" data-card="${esc(c.id)}">${cardFace(c, { wanted: !!w, heart: false })}<div class="t" style="font-weight:500">${esc(setName(sid) || sid)}</div><div class="n">${esc(c.localId)}${w ? ' · want' : ''}</div></button>`;
    }).join('')}</div>` : `<p class="hint">${(list || []).length ? 'You have every card of this one. Wow.' : ''}</p>`}`;
  } catch (e) { const m = $('#dexmiss'); if (m) m.innerHTML = `<span class="mono">${W.notFoundYet}</span><p class="hint">${W.offline}</p>`; }
}

/* ---------- Binder: your cards, many ways ---------- */
function matchQ(c, q) { if (!q) return true; const h = norm([c.name, c.setName, c.illus, c.num, c.rarity, colorOf(c), eraOf(c)].join(' ')); return norm(q).split(' ').every(w => h.includes(w)); }
function binderTools(extra = '') {
  return `<div class="tools"><div class="seg" role="group" aria-label="${W.show}">${W.looks.map(([k, l]) => `<button data-look="${k}" aria-pressed="${st.look === k}">${l}</button>`).join('')}</div>${extra}</div>`;
}
function binderView() {
  const all = owned();
  head(`<div class="hrow"><h1>${W.binder}</h1><span class="mono mute">${all.reduce((n, c) => n + c.copies.length, 0) || ''}</span><button class="menu" data-act="menu" aria-label="Backup and settings">⋯</button></div>
    <label class="search"><span aria-hidden="true">⌕</span><input id="q" type="search" placeholder="${W.doIHave}" value="${esc(st.q)}" autocomplete="off" enterkeyhint="search"></label>`);
  drawBinder();
}
function drawBinder() {
  const all = owned();
  if (!all.length) { main(`<div class="empty"><p>${W.emptyBinder}</p><div class="row"><button class="pri" data-act="scan">${W.scanOne}</button><button data-act="search">${W.searchOne}</button></div></div>`); return; }
  const res = all.filter(c => matchQ(c, st.q));
  const tools = binderTools(`<select id="group" aria-label="Order">${W.groups.map(([k, l]) => `<option value="${k}" ${st.group === k ? 'selected' : ''}>${l}</option>`).join('')}</select>`);
  if (!res.length) { main(tools + `<div class="empty"><p>No “${esc(st.q)}” in your binder.</p><button data-act="search" data-q="${esc(st.q)}">Search every card for “${esc(st.q)}” ›</button></div>`); return; }
  main(tools + layout(res, st.group, 'binder'));
}
function layout(list, g, pkey) {
  if (st.look === 'pages') {
    const s = sortCards(list, g), per = 9, pages = Math.max(1, Math.ceil(s.length / per));
    const p = Math.min(st.page[pkey] || 0, pages - 1);
    const slice = s.slice(p * per, p * per + per);
    const label = g !== 'dex' && slice[0] ? groupKey(slice[0], g)[1] : '';
    return `${label ? `<div class="band"><span class="mono">${esc(label)}</span></div>` : '<div style="height:8px"></div>'}<div class="page">${slice.map(c => tile(c)).join('')}${'<span></span>'.repeat(per - slice.length)}</div>${pnav(p, pages, pkey)}`;
  }
  const groups = grouped(list, g);
  return groups.map(gr => (gr.label ? `<div class="band"><span class="mono">${esc(gr.label)}<b>${gr.items.length}</b></span></div>` : '') +
    (st.look === 'list' ? `<div>${gr.items.map(c => row(c, `<span class="mono">${c.copies.map(k => k.slab ? k.slab.co + ' ' + k.slab.grade : k.cond).join(' · ')}</span>`)).join('')}</div>` : `<div class="grid">${gr.items.map(c => tile(c)).join('')}</div>`)).join('');
}
const pnav = (p, pages, key) => pages > 1 ? `<div class="pnav"><button data-pg="${key}" data-to="${p - 1}" ${p ? '' : 'disabled'} aria-label="Previous page">‹</button><span class="mono">${W.page(p + 1, pages)}</span><button data-pg="${key}" data-to="${p + 1}" ${p < pages - 1 ? '' : 'disabled'} aria-label="Next page">›</button></div>` : '';

function artistView(arg) {
  const list = owned().filter(c => c.illus === arg);
  head(`<div class="hrow">${backBtn()}</div><h1 style="margin-top:10px">${esc(arg)}</h1><p class="mute" style="margin-top:6px">${list.length} of your cards</p>`);
  main(`<div class="grid" style="padding-top:16px">${sortCards(list, 'set').map(c => tile(c)).join('')}</div><div id="artmore" class="sec"></div>`);
  api('cards?illustrator=eq:' + encodeURIComponent(arg)).then(all => {
    if (!Array.isArray(all) || route().v !== 'artist') return;
    const miss = all.filter(c => holdable(c) && !cards.get(c.id)?.copies?.length);
    if (miss.length) $('#artmore').innerHTML = `<span class="mono">Also by ${esc(arg)}</span><div class="grid g4" style="padding:0">${miss.slice(0, 80).map(c => `<button class="tile" data-card="${esc(c.id)}">${cardFace(c, { heart: false })}<div class="t" style="font-weight:500">${esc(c.name)}</div><div class="n">${esc(setName(setIdOf(c.id)))}</div></button>`).join('')}</div>`;
  }).catch(() => {});
}

/* ---------- one card ---------- */
const PRINTS = ['normal', 'holo', 'reverse', 'firstEdition'];
const printsOf = c => PRINTS.filter(p => c.variants?.[p]).concat(PRINTS.filter(p => !c.variants?.[p] && c.copies?.some(k => k.print === p)));
const wantsOf = c => Array.isArray(c.want) ? c.want : c.want ? [printsOf(c)[0] || 'normal'] : [];
let shown = null; // a card not yet in the collection, shown from the list
async function cardView(id) {
  let c = cards.get(id);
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
    <p style="margin-top:12px"><button class="chip" data-act="heart" data-id="${esc(c.id)}" aria-pressed="${!!c.heart}">♥ ${c.heart ? W.heartOn : 'Favorite?'}</button></p></div></div>
    <div class="sec"><span class="mono">${W.prints}</span><div class="chips">${prints.map(p => {
      const have = c.copies?.some(k => k.print === p), w = wants.includes(p);
      return `<button class="chip ${w && !have ? 'want' : ''}" data-print="${p}" data-id="${esc(c.id)}" aria-pressed="${have}">${W.printNames[p]}${have ? ' ✓' : w ? ' · want' : ''}</button>`;
    }).join('')}</div><p class="hint" style="margin-top:8px">Tap a print you don't have to add it to your wants.</p></div>
    <div class="sec"><div class="row"><span class="mono mute">${W.yourCopies}</span><span class="sp"></span><button data-act="addcopy" data-id="${esc(c.id)}" style="min-height:36px">${W.addCopy}</button></div>
    ${c.copies?.length ? c.copies.map(k => copyCard(c, k)).join('') : `<p class="hint" style="margin-top:6px">${W.noCopies}</p>`}</div>
    <div class="sec"><span class="mono">${W.details}</span><dl class="dl">
      <dt>${W.set}</dt><dd><button class="lnk" data-go="set/${esc(encodeURIComponent(c.setId))}">${esc(c.setName)}</button></dd>
      <dt>${W.era}</dt><dd>${esc(eraOf(c))}${c.setDate ? ' · ' + c.setDate.slice(0, 4) : ''}</dd>
      <dt>${W.color}</dt><dd>${esc(colorOf(c))}</dd>
      ${n ? `<dt>${W.region}</dt><dd>${esc(reg)} · No. ${pad3(n)}</dd>` : ''}
    </dl>${n ? `<p style="margin-top:12px"><button class="lnk acc" data-go="dex/${n}">${W.seeCreature(esc(dex[n - 1] || c.name))}</button></p>` : ''}</div>`);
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
  if (got === null) { toast('Write the date like 2024, 2024-03 or 2024-03-15.'); return; }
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
function setStats() {
  const m = new Map();
  for (const c of owned()) { if (!m.has(c.setId)) m.set(c.setId, { id: c.setId, name: c.setName, n: 0, official: c.official, date: c.setDate, era: eraOf(c) }); const s = m.get(c.setId); if (!/^[A-Z]/i.test(c.num) || /^\d+$/.test(c.num)) { if ((parseInt(c.num) || 0) <= (s.official || 9999)) s.n++; } }
  return [...m.values()];
}
function setRow(s) {
  const meta = SETMETA[s.id] || {}, logo = imgOf(meta.logo || (SETS || []).find(x => x.id === s.id)?.logo || '', '').replace(/\/\.webp$/, '.webp');
  const done = s.official && s.n >= s.official;
  return `<button class="lr setrow" data-go="set/${esc(encodeURIComponent(s.id))}">${logo ? `<img class="logo" src="${logo}" alt="" loading="lazy" onerror="this.style.visibility='hidden'">` : '<span></span>'}<div><h3>${esc(s.name)} ${done ? `<span class="lbl">${W.complete}</span>` : ''}</h3>${s.official ? `<div class="prog"><i style="width:${Math.min(100, s.n / s.official * 100).toFixed(1)}%"></i></div>` : ''}</div><span class="r">${s.n}${s.official ? ' / ' + s.official : ''}</span></button>`;
}
function setsView() {
  head(`<div class="hrow"><h1>${W.sets}</h1><button class="menu" data-act="menu" aria-label="Backup and settings">⋯</button></div><p class="hint" style="margin-top:8px">${W.setsIntro}</p>`);
  const s = setStats();
  let h = '';
  const close = s.filter(x => x.official && x.n < x.official && x.n / x.official >= 0.4).sort((a, b) => (a.official - a.n) - (b.official - b.n)).slice(0, 3);
  if (close.length) h += `<div class="band"><span class="mono">${W.closest}</span></div><div>${close.map(x => setRow(x).replace('</h3>', `</h3><span class="hint">${x.official - x.n} to go</span>`)).join('')}</div>`;
  const byEra = {};
  for (const x of s) (byEra[x.era] = byEra[x.era] || []).push(x);
  for (const e of ERA_ORDER.slice().reverse().concat(Object.keys(byEra).filter(k => !ERA_ORDER.includes(k)))) {
    if (!byEra[e]) continue;
    h += `<div class="band"><span class="mono">${esc(e)}</span></div><div>${byEra[e].sort((a, b) => String(b.date).localeCompare(String(a.date))).map(setRow).join('')}</div>`;
  }
  if (!s.length) h += `<div class="empty"><p>${W.emptyBinder}</p></div>`;
  h += `<div class="pad"><button data-act="allsets">${W.browseSets}</button></div>`;
  h += `<div class="band"><span class="mono">${W.sealed}</span></div><p class="hint" style="padding:0 18px 6px">${W.sealedNote}</p><div>${[...sealed.values()].sort((a, b) => (b.added || 0) - (a.added || 0)).map(x => `<button class="lr" data-sealed="${esc(x.id)}" style="grid-template-columns:1fr auto"><div><h3>${esc(x.name)}</h3><span class="mono mute">${[x.qty > 1 ? '×' + x.qty : '', fd(x.got), x.where].filter(Boolean).map(esc).join(' · ')}</span></div><span class="r">›</span></button>`).join('')}</div><div class="pad"><button data-act="addsealed">${W.addSealed}</button></div>`;
  main(h);
}
async function allSetsSheet() {
  $('#dlg').innerHTML = `<div class="dh"><h2>${W.browseSets}</h2><button class="menu" data-act="close" aria-label="Close">✕</button></div><div id="allsets"><p class="hint pad"><span class="spin"></span> ${W.searching}</p></div>`;
  $('#dlg').showModal();
  try {
    const list = await allSets(); const mine = new Map(setStats().map(s => [s.id, s]));
    const fill = fillNext; fillNext = false;
    $('#allsets').innerHTML = (fill ? `<p class="hint pad">${W.fillPick}</p>` : '') + list.filter(s => !POCKET.test(s.id)).reverse().map(s => { const r = setRow(mine.get(s.id) || { id: s.id, name: s.name, n: 0, official: s.official }); return fill ? r.replace('data-go="set/' + esc(encodeURIComponent(s.id)) + '"', 'data-fill="' + esc(s.id) + '"') : r; }).join('');
  } catch (e) { $('#allsets').innerHTML = `<p class="hint pad">${W.offline}</p>`; }
}
/* A set as binder pages, with empty pockets for the cards you're missing. */
async function setView(id) {
  const meta = SETMETA[id] || {};
  head(`<div class="hrow">${backBtn('‹ ' + W.sets)}</div><h1 style="margin-top:10px" id="setname">${esc(meta.name || setName(id) || id)}</h1><div id="setcount"></div>`);
  main(`<p class="hint pad"><span class="spin"></span> ${W.searching}</p>`);
  let s;
  try { s = await setDetail(id); } catch (e) { main(`<div class="empty"><p>${W.offline}</p></div>`); return; }
  if (!s || route().arg !== id) return;
  $('#setname').textContent = s.name;
  const list = (s.cards || []).slice();
  const off = s.cardCount?.official || list.length;
  const count = () => {
    const have = list.filter(c => cards.get(c.id)?.copies?.length);
      const haveMain = have.filter(c => (parseInt(c.localId) || 0) <= off && /^\d+$/.test(c.localId)).length;
    $('#setcount').innerHTML = `<div class="row" style="margin-top:10px"><span class="mute">${esc(ERAS[s.serie?.id] || s.serie?.name || '')}${s.releaseDate ? ' · ' + s.releaseDate.slice(0, 4) : ''}</span><span class="sp"></span><span style="font-size:18px"><b>${haveMain}</b> <span class="mute">of ${off}</span></span></div><div class="prog"><i style="width:${Math.min(100, haveMain / off * 100).toFixed(1)}%"></i></div>${list.length > off ? `<p class="hint" style="margin-top:6px">Plus ${list.length - off} secret cards past ${off}.</p>` : ''}`;
  };
  const pocket = c => { const mine = cards.get(c.id); if (st.fill === id) return `<button class="tile" data-fadd="${esc(c.id)}">${mine?.copies?.length ? cardFace(mine, { qty: true }) : cardFace({ img: c.image, num: c.localId }, { miss: true })}<div class="t ${mine?.copies?.length ? '' : 'mute'}" style="${mine?.copies?.length ? '' : 'font-weight:500'}">${esc(c.name)}</div><div class="n">${pad3(c.localId)}</div></button>`; return mine?.copies?.length ? tile(mine, { sub: pad3(c.localId) }) : `<button class="tile" data-card="${esc(c.id)}">${cardFace({ img: c.image, num: c.localId }, { miss: true, wanted: !!mine?.want })}<div class="t mute" style="font-weight:500">${esc(c.name)}</div><div class="n">${pad3(c.localId)}${mine?.want ? ' · want' : ''}</div></button>`; };
  const per = 9, pages = Math.ceil(list.length / per), key = 'set:' + id;
  const draw = () => {
    if (st.look === 'pages') { const p = Math.min(st.page[key] || 0, pages - 1); const sl = list.slice(p * per, p * per + per); $('#setbody').innerHTML = `<div class="page">${sl.map(pocket).join('')}</div>${pnav(p, pages, key)}<p class="hint" style="padding:4px 18px 16px">${W.pocketNote}</p>`; }
    else if (st.look === 'list') $('#setbody').innerHTML = `<div style="padding-top:8px">${list.map(c => { const m = cards.get(c.id); return m?.copies?.length ? row(m) : `<button class="lr" data-card="${esc(c.id)}">${cardFace({ img: c.image, num: c.localId }, { miss: true })}<div><h3 class="mute" style="font-weight:500">${esc(c.name)}</h3><span class="mono mute">${pad3(c.localId)}</span></div><span class="r">${m?.want ? `<span class="nown">${W.wanted}</span>` : ''}</span></button>`; }).join('')}</div>`;
    else $('#setbody').innerHTML = `<div class="grid">${list.map(pocket).join('')}</div>`;
  };
  const bar = () => st.fill === id ? `<div class="fillbar"><span style="flex:1">${W.fillOn}</span><button data-act="filldone">${W.done}</button></div>` : `<div class="pad" style="padding-bottom:0"><button class="pri" data-fill="${esc(id)}">${W.fillStart}</button></div>`;
  main('<div id="fillbar"></div>' + binderTools() + '<div id="setbody"></div>');
  setView.redraw = () => { count(); $('#fillbar').innerHTML = bar(); draw(); }; setView.redraw();
}

/* ---------- Trade: spares, wants, and the only place money shows ---------- */
function tradeView() {
  const t = st.tradeTab;
  const spares = [], extras = [];
  for (const c of owned()) { if (c.copies.some(k => k.spare)) spares.push(c); else if (c.copies.length > 1) extras.push(c); }
  const wants = [...cards.values()].filter(c => c.want);
  head(`<div class="hrow"><h1>${W.trade}</h1><button class="menu" data-act="menu" aria-label="Backup and settings">⋯</button></div>
    <div class="seg" style="margin-top:14px;display:flex">${[['spares', W.spares, spares.length], ['wants', W.wants, wants.length], ['value', W.value, '']].map(([k, l, n]) => `<button style="flex:1" data-trade="${k}" aria-pressed="${t === k}">${l}${n !== '' ? ' ' + n : ''}</button>`).join('')}</div>`);
  if (t === 'spares') {
    main((spares.length ? `<p class="hint pad">${W.sparesNote}</p><div>${sortCards(spares, 'dex').map(c => row(c, `<span class="mono">${c.copies.filter(k => k.spare).map(k => k.slab ? k.slab.co + ' ' + k.slab.grade : k.cond).join(' · ')}</span>`)).join('')}</div>` : `<div class="empty"><p>${W.noSpares}</p></div>`)
      + (extras.length ? `<div class="band"><span class="mono">Extra copies</span></div><p class="hint" style="padding:0 18px 6px">${W.extrasNote}</p><div>${sortCards(extras, 'dex').map(c => row(c, `<span class="mono">×${c.copies.length}</span>`)).join('')}</div>` : ''));
  } else if (t === 'wants') {
    main(wants.length ? `<p class="hint pad">${W.wantsNote}</p>${grouped(wants, 'set').map(g => `<div class="band"><span class="mono">${esc(g.label)}<b>${g.items.length}</b></span></div><div>${g.items.map(c => row(c, `<span class="mono">${wantsOf(c).map(p => W.printNames[p]).join(' · ')}</span>`)).join('')}</div>`).join('')}` : `<div class="empty"><p>${W.noWants}</p></div>`);
  } else valueTab();
}
const copyValue = (c, k) => c.price ? (c.price[k.print] ?? c.price.normal ?? c.price.holo ?? c.price.reverse ?? null) : null;
function valueTab() {
  const rows = [];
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
function sealedSheet(id) {
  const x = id ? sealed.get(id) : { qty: 1 };
  $('#sheet').innerHTML = `<form id="sf"><div class="dh"><h2>${W.sealed}</h2><button type="button" class="menu" data-act="close" aria-label="Close">✕</button></div><div class="db">
   <label class="f">${W.sealedName}<input name="name" required value="${esc(x.name || '')}" placeholder="${W.sealedHint}"></label>
   <div class="two"><label class="f">${W.qty}<input name="qty" inputmode="numeric" value="${esc(x.qty || 1)}"></label><label class="f">${W.got}<input name="got" value="${esc(x.got || '')}" placeholder="2024"></label></div>
   <div class="two"><label class="f">${W.paid}<input name="paid" inputmode="decimal" value="${esc(x.paid ?? '')}" placeholder="$"></label><label class="f">${W.where}<input name="where" value="${esc(x.where || '')}"></label></div>
   <label class="f">${W.note}<textarea name="note">${esc(x.note || '')}</textarea></label>${id ? `<button type="button" class="plain" data-act="rmsealed" data-id="${esc(id)}">Remove</button>` : ''}</div>
   <div class="foot"><button type="button" data-act="close">${W.cancel}</button><button class="pri" type="submit">${W.save}</button></div></form>`;
  $('#sheet').showModal();
  $('#sf').onsubmit = e => {
    e.preventDefault(); const fm = new FormData(e.target);
    const got = looseDate(fm.get('got')); if (got === null) { toast('Write the date like 2024 or 2024-03.'); return; }
    putSealed(Object.assign(x, { id: x.id || mkid('s'), name: fm.get('name').trim(), qty: Math.max(1, parseInt(fm.get('qty')) || 1), got, paid: +String(fm.get('paid')).replace(/[^0-9.]/g, '') || null, where: fm.get('where').trim(), note: fm.get('note').trim(), added: x.added || Date.now() }));
    $('#sheet').close(); render();
  };
}

/* ---------- search every card ---------- */
let sT = null, fillNext = false;
function searchSheet(q = '') {
  $('#dlg').innerHTML = `<div class="dh"><h2>${W.addTitle}</h2><button class="menu" data-act="close" aria-label="Close">✕</button></div>
   <div class="pad"><div class="addgo"><button class="pri" data-act="scan">${W.scanOne}</button><button data-act="fillset">${W.fillSet}</button></div>
   ${recentSets()}
   <label class="search" style="margin-top:18px"><span aria-hidden="true">⌕</span><input id="sq" type="search" placeholder="${W.searchHint}" value="${esc(q)}" autocomplete="off" enterkeyhint="search"></label><p class="hint" style="margin-top:8px">${W.searchNum}</p></div><div id="sres"></div>`;
  $('#dlg').showModal();
  const i = $('#sq'); if (q) i.focus();
  i.oninput = () => { clearTimeout(sT); sT = setTimeout(() => runSearch(i.value), 450); };
  if (q) runSearch(q);
}
/* "pikachu 60 hp base set 58/102", "TG12", "charizard sv 199" */
function parseQuery(q) {
  let s = ' ' + String(q).replace(/[,;]+/g, ' ') + ' ';
  const o = { hp: 0, num: '', of: '', set: null, name: '' };
  const h = s.match(/\s(?:hp\s*(\d{2,3})|(\d{2,3})\s*hp)(?=\s)/i);
  if (h) { o.hp = +(h[1] || h[2]); s = s.replace(h[0], ' '); }
  const n = s.match(/\s(?:no\.?\s*|#)?([a-z]{0,4}\d{1,3}[a-z]?)\s*\/\s*([a-z]{0,4}\d{1,3})(?=\s)/i) || s.match(/\s(?:no\.?\s*|#)?((?:tg|gg|sv|rc|swsh|sm|xy|bw|h)\d{1,3}|\d{1,3})(?=\s)/i);
  if (n) { o.num = n[1].toUpperCase(); o.of = (n[2] || '').toUpperCase(); s = s.replace(n[0], ' '); }
  const words = ' ' + norm(s) + ' ';
  for (const x of SETS || []) {
    const k = norm(x.name), id = norm(x.id);
    const hit = (k.length >= 3 && words.includes(' ' + k + ' ')) ? k : (id.length >= 3 && words.includes(' ' + id + ' ')) ? id : '';
    if (hit && (!o.set || hit.length > o.setHit.length)) { o.set = x; o.setHit = hit; }
  }
  o.name = (o.set ? words.replace(' ' + o.setHit + ' ', ' ') : words).trim();
  return o;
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
    await allSets().catch(() => {});
    const o = parseQuery(q);
    const nums = o.num ? numVariants(o.num) : [];
    let list;
    if (!o.name && o.set) {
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
    list = list.filter(holdable);
    if (o.of) list = list.filter(c => { const sx = (SETS || []).find(x => x.id === setIdOf(c.id)); const of = parseInt(o.of.replace(/\D/g, '')); return !sx || /[A-Z]/.test(o.of) || sx.official === of || sx.total === of; });
    if ($('#sq')?.value.trim() !== q) return;
    const tags = [o.name && W.qName(o.name), o.hp && W.qHP(o.hp), o.set && W.qSet(o.set.name), o.num && W.qNum(o.num + (o.of ? '/' + o.of : ''))].filter(Boolean);
    out.innerHTML = (tags.length > 1 ? `<div class="understood">${tags.map(t => `<span>${esc(t)}</span>`).join('')}</div>` : '') +
      (list.length ? `<p class="hint" style="padding:0 18px 6px">${W.results(list.length)}</p>` + list.slice().reverse().slice(0, 150).map(c => resultRow(c)).join('') : `<p class="hint pad">${W.noResults}</p>`);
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
let worker = null, stream = null, running = false, feedImg = null, scanSession = 0, scanPaused = false;
async function reader() {
  if (!worker) {
    if (!window.Tesseract) await new Promise(r => { const t = setInterval(() => { if (window.Tesseract) { clearInterval(t); r(); } }, 100); });
    worker = await Tesseract.createWorker('eng', 1, { workerPath: 'vendor/tesseract/worker.min.js', corePath: 'vendor/tesseract', langPath: 'vendor/tesseract', gzip: true, workerBlobURL: false });
  }
  return worker;
}
function guideBox() {
  if (feedImg) return { src: feedImg, x: 0, y: 0, w: feedImg.naturalWidth, h: feedImg.naturalHeight };
  const g = $('.guide').getBoundingClientRect(), v = $('#video'), r = v.getBoundingClientRect();
  const scale = Math.max(r.width / v.videoWidth, r.height / v.videoHeight);
  const ox = (v.videoWidth * scale - r.width) / 2, oy = (v.videoHeight * scale - r.height) / 2;
  return { src: v, x: (g.left - r.left + ox) / scale, y: (g.top - r.top + oy) / scale, w: g.width / scale, h: g.height / scale };
}
function strip(box, fx, fy, fw, fh, outH) {
  const sw = box.w * fw, sh = box.h * fh, k = outH / sh;
  const c = document.createElement('canvas'); c.width = Math.round(sw * k); c.height = outH;
  const x = c.getContext('2d', { willReadFrequently: true });
  x.drawImage(box.src, box.x + box.w * fx, box.y + box.h * fy, sw, sh, 0, 0, c.width, c.height);
  const im = x.getImageData(0, 0, c.width, c.height), p = im.data, hist = new Uint32Array(256);
  for (let i = 0; i < p.length; i += 4) { const v = (p[i] * 299 + p[i + 1] * 587 + p[i + 2] * 114) / 1000 | 0; p[i] = v; hist[v]++; }
  const n = p.length / 4; let lo = 0, hi = 255, acc = 0;
  for (let v = 0; v < 256; v++) { acc += hist[v]; if (acc > n * 0.04) { lo = v; break; } }
  acc = 0; for (let v = 255; v >= 0; v--) { acc += hist[v]; if (acc > n * 0.04) { hi = v; break; } }
  const g = 255 / Math.max(24, hi - lo);
  for (let i = 0; i < p.length; i += 4) { const v = Math.max(0, Math.min(255, (p[i] - lo) * g)); p[i] = p[i + 1] = p[i + 2] = v; }
  x.putImageData(im, 0, 0);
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
/* "58/102", "SVI EN 058/198", "SWSH050", "SVP 012" */
function readNumber(t) {
  const up = String(t).toUpperCase().replace(/[O]/g, '0');
  const m = up.match(/(\d{1,3})\s*[\/|\\]\s*(\d{2,3})/) || up.match(/\b(\d{1,3})\s*[1lI]\s*(\d{2,3})\b(?=[^\d]*$)/);
  if (m) return { num: String(+m[1]), total: +m[2] };
  const p = up.match(/\b(SWSH|SVP|SV|SM|XY|BW|DP|HGSS)\s*-?\s*(\d{1,3})\b/);
  if (p) return { promo: p[1], num: p[2] };
  return null;
}
const PROMO = { SWSH: 'swshp', SVP: 'svp', SV: 'svp', SM: 'smp', XY: 'xyp', BW: 'bwp', DP: 'dpp', HGSS: 'hgssp' };
/* Hit points: "60 HP" on older cards, "HP 60" on newer ones. */
function readHP(t) { const m = String(t).toUpperCase().replace(/O/g, '0').match(/(\d{2,3})\s*HP|HP\s*(\d{2,3})/); const v = m && +(m[1] || m[2]); return v && v >= 30 && v <= 400 && v % 10 === 0 ? v : 0; }
function readIllus(t) { const m = String(t).match(/Il+us\.?\s*([A-Za-z][A-Za-z .'-]{2,30})/i); return m ? m[1].replace(/\s+[\d\W].*$/, '').trim() : ''; }
/* Digital-only cards from the phone game have no card to hold. */
const POCKET = /^(A\d+[a-z]?|B\d+[a-z]?|P-A|P-B)$/i;
const holdable = c => c && c.image && !POCKET.test(setIdOf(c.id));
async function identify(nameText, numText) {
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
  cands = cands.map(d => ({ d, s: nameScore(d.name, nameText) + (hp && d.hp === hp ? 0.15 : 0) })).sort((a, b) => b.s - a.s);
  if (cands.length && (cands[0].s >= 0.7 || (cands.length === 1 && cands[0].s >= 0.45))) return { best: cands[0].d, others: cands.slice(1).filter(x => x.s >= 0.5).map(x => x.d) };
  // No clear number: find the name, then narrow by HP, illustrator and number.
  const dex = DEX || await dexList().catch(() => []);
  let bestName = '', bs = 0;
  for (const nm of dex) { const s = nameScore(nm, nameText); if (s > bs) { bs = s; bestName = nm; } }
  if (bs < 0.8) return null;
  const q = 'cards?name=' + encodeURIComponent(bestName);
  const tries = [];
  if (hp && n?.num) tries.push(`${q}&hp=eq:${hp}&localId=${encodeURIComponent(n.num)}|${pad3(n.num)}`);
  if (hp && illus) tries.push(`${q}&hp=eq:${hp}&illustrator=${encodeURIComponent(illus)}`);
  if (hp) tries.push(`${q}&hp=eq:${hp}`);
  if (n?.num) tries.push(`${q}&localId=${encodeURIComponent(n.num)}|${pad3(n.num)}`);
  tries.push(q);
  for (const p of tries) {
    let list = await api(p).catch(() => null);
    if (!Array.isArray(list)) continue;
    list = list.filter(holdable);
    if (!list.length) continue;
    if (list.length === 1) { const d = await api('cards/' + encodeURIComponent(list[0].id)).catch(() => null); if (d) return { best: d, others: [] }; }
    return { pick: list.slice().reverse().slice(0, 40), name: bestName, hp, narrow: p !== q, total: list.length };
  }
  return null;
}
let lastKey = '', stable = 0, misses = 0, present = '', pickTries = 0;
async function tick() {
  const w = await reader(); const box = guideBox();
  if (!box.w || (!feedImg && !$('#video').videoWidth)) return;
  await w.setParameters({ tessedit_pageseg_mode: '6' });
  const top = await w.recognize(strip(box, 0.03, 0.015, 0.94, 0.1, 80));
  const nameText = top.data.confidence >= 35 ? top.data.text : '';
  const key = norm(nameText).replace(/\b\w{1,2}\b/g, '').trim();
  if (key.length < 3) { if (++misses >= 3) { present = ''; lastKey = ''; stable = 0; flash(''); } return; }
  misses = 0;
  if (present && sim(key, present) >= 0.7) return; // the same card is still in view
  stable = sim(key, lastKey) >= 0.7 ? stable + 1 : 1; lastKey = key;
  if (stable < 2) return;
  scanMsg(W.reading);
  const bl = await w.recognize(strip(box, 0.02, 0.86, 0.56, 0.13, 150));
  const br = await w.recognize(strip(box, 0.44, 0.88, 0.54, 0.11, 150));
  let res = await identify(nameText, bl.data.text + '\n' + br.data.text);
  if (res?.pick && ++pickTries < 3) { present = ''; stable = 1; return; } // look again before asking
  pickTries = 0;
  if (!running) return;
  present = key;
  if (res?.best) { flash('hit'); buzz(true); showFound(await fromApi(res.best), res.others || []); }
  else if (res?.pick) { flash('unsure'); buzz(false); showPick(res.pick, res.name, res); }
  else if (stable >= 4) { flash('unsure'); scanMsg(W.unsure); present = ''; }
  else present = '';
}
async function loop(sess) {
  while (running && sess === scanSession) {
    if (!scanPaused) { try { await tick(); if (!scanPaused) scanMsg(W.pointCard); } catch (e) { scanMsg(navigator.onLine === false ? W.offline : W.pointCard); } }
    await new Promise(r => setTimeout(r, 300));
  }
}
const scanMsg = t => { const e = $('#scanmsg'); if (e) e.textContent = t; };
const flash = k => { const g = $('.guide'); if (g) g.className = 'guide' + (k ? ' ' + k : ''); };
let actx, scanCount = 0;
function buzz(ok) {
  if (navigator.vibrate) navigator.vibrate(ok ? 40 : [30, 60, 30]);
  try { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); const o = actx.createOscillator(), g = actx.createGain(); o.frequency.value = ok ? 880 : 330; g.gain.setValueAtTime(0.1, actx.currentTime); g.gain.exponentialRampToValueAtTime(0.001, actx.currentTime + 0.12); o.connect(g).connect(actx.destination); o.start(); o.stop(actx.currentTime + 0.13); } catch (e) {}
}
async function openScan() {
  scanSession++; scanCount = 0; present = ''; lastKey = ''; stable = 0; misses = 0; scanPaused = false;
  $('#scan').innerHTML = `<div class="cam">${TEST ? '<img class="feed" id="feed" alt="">' : '<video id="video" playsinline muted autoplay></video>'}<div class="guide"></div></div>
   <div class="scantop"><span class="mono">${W.scanTitle}</span><button class="light" data-act="light" aria-pressed="false" hidden>${W.light}</button><button data-act="typeit">${W.typeInstead}</button><button data-act="closescan">${W.done}</button></div>
   <p class="scanmsg" id="scanmsg">${W.starting}</p><div class="scanfoot" id="scanfoot"></div>`;
  $('#scan').showModal();
  try { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); actx.resume(); } catch (e) {}
  try {
    if (!TEST) { stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } } }); $('#video').srcObject = stream; await $('#video').play();
      const tr = stream.getVideoTracks()[0], caps = tr.getCapabilities?.() || {};
      if (caps.torch) $('.light').hidden = false;
      if ((caps.focusMode || []).includes('continuous')) tr.applyConstraints({ advanced: [{ focusMode: 'continuous' }] }).catch(() => {});
    }
    await reader(); allSets().catch(() => {}); dexList().catch(() => {});
    running = true; scanMsg(W.pointCard); loop(scanSession);
  } catch (e) { scanMsg(W.noCamera); }
}
function closeScan() { running = false; scanSession++; if (stream) { stream.getTracks().forEach(t => t.stop()); stream = null; } if ($('#scan').open) $('#scan').close(); render(); }
function showFound(c, others) {
  scanPaused = true; scanMsg('');
  const mine = cards.get(c.id), have = mine?.copies?.length || 0;
  const prints = printsOf(c).length ? printsOf(c) : ['normal'];
  const def = (mine && wantsOf(mine)[0]) || prints[0];
  $('#scanfoot').innerHTML = `<div class="found">${cardFace(c, { heart: false })}<div><h3>${esc(c.name)}</h3><p class="mono mute" style="margin-top:4px">${esc(c.setName)} · ${esc(pad3(c.num))}${c.official ? '/' + pad3(c.official) : ''}</p><p style="margin-top:6px">${have ? `<span class="own">${W.youHave(have)}</span>` : `<span class="nown">${W.youHave(0)}</span>`}${mine?.want ? ' <span class="nown">' + W.wanted + '</span>' : ''}</p></div>
   <div class="acts"><div class="picks" style="width:100%">${prints.map(p => `<label><input type="radio" name="sp" value="${p}" ${p === def ? 'checked' : ''}><span>${W.printNames[p]}</span></label>`).join('')}</div>
   <button class="pri" data-act="scanadd" data-id="${esc(c.id)}">${W.addIt}</button><button data-act="scannext">${W.notThis}</button></div></div>`;
  foundAlts = others; shown = c;
}
let foundAlts = [];
function showPick(list, name, extra = {}) {
  scanPaused = true; scanMsg('');
  $('#scanfoot').innerHTML = `<div class="found" style="grid-template-columns:1fr;max-height:52dvh;overflow:auto"><div class="row"><h3>${W.pickOne}</h3><span class="sp"></span><button data-act="scannext">${W.tryAgain}</button></div><p class="hint">${esc(W.pickNote(name, extra.hp, extra.total))}</p><div class="grid g4" style="padding:0">${list.map(c => `<button class="tile" data-scanpick="${esc(c.id)}">${cardFace(c, { heart: false })}<div class="n">${esc(setName(setIdOf(c.id)) || setIdOf(c.id))} · ${esc(c.localId)}</div></button>`).join('')}</div></div>`;
}
function resumeScan(keepPresent) { $('#scanfoot').innerHTML = ''; flash(''); if (!keepPresent) present = ''; scanPaused = false; scanMsg(W.pointCard); }

/* ---------- menu, backup ---------- */
function menuSheet() {
  $('#sheet').innerHTML = `<div class="dh"><h2>${W.menuTitle}</h2><button class="menu" data-act="close" aria-label="Close">✕</button></div><div class="db">
   <p class="hint">${W.saveNote}${st.lastBackup ? ' Last copy: ' + fd(new Date(st.lastBackup).toISOString().slice(0, 10)) + '.' : ''}</p>
   <div class="opts"><button data-act="backup">${W.saveCopy}</button><button data-act="restore">${W.restore}</button><button data-act="search">${W.searchOne}</button></div>
   <p class="hint">${W.install}</p><input type="file" id="rf" accept=".json,application/json" hidden></div>`;
  $('#sheet').showModal();
  $('#rf').onchange = e => restore(e.target.files[0]);
}
function backup() {
  const data = { app: 'card-section', v: 1, at: new Date().toISOString(), cards: [...cards.values()], sealed: [...sealed.values()], fav: st.fav };
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: 'application/json' }));
  a.download = 'pokemon-drawer-backup-' + today() + '.json'; document.body.append(a); a.click(); a.remove();
  st.lastBackup = Date.now(); prefs(); toast('Copy saved.');
}
async function restore(file) {
  if (!file) return;
  try {
    const d = JSON.parse(await file.text());
    if (d.app !== 'card-section' || !Array.isArray(d.cards)) throw 0;
    for (const c of d.cards) if (c && typeof c.id === 'string' && Array.isArray(c.copies)) putCard(c);
    for (const x of d.sealed || []) if (x && typeof x.id === 'string') putSealed(x);
    if (d.fav && typeof d.fav === 'object') { st.fav = Object.assign({}, st.fav, d.fav); prefs(); }
    $('#sheet').close(); render(); toast(W.restored(d.cards.length));
  } catch (e) { toast(W.badFile); }
}

/* ---------- taps ---------- */
document.addEventListener('click', async e => {
  const t = e.target.closest('button,a,[data-card],[data-dex]'); if (!t) return;
  const d = t.dataset;
  if (d.act === 'undo') { if (undoFn) { const f = undoFn; undoFn = null; f(); } $('#toast').hidden = true; return; }
  if (d.act === 'back') { history.length > 1 ? history.back() : (location.hash = lastTab()); return; }
  if (d.act === 'close') { t.closest('dialog')?.close(); return; }
  if (d.act === 'menu') return menuSheet();
  if (d.act === 'backup') return backup();
  if (d.act === 'restore') return $('#rf').click();
  if (d.go) { if ($('#dlg').open) $('#dlg').close(); location.hash = d.go; return; }
  if (d.act === 'add') return searchSheet();
  if (d.act === 'scan') { if ($('#dlg').open) $('#dlg').close(); return openScan(); }
  if (d.act === 'fillset') { fillNext = true; return allSetsSheet(); }
  if (d.fill) { if ($('#dlg').open) $('#dlg').close(); st.fill = d.fill; if (route().v === 'set' && route().arg === d.fill) setView.redraw?.(); else location.hash = 'set/' + encodeURIComponent(d.fill); return; }
  if (d.act === 'filldone') { st.fill = ''; setView.redraw?.(); toast(W.fillDone); return; }
  if (d.fadd) {
    t.style.opacity = '.5';
    const c = await quickAdd(d.fadd).catch(() => null); t.style.opacity = '';
    if (!c) return toast(W.offline);
    buzz(true); setView.redraw?.();
    toastUndo(W.fillAdded(c.name, c.copies.length), () => { c.copies.pop(); tidy(c); setView.redraw?.(); });
    return;
  }
  if (d.act === 'search') { $('#sheet').open && $('#sheet').close(); return searchSheet(d.q || ''); }
  if (d.act === 'closescan') return closeScan();
  if (d.act === 'light') { const on = t.getAttribute('aria-pressed') !== 'true'; try { await stream.getVideoTracks()[0].applyConstraints({ advanced: [{ torch: on }] }); t.setAttribute('aria-pressed', on); } catch (e) {} return; }
  if (d.act === 'typeit') { closeScan(); return searchSheet(); }
  if (d.act === 'scannext') return resumeScan(!t.closest('.found')?.querySelector('[data-scanpick]'));
  if (d.act === 'scanadd') {
    const p = $('#scanfoot input[name=sp]:checked')?.value;
    const c = await quickAdd(d.id, p); if (!c) return;
    scanCount++; resumeScan(true);
    scanMsg(W.added(c.copies.length, scanCount > 1 ? scanCount : 0)); return;
  }
  if (d.scanpick) { const c = await fullCard(d.scanpick).catch(() => null); if (c) showFound(c, []); return; }
  if (d.act === 'heart') { const c = await ensureCard(d.id); if (!c) return; c.heart = !c.heart; if (c.heart && c.dex?.[0]) { st.fav[c.dex[0]] = c.id; prefs(); } tidy(c); shown = cards.has(c.id) ? null : c; render(); return; }
  if (d.act === 'addcopy') return copySheet(d.id);
  if (d.act === 'rmcopy') return removeCopy();
  if (d.act === 'allsets') return allSetsSheet();
  if (d.act === 'addsealed') return sealedSheet();
  if (d.act === 'rmsealed') { const x = sealed.get(d.id); drop(d.id); $('#sheet').close(); render(); toastUndo('Removed.', () => { putSealed(x); render(); }); return; }
  if (d.act === 'prices') return refreshPrices();
  if (d.sealed) return sealedSheet(d.sealed);
  if (d.copy) return copySheet(d.id, d.copy);
  if (d.print) { const c = cards.get(d.id) || shown; if (c?.copies?.some(k => k.print === d.print)) return copySheet(d.id); return toggleWant(d.id, d.print); }
  if (d.quick) { const c = await quickAdd(d.quick).catch(() => null); if (!c) return toast(W.offline); const r = t.closest('.lr'); if (r) r.outerHTML = resultRow({ id: c.id, name: c.name, localId: c.num, image: c.img }); toastUndo(W.added(c.copies.length), () => { c.copies.pop(); tidy(c); render(); }); return; }
  if (d.card) { if ($('#dlg').open) $('#dlg').close(); location.hash = 'card/' + encodeURIComponent(d.card); return; }
  if (d.dex) { location.hash = 'dex/' + d.dex; return; }
  if (d.look) { st.look = d.look; prefs(); if (route().v === 'set') { $$('[data-look]').forEach(b => b.setAttribute('aria-pressed', b.dataset.look === st.look)); setView.redraw?.(); } else drawBinder(); return; }
  if (d.pg) { st.page[d.pg] = +d.to; prefs(); if (d.pg.startsWith('set:')) setView.redraw?.(); else drawBinder(); window.scrollTo(0, 0); return; }
  if (d.dexf) { st.dexf = d.dexf; prefs(); indexView(); return; }
  if (d.trade) { st.tradeTab = d.trade; prefs(); tradeView(); return; }
});
document.addEventListener('input', e => {
  if (e.target.id === 'q') { st.q = e.target.value; st.page.binder = 0; drawBinder(); }
});
document.addEventListener('change', e => {
  if (e.target.id === 'group') { st.group = e.target.value; st.page.binder = 0; prefs(); drawBinder(); }
  if (e.target.id === 'region') { st.region = e.target.value; prefs(); indexView(); }
});
$('#scan').addEventListener('close', () => { if (running) closeScan(); });
window.addEventListener('hashchange', render);

/* ---------- start ---------- */
(async () => {
  try { for (const o of await loadAll()) { const k = o.kind_; delete o.kind_; if (k === 'sealed') sealed.set(o.id, o); else if (k === 'card') cards.set(o.id, o); } } catch (e) {}
  render();
  allSets().catch(() => {});
  if (navigator.storage?.persist) navigator.storage.persist().catch(() => {});
  if ('serviceWorker' in navigator && !TEST && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
})();
if (TEST) window.__test = { feed: src => new Promise(r => { const i = $('#feed'); feedImg = i; i.onload = () => r(); i.src = src; }), cards, identify, readNumber, nameScore };
