'use strict';
// Video Section: a personal film library. Everything is saved on the device (IndexedDB).

// ---------- small helpers ----------
const $ = s => document.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = n => String(n).padStart(2, '0');
const today = () => { const d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
const SMN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const fd = s => { if (!s) return ''; const p = String(s).split('-'); if (p.length === 1) return p[0]; if (p.length === 2) return SMN[+p[1] - 1] + ' ' + p[0]; return +p[2] + ' ' + SMN[+p[1] - 1] + ' ' + p[0]; };
const mkid = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const hsh = s => { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) | 0; return Math.abs(h); };
const clone = o => JSON.parse(JSON.stringify(o));
const last = a => String(a || '').trim().split(/\s+/).pop().toLowerCase();
const listOf = s => [...new Set(String(s || '').split(',').map(t => t.trim()).filter(Boolean))];
const tagsOf = s => [...new Set(String(s || '').split(',').map(t => t.trim().toLowerCase().replace(/\s+/g, ' ')).filter(Boolean))];
const GREYS = ['#d9dde0', '#cdd3d8', '#dfe3e1', '#c9d1d6', '#c3ccd6', '#d4dbd6', '#dad6de', '#e3e6e8'];
const plural = (n, one, many) => n + ' ' + (n === 1 ? one : many);

// loose dates: a year, a month and year, or a full day
const ldF = (n, label, val) => {
  const [y, m, d] = String(val || '').split('-');
  return `<div class="ld"><span class="ldl">${label}</span><div class="ldrow">
  <select name="${n}_d" aria-label="${label}: day"><option value="">Day</option>${Array.from({ length: 31 }, (_, i) => `<option ${+d === i + 1 ? 'selected' : ''}>${i + 1}</option>`).join('')}</select>
  <select name="${n}_m" aria-label="${label}: month"><option value="">Month</option>${SMN.map((x, i) => `<option value="${i + 1}" ${+m === i + 1 ? 'selected' : ''}>${x}</option>`).join('')}</select>
  <input name="${n}_y" inputmode="numeric" maxlength="4" placeholder="Year" aria-label="${label}: year" value="${esc(y || '')}">
  <button type="button" class="plain" data-ldtoday="${n}">Today</button></div></div>`;
};
const ldV = (f, n) => { const y = (f[n + '_y']?.value || '').trim(), m = +f[n + '_m']?.value || 0, d = +f[n + '_d']?.value || 0; if (!/^\d{4}$/.test(y)) return ''; return m ? y + '-' + pad(m) + (d ? '-' + pad(d) : '') : y; };

// ---------- state + storage ----------
let films = new Map(), lists = new Map();
const LK = 'moviebinder.v1';
const st = { tab: 'shelf', q: '', f: new Set(), sort: 'added', look: 'big', fOpen: false, gone: false, sel: null, moods: {}, rkmode: 'ask', quiet: false, cal: null, lastBackup: 0 };
try { Object.assign(st, JSON.parse(localStorage.getItem(LK + '.prefs') || '{}')); } catch (e) {}
st.f = new Set(); st.sel = null; st.gone = false; st.q = '';
const prefs = () => { try { localStorage.setItem(LK + '.prefs', JSON.stringify({ tab: st.tab, sort: st.sort, look: st.look, moods: st.moods, rkmode: st.rkmode, quiet: st.quiet, lastBackup: st.lastBackup, vocab: st.vocab, helper: st.helper })); } catch (e) {} };

let dbp = null;
function idb() { return dbp || (dbp = new Promise((ok, no) => { const r = indexedDB.open('moviebinder', 1); r.onupgradeneeded = () => r.result.createObjectStore('items', { keyPath: 'id' }); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); })); }
async function tx(fn) { const d = await idb(); return new Promise((ok, no) => { const t = d.transaction('items', 'readwrite'); fn(t.objectStore('items')); t.oncomplete = () => ok(); t.onerror = () => no(t.error); t.onabort = () => no(t.error); }); }
function store(o, kind) { const c = clone(o); c.kind_ = kind; tx(s => s.put(c)).catch(() => toast("That change didn't save. Your phone may be out of space.")); }
function putFilm(f) { f.updated = Date.now(); films.set(f.id, f); store(f, 'film'); }
function putList(l) { l.updated = Date.now(); lists.set(l.id, l); store(l, 'list'); }
function drop(id) { films.delete(id); lists.delete(id); tx(s => s.delete(id)).catch(() => {}); }
async function loadAll() { const d = await idb(); return new Promise((ok, no) => { const r = d.transaction('items').objectStore('items').getAll(); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }); }

// ---------- toasts ----------
let tt, undoFn = null;
function toast(t) { const e = $('#toast'); e.className = 'toast'; e.textContent = t; e.hidden = false; clearTimeout(tt); tt = setTimeout(() => e.hidden = true, 2600); }
function sticker(t) { toast(t); $('#toast').classList.add('stk'); }
function toastUndo(t, fn) { const e = $('#toast'); e.className = 'toast'; e.innerHTML = `<span>${esc(t)}</span><button type="button" data-act="undo">Undo</button>`; e.hidden = false; undoFn = fn; clearTimeout(tt); tt = setTimeout(() => { e.hidden = true; undoFn = null; }, 7000); }

// ---------- what a film is ----------
const copiesOf = f => f.copies || [];
const watchesOf = f => (f.watches || []).slice().sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
const onShelf = f => !f.gone && copiesOf(f).length > 0;
const isWatched = f => (f.watches || []).length > 0;
const mainCopy = f => copiesOf(f).slice().sort((a, b) => (FORMATS.indexOf(a.format) + 99) % 99 - (FORMATS.indexOf(b.format) + 99) % 99)[0] || null;
const col = f => GREYS[hsh(f.title) % GREYS.length];
const okImg = f => typeof f.img === 'string' && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(f.img) ? f.img : (typeof f.coverUrl === 'string' && /^https:\/\/[^\s"'<>]+$/.test(f.coverUrl) ? esc(f.coverUrl) : '');
function stkOf(f) {
  const m = new Set(f.stickers || []);
  if (f.kind === 'Short' || (+f.runtime > 0 && +f.runtime <= 45)) m.add('Short');
  if (copiesOf(f).some(c => c.slip)) m.add('Slipcover');
  if (copiesOf(f).some(c => c.set)) m.add('Box set');
  return m;
}
const STK_ORDER = ['Rewatch me', 'Box set', 'Partway', 'Duplicate', 'Donor', 'Short', 'Slipcover'];
const SHOW_ON_COVER = ['Rewatch me', 'Box set', 'Partway', 'Duplicate', 'Donor'];
function regionShort(c) { if (!c.region) return ''; if (/free/i.test(c.region)) return 'Free'; return c.format === 'DVD' ? 'R' + c.region : c.format === 'Blu-ray' ? 'Region ' + c.region : c.region; }
function stripHTML(c) {
  if (!c) return '';
  const left = c.format === '4K' ? '4K UHD' : (c.format || 'Copy');
  const right = c.spine ? '№ ' + c.spine : c.format === 'DVD' ? regionShort(c) : '';
  return `<span class="strip" data-fmt="${esc(c.format || '')}"><span>${esc(left)}</span><span>${esc(right)}</span></span>`;
}
function coverHTML(f, strip = true) {
  const c = mainCopy(f), i = okImg(f);
  return `<span class="cv" data-fmt="${esc(c ? c.format : '')}">${strip ? stripHTML(c) : ''}${i ? `<img src="${i}" alt="" class="${f.img ? '' : 'smooth'}">` : `<span class="art" style="background:${col(f)}">${esc(f.title)}<small>${esc(f.director || '')}</small></span>`}</span>`;
}
const heartSVG = (cls = 'heart') => `<svg class="${cls}" aria-hidden="true"><use href="#hrt"/></svg>`;
function badgeHTML(f) {
  if (f.gone) return `<i class="badge plain">${esc(LEFT[f.gone.how] || 'Gone')}</i>`;
  if (f.loan) return `<i class="badge">With ${esc(f.loan.to)}</i>`;
  const m = stkOf(f), t = SHOW_ON_COVER.find(x => m.has(x));
  return t ? `<i class="badge">${esc(t)}</i>` : '';
}
const seenText = f => { const n = (f.watches || []).length; return n ? W.seen + ' ' + n + '×' : W.notYet; };
const statusText = f => f.gone ? (LEFT[f.gone.how] || 'Gone') : onShelf(f) ? W.statusShelf : isWatched(f) ? W.statusWatched : f.want ? W.statusWant : '';

// ---------- search, filters, sort ----------
function hay(f) {
  return [f.title, f.otitle, f.director, f.year, f.country, f.kind, f.cast, f.notes, f.loan && f.loan.to, ...stkOf(f), ...Object.values(f.tags || {}).flat(),
    ...copiesOf(f).flatMap(c => [c.format, c.label, c.set && c.set.name, c.spine, c.edition, c.extras, c.where, c.boughtAt, c.condNote, c.upc]),
    ...(f.watches || []).flatMap(w => [w.where, w.with, w.note])].join(' \u0001 ').toLowerCase();
}
function keysOf(f) {
  const k = new Set();
  copiesOf(f).forEach(c => { if (c.format) k.add('fmt:' + c.format); if (c.label) k.add('label:' + c.label); if (c.set) k.add('set:' + c.set.name); });
  if (f.kind) k.add('kind:' + f.kind);
  stkOf(f).forEach(t => k.add('stk:' + t)); if (f.heart) k.add('stk:♥');
  TAG_GROUPS.forEach(([g]) => ((f.tags || {})[g] || []).forEach(t => k.add(g + ':' + t)));
  if (f.loan) k.add('lent');
  return k;
}
function inTab(f) {
  if (st.tab === 'watched') return isWatched(f);
  if (st.tab === 'want') return !!f.want && !f.gone;
  return st.gone ? !!f.gone : onShelf(f);
}
function matches(f) {
  if (st.q) { const h = hay(f); if (!st.q.toLowerCase().split(/\s+/).filter(Boolean).every(w => h.includes(w))) return false; }
  if (st.f.size) { const k = keysOf(f); for (const x of st.f) if (!k.has(x)) return false; }
  return true;
}
const lastWatch = f => watchesOf(f)[0]?.date || '';
const spineKey = f => { const c = copiesOf(f).find(x => x.spine) || mainCopy(f) || {}; return (c.label || '~').toLowerCase() + '|' + String(parseInt(c.spine) || 99999).padStart(6, '0'); };
function sorted(arr) {
  const s = st.sort, t = (a, b) => a.title.localeCompare(b.title);
  return arr.sort((a, b) => s === 'title' ? t(a, b) : s === 'director' ? last(a.director).localeCompare(last(b.director)) || (+a.year || 0) - (+b.year || 0) : s === 'year' ? (+a.year || 9999) - (+b.year || 9999) || t(a, b)
    : s === 'spine' ? spineKey(a).localeCompare(spineKey(b)) || t(a, b) : s === 'watched' ? lastWatch(b).localeCompare(lastWatch(a)) || t(a, b)
      : s === 'rank' ? (b.rk ?? -1e12) - (a.rk ?? -1e12) || (b.added || 0) - (a.added || 0) : (b.added || 0) - (a.added || 0));
}
const SORTS = [['added', 'Recently added'], ['watched', 'Last watched'], ['title', 'Title'], ['director', 'Director'], ['year', 'Year'], ['spine', 'Label and spine number'], ['rank', 'My ranking']];

// ---------- views ----------
const view = () => { const h = location.hash.slice(1); return h.startsWith('list/') ? 'list' : ['calendar', 'lists', 'ranking'].includes(h) ? h : 'shelf'; };
let lastView = null;
function render() {
  const v = view();
  for (const n of ['shelf', 'calendar', 'lists', 'ranking']) { const a = $('#n-' + n); (n === v || (n === 'lists' && v === 'list')) ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'); }
  const all = [...films.values()];
  $('#count').textContent = all.length ? plural(all.filter(onShelf).length, 'film', 'films') : '';
  if (v !== lastView || v === 'shelf') { $('#hsub').innerHTML = v === 'shelf' ? headerTools(all) : ''; lastView = v; }
  $('#main').innerHTML = v === 'calendar' ? calendarView() : v === 'lists' ? listsView() : v === 'list' ? listDetail(location.hash.slice(6)) : v === 'ranking' ? rankingView() : shelfView(all);
}
function headerTools(all) {
  const n = t => all.filter(f => t === 'watched' ? isWatched(f) : t === 'want' ? f.want && !f.gone : onShelf(f)).length;
  const had = document.activeElement && document.activeElement.id === 'q';
  setTimeout(() => { if (had) { const q = $('#q'); q.focus(); q.setSelectionRange(q.value.length, q.value.length); } });
  return `<label class="search"><span aria-hidden="true">⌕</span><span class="sr">Search</span><input id="q" type="search" placeholder="${esc(W.searchPh)}" value="${esc(st.q)}" autocomplete="off"></label>
  <div class="tabs" role="group" aria-label="Which films">${[['shelf', W.tabShelf], ['watched', W.tabWatched], ['want', W.tabWant]].map(([k, t]) => `<button data-tab="${k}" aria-pressed="${st.tab === k}">${t}<small>${n(k)}</small></button>`).join('')}</div>`;
}
const LOOKS = [['big', 'Big covers', '<svg width="20" height="20" viewBox="0 0 20 20" fill="currentColor"><rect x="2" y="2" width="7" height="16"/><rect x="11" y="2" width="7" height="16"/></svg>'],
  ['small', 'Small covers', '<svg width="20" height="20" viewBox="0 0 20 20" fill="currentColor"><rect x="1.5" y="2" width="4.5" height="7"/><rect x="7.75" y="2" width="4.5" height="7"/><rect x="14" y="2" width="4.5" height="7"/><rect x="1.5" y="11" width="4.5" height="7"/><rect x="7.75" y="11" width="4.5" height="7"/><rect x="14" y="11" width="4.5" height="7"/></svg>'],
  ['list', 'List', '<svg width="20" height="20" viewBox="0 0 20 20" fill="currentColor"><rect x="2" y="3" width="3" height="4"/><rect x="7" y="4" width="11" height="2"/><rect x="2" y="9" width="3" height="4"/><rect x="7" y="10" width="11" height="2"/><rect x="2" y="15" width="3" height="3"/><rect x="7" y="15.5" width="11" height="2"/></svg>']];
const chip = (k, label, n) => `<button class="chip" data-f="${esc(k)}" aria-pressed="${st.f.has(k)}">${esc(label)}${n != null ? ` <small>${n}</small>` : ''}</button>`;
function shelfView(all) {
  if (!all.length) return `<div class="empty"><h2>${W.emptyTitle}</h2><p>${W.emptyText}</p><div class="btns"><button class="pri" data-act="add">${W.emptyAdd}</button><button data-act="scan">Scan a barcode</button><button data-act="samples">${W.emptySamples}</button></div></div>`;
  const goneN = all.filter(f => f.gone).length; if (!goneN) st.gone = false;
  const pool = all.filter(inTab), res = sorted(pool.filter(matches));
  const counts = {}; pool.forEach(f => keysOf(f).forEach(k => counts[k] = (counts[k] || 0) + 1));
  const grp = (pre, name, order) => { const ks = Object.keys(counts).filter(k => k.startsWith(pre + ':')).sort(order ? (a, b) => order.indexOf(a.slice(pre.length + 1)) - order.indexOf(b.slice(pre.length + 1)) : (a, b) => counts[b] - counts[a] || a.localeCompare(b)); return ks.length ? `<h3>${name}</h3><div class="chips">${ks.map(k => chip(k, k.slice(pre.length + 1), counts[k])).join('')}</div>` : ''; };
  const fmts = FORMATS.filter(x => counts['fmt:' + x]);
  const quick = [...fmts.map(x => chip('fmt:' + x, x, null)), ...[...st.f].filter(k => !k.startsWith('fmt:')).map(k => `<button class="chip" data-f="${esc(k)}" aria-pressed="true">${esc(k === 'lent' ? 'Lent out' : k.replace(/^[a-z]+:/, ''))} ✕</button>`)].join('');
  const nOn = st.f.size + (st.gone ? 1 : 0);
  const panel = st.fOpen ? `<div class="filters">${grp('fmt', 'Format', FORMATS)}${grp('label', 'Label')}${grp('set', W.boxSets)}${grp('kind', 'Kind', KINDS)}${grp('stk', 'Stickers', ['♥', ...STK_ORDER])}${TAG_GROUPS.map(([g, n]) => grp(g, n)).join('')}
   <h3>Out of the house</h3><div class="chips"><button class="chip" data-f="lent" aria-pressed="${st.f.has('lent')}">Lent out <small>${counts.lent || 0}</small></button>${st.tab === 'shelf' && goneN ? `<button class="chip" data-act="gonef" aria-pressed="${st.gone}">${W.goneFilter} <small>${goneN}</small></button>` : ''}</div>
   <p class="hint" style="margin-top:12px">${W.filtersHint}</p></div>` : '';
  const smp = all.filter(f => f.sample).length;
  const selbar = st.sel ? `<div class="selbar" role="toolbar"><span class="mono">${st.sel.size} chosen</span><button data-act="sellist" ${st.sel.size ? '' : 'disabled'}>Add to list</button><button data-act="selrm" ${st.sel.size ? '' : 'disabled'}>Remove</button><button class="dark" data-act="select">Done</button></div>` : '';
  const anyF = st.f.size || st.q || st.gone;
  const empty = !pool.length ? `<div class="empty"><p>${st.tab === 'watched' ? W.emptyWatched : st.tab === 'want' ? W.emptyWant : W.emptyText}</p><div class="btns"><button class="pri" data-act="add">${W.emptyAdd}</button></div></div>` : '';
  return `${smp ? `<div class="smpbar"><span>${smp} ${W.sampleMany}</span><button data-act="rmsamples">${W.removeSamples}</button></div>` : ''}${selbar}
  <div class="tools"><button data-act="filters" aria-expanded="${st.fOpen}">Filters${nOn ? ' · ' + nOn : ''} ${st.fOpen ? '▴' : '▾'}</button><label class="sr" for="sort">Sort</label><select id="sort">${SORTS.map(([k, n]) => `<option value="${k}" ${st.sort === k ? 'selected' : ''}>${n}</option>`).join('')}</select><button data-act="select" aria-pressed="${!!st.sel}">${st.sel ? 'Done' : 'Select'}</button></div>
  ${quick ? `<div class="qchips"><div class="chips">${quick}</div></div>` : ''}${panel}
  <div class="tools" style="padding-top:2px"><span class="mono mute" style="flex:1">${anyF ? `${res.length} of ${plural(pool.length, 'film', 'films')}` : plural(pool.length, 'film', 'films')}${st.gone ? ' · ' + W.goneFilter : ''}</span>${anyF ? `<button class="plain" data-act="clear">Clear</button>` : ''}<div class="seg" role="group" aria-label="Layout">${LOOKS.map(([k, n, i]) => `<button data-look="${k}" aria-pressed="${st.look === k}" aria-label="${n}" title="${n}">${i}</button>`).join('')}</div><button class="pri" data-act="add" aria-label="Add a film">+</button></div>
  ${empty || (res.length ? layoutHTML(res) : `<div class="empty"><h3>${W.noMatchTitle}</h3><p>${W.noMatchText}</p><button data-act="clear">Clear filters</button></div>`)}`;
}
function metaRight(f) { return st.tab === 'watched' ? fd(lastWatch(f)) : st.tab === 'want' ? (onShelf(f) ? 'On the shelf' : '') : seenText(f); }
function cardHTML(f) {
  const sel = st.sel ? ` data-sel="${st.sel.has(f.id)}" aria-pressed="${st.sel.has(f.id)}"` : '';
  if (st.look === 'list') { const c = mainCopy(f); return `<button class="f" data-open="${esc(f.id)}"${sel}>${coverHTML(f, false)}<span><span class="ttl">${f.heart ? '♥ ' : ''}${esc(f.title)}</span><span class="who">${esc([f.director, f.year].filter(Boolean).join(' · '))}</span></span><span class="r">${esc(c ? c.format : '')}<br>${esc(f.loan ? 'With ' + f.loan.to : metaRight(f))}</span></button>`; }
  return `<button class="f" data-open="${esc(f.id)}"${sel} aria-label="${esc(f.title)}">${coverHTML(f)}${f.heart ? heartSVG() : ''}${badgeHTML(f)}<span class="meta"><span>${esc(f.year || '')}</span><span>${esc(metaRight(f))}</span></span><span class="ttl">${esc(f.title)}</span><span class="who">${esc(f.director || '')}</span></button>`;
}
function layoutHTML(res) { const L = LOOKS.some(x => x[0] === st.look) ? st.look : 'big'; return `<div class="L-${L}">${res.map(cardHTML).join('')}</div>`; }

// ---------- film page ----------
let openId = null;
function viewFilm(id) {
  const f = films.get(id); if (!f) return; openId = id;
  const d = $('#dlg'), cps = copiesOf(f), ws = watchesOf(f), m = stkOf(f), rn = rankNo(f);
  const inL = [...lists.values()].filter(l => (l.films || []).includes(id));
  const tagRows = TAG_GROUPS.map(([g, n]) => ((f.tags || {})[g] || []).length ? `<div class="tagrow"><span class="mono mute">${n}</span><div class="chips">${f.tags[g].map(t => `<span class="tg">${esc(t)}</span>`).join('')}</div></div>` : '').join('');
  d.innerHTML = `<div class="dh"><span class="mono">${esc(statusText(f))}</span><button data-act="edit">Edit</button><button data-act="close" aria-label="Close">✕</button></div>
  <div class="fp-head"><button class="f" data-act="chcover" aria-label="Change cover">${coverHTML(f)}${f.heart ? heartSVG() : ''}<span class="chc">Change cover</span></button>
   <div><h2>${esc(f.title)}</h2>${f.otitle ? `<div class="who" style="font-style:italic">${esc(f.otitle)}</div>` : ''}<div class="who">${esc([f.director, f.year].filter(Boolean).join(' · '))}</div><div class="who">${esc([f.country, f.runtime ? f.runtime + ' min' : '', f.kind && f.kind !== 'Feature' ? f.kind : ''].filter(Boolean).join(' · '))}</div>
   ${rn ? `<button class="rkbadge" data-act="rkmove" style="margin-top:10px">No. ${rn} in ${esc(W.rankTitle)}</button>` : ''}</div></div>
  ${m.size || f.gone ? `<div class="fp-stk">${f.gone ? `<span class="lbl">${esc(LEFT[f.gone.how] || 'Gone')}${f.gone.note ? ' · ' + esc(f.gone.note) : ''}</span>` : ''}${[...m].sort((a, b) => STK_ORDER.indexOf(a) - STK_ORDER.indexOf(b)).map((t, i) => `<span class="lbl ${i === 0 ? 'c' : ''}">${esc(t)}</span>`).join('')}</div>` : ''}
  ${f.loan ? `<div class="loan"><span>With <b>${esc(f.loan.to)}</b>${f.loan.since ? ' since ' + esc(fd(f.loan.since)) : ''}</span><button data-act="returned">${W.returnedBtn}</button></div>` : ''}
  <div class="fp-acts"><button class="dark" data-act="watch">${W.watchedBtn}</button><button class="hbtn" data-act="heart" aria-pressed="${!!f.heart}" aria-label="${f.heart ? W.heartOff : W.heartOn}">${heartSVG('')}</button><button data-act="note">${W.noteBtn}</button></div>
  <div class="sec"><div class="hd mono"><span>${cps.length > 1 ? W.yourCopies : W.yourCopy}</span>${cps.length ? `<span>${cps.length}</span>` : ''}</div>
   ${cps.map(c => copyCard(c)).join('')}
   <div style="display:flex;gap:10px;align-items:center"><button data-act="copy">${cps.length ? W.anotherCopy : W.addCopy}</button>${cps.length ? `<span class="hint">${W.anotherCopyHint}</span>` : ''}</div></div>
  ${ws.length ? `<div class="sec"><div class="hd mono"><span>${W.timesWatched}</span><span>${ws.length || ''}</span></div>
   ${ws.length ? `<div>${ws.map(w => `<button class="log" data-watch="${esc(w.id)}"><span class="mono">${esc(fd(w.date) || 'Sometime')}</span><span>${esc([w.where, w.copy && copiesOf(f).length > 1 ? (copiesOf(f).find(c => c.id === w.copy) || {}).format : (w.copy ? 'this copy' : ''), w.with ? 'with ' + w.with : ''].filter(Boolean).join(' · ') || '—')}${w.note ? `<br><span class="mute">${esc(w.note)}</span>` : ''}</span></button>`).join('')}</div>` : ''}</div>` : ''}
  ${f.notes ? `<div class="sec"><div class="hd mono">Notes</div><p class="notes">${esc(f.notes)}</p></div>` : ''}
  ${tagRows || f.cast ? `<div class="sec">${f.cast ? `<div class="tagrow"><span class="mono mute">Cast</span><p>${esc(f.cast)}</p></div>` : ''}${tagRows}</div>` : ''}
  ${inL.length ? `<div class="sec"><div class="hd mono">${W.inLists}</div><div class="chips">${inL.map(l => `<button class="chip" data-golist="${esc(l.id)}">${esc(l.name)}</button>`).join('')}</div></div>` : ''}
  ${(f.history || []).length ? `<div class="sec"><div class="hd mono">${W.history}</div>${f.history.map(h => `<p class="hint">${esc(h.text)}</p>`).join('')}</div>` : ''}
  <div class="sec fpact">${f.gone ? `<button data-hold="back">${W.backOnShelf}</button><button class="plain" data-hold="delete">${W.deleteCompletely}</button>` : `${f.loan ? '' : onShelf(f) ? `<button data-hold="lend">${W.lendTitle}</button>` : ''}<button data-hold="tolist">${W.listAdd}</button>${onShelf(f) ? `<button data-hold="leave">${W.removeFromShelf}</button>` : `<button class="plain" data-hold="delete">${W.deleteCompletely}</button>`}`}<button class="plain" data-hold="select">${W.selectSeveral}</button></div>
  <div style="height:30px"></div>`;
  d.dataset.f = id;
  if (!d.open) d.showModal();
}
function copyCard(c) {
  const fmt = [c.format, c.discs ? plural(+c.discs || 1, 'disc', 'discs') : '', c.region ? (/free/i.test(c.region) ? 'Region free' : (c.format === 'VHS' ? c.region : 'Region ' + c.region)) : ''].filter(Boolean).join(' · ');
  const cond = PARTS.filter(([k]) => c[k]).map(([k, n]) => (k === 'booklet' ? 'Booklet' : n) + ' ' + c[k].toLowerCase()).join(' · ');
  const rows = [['Format', fmt], ['Edition', [c.edition, c.slip ? 'slipcover' : ''].filter(Boolean).join(', ')], ['Extras', c.extras], ['Condition', [cond, c.condNote].filter(Boolean).join('. ')], ['Bought', [fd(c.bought), c.boughtAt].filter(Boolean).join(' · ')], ['Where', c.where], ['Barcode', c.upc]].filter(r => r[1]);
  const head = [c.label, c.spine ? '№ ' + c.spine : ''].filter(Boolean).join(' · ') || c.format || 'Copy';
  const card = `<button class="copy" data-copy="${esc(c.id)}">${c.set ? `<span class="mono" style="color:var(--coralt)">${W.boxPart}</span><h3>${esc(c.set.name)}</h3>${head !== c.format ? `<span class="who">${esc(head)}</span>` : ''}` : `<h3>${esc(head)}</h3>`}<dl class="dl">${rows.map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join('')}</dl></button>`;
  if (!c.set) return card;
  const n = setFilms(c.set.id).length;
  return card + `<div style="display:flex;flex-wrap:wrap;gap:10px"><button data-setshow="${esc(c.set.id)}">${W.boxSeeAll.replace('#', n)}</button><button class="plain" data-bxedit="${esc(c.set.id)}">${W.boxAddMore}</button></div>`;
}

// ---------- add a film ----------
let pend = undefined; // pending cover for the form: undefined = unchanged, '' = plain, string = data/url
let preset = null;
function addSheet(p) {
  preset = p || {}; pend = undefined;
  const d = $('#dlg');
  d.innerHTML = `<div class="dh"><h2>${W.addTitle}</h2><button data-act="close" aria-label="Close">✕</button></div>
  <div class="db"><form id="findf" style="display:grid;grid-template-columns:minmax(0,1fr) auto;gap:10px;align-items:end"><label class="f">${W.addFind}<input id="findq" placeholder="${esc(W.addFindPh)}" value="${esc(preset.q || '')}" autocomplete="off"></label><button class="pri">Search</button></form>
  ${preset.note ? `<p class="lbl c" style="justify-self:start;transform:none;text-transform:none;letter-spacing:0;font:500 14px/1.4 'Inter Tight',sans-serif">${esc(preset.note)}</p>` : ''}<p class="hint">${W.addFindHint}</p><div class="found" id="found"></div>
  <div style="display:flex;flex-wrap:wrap;gap:6px 18px"><button class="plain" data-act="manual">${W.addManual}</button><button class="plain" data-act="addbox">${W.boxAddLink}</button></div></div>`;
  if (!d.open) d.showModal();
  if (preset.q) findRun(preset.q); else setTimeout(() => $('#findq')?.focus(), 50);
}
async function findRun(q) {
  const box = $('#found'); if (!box) return; box.innerHTML = `<p class="hint">Searching…</p>`;
  try {
    const hits = await findFilms(q);
    box.innerHTML = hits.length ? hits.map((h, i) => `<button class="hit" data-hit="${i}"><span class="cv">${h.thumb ? `<img src="${esc(h.thumb)}" alt="" class="smooth">` : `<span class="art" style="background:${GREYS[i % GREYS.length]}"></span>`}</span><span><b>${esc(h.title)}</b><span class="who">${esc(h.desc || '')}</span></span></button>`).join('') : `<p class="hint">${W.lookNone}</p>`;
    box._hits = hits;
  } catch (e) { box.innerHTML = `<p class="hint">${W.lookFail}</p>`; }
}
async function pickHit(i) {
  const h = ($('#found') || {})._hits?.[i]; if (!h) return;
  toast('Filling in the details…');
  let x = {}; try { x = await filmDetails(h); } catch (e) {}
  const p = { ...preset, title: h.title, year: x.year || h.year || '', director: x.director || h.director || '', country: x.country || '', runtime: x.runtime || '', cast: x.cast || '', otitle: x.otitle && x.otitle !== h.title ? x.otitle : '', kind: /documentary/i.test(h.desc) ? 'Documentary' : /animated/i.test(h.desc) ? 'Animation' : /short/i.test(h.desc) ? 'Short' : /series/i.test(h.desc) ? 'Series' : 'Feature' };
  if (h.thumb) { p.coverSrc = h.big || h.thumb; }
  openForm(null, p);
}

// ---------- box sets: one physical set, many films ----------
const BOXY = /\b(box ?set|boxset|trilogy|quadrilogy|collection|complete|anthology|double feature|triple feature|films of|the films|\d+[- ]?(film|movie|disc)s?\b|volumes?\s*\d|vol\.?\s*\d|set)\b/i;
const isBoxTitle = t => BOXY.test(String(t || '').replace(/\b(the )?criterion collection\b/ig, ''));
const setFilms = sid => [...films.values()].filter(f => copiesOf(f).some(c => c.set && c.set.id === sid));
const setCopy = (f, sid) => copiesOf(f).find(c => c.set && c.set.id === sid);
const SHARED = ['format', 'label', 'spine', 'region', 'discs', 'edition', 'extras', 'slip', 'disc', 'case', 'booklet', 'condNote', 'bought', 'boughtAt', 'where', 'upc'];
let bx = null;
function boxSheet(sid, p) {
  const ex = sid ? setFilms(sid) : [], c0 = sid && ex.length ? setCopy(ex[0], sid) : (p && p.copy) || {};
  bx = { sid: sid || '', name: sid && ex.length ? c0.set.name : (p && p.name) || '', items: [], imgs: (p && p.upcImgs) || [] };
  const d = $('#dlg');
  d.innerHTML = `<div class="dh"><h2>${sid ? W.boxEdit : W.boxAdd}</h2><button data-act="close" aria-label="Close">✕</button></div>
  <form id="bxf" class="db" autocomplete="off">
   <label class="f">${W.boxName}<input name="b_name" value="${esc(bx.name)}" placeholder="${esc(W.boxNamePh)}" required></label>
   <fieldset><legend>${W.boxFilms}</legend>
    ${ex.length ? `<div>${ex.map(f => `<div class="li" style="grid-template-columns:34px minmax(0,1fr)">${coverHTML(f, false)}<span><b>${esc(f.title)}</b><span class="who" style="display:block">${esc([f.director, f.year].filter(Boolean).join(' · '))}</span></span></div>`).join('')}</div>` : ''}
    <div id="bxlist"></div>
    <div style="display:grid;grid-template-columns:minmax(0,1fr) auto;gap:10px;align-items:end"><label class="f">${ex.length ? W.boxAddMore : W.boxAddFilm}<input id="bxq" placeholder="${esc(W.addFindPh)}"></label><button type="button" class="pri" data-act="bxfind">Search</button></div>
    <div class="found" id="bxfound"></div>
    <p class="hint">${W.boxHint}</p>
   </fieldset>
   <fieldset><legend>${W.boxCopy}</legend>${copyFields(c0)}</fieldset>
   ${sid ? '' : `<button type="button" class="plain" data-act="bxnot" style="justify-self:start">${W.boxNot}</button>`}
   <div class="foot" style="margin:0 -18px -28px"><button type="button" data-act="close">Cancel</button><button class="pri" type="submit">${W.boxSave}</button></div>
  </form>`;
  d.dataset.edit = ''; if (!d.open) d.showModal(); d.scrollTop = 0;
  bxDraw();
  const q = (p && p.name) || ''; if (q && !sid) bxFind(q.replace(/\b(box ?set|boxset|collection|complete|the films of|films of|\d+[- ]?(film|movie|disc)s?)\b/ig, ' ').replace(/\s+/g, ' ').trim() || q);
}
function bxDraw() {
  const b = $('#bxlist'); if (!b || !bx) return;
  b.innerHTML = bx.items.map((h, i) => `<div class="li" style="grid-template-columns:34px minmax(0,1fr) auto"><span class="cv">${h.thumb ? `<img src="${esc(h.thumb)}" alt="" class="smooth">` : `<span class="art" style="background:${GREYS[i % GREYS.length]}"></span>`}</span><span><b>${esc(h.title)}</b><span class="who" style="display:block">${esc([h.director, h.year].filter(Boolean).join(' · '))}</span></span><span class="acts"><button type="button" data-bxrm="${i}" aria-label="Take out">✕</button></span></div>`).join('');
}
async function bxFind(q) {
  const box = $('#bxfound'); if (!box || !q) return; box.innerHTML = `<p class="hint">Searching…</p>`;
  let hits = [];
  try { hits = await findFilms(q); } catch (e) { box.innerHTML = `<p class="hint">${W.lookFail}</p><button type="button" class="plain" data-bxtyped="${esc(q)}">${W.boxTyped.replace('#', q)}</button>`; return; }
  box._hits = hits;
  box.innerHTML = hits.map((h, i) => `<button type="button" class="hit" data-bxadd="${i}"><span class="cv">${h.thumb ? `<img src="${esc(h.thumb)}" alt="" class="smooth">` : `<span class="art" style="background:${GREYS[i % GREYS.length]}"></span>`}</span><span><b>+ ${esc(h.title)}</b><span class="who">${esc(h.desc || '')}</span></span></button>`).join('') + `<button type="button" class="plain" data-bxtyped="${esc(q)}">${W.boxTyped.replace('#', q)}</button>`;
}
function bxAdd(h) { if (!bx) return; if (!bx.items.some(x => x.title.toLowerCase() === h.title.toLowerCase() && (x.year || '') === (h.year || ''))) bx.items.push(h); bxDraw(); const q = $('#bxq'); if (q) { q.value = ''; } }
async function saveBox() {
  const fm = $('#bxf'), name = fm.b_name.value.trim(); if (!name) { toast(W.boxNeedName); return; }
  const old = bx.sid ? setFilms(bx.sid) : [];
  if (!old.length && !bx.items.length) { toast(W.boxNeedFilm); return; }
  const sid = bx.sid || mkid('s'), base = readCopy(fm); delete base.id;
  // details shared by every film in the set
  old.forEach(f0 => { const f = clone(f0); f.copies = copiesOf(f).map(c => c.set && c.set.id === sid ? { ...c, ...Object.fromEntries(SHARED.map(k => [k, base[k]])), set: { id: sid, name } } : c); f.copies.forEach(c => SHARED.forEach(k => { if (c[k] === undefined || c[k] === '') delete c[k]; })); putFilm(f); });
  const made = [];
  for (const h of bx.items) {
    const copy = { ...base, id: mkid('c'), set: { id: sid, name } };
    const have = [...films.values()].find(x => x.title.toLowerCase() === h.title.toLowerCase() && (!x.year || !h.year || x.year === h.year));
    if (have) { const f = clone(have); f.copies = [...copiesOf(f), copy]; delete f.gone; putFilm(f); continue; }
    const f = { id: mkid('f'), added: Date.now(), title: h.title, year: h.year || '', director: h.director || '', kind: /documentary/i.test(h.desc || '') ? 'Documentary' : /animated/i.test(h.desc || '') ? 'Animation' : /short/i.test(h.desc || '') ? 'Short' : 'Feature', tags: {}, stickers: [], copies: [copy], watches: [], history: [] };
    putFilm(f); made.push([f.id, h]);
  }
  bx = null; $('#dlg').close();
  st.tab = 'shelf'; st.gone = false; st.f = new Set(['set:' + name]); prefs(); if (view() !== 'shelf') location.hash = 'shelf'; lastView = null; render(); scrollTo(0, 0);
  toast(W.boxSaved.replace('#', name));
  // fill in details and posters quietly afterwards
  for (const [id, h] of made) {
    try { const x = await filmDetails(h); const f = films.get(id); if (f) { const n = clone(f); ['director', 'year', 'country', 'runtime', 'cast'].forEach(k => { if (!n[k] && x[k]) n[k] = x[k]; }); if (x.otitle && x.otitle !== n.title && !n.otitle) n.otitle = x.otitle; putFilm(n); } } catch (e) {}
    if (h.thumb) { const c = await urlToCover(h.big || h.thumb); const f = films.get(id); if (f && !f.img && !f.coverUrl) { const n = clone(f); if (c.startsWith('data:')) n.img = c; else n.coverUrl = c; putFilm(n); } }
  }
  if (made.length) render();
}

// ---------- edit form ----------
function openForm(id, p) {
  const f = id ? films.get(id) : { title: '', tags: {}, stickers: [], ...(p || {}) };
  const isNew = !id; if (isNew) pend = undefined;
  const d = $('#dlg');
  const has = (v) => (f.stickers || []).includes(v);
  const how = (p && p.how) || 'own';
  const cp = (p && p.copy) || {};
  d.innerHTML = `<div class="dh"><h2>${isNew ? W.addTitle : 'Edit'}</h2><button data-act="${isNew ? 'close' : 'back'}" aria-label="Close">✕</button></div>
  <form id="ff" class="db" autocomplete="off">
   <div style="display:grid;grid-template-columns:90px minmax(0,1fr);gap:16px;align-items:end"><div id="cprev">${prevCover(f)}</div><div style="display:grid;gap:8px;justify-items:start"><button type="button" data-act="formcover">Choose a cover</button><button type="button" class="plain" data-act="formplain">${W.coverPlain}</button></div></div>
   ${isNew ? `<div class="ld"><span class="ldl">${W.addHow}</span><div class="picks">${[['own', W.addOwn], ['seen', W.addSeen], ['want', W.addWant]].map(([k, n]) => `<label><input type="radio" name="how" value="${k}" ${how === k ? 'checked' : ''}><span>${n}</span></label>`).join('')}</div></div>` : ''}
   <label class="f">Title<input name="title" value="${esc(f.title)}" required></label>
   <div class="two"><label class="f">Director<input name="director" value="${esc(f.director || '')}"></label><label class="f">Year<input name="year" inputmode="numeric" maxlength="4" value="${esc(f.year || '')}"></label></div>
   <div class="ld"><span class="ldl">Kind</span><div class="picks">${KINDS.map(k => `<label><input type="radio" name="kind" value="${k}" ${(f.kind || 'Feature') === k ? 'checked' : ''}><span>${k}</span></label>`).join('')}</div></div>
   <div class="two"><label class="f">Country<input name="country" value="${esc(f.country || '')}"></label><label class="f">Minutes<input name="runtime" inputmode="numeric" value="${esc(f.runtime || '')}"></label></div>
   <label class="f">Original title<input name="otitle" value="${esc(f.otitle || '')}"></label>
   <label class="f">Cast<input name="cast" value="${esc(f.cast || '')}" placeholder="${esc(W.castPh)}"></label>
   ${isNew ? `<fieldset id="cpfs" ${how === 'own' ? '' : 'hidden'}><legend>${W.yourCopy}</legend>${copyFields(cp)}</fieldset>` : ''}
   <fieldset><legend>Tags</legend><p class="hint">${W.tagsHint}</p>${TAG_GROUPS.map(([g, n]) => tagPicker(g, n, (f.tags || {})[g] || [])).join('')}</fieldset>
   <fieldset><legend>Stickers</legend><div class="picks coral">${STICKERS.map(s => `<label><input type="checkbox" name="stk" value="${esc(s)}" ${has(s) ? 'checked' : ''}><span>${esc(s)}</span></label>`).join('')}</div><p class="hint">${W.stickersHint}</p></fieldset>
   ${!isNew ? `<label class="picks" style="display:flex"><label><input type="checkbox" name="want" ${f.want ? 'checked' : ''}><span>${W.tabWant}</span></label></label>` : ''}
   <label class="f">Notes<textarea name="notes" placeholder="${esc(W.notesPh)}">${esc(f.notes || '')}</textarea></label>
   <div class="foot" style="margin:0 -18px -28px"><button type="button" data-act="${isNew ? 'close' : 'back'}">Cancel</button><button class="pri" type="submit">Save</button></div>
  </form>`;
  d.dataset.edit = id || '';
  if (!d.open) d.showModal();
  d.scrollTop = 0; ffInit = ffSnap(); pendInit = pend;
  if (isNew && p && p.coverSrc) urlToCover(p.coverSrc).then(c => { pend = c; const b = $('#cprev'); if (b) b.innerHTML = prevCover(f); });
}
function prevCover(f) {
  const i = pend === undefined ? okImg(f) : pend ? (pend.startsWith('data:') ? pend : esc(pend)) : '';
  return `<span class="cv" style="width:90px;box-shadow:3px 3px 0 var(--ink)">${i ? `<img src="${i}" alt="Cover">` : `<span class="art" style="background:${col(f.title ? f : { title: 'x' })}">${esc(f.title || '')}</span>`}</span>`;
}
function vocab(g) { const used = {}; films.forEach(f => ((f.tags || {})[g] || []).forEach(t => used[t] = (used[t] || 0) + 1)); const base = [...(TAGS[g] || []), ...((st.vocab || {})[g] || [])]; return [...new Set([...Object.keys(used).sort((a, b) => used[b] - used[a]), ...base])]; }
function tagPicker(g, n, cur) {
  const all = [...new Set([...cur, ...vocab(g)])];
  return `<div class="tgp" data-g="${g}"><span class="ldl">${n}</span><input type="hidden" name="tag_${g}" value="${esc(cur.join(', '))}"><div class="chips">${all.map(t => `<button type="button" data-tg="${g}" data-v="${esc(t)}" aria-pressed="${cur.includes(t)}">${esc(t)}</button>`).join('')}</div>
  <div class="tnew"><input data-tnew="${g}" placeholder="${esc(W.tagNewPh)}" aria-label="${esc(n)}: ${esc(W.tagNewPh)}"><button type="button" data-tadd="${g}">${W.tagAdd}</button></div></div>`;
}
function chipFor(g, v) { return `<button type="button" data-tg="${g}" data-v="${esc(v)}" aria-pressed="true">${esc(v)}</button>`; }
function tagToggle(g, v, on) {
  const i = $(`#ff [name="tag_${g}"]`); if (!i) return; const cur = tagsOf(i.value);
  const next = on ? [...new Set([...cur, v])] : cur.filter(x => x !== v); i.value = next.join(', ');
  const b = $$(`#ff [data-tg="${g}"]`).find(x => x.dataset.v === v);
  if (!b && on) $(`#ff .tgp[data-g="${g}"] .chips`).insertAdjacentHTML('afterbegin', chipFor(g, v));
  else if (b) b.setAttribute('aria-pressed', on);
  draftSave();
}
function tagAddTyped(g) {
  const inp = $(`#ff [data-tnew="${g}"]`); if (!inp) return; const t = tagsOf(inp.value); if (!t.length) return;
  st.vocab = st.vocab || {}; st.vocab[g] = [...new Set([...(st.vocab[g] || []), ...t])]; prefs();
  t.forEach(v => tagToggle(g, v, true)); inp.value = '';
}
function tagRedraw() {
  $$('#ff .tgp').forEach(box => {
    const g = box.dataset.g, cur = tagsOf(box.querySelector('input[type=hidden]').value);
    cur.forEach(v => { if (!$$('[data-tg]', box).some(b => b.dataset.v === v)) box.querySelector('.chips').insertAdjacentHTML('afterbegin', chipFor(g, v)); });
    $$('[data-tg]', box).forEach(b => b.setAttribute('aria-pressed', cur.includes(b.dataset.v)));
  });
}

// ---------- never lose a film form: ask before closing, keep a draft while typing ----------
const DK = LK + '.draft'; let ffInit = null, pendInit = undefined, dT = null;
const ffSnap = () => { const f = $('#ff'); return f ? JSON.stringify([...new FormData(f).entries()].filter(([, v]) => typeof v === 'string')) : null; };
const ffDirty = () => { const n = ffSnap(); return n != null && ffInit != null && (n !== ffInit || pend !== pendInit); };
function draftSave() {
  clearTimeout(dT);
  dT = setTimeout(() => {
    if (!$('#ff')) return;
    try {
      if (!ffDirty()) localStorage.setItem(DK, 'null');
      else localStorage.setItem(DK, JSON.stringify({ id: $('#dlg').dataset.edit || '', data: JSON.parse(ffSnap()), pend: typeof pend === 'string' && pend.length < 60000 ? pend : undefined, at: Date.now() }));
    } catch (e) {}
  }, 400);
}
const draftClear = () => { clearTimeout(dT); ffInit = null; try { localStorage.setItem(DK, 'null'); } catch (e) {} };
let afterDiscard = null;
function guard(fn) { if ($('#ff') && $('#dlg').open && ffDirty()) { afterDiscard = fn; askDiscard(); return; } draftClear(); fn(); }
function askDiscard() {
  let bar = $('#discardBar'); if (bar) { bar.scrollIntoView({ block: 'nearest' }); return; }
  bar = document.createElement('div'); bar.id = 'discardBar';
  bar.innerHTML = `<span>${W.discardAsk}</span><button type="button" class="pri" data-act="keepediting">${W.discardKeep}</button><button type="button" data-act="discard">${W.discardYes}</button>`;
  $('#dlg .dh').after(bar); bar.scrollIntoView({ block: 'nearest' });
}
function ffFill(data) {
  const f = $('#ff'); if (!f) return; $$('input[type=checkbox]', f).forEach(x => x.checked = false);
  data.forEach(([k, v]) => { $$(`[name="${CSS.escape(k)}"]`, f).forEach(el => { if (el.type === 'radio' || el.type === 'checkbox') { if (el.value === v) el.checked = true; } else el.value = v; }); });
  const how = f.querySelector('input[name=how]:checked'); if (how && $('#cpfs')) $('#cpfs').hidden = how.value !== 'own';
  tagRedraw();
}
function draftOffer() {
  let d; try { d = JSON.parse(localStorage.getItem(DK) || 'null'); } catch (e) {}
  if (!d || !d.data || Date.now() - d.at > 14 * 864e5) return;
  const title = (d.data.find(([k]) => k === 'title') || [])[1] || W.draftUntitled;
  toastUndo(W.draftFound.replace('#', title), () => {
    const id = d.id && films.has(d.id) ? d.id : null; if (id) viewFilm(id); openForm(id);
    if (d.pend) { pend = d.pend; $('#cprev').innerHTML = prevCover({ title }); }
    ffFill(d.data); ffInit = '[]'; draftSave();
  });
  const u = $('#toast button'); if (u) u.textContent = W.draftRestore;
}
function tagSugs(g) { const c = {}; films.forEach(f => ((f.tags || {})[g] || []).forEach(t => c[t] = (c[t] || 0) + 1)); return Object.keys(c).sort((a, b) => c[b] - c[a]).slice(0, 12); }
function copyFields(c) {
  const fmt = c.format || 'Blu-ray';
  return `<div class="ld"><span class="ldl">Format</span><div class="picks">${FORMATS.map(x => `<label><input type="radio" name="c_format" value="${x}" ${fmt === x ? 'checked' : ''}><span>${x}</span></label>`).join('')}</div></div>
  <div class="two"><label class="f">Label<input name="c_label" value="${esc(c.label || '')}" list="labels"></label><label class="f">Spine number<input name="c_spine" inputmode="numeric" value="${esc(c.spine || '')}"></label></div>
  <datalist id="labels">${[...new Set([...LABELS, ...[...films.values()].flatMap(f => copiesOf(f).map(x => x.label)).filter(Boolean)])].map(l => `<option value="${esc(l)}">`).join('')}</datalist>
  <div class="two"><label class="f">Region<input name="c_region" value="${esc(c.region || '')}" list="regions"></label><label class="f">Discs<input name="c_discs" inputmode="numeric" value="${esc(c.discs || '')}"></label></div>
  <datalist id="regions">${[...new Set(Object.values(REGIONS).flat())].map(r => `<option value="${esc(r)}">`).join('')}</datalist>
  <label class="f">Edition<input name="c_edition" value="${esc(c.edition || '')}" placeholder="${esc(W.editionPh)}"></label>
  <label class="f">Extras<input name="c_extras" value="${esc(c.extras || '')}" placeholder="${esc(W.extrasPh)}"></label>
  <div class="picks"><label><input type="checkbox" name="c_slip" ${c.slip ? 'checked' : ''}><span>Slipcover</span></label></div>
  ${PARTS.map(([k, n]) => `<div class="ld"><span class="ldl">${n}</span><div class="picks">${CONDITION.map(x => `<label><input type="radio" name="c_${k}" value="${x}" ${c[k] === x ? 'checked' : ''}><span>${x}</span></label>`).join('')}</div></div>`).join('')}
  <label class="f">Condition notes<input name="c_condNote" value="${esc(c.condNote || '')}" placeholder="${esc(W.condNotePh)}"></label>
  ${ldF('c_bought', 'Bought', c.bought)}
  <label class="f">Bought at<input name="c_boughtAt" value="${esc(c.boughtAt || '')}" placeholder="${esc(W.boughtAtPh)}"></label>
  <label class="f">Where it lives<input name="c_where" value="${esc(c.where || '')}" placeholder="${esc(W.wherePh)}"></label>
  <label class="f">Barcode<input name="c_upc" inputmode="numeric" value="${esc(c.upc || '')}"></label>`;
}
function readCopy(fm, old) {
  const v = n => (fm['c_' + n]?.value || '').trim();
  const r = n => (fm.querySelector(`input[name="c_${n}"]:checked`) || {}).value || '';
  const c = { ...(old || {}), id: (old && old.id) || mkid('c'), format: r('format'), label: v('label'), spine: v('spine'), region: v('region'), discs: v('discs'), edition: v('edition'), extras: v('extras'), slip: !!fm.c_slip?.checked, condNote: v('condNote'), bought: ldV(fm, 'c_bought'), boughtAt: v('boughtAt'), where: v('where'), upc: v('upc') };
  PARTS.forEach(([k]) => c[k] = r(k));
  Object.keys(c).forEach(k => { if (c[k] === '' && k !== 'id') delete c[k]; });
  return c;
}
function saveForm() {
  const fm = $('#ff'), id = $('#dlg').dataset.edit, old = id ? films.get(id) : null;
  const v = n => (fm[n]?.value || '').trim();
  const title = v('title'); if (!title) { toast(W.needTitle); return; }
  const f = old ? clone(old) : { id: mkid('f'), added: Date.now(), copies: [], watches: [], history: [], tags: {} };
  Object.assign(f, { title, director: v('director'), year: v('year'), country: v('country'), runtime: v('runtime'), otitle: v('otitle'), cast: v('cast'), notes: v('notes'), kind: (fm.querySelector('input[name=kind]:checked') || {}).value || 'Feature' });
  f.tags = {}; TAG_GROUPS.forEach(([g]) => { const t = tagsOf(v('tag_' + g)); if (t.length) f.tags[g] = t; });
  f.stickers = $$('input[name=stk]:checked', fm).map(x => x.value);
  if (old) f.want = !!fm.want?.checked;
  if (pend !== undefined) { if (pend && pend.startsWith('data:')) { f.img = pend; delete f.coverUrl; } else if (pend) { f.coverUrl = pend; delete f.img; } else { delete f.img; delete f.coverUrl; } }
  let how = null;
  if (!old) {
    how = (fm.querySelector('input[name=how]:checked') || {}).value || 'own';
    const dupe = [...films.values()].find(x => x.title.toLowerCase() === title.toLowerCase() && (!x.year || !f.year || x.year === f.year));
    if (dupe) draftClear();
    if (dupe && how === 'own') { const c = readCopy(fm); dupe.copies = [...copiesOf(dupe), c]; delete dupe.gone; putFilm(dupe); toast(W.dupe + ': copy added'); viewFilm(dupe.id); render(); return; }
    if (dupe) { toast(W.dupe); viewFilm(dupe.id); return; }
    if (how === 'own') f.copies = [readCopy(fm)];
    if (how === 'want') f.want = true;
  }
  draftClear(); putFilm(f); pend = undefined; render(); viewFilm(f.id); toast(W.saved);
  if (how === 'seen') setTimeout(() => watchSheet(f.id), 250);
}

// ---------- copy sheet ----------
function copySheet(fid, cid) {
  const f = films.get(fid); if (!f) return; const c = copiesOf(f).find(x => x.id === cid) || (preset && preset.copy && !cid ? preset.copy : {});
  const s = $('#sheet');
  s.innerHTML = `<div class="dh"><h2>${cid ? W.yourCopy : W.anotherCopy.replace('+ ', '')}</h2><button data-act="close" aria-label="Close">✕</button></div>
  <form id="cf" class="db" autocomplete="off">${copyFields(c)}
  <div style="display:flex;gap:10px;justify-content:space-between;align-items:center">${cid ? `<button type="button" class="plain" data-act="copyleave">This copy left the shelf</button>` : '<span></span>'}<button class="pri">Save</button></div></form>`;
  s.dataset.f = fid; s.dataset.c = cid || '';
  if (!s.open) s.showModal();
}
function saveCopy() {
  const s = $('#sheet'), f = clone(films.get(s.dataset.f)), cid = s.dataset.c;
  const old = copiesOf(f).find(x => x.id === cid), c = readCopy($('#cf'), old);
  f.copies = old ? copiesOf(f).map(x => x.id === cid ? c : x) : [...copiesOf(f), c];
  if (!old && f.gone) delete f.gone;
  putFilm(f);
  if (c.set) setFilms(c.set.id).filter(x => x.id !== f.id).forEach(x0 => { const x = clone(x0); x.copies = copiesOf(x).map(k => { if (!k.set || k.set.id !== c.set.id) return k; const n = { ...k }; SHARED.forEach(p => { if (c[p] === undefined) delete n[p]; else n[p] = c[p]; }); return n; }); putFilm(x); });
  s.close(); render(); viewFilm(f.id); toast(W.saved);
}

// ---------- watch sheet ----------
function watchSheet(fid, wid) {
  const f = films.get(fid); if (!f) return; const w = (f.watches || []).find(x => x.id === wid) || { date: today(), where: copiesOf(f).length ? 'Home' : '', copy: (mainCopy(f) || {}).id || '' };
  const s = $('#sheet'), cps = copiesOf(f);
  s.innerHTML = `<div class="dh"><h2>${W.watchTitle}</h2><button data-act="close" aria-label="Close">✕</button></div>
  <form id="wf" class="db" autocomplete="off"><div class="sheet-head">${coverHTML(f, false)}<b>${esc(f.title)}</b></div>
  ${ldF('w_date', 'When', w.date)}
  <div class="ld"><span class="ldl">${W.watchWhere}</span><div class="picks">${W.watchPlaces.map(p => `<label><input type="radio" name="w_place" value="${esc(p)}" ${w.where === p ? 'checked' : ''}><span>${esc(p)}</span></label>`).join('')}</div><input name="w_where" value="${esc(W.watchPlaces.includes(w.where) ? '' : w.where || '')}" placeholder="${esc(W.watchWherePh)}"></div>
  ${cps.length ? `<label class="f">${W.watchCopy}<select name="w_copy"><option value="">Not one of mine</option>${cps.map(c => `<option value="${esc(c.id)}" ${w.copy === c.id ? 'selected' : ''}>${esc([c.format, c.label, c.spine ? '№ ' + c.spine : ''].filter(Boolean).join(' · '))}</option>`).join('')}</select></label>` : ''}
  <label class="f">${W.watchWith}<input name="w_with" value="${esc(w.with || '')}" placeholder="${esc(W.watchWithPh)}"></label>
  <label class="f">${W.watchNote}<textarea name="w_note" placeholder="${esc(W.watchNotePh)}">${esc(w.note || '')}</textarea></label>
  <div style="display:flex;gap:10px;justify-content:space-between;align-items:center">${wid ? `<button type="button" class="plain" data-act="watchdel">${W.watchDelete}</button>` : '<span></span>'}<button class="pri">Save</button></div></form>`;
  s.dataset.f = fid; s.dataset.w = wid || '';
  if (!s.open) s.showModal();
}
function saveWatch() {
  const s = $('#sheet'), fm = $('#wf'), f = clone(films.get(s.dataset.f)), wid = s.dataset.w;
  const place = (fm.querySelector('input[name=w_place]:checked') || {}).value || '', typed = fm.w_where.value.trim();
  const w = { id: wid || mkid('w'), date: ldV(fm, 'w_date'), where: typed ? (place && place !== 'Home' ? place + ' · ' + typed : typed) : place, with: fm.w_with.value.trim(), copy: fm.w_copy ? fm.w_copy.value : '', note: fm.w_note.value.trim() };
  Object.keys(w).forEach(k => { if (w[k] === '') delete w[k]; });
  const first = !isWatched(f);
  f.watches = wid ? (f.watches || []).map(x => x.id === wid ? w : x) : [...(f.watches || []), w];
  if (first) f.want = false;
  putFilm(f); s.close(); render(); if ($('#dlg').open && openId === f.id) viewFilm(f.id);
  if (!wid) { sticker(W.watchSaved + (w.date ? ' · ' + fd(w.date) : '')); rankSoon(f); }
}

// ---------- lending ----------
function lendSheet(fid) {
  const f = films.get(fid); const s = $('#sheet');
  s.innerHTML = `<div class="dh"><h2>${W.lendTitle}</h2><button data-act="close" aria-label="Close">✕</button></div><form id="lf" class="db"><label class="f">${W.lendTo}<input name="to" placeholder="${esc(W.lendToPh)}" required></label>${ldF('since', 'Since', today())}<button class="pri" style="justify-self:end">Save</button></form>`;
  s.dataset.f = fid; if (!s.open) s.showModal(); setTimeout(() => $('#lf').to.focus(), 50);
}
function returned(fid) {
  const f = clone(films.get(fid)); if (!f.loan) return;
  (f.history = f.history || []).unshift({ text: `Lent to ${f.loan.to}${f.loan.since ? ' from ' + fd(f.loan.since) : ''}, back ${fd(today())}` });
  delete f.loan; putFilm(f); render(); if ($('#dlg').open) viewFilm(fid); toast(W.returnedToast + f.title);
}

// ---------- leaving the shelf ----------
function leaveSheet(ids, cid) {
  const one = ids.length === 1 && films.get(ids[0]);
  const cps = one ? copiesOf(one) : [];
  const lc = one ? (cid ? cps.find(c => c.id === cid) : cps.length === 1 ? cps[0] : null) : null, setLeave = lc && lc.set && setFilms(lc.set.id).length > 1 ? lc.set : null;
  const s = $('#sheet');
  s.innerHTML = `<div class="dh"><h2>How did ${one ? esc(one.title) : ids.length + ' films'} leave your shelf?</h2><button data-act="close" aria-label="Close">✕</button></div>
  <div class="db"><p class="hint">${W.leaveHint}</p>
  ${one && cps.length > 1 ? `<label class="f">${W.leaveWhich}<select id="leaveCopy">${cps.map(c => `<option value="${esc(c.id)}" ${c.id === cid ? 'selected' : ''}>${esc([c.format, c.label, c.spine ? '№ ' + c.spine : ''].filter(Boolean).join(' · '))}</option>`).join('')}<option value="*">All of them</option></select></label>` : ''}
  ${setLeave ? `<div class="picks"><label><input type="checkbox" id="leaveSet" value="${esc(setLeave.id)}" checked><span>${esc(W.boxLeave.replace('#', setFilms(setLeave.id).length))}</span></label></div>` : ''}
  <div class="opts">${Object.entries(LEFT).map(([k, n]) => `<button data-leave="${k}">${n}</button>`).join('')}</div>
  <label class="f">${W.leaveNote}<input id="leaveNote" placeholder="${esc(W.leaveNotePh)}"></label>
  <button class="plain" data-act="delforever" style="color:var(--mute)">${ids.length === 1 ? W.leaveDelete : 'Delete them completely (added by mistake)'}</button></div>`;
  s.dataset.ids = ids.join(','); if (!s.open) s.showModal();
}
function markGone(ids, how, note, cid, sid) {
  if (sid) { ids = setFilms(sid).map(f => f.id); }
  const before = ids.map(id => films.get(id)).filter(Boolean).map(clone);
  let partial = false;
  ids.forEach(id => {
    const f = clone(films.get(id)); if (!f) return;
    const cps = copiesOf(f), which = sid ? setCopy(f, sid) : cid && cid !== '*' ? cps.find(c => c.id === cid) : null;
    const label = which ? (which.set ? which.set.name + ' box set' : [which.format, which.label].filter(Boolean).join(' ') + ' copy') : '';
    (f.history = f.history || []).unshift({ text: `${fd(today())}: ${label} ${LEFT[how].toLowerCase()}${note ? ' · ' + note : ''}`.replace(': ', ': ').replace(/:\s+/, ': ') });
    if (which && cps.length > 1) { f.copies = cps.filter(c => c.id !== which.id); partial = true; }
    else { f.gone = { how, note, at: today() }; delete f.loan; }
    putFilm(f);
  });
  if (st.sel) { st.sel = null; }
  $('#sheet').close(); render(); if ($('#dlg').open && openId && films.get(openId)) viewFilm(openId);
  toastUndo(sid ? `${(setCopy(before[0], sid) || { set: { name: 'Box set' } }).set.name}: ${LEFT[how]}` : partial ? W.leaveCopyGone : ids.length === 1 ? `${before[0].title}: ${LEFT[how]}` : `${ids.length} films: ${LEFT[how]}`, () => { before.forEach(putFilm); render(); if ($('#dlg').open && openId) viewFilm(openId); });
  if (how === 'replaced' && ids.length === 1) setTimeout(() => { if ($('#dlg').open) copySheet(ids[0]); }, 400);
}
function deleteForever(ids) {
  const gone = ids.map(id => films.get(id)).filter(Boolean).map(clone), ls = [];
  lists.forEach(l => { if ((l.films || []).some(x => ids.includes(x))) { ls.push(clone(l)); const n = clone(l); n.films = n.films.filter(x => !ids.includes(x)); putList(n); } });
  ids.forEach(drop); st.sel = null; if ($('#sheet').open) $('#sheet').close(); if ($('#dlg').open) $('#dlg').close(); render();
  toastUndo(gone.length === 1 ? `Deleted ${gone[0].title}` : `Deleted ${gone.length} films`, () => { gone.forEach(putFilm); ls.forEach(putList); render(); });
}

// one tap on a film in the shelf opens its short menu
function quickSheet(id) {
  const f = films.get(id); if (!f) return; const s = $('#sheet');
  const items = [['open', 'Open', 'qopen'], ['heart', f.heart ? W.heartOff : W.heartOn], ['watch', W.watchedBtn], ['edit', 'Edit details'], ['chcover', 'Change cover'], ['tolist', W.listAdd], ['select', W.selectSeveral],
    ...(f.gone ? [['back', W.backOnShelf], ['delete', W.deleteCompletely, 'plain']] : onShelf(f) ? [['leave', W.removeFromShelf, 'qrm']] : [['delete', W.deleteCompletely, 'plain']])];
  s.innerHTML = `<div class="dh"><h2>${esc(f.title)}${f.director ? `<span class="who" style="display:block;font-size:15px;font-weight:400;letter-spacing:0">${esc(f.director)}</span>` : ''}</h2><button data-act="close" aria-label="Close">✕</button></div>
  <div class="db qsheet">${items.map(([k, n, c]) => `<button data-hold="${k}" class="${c || ''}">${esc(n)}</button>`).join('')}</div>`;
  s.dataset.f = id; if (!s.open) s.showModal();
}
function toggleHeart(id) { const f = clone(films.get(id)); f.heart = !f.heart; putFilm(f); render(); if ($('#dlg').open && openId === id) viewFilm(id); if (f.heart) sticker('♥'); }

// ---------- lists ----------
function listsView() {
  const ls = [...lists.values()].sort((a, b) => (b.added || 0) - (a.added || 0));
  return `<div class="rkhead"><h1>${W.listsTitle}</h1></div><div class="pad" style="padding-top:4px">
  ${ls.length ? ls.map(l => `<button class="lcard" data-golist="${esc(l.id)}"><span><b>${esc(l.name)}</b><br><span class="mono mute">${plural((l.films || []).length, 'film', 'films')}</span>${l.note ? `<br><span class="who">${esc(l.note)}</span>` : ''}</span><span class="stack">${(l.films || []).slice(0, 4).map(id => films.get(id)).filter(Boolean).map(f => coverHTML(f, false)).join('')}</span></button>`).join('') : `<p class="hint" style="margin:10px 0">${W.listsNone} ${W.listsEmptyText}</p>`}
  <div style="margin-top:18px"><button class="pri" data-act="newlist">${W.listNew}</button></div></div>`;
}
function listDetail(id) {
  const l = lists.get(id); if (!l) return listsView();
  const fs = (l.films || []).map(x => films.get(x)).filter(Boolean);
  return `<div class="rkhead"><button class="plain" data-act="golists">← ${W.listsTitle}</button><h1>${esc(l.name)}</h1>${l.note ? `<p class="who">${esc(l.note)}</p>` : ''}</div>
  <div class="pad" style="padding-top:4px">${fs.length ? fs.map((f, i) => `<div class="li"><span class="n">${i + 1}</span>${coverHTML(f, false)}<button class="t" data-open="${esc(f.id)}"><b>${esc(f.title)}</b><span class="who">${esc([f.director, f.year].filter(Boolean).join(' · '))}</span></button><span class="acts"><button data-lmv="${i}" data-d="-1" aria-label="Move up" ${i ? '' : 'disabled'}>▲</button><button data-lmv="${i}" data-d="1" aria-label="Move down" ${i < fs.length - 1 ? '' : 'disabled'}>▼</button><button data-lrm="${esc(f.id)}" aria-label="Take out of list">✕</button></span></div>`).join('') : `<p class="hint">${W.listEmpty}</p>`}
  <div style="display:flex;gap:10px;margin-top:18px;flex-wrap:wrap"><button data-act="listedit" data-l="${esc(l.id)}">Rename</button><button class="plain" data-act="listdel" data-l="${esc(l.id)}">Delete list</button></div></div>`;
}
function listForm(id) {
  const l = id ? lists.get(id) : { name: '', note: '' }; const s = $('#sheet');
  s.innerHTML = `<div class="dh"><h2>${id ? 'Rename list' : 'New list'}</h2><button data-act="close" aria-label="Close">✕</button></div><form id="lsf" class="db"><label class="f">Name<input name="name" value="${esc(l.name)}" placeholder="${esc(W.listNamePh)}" required></label><label class="f">${W.listNotePh}<input name="note" value="${esc(l.note || '')}"></label><button class="pri" style="justify-self:end">Save</button></form>`;
  s.dataset.l = id || ''; s.dataset.add = (st.addToList || []).join(','); if (!s.open) s.showModal(); setTimeout(() => $('#lsf').name.focus(), 50);
}
function toListSheet(ids) {
  st.addToList = ids; const s = $('#sheet'), ls = [...lists.values()];
  s.innerHTML = `<div class="dh"><h2>${W.listAdd}</h2><button data-act="close" aria-label="Close">✕</button></div><div class="db" style="gap:0;padding-top:4px"><div class="menu-list">${ls.map(l => `<button data-addl="${esc(l.id)}">${esc(l.name)} <span class="mono mute" style="margin-left:auto">${(l.films || []).length}</span></button>`).join('')}<button data-act="newlist">${W.listNew}</button></div></div>`;
  if (!s.open) s.showModal();
}
function addToList(lid, ids) {
  const l = clone(lists.get(lid)); l.films = [...new Set([...(l.films || []), ...ids])]; putList(l);
  st.addToList = null; st.sel = null; $('#sheet').close(); render(); if ($('#dlg').open && openId) viewFilm(openId); toast(W.listAdded + l.name);
}

// ---------- calendar: what you watched, a month at a time ----------
const moodChip = k => st.moods[k] ? `<button class="mood" data-mood="${esc(k)}" aria-label="Change your label">${esc(st.moods[k])}</button>` : `<button class="moodadd" data-mood="${esc(k)}">+ Your label</button>`;
function calendarView() {
  const now = new Date(), key = st.cal || (now.getFullYear() + '-' + pad(now.getMonth() + 1)), [y, m] = key.split('-').map(Number);
  const rows = []; films.forEach(f => (f.watches || []).forEach(w => { if (String(w.date || '').startsWith(key)) rows.push({ f, w }); }));
  const days = rows.filter(r => r.w.date.length === 10).sort((a, b) => a.w.date.localeCompare(b.w.date)), loose = rows.filter(r => r.w.date.length === 7);
  const seen = [...new Set(rows.map(r => r.f.id))].map(id => films.get(id));
  const row = (r, isLoose) => `<button class="cday" data-open="${esc(r.f.id)}"><span class="dt ${isLoose ? 'loose' : ''}">${isLoose ? SMN[m - 1] : +r.w.date.slice(8)}<br>${isLoose ? '' : SMN[m - 1]}</span>${coverHTML(r.f, false)}<span><b>${esc(r.f.title)}</b><span class="who" style="display:block">${esc([r.w.where, r.w.with ? 'with ' + r.w.with : ''].filter(Boolean).join(' · '))}</span></span></button>`;
  return `<div class="calnav"><button data-cal="-1" aria-label="Previous month">‹</button><h2 style="text-align:center">${MONTHS[m - 1]} ${y !== now.getFullYear() ? y : ''}</h2><button data-cal="1" aria-label="Next month">›</button></div>
  <div style="display:flex;justify-content:center;padding:4px 18px 0">${moodChip('cal:' + key)}</div>
  ${seen.length ? `<div class="lilstack">${seen.slice(-3).map(f => coverHTML(f)).join('')}</div>` : ''}
  <div class="pad">${days.map(r => row(r)).join('')}${loose.length ? `<h3 class="mono mute" style="margin:18px 0 4px">${W.calSometime}</h3>${loose.map(r => row(r, true)).join('')}` : ''}${!rows.length ? `<p class="hint" style="text-align:center;margin:30px 0">${W.calNone}</p>` : ''}</div>
  ${rows.length ? `<p class="mono mute" style="text-align:center;padding:6px 18px 20px">${seen.length} ${seen.length === 1 ? W.calCount1 : W.calCountN}</p>` : ''}`;
}
function moodSheet(k) {
  const s = $('#sheet');
  s.innerHTML = `<div class="dh"><h2>Your label</h2><button data-act="close" aria-label="Close">✕</button></div><form id="mf" class="db"><label class="f">Label<input name="t" maxlength="40" value="${esc(st.moods[k] || '')}"></label><div style="display:flex;justify-content:space-between">${st.moods[k] ? `<button type="button" class="plain" data-act="mooddel">Remove</button>` : '<span></span>'}<button class="pri">Save</button></div></form>`;
  s.dataset.k = k; if (!s.open) s.showModal(); setTimeout(() => $('#mf').t.focus(), 50);
}

// ---------- ranking: what stays with you ----------
const ranked = () => [...films.values()].filter(f => f.rk != null).sort((a, b) => b.rk - a.rk);
const rankNo = f => f.rk == null ? 0 : ranked().findIndex(x => x.id === f.id) + 1;
const bandOf = (i, n) => { const t = Math.round(n / 3); return i < t ? 0 : i >= n - t ? 2 : 1; };
let rk = null;
function rankingView() {
  const r = ranked(), rest = [...films.values()].filter(f => isWatched(f) && f.rk == null), big = r.length >= 6;
  return `<div class="rkhead"><div style="display:flex;width:100%;align-items:center;gap:10px"><h1 style="flex:1">${W.rankTitle}</h1><span class="mono mute">${r.length ? plural(r.length, 'film', 'films') : ''}</span></div>${moodChip('rank')}<p class="who">${W.rankIntro}</p>
  ${rest.length ? `<p>${plural(rest.length, 'watched film isn’t', 'watched films aren’t')} placed yet. <button class="plain" data-act="rankrest">${W.rankRest}</button></p>` : ''}</div>
  ${r.length ? r.map((f, i) => `${big && (i === 0 || bandOf(i, r.length) !== bandOf(i - 1, r.length)) ? `<div class="band"><span class="mono">${W.rankBands[bandOf(i, r.length)]}</span></div>` : ''}<button class="rk ${f.gone ? 'gone' : ''}" data-open="${esc(f.id)}"><b class="n">${i + 1}</b>${coverHTML(f, false)}<span><h3>${esc(f.title)}</h3><span class="who">${esc(f.director || '')}</span></span>${f.heart ? '<span style="color:var(--coral)">♥</span>' : ''}</button>`).join('') : `<p class="hint pad">${W.rankEmpty}</p>`}<div style="height:20px"></div>`;
}
function rankStart(id, queue) {
  const f = films.get(id); if (!f) return; const list = ranked().filter(x => x.id !== id);
  if (!list.length) { const n = clone(f); n.rk = 1000; putFilm(n); render(); sticker(W.rankFirst); rankNext(queue || []); return; }
  rk = { id, lo: 0, hi: list.length, list, queue: queue || [] };
  st.rkmode === 'scroll' ? rankScroll(f.rk != null ? Math.max(0, ranked().findIndex(x => x.id === id)) : Math.floor(list.length / 2)) : rankAsk();
}
function rankAsk() {
  const { id, lo, hi, list } = rk; if (lo >= hi) return rankPlace();
  const mid = Math.floor((lo + hi) / 2), a = films.get(id), o = list[mid]; rk.mid = mid;
  const left = Math.max(1, Math.ceil(Math.log2(hi - lo + 1)));
  const c = (f, k) => `<button class="rkc" data-rkpick="${k}">${coverHTML(f)}<b>${esc(f.title)}</b><span class="who">${esc(f.director || '')}</span></button>`;
  const d = $('#rdlg');
  d.innerHTML = `<div class="dh"><h2>${W.rankAskTitle}</h2><button data-act="rkskip">${W.rankNotNow}</button></div><div class="db"><div class="rkpair">${c(a, 'new')}<span class="mono mute">or</span>${c(o, 'old')}</div><p class="hint">${W.rankAskHint}</p><div class="rkfoot"><button class="plain" data-rkpick="same">${W.rankSame}</button><span class="mono mute">About ${left} more</span></div><button class="plain" data-act="rsgo">${W.rankToScroll}</button></div>`;
  if (!d.open) d.showModal();
}
function rankPick(k) { if (!rk) return; const m = rk.mid; if (k === 'new') rk.hi = m; else if (k === 'old') rk.lo = m + 1; else rk.lo = rk.hi = m + 1; rankAsk(); }
function rankPlace() {
  const { id, list, queue } = rk, lo = rk.at != null ? rk.at : rk.lo; rk = null;
  const f = clone(films.get(id)); if (!f) return; const up = list[lo - 1], dn = list[lo];
  let v = up && dn ? (up.rk + dn.rk) / 2 : up ? up.rk - 1000 : dn ? dn.rk + 1000 : 1000;
  if (up && dn && Math.abs(up.rk - dn.rk) < 1e-6) { const all = [...list.slice(0, lo), f, ...list.slice(lo)]; all.forEach((x, i) => { x.rk = (all.length - i) * 1000; putFilm(x); }); v = f.rk; }
  f.rk = v; putFilm(f); $('#rdlg').close(); render(); if ($('#dlg').open && openId === id) viewFilm(id);
  sticker(`No. ${lo + 1} of ${list.length + 1}`); rankNext(queue);
}
function rankNext(q) { if (q && q.length) { const n = q.shift(); setTimeout(() => { const f = films.get(n); if (f && f.rk == null) rankStart(n, q); else rankNext(q); }, 900); } }
function rankSoon(f) { if (f && f.rk == null) setTimeout(() => { const x = films.get(f.id); if (x && x.rk == null && !$('#rdlg').open && !$('#sheet').open) rankStart(x.id); }, 1400); }
let actx = null;
function tickOn() { try { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); if (actx.state === 'suspended') actx.resume(); } catch (e) {} }
function tick() {
  try { navigator.vibrate && navigator.vibrate(5); } catch (e) {}
  if (st.quiet || !actx || actx.state !== 'running') return;
  try { const t = actx.currentTime, o = actx.createOscillator(), g = actx.createGain(); o.type = 'square'; o.frequency.setValueAtTime(2200, t); o.frequency.exponentialRampToValueAtTime(900, t + .018); g.gain.setValueAtTime(.05, t); g.gain.exponentialRampToValueAtTime(.0001, t + .03); o.connect(g); g.connect(actx.destination); o.start(t); o.stop(t + .035); } catch (e) {}
}
function rankScroll(start) {
  if (!rk) return; const { id, list } = rk, f = films.get(id), n = list.length, big = n >= 6;
  const row = (x, i) => (big && (i === 0 || bandOf(i, n) !== bandOf(i - 1, n)) ? `<div class="rsband mono mute" style="padding-left:20px">${W.rankBands[bandOf(i, n)]}</div>` : '') + `<div class="rsrow"><b class="n">${i + 1}</b>${coverHTML(x, false)}<span><b>${esc(x.title)}</b><span class="who" style="display:block">${esc(x.director || '')}</span></span></div>`;
  const d = $('#rdlg');
  d.innerHTML = `<div class="dh"><h2>${W.rankScrollTitle}</h2><button data-act="rkskip">${W.rankNotNow}</button></div>
  <div class="db"><div class="rsnew">${coverHTML(f, false)}<span><b>${esc(f.title)}</b><span class="who" style="display:block">${esc(f.director || '')}</span></span><span class="rspos mono" aria-live="polite"></span></div>
  <div class="rsbox"><div class="rsmark" aria-hidden="true"><svg width="16" height="18" viewBox="0 0 16 18"><path d="M1 1 L15 9 L1 17 Z" fill="#f4877c" stroke="#14171a" stroke-width="1.5" stroke-linejoin="round"/></svg></div>
  <div class="rsscroll" tabindex="0" aria-label="Scroll to choose a spot"><div class="rspad"></div>${list.map((x, i) => `<div class="rsgap" data-i="${i}"></div>${row(x, i)}`).join('')}<div class="rsgap" data-i="${n}"></div><div class="rspad"></div></div>
  <div class="rsrail" aria-hidden="true"><i></i></div></div>
  <div class="rsfoot"><button data-rs="-1" aria-label="Up one">▲</button><button data-rs="1" aria-label="Down one">▼</button><button class="dark" data-act="rsput">${W.rankPut}</button></div>
  <div class="rkfoot"><button class="plain" data-act="rsask">${W.rankToAsk}</button><button class="plain" data-act="rsquiet">${st.quiet ? 'Clicks: off' : 'Clicks: on'}</button></div></div>`;
  if (!d.open) d.showModal();
  const sc = d.querySelector('.rsscroll'), gaps = $$('.rsgap', sc), pos = d.querySelector('.rspos'), thumb = d.querySelector('.rsrail i'), rail = d.querySelector('.rsrail');
  let cur = -1, quiet = true; const mid = g => g.offsetTop + g.offsetHeight / 2;
  const at = () => { const c = sc.scrollTop + sc.clientHeight / 2; let best = 0, bd = 1e9; gaps.forEach((g, i) => { const dd = Math.abs(mid(g) - c); if (dd < bd) { bd = dd; best = i; } }); return best; };
  const show = i => { if (i === cur) return; cur = i; rk.at = i; pos.textContent = `No. ${i + 1} of ${n + 1}` + (big ? ' · ' + W.rankBands[bandOf(i, n + 1)] : ''); if (!quiet) tick(); };
  const go = (i, smooth) => { i = Math.max(0, Math.min(n, i)); sc.scrollTo({ top: mid(gaps[i]) - sc.clientHeight / 2, behavior: smooth ? 'smooth' : 'auto' }); };
  const upd = () => { show(at()); const m = sc.scrollHeight - sc.clientHeight; thumb.style.top = `calc(${m > 0 ? sc.scrollTop / m : 0} * (100% - 13px))`; };
  sc.addEventListener('scroll', upd, { passive: true });
  sc.addEventListener('pointerdown', tickOn); sc.addEventListener('touchend', tickOn, { passive: true });
  sc.addEventListener('keydown', e => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); go(cur + (e.key === 'ArrowDown' ? 1 : -1), true); } });
  $$('[data-rs]', d).forEach(x => x.onclick = () => { tickOn(); go(cur + +x.dataset.rs, true); });
  const zip = e => { const r = rail.getBoundingClientRect(), fr = Math.max(0, Math.min(1, (e.clientY - r.top) / r.height)); go(Math.round(fr * n), false); };
  rail.addEventListener('pointerdown', e => { tickOn(); rail.setPointerCapture(e.pointerId); zip(e); rail.onpointermove = zip; });
  const off = () => { rail.onpointermove = null; }; rail.addEventListener('pointerup', off); rail.addEventListener('pointercancel', off);
  requestAnimationFrame(() => { go(start == null ? Math.floor(n / 2) : start, false); upd(); setTimeout(() => { quiet = false; }, 80); });
}

// ---------- covers ----------
const PXW = 96, PXH = 144;
function pxCanvas(src, sw, sh) { const c = document.createElement('canvas'); c.width = PXW; c.height = PXH; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.fillStyle = '#fff'; x.fillRect(0, 0, PXW, PXH); const r = Math.max(PXW / sw, PXH / sh), w = sw * r, h = sh * r; x.drawImage(src, (PXW - w) / 2, (PXH - h) / 2, w, h); return c; }
function pxData(c) { const w = c.toDataURL('image/webp', .85); return w.startsWith('data:image/webp') ? w : c.toDataURL('image/jpeg', .85); }
async function fileToCover(file) { const bm = await createImageBitmap(file); return pxData(pxCanvas(bm, bm.width, bm.height)); }
function urlToCover(url) {
  // small pixel copy when the image allows it, otherwise keep the link
  return new Promise(ok => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => { try { ok(pxData(pxCanvas(i, i.naturalWidth, i.naturalHeight))); } catch (e) { ok(url); } }; i.onerror = () => ok(url); i.src = url; setTimeout(() => ok(url), 12000); });
}
let coverFor = null; // film id, or 'form'
const cf = { fmt: '', label: '', year: '', q: '', res: [] };
function coverPicker(target, q) {
  coverFor = target; cf.q = q || ''; cf.res = (preset && preset.upcImgs || []).slice();
  const s = $('#sheet');
  s.innerHTML = `<div class="dh"><h2>${W.coverTitle}</h2><button data-act="close" aria-label="Close">✕</button></div>
  <div class="db"><form id="csf" style="display:grid;grid-template-columns:minmax(0,1fr) auto;gap:10px"><label class="sr" for="cq">${W.coverSearchPh}</label><input id="cq" placeholder="${esc(W.coverSearchPh)}" value="${esc(cf.q)}" style="border:1.5px solid var(--ink);background:var(--card);padding:8px 12px"><button class="pri">Search</button></form>
  <div style="display:grid;grid-template-columns:minmax(0,1fr) auto;gap:10px"><label class="btn">${W.coverSnap}<input type="file" accept="image/*" capture="environment" class="sr" data-cfile></label><label class="btn">${W.coverUpload}<input type="file" accept="image/*" class="sr" data-cfile></label></div>
  <div><span class="mono mute">Format</span><div class="chips" style="margin-top:6px">${[['', 'Any'], ...FORMATS.filter(x => x !== 'Other' && x !== 'Digital').map(x => [x, x]), ['Poster', 'Poster']].map(([k, n]) => `<button class="chip" data-cff="${k}" aria-pressed="${cf.fmt === k}">${n}</button>`).join('')}</div></div>
  <div class="two"><input id="cfl" placeholder="${esc(W.coverLabelPh)}" value="${esc(cf.label)}"><input id="cfy" placeholder="Year" inputmode="numeric" value="${esc(cf.year)}"></div>
  <p class="hint">${W.coverLoose}</p>
  <div id="cres"></div>
  <button class="plain" data-act="coverplain" style="justify-self:start">${W.coverPlain}</button></div>`;
  if (!s.open) s.showModal();
  drawCovers(); if (cf.q) coverSearch(cf.q);
}
function drawCovers() {
  const box = $('#cres'); if (!box) return;
  const L = cf.label.toLowerCase(), Y = cf.year.trim();
  // loose filters: a cover with no format, label or year is never hidden by them
  const shown = cf.res.filter(r => (!cf.fmt || !r.fmt || r.fmt === cf.fmt) && (!L || !r.label || r.label.toLowerCase().includes(L)) && (!Y || !r.year || r.year === Y));
  box.innerHTML = cf.busy && !shown.length ? `<p class="hint">Searching…</p>` : shown.length ? `<p class="mono mute" style="margin-bottom:10px">${plural(shown.length, 'cover', 'covers')}</p><div class="cg">${shown.map(r => `<button class="cpick" data-cpick="${cf.res.indexOf(r)}"><span class="cv" data-fmt="${esc(r.fmt === 'Poster' ? '' : r.fmt || '')}">${r.fmt && r.fmt !== 'Poster' ? `<span class="strip" data-fmt="${esc(r.fmt)}"><span>${esc(r.fmt)}</span><span></span></span>` : ''}<img src="${esc(r.thumb)}" alt="" class="smooth" loading="lazy"></span><span><b>${esc(r.label || r.fmt || 'Poster')}</b><br>${esc(r.year || '')}</span></button>`).join('')}</div>` : cf.q ? `<p class="hint">${W.coverNone}</p>` : '';
}
async function coverSearch(q) {
  cf.q = q; cf.busy = true; drawCovers();
  const keep = cf.res.filter(r => r.upc), got = [];
  await Promise.all([
    wikiSearch(q).then(hits => hits.forEach(h => h.thumb && got.push({ thumb: h.thumb, big: h.big || h.thumb, fmt: 'Poster', year: h.year, label: '' }))).catch(() => {}),
    itunes(q).then(rs => rs.forEach(r => got.push(r))).catch(() => {})
  ]);
  cf.res = [...keep, ...got]; cf.busy = false; drawCovers();
}
async function applyCover(data) {
  if (coverFor === 'form') { pend = data; draftSave(); const b = $('#cprev'); const id = $('#dlg').dataset.edit; if (b) b.innerHTML = prevCover(id ? films.get(id) : { title: ($('#ff')?.title.value || '') }); $('#sheet').close(); return; }
  const f = clone(films.get(coverFor)); if (!f) return;
  if (data && data.startsWith('data:')) { f.img = data; delete f.coverUrl; } else if (data) { f.coverUrl = data; delete f.img; } else { delete f.img; delete f.coverUrl; }
  putFilm(f); $('#sheet').close(); render(); viewFilm(f.id);
}

// ---------- online lookups (only when you ask) ----------
const J = async u => { const r = await fetch(u); if (!r.ok) throw new Error(r.status); return r.json(); };
function jsonp(url) {
  return new Promise((ok, no) => { const cb = 'mb' + Math.random().toString(36).slice(2), s = document.createElement('script'); const done = () => { delete window[cb]; s.remove(); };
    window[cb] = d => { done(); ok(d); }; s.onerror = () => { done(); no(new Error('jsonp')); }; s.src = url + '&callback=' + cb; document.head.appendChild(s); setTimeout(() => { if (window[cb]) { done(); no(new Error('timeout')); } }, 10000); });
}
function parseDesc(desc) {
  const d = String(desc || ''); const year = (d.match(/\b(18|19|20)\d{2}\b/) || [''])[0];
  const m = d.match(/(?:film|movie|documentary|series|short)\s+(?:directed\s+)?by\s+(.+?)(?:\s*\(|$)/i); return { year, director: m ? m[1].replace(/\s+and\s+/g, ', ').trim() : '' };
}
async function wikiSearch(q) {
  const d = await J(`https://en.wikipedia.org/w/api.php?action=query&format=json&origin=*&generator=search&gsrsearch=${encodeURIComponent(q + ' film')}&gsrlimit=12&prop=pageimages|description|pageprops&piprop=thumbnail|original&pithumbsize=400&ppprop=wikibase_item`);
  const pages = Object.values((d.query || {}).pages || {}).sort((a, b) => a.index - b.index);
  const filmy = pages.filter(p => /\b(film|movie|documentary|miniseries|television series|animated)\b/i.test(p.description || ''));
  return (filmy.length ? filmy : pages).map(p => { const x = parseDesc(p.description); return { title: p.title.replace(/\s*\([^)]*\)\s*$/, ''), page: p.title, desc: p.description || '', year: x.year, director: x.director, thumb: p.thumbnail && p.thumbnail.source, big: p.original && p.original.source, qid: (p.pageprops || {}).wikibase_item }; });
}
async function findFilms(q) { return wikiSearch(q); }
async function filmDetails(h) {
  if (!h.qid) return {};
  const e = (await J(`https://www.wikidata.org/w/api.php?action=wbgetentities&format=json&origin=*&props=claims&ids=${h.qid}`)).entities[h.qid] || {}, cl = e.claims || {};
  const ids = p => (cl[p] || []).map(c => c.mainsnak?.datavalue?.value?.id).filter(Boolean);
  const dir = ids('P57'), ctry = ids('P495').slice(0, 2), cast = ids('P161').slice(0, 6);
  const want = [...dir, ...ctry, ...cast]; let lab = {};
  if (want.length) { const L = await J(`https://www.wikidata.org/w/api.php?action=wbgetentities&format=json&origin=*&props=labels&languages=en&ids=${want.join('|')}`); Object.entries(L.entities || {}).forEach(([k, v]) => lab[k] = v.labels?.en?.value || ''); }
  const dur = (cl.P2047 || [])[0]?.mainsnak?.datavalue?.value; const runtime = dur ? String(Math.round(+dur.amount * (/Q7727$/.test(dur.unit) ? 1 : /Q11574$/.test(dur.unit) ? 1 / 60 : /Q25235$/.test(dur.unit) ? 60 : 1))) : '';
  const pub = (cl.P577 || []).map(c => c.mainsnak?.datavalue?.value?.time).filter(Boolean).sort()[0]; const ot = (cl.P1476 || [])[0]?.mainsnak?.datavalue?.value?.text || '';
  return { director: dir.map(i => lab[i]).filter(Boolean).join(', '), country: ctry.map(i => lab[i]).filter(Boolean).join(', '), cast: cast.map(i => lab[i]).filter(Boolean).join(', '), runtime: runtime === '0' ? '' : runtime, year: pub ? pub.slice(1, 5) : '', otitle: ot };
}
async function itunes(q) {
  const d = await jsonp(`https://itunes.apple.com/search?media=movie&entity=movie&limit=12&term=${encodeURIComponent(q)}`);
  return (d.results || []).filter(r => r.artworkUrl100).map(r => ({ thumb: r.artworkUrl100.replace('100x100bb', '300x300bb'), big: r.artworkUrl100.replace('100x100bb', '600x600bb'), fmt: 'Poster', year: String(r.releaseDate || '').slice(0, 4), label: '' }));
}
function parseUPCTitle(t) {
  const s = String(t || ''); const fmt = /\b(4k|uhd|ultra hd)\b/i.test(s) ? '4K' : /blu-?ray/i.test(s) ? 'Blu-ray' : /\bdvd\b/i.test(s) ? 'DVD' : /\bvhs\b/i.test(s) ? 'VHS' : '';
  const label = LABELS.find(l => new RegExp('\\b' + l.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b', 'i').test(s)) || '';
  const title = s.replace(/\[[^\]]*\]|\([^)]*\)/g, ' ').replace(/\b(4k|uhd|ultra hd|blu-?ray|dvd|vhs|digital|widescreen|special edition|criterion collection|the criterion collection|\+|\/)\b/gi, ' ').replace(/\s*[-:,]\s*$/, '').replace(/\s+/g, ' ').trim();
  return { fmt, label, title };
}
const helperUrl = () => /^https:\/\/[^\s"'<>]+$/.test(st.helper || '') ? st.helper.replace(/\/+$/, '') : '';
async function lookupUPC(code) {
  // free sources a browser is allowed to ask; each one is tried in turn
  let it = null;
  const hp = helperUrl();
  if (hp) { try { const d = await J(`${hp}${hp.includes('?') ? '&' : '?'}upc=${encodeURIComponent(code)}`); it = (d.items || [])[0] || null; } catch (e) { st.helperFail = true; } }
  if (!it) try { const o = await J(`https://world.openproductsfacts.org/api/v2/product/${encodeURIComponent(code)}.json?fields=product_name,brands,image_front_url`); const pr = o && o.status === 1 && o.product; if (pr && pr.product_name) it = { title: pr.product_name, brand: pr.brands || '', images: pr.image_front_url ? [pr.image_front_url] : [] }; } catch (e) {}
  if (!it) { try { const d = await J(`https://api.upcitemdb.com/prod/trial/lookup?upc=${encodeURIComponent(code)}`); it = (d.items || [])[0] || null; } catch (e) {} }
  if (!it) return null;
  const p = parseUPCTitle(it.title); if (!p.label && it.brand) p.label = LABELS.find(l => it.brand.toLowerCase().includes(l.toLowerCase())) || '';
  return { ...p, raw: it.title, imgs: (it.images || []).filter(u => /^https:\/\//.test(u)).slice(0, 6).map(u => ({ thumb: u, big: u, fmt: p.fmt, label: p.label, upc: true })) };
}

// ---------- scanning ----------
let scanStop = () => {};
function stopScan() { try { scanStop(); } catch (e) {} scanStop = () => {}; }
let zx = null;
function loadZX() { return zx || (zx = new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'vendor/zxing.min.js'; s.onload = ok; s.onerror = no; document.head.appendChild(s); })); }
async function startScan() {
  const d = $('#sdlg');
  d.innerHTML = `<div class="dh"><h2>${W.scanTitle}</h2><button data-act="scanclose" aria-label="Close">✕</button></div><div class="db"><div class="vf"><video id="vid" playsinline muted autoplay></video><span class="aim" aria-hidden="true"></span></div><p class="hint" id="scanMsg">${W.scanHint}</p>
  <form id="upcf" style="display:grid;grid-template-columns:minmax(0,1fr) auto;gap:10px;align-items:end"><label class="f">${W.scanType}<input id="upcIn" inputmode="numeric" autocomplete="off"></label><button class="pri">Go</button></form>
  <label class="btn" style="justify-self:start">${W.scanPhoto}<input type="file" accept="image/*" id="scanFile" class="sr"></label></div>`;
  d.showModal();
  const v = $('#vid'); let done = false;
  const got = c => { if (done) return; done = true; stopScan(); d.close(); handleUPC(String(c).replace(/\D/g, '')); };
  try {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw 0;
    if ('BarcodeDetector' in window && (await BarcodeDetector.getSupportedFormats()).includes('ean_13')) {
      const bd = new BarcodeDetector({ formats: ['ean_13', 'upc_a', 'upc_e', 'ean_8'] }); const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false }); v.srcObject = s; await v.play(); let on = true; scanStop = () => { on = false; s.getTracks().forEach(t => t.stop()); };
      const loop = async () => { if (!on || done) return; try { const r = await bd.detect(v); if (r[0]) return got(r[0].rawValue); } catch (e) {} setTimeout(loop, 180); }; loop();
    } else {
      await loadZX(); const H = new Map(); H.set(ZXing.DecodeHintType.POSSIBLE_FORMATS, [ZXing.BarcodeFormat.EAN_13, ZXing.BarcodeFormat.UPC_A, ZXing.BarcodeFormat.UPC_E]);
      const R = new ZXing.BrowserMultiFormatReader(H, 250); scanStop = () => R.reset();
      await R.decodeFromConstraints({ video: { facingMode: { ideal: 'environment' } }, audio: false }, v, res => { if (res) got(res.getText()); });
    }
  } catch (e) { const m = $('#scanMsg'); if (m) m.textContent = W.scanNoCam; }
}
async function decodePhoto(file) {
  if ('BarcodeDetector' in window) { try { const r = await new BarcodeDetector({ formats: ['ean_13', 'upc_a', 'upc_e'] }).detect(await createImageBitmap(file)); if (r[0]) return r[0].rawValue; } catch (e) {} }
  try { await loadZX(); } catch (e) { return null; }
  const url = URL.createObjectURL(file); try { const r = await new ZXing.BrowserMultiFormatReader().decodeFromImageUrl(url); return r && r.getText(); } catch (e) { return null; } finally { URL.revokeObjectURL(url); }
}
async function handleUPC(code) {
  if (!code) return;
  const have = [...films.values()].find(f => copiesOf(f).some(c => c.upc === code));
  if (have) { const c = copiesOf(have).find(x => x.upc === code); toast(W.dupe); if (c.set) { st.tab = 'shelf'; st.f = new Set(['set:' + c.set.name]); location.hash = 'shelf'; lastView = null; render(); } else viewFilm(have.id); return; }
  toast(W.scanLooking);
  let x = null; try { x = await lookupUPC(code); } catch (e) {}
  const p = { how: 'own', copy: { upc: code, format: x && x.fmt || 'Blu-ray', label: x && x.label || '' }, upcImgs: x ? x.imgs : [], q: x ? x.title : '' };
  if (!x) p.note = (st.helperFail ? W.helperDown + ' ' : '') + W.scanNotFound.replace('#', code);
  st.helperFail = false;
  if (x && isBoxTitle(x.title + ' ' + (x.raw || ''))) { boxSheet(null, { name: x.title, copy: p.copy, upcImgs: p.upcImgs }); return; }
  addSheet(p);
}

// ---------- backup + samples ----------
const dump = () => JSON.stringify({ app: 'video-section', saved: new Date().toISOString(), films: [...films.values()], lists: [...lists.values()] });
function menuSheet() {
  const s = $('#sheet'), n = films.size;
  s.innerHTML = `<div class="dh"><h2>${W.menuTitle}</h2><button data-act="close" aria-label="Close">✕</button></div><div class="db"><p class="mono mute">${W.savedPhone}${st.lastBackup ? ' · last backup ' + new Date(st.lastBackup).toLocaleDateString() : ''}</p>
  <h3>${W.backupTitle}</h3><p>${W.backupText}</p><div style="display:flex;flex-wrap:wrap;gap:10px"><button class="pri" data-act="backup" ${n ? '' : 'disabled'}>${W.backupSave}</button><label class="btn">${W.backupRestore}<input type="file" accept="application/json,.json" class="sr" id="restoreIn"></label></div>
  <h3>${W.helperTitle}</h3><p>${W.helperText}</p><form id="hpf" style="display:grid;grid-template-columns:minmax(0,1fr) auto;gap:10px;align-items:end"><label class="f"><span class="sr">${W.helperTitle}</span><input name="u" inputmode="url" placeholder="https://….workers.dev" value="${esc(st.helper || '')}"></label><button class="pri">Save</button></form>
  ${n ? '' : `<button data-act="samples" style="justify-self:start">${W.emptySamples}</button>`}</div>`;
  if (!s.open) s.showModal();
}
function backup() {
  const b = new Blob([dump()], { type: 'application/json' }), a = document.createElement('a');
  a.href = URL.createObjectURL(b); a.download = 'video-section-' + today() + '.json'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  st.lastBackup = Date.now(); prefs(); toast(W.backupDone);
}
function restore(text) {
  try { const o = JSON.parse(text); let n = 0; (o.films || []).forEach(f => { if (f && f.id && f.title) { putFilm(clone(f)); n++; } }); (o.lists || []).forEach(l => { if (l && l.id && l.name) putList({ ...clone(l), films: Array.isArray(l.films) ? l.films : [] }); }); $('#sheet').close(); render(); toast(n + W.restored); }
  catch (e) { toast(W.badBackup); }
}
function samples() {
  const t = Date.now(), y = new Date().getFullYear(), mo = pad(new Date().getMonth() + 1), ym = y + '-' + mo;
  const ago = n => { const d = new Date(Date.now() - n * 864e5); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
  const C = (format, label, spine, x) => ({ id: mkid('c'), format, label, spine, ...(x || {}) });
  const S = [
    { title: 'In the Mood for Love', director: 'Wong Kar-wai', year: '2000', country: 'Hong Kong', runtime: '98', heart: true, stickers: ['Rewatch me'], tags: { genre: ['romance', 'melodrama'], setting: ['hong kong', '1960s'], mood: ['longing', 'rainy'] }, copies: [C('Blu-ray', 'Criterion', '147', { region: 'A', discs: '1', edition: '2012 restoration', extras: 'Booklet', slip: true, disc: 'Like new', case: 'Worn', booklet: 'Good', bought: '2019-11', boughtAt: 'Half-price sale', where: 'Living room, top shelf' })], watches: [{ date: ago(4), where: 'Home', with: 'Sam' }, { date: '2020-07', where: 'Home' }, { date: '2001', where: 'Cinema', note: 'First time.' }] },
    { title: 'Paris, Texas', director: 'Wim Wenders', year: '1984', country: 'West Germany, France', runtime: '147', tags: { genre: ['drama', 'road movie'], setting: ['texas', 'desert'], mood: ['slow'] }, copies: [C('4K', 'Criterion', '501', { disc: 'Like new', case: 'Like new', bought: y + '-' + mo, boughtAt: 'Record shop' })], want: true },
    { title: 'Stalker', director: 'Andrei Tarkovsky', year: '1979', country: 'Soviet Union', runtime: '162', tags: { genre: ['science fiction'], theme: ['faith', 'desire'], mood: ['slow', 'strange'] }, copies: [C('DVD', '', '', { region: '2', disc: 'Good', case: 'Worn', boughtAt: 'Charity shop' })], watches: [{ date: ago(12), where: 'Home', note: 'Watched it in two sittings.' }], loan: { to: 'Sam', since: ago(3) } },
    { title: 'Jeanne Dielman, 23 quai du Commerce, 1080 Bruxelles', director: 'Chantal Akerman', year: '1975', country: 'Belgium', runtime: '201', stickers: ['Box set'], tags: { genre: ['drama'], theme: ['work', 'routine'], setting: ['brussels'] }, copies: [C('Blu-ray', 'Criterion', '1078', { region: 'A', discs: '2', disc: 'Like new', case: 'Like new' })] },
    { title: 'Daisies', director: 'Věra Chytilová', year: '1966', country: 'Czechoslovakia', runtime: '76', heart: true, tags: { genre: ['comedy', 'avant-garde'], mood: ['funny', 'odd'], other: ['double bill'] }, copies: [C('Blu-ray', 'Second Sight', '', { region: 'B', disc: 'Good', case: 'Good' })], watches: [{ date: (y - 1) + '-03-08', where: 'Cinema', with: 'Jun' }] },
    { title: 'Tampopo', director: 'Jūzō Itami', year: '1985', country: 'Japan', runtime: '114', tags: { genre: ['comedy'], theme: ['food'], setting: ['tokyo'], mood: ['warm'] }, copies: [C('VHS', '', '', { region: 'NTSC', case: 'Worn', condNote: 'Tracking wobbles near the end' })], watches: [{ date: ym, where: "A friend's" }] },
    { title: 'Close-Up', director: 'Abbas Kiarostami', year: '1990', country: 'Iran', runtime: '98', kind: 'Documentary', tags: { genre: ['docufiction'] }, watches: [{ date: (y - 1) + '-11', where: 'Festival' }] },
    { title: 'Cléo from 5 to 7', director: 'Agnès Varda', year: '1962', country: 'France', runtime: '90', want: true, tags: { genre: ['drama'], setting: ['paris'] } },
    { title: 'Meshes of the Afternoon', director: 'Maya Deren', year: '1943', country: 'United States', runtime: '14', kind: 'Short', copies: [C('Digital', '', '', {})], watches: [{ date: ago(1), where: 'Home' }] }];
  const ids = {};
  S.forEach((x, i) => { const f = { id: mkid('f'), added: t - i * 1000, kind: 'Feature', stickers: [], tags: {}, copies: [], watches: [], history: [], sample: true, ...x }; f.watches = f.watches.map(w => ({ id: mkid('w'), copy: f.copies[0] ? f.copies[0].id : '', ...w })); ids[f.title] = f.id; putFilm(f); });
  [['In the Mood for Love', 3000], ['Stalker', 2000], ['Daisies', 1000], ['Tampopo', 0]].forEach(([n, r]) => { const f = films.get(ids[n]); f.rk = r; putFilm(f); });
  putList({ id: mkid('l'), sample: true, name: 'Winter double bills', note: 'Long and quiet, then short and strange', films: ['Stalker', 'Meshes of the Afternoon', 'Jeanne Dielman, 23 quai du Commerce, 1080 Bruxelles', 'Daisies'].map(n => ids[n]), added: t });
  $('#sheet').open && $('#sheet').close(); render(); toast('Sample films added');
}
function removeSamples() {
  const ids = [...films.values()].filter(f => f.sample).map(f => f.id); ids.forEach(drop);
  lists.forEach(l => { if (l.sample) drop(l.id); else if ((l.films || []).some(x => ids.includes(x))) putList({ ...l, films: l.films.filter(x => !ids.includes(x)) }); });
  render(); toast('Samples removed');
}

// ---------- events ----------
function closeTop() { for (const id of ['#rdlg', '#sheet', '#sdlg', '#dlg']) { const d = $(id); if (d.open) { if (id === '#sdlg') stopScan(); if (id === '#rdlg') rk = null; d.close(); return; } } }
document.addEventListener('click', async e => {
  const t = e.target.closest('button,[data-open],a'); if (!t) return;
  const ds = t.dataset, act = ds.act;
  if (ds.open) {
    if (st.sel && t.closest('#main')) { st.sel.has(ds.open) ? st.sel.delete(ds.open) : st.sel.add(ds.open); render(); return; }
    if (t.closest('#main [class^="L-"]')) { quickSheet(ds.open); return; }
    viewFilm(ds.open); return;
  }
  if (ds.tab) { st.tab = ds.tab; st.f.clear(); st.gone = false; prefs(); render(); scrollTo(0, 0); return; }
  if (ds.f) { st.f.has(ds.f) ? st.f.delete(ds.f) : st.f.add(ds.f); render(); return; }
  if (ds.look) { st.look = ds.look; prefs(); render(); return; }
  if (ds.copy) { copySheet(openId, ds.copy); return; }
  if (ds.watch) { watchSheet(openId, ds.watch); return; }
  if (ds.tg) { tagToggle(ds.tg, ds.v, t.getAttribute('aria-pressed') !== 'true'); return; }
  if (ds.tadd) { tagAddTyped(ds.tadd); return; }
  if (ds.bxadd) { const h = ($('#bxfound') || {})._hits?.[+ds.bxadd]; if (h) { bxAdd(h); t.remove(); } return; }
  if (ds.bxtyped) { bxAdd({ title: ds.bxtyped }); t.remove(); return; }
  if (ds.bxrm) { bx.items.splice(+ds.bxrm, 1); bxDraw(); return; }
  if (ds.bxedit) { boxSheet(ds.bxedit); return; }
  if (ds.setshow) { const f = setFilms(ds.setshow)[0], c = f && setCopy(f, ds.setshow); if (!c) return; $('#dlg').close(); st.tab = 'shelf'; st.gone = false; st.f = new Set(['set:' + c.set.name]); prefs(); if (view() !== 'shelf') location.hash = 'shelf'; lastView = null; render(); scrollTo(0, 0); return; }
  if (ds.hit) { pickHit(+ds.hit); return; }
  if (ds.ldtoday) { const f = t.closest('form'), [y, m, d] = today().split('-'); f[ds.ldtoday + '_y'].value = y; f[ds.ldtoday + '_m'].value = +m; f[ds.ldtoday + '_d'].value = +d; return; }
  if (ds.leave) { const s = $('#sheet'); const ls = $('#leaveSet'); markGone(s.dataset.ids.split(','), ds.leave, ($('#leaveNote') || {}).value?.trim() || '', ($('#leaveCopy') || {}).value || '', ls && ls.checked ? ls.value : ''); return; }
  if (ds.hold) {
    const fromSheet = !!t.closest('#sheet'), id = fromSheet ? $('#sheet').dataset.f : openId, k = ds.hold; if (fromSheet) $('#sheet').close();
    if (k === 'open') { viewFilm(id); return; }
    if (k === 'chcover') { const f = films.get(id); viewFilm(id); preset = null; coverPicker(id, [f.title, f.year].filter(Boolean).join(' ')); return; }
    if (k === 'select') { $('#dlg').close(); if (location.hash.slice(1) && view() !== 'shelf') location.hash = 'shelf'; st.sel = new Set([id]); render(); return; }
    if (k === 'watch') watchSheet(id); else if (k === 'heart') toggleHeart(id); else if (k === 'tolist') toListSheet([id]); else if (k === 'lend') lendSheet(id); else if (k === 'returned') returned(id);
    else if (k === 'edit') { viewFilm(id); openForm(id); } else if (k === 'delete') deleteForever([id]); else if (k === 'leave') leaveSheet([id]); else if (k === 'delete') deleteForever([id]);
    else if (k === 'back') { const f = clone(films.get(id)); delete f.gone; putFilm(f); render(); if ($('#dlg').open) viewFilm(id); toast(W.backOnShelf); }
    return;
  }
  if (ds.golist) { closeTop(); if ($('#dlg').open) $('#dlg').close(); location.hash = 'list/' + ds.golist; return; }
  if (ds.addl) { addToList(ds.addl, st.addToList || []); return; }
  if (ds.lmv) { const l = clone(lists.get(location.hash.slice(6))), i = +ds.lmv, j = i + +ds.d; [l.films[i], l.films[j]] = [l.films[j], l.films[i]]; putList(l); render(); return; }
  if (ds.lrm) { const l = clone(lists.get(location.hash.slice(6))), before = clone(l); l.films = l.films.filter(x => x !== ds.lrm); putList(l); render(); toastUndo('Taken out of the list', () => { putList(before); render(); }); return; }
  if (ds.cal) { const now = new Date(), key = st.cal || (now.getFullYear() + '-' + pad(now.getMonth() + 1)); const d = new Date(+key.slice(0, 4), +key.slice(5) - 1 + +ds.cal, 1); st.cal = d.getFullYear() + '-' + pad(d.getMonth() + 1); render(); return; }
  if (ds.mood) { moodSheet(ds.mood); return; }
  if (ds.rkpick) { rankPick(ds.rkpick); return; }
  if (ds.cff != null && t.classList.contains('chip')) { cf.fmt = ds.cff; $$('[data-cff]').forEach(x => x.setAttribute('aria-pressed', x.dataset.cff === cf.fmt)); drawCovers(); return; }
  if (ds.cpick) { const r = cf.res[+ds.cpick]; toast('Saving cover…'); applyCover(await urlToCover(r.big || r.thumb)); return; }
  switch (act) {
    case 'close': if (t.closest('#dlg')) guard(closeTop); else closeTop(); break;
    case 'back': guard(() => viewFilm($('#dlg').dataset.edit)); break;
    case 'keepediting': { const b = $('#discardBar'); if (b) b.remove(); afterDiscard = null; break; }
    case 'discard': { draftClear(); const fn = afterDiscard || closeTop; afterDiscard = null; pend = undefined; fn(); break; }
    case 'add': addSheet(); break;
    case 'addbox': boxSheet(null, { name: ($('#findq') || {}).value || '', copy: (preset || {}).copy, upcImgs: (preset || {}).upcImgs }); break;
    case 'bxfind': bxFind(($('#bxq') || {}).value?.trim()); break;
    case 'bxnot': addSheet({ how: 'own', copy: readCopy($('#bxf')), q: '' }); break;
    case 'manual': openForm(null, { ...preset, title: ($('#findq') || {}).value || '' }); break;
    case 'scan': startScan(); break;
    case 'scanclose': stopScan(); $('#sdlg').close(); break;
    case 'samples': samples(); break;
    case 'rmsamples': removeSamples(); break;
    case 'menu': menuSheet(); break;
    case 'backup': backup(); break;
    case 'filters': st.fOpen = !st.fOpen; render(); break;
    case 'clear': st.f.clear(); st.q = ''; st.gone = false; lastView = null; render(); break;
    case 'gonef': st.gone = !st.gone; render(); break;
    case 'select': st.sel = st.sel ? null : new Set(); render(); break;
    case 'selrm': if (st.sel.size) leaveSheet([...st.sel]); break;
    case 'sellist': if (st.sel.size) toListSheet([...st.sel]); break;
    case 'edit': openForm(openId); break;
    case 'watch': watchSheet(openId); break;
    case 'heart': toggleHeart(openId); break;
    case 'note': openForm(openId); setTimeout(() => { const n = $('#ff [name=notes]'); n && n.scrollIntoView({ block: 'center' }); n && n.focus(); }, 60); break;
    case 'copy': preset = null; copySheet(openId); break;
    case 'copyleave': { const s = $('#sheet'); leaveSheet([s.dataset.f], s.dataset.c); break; }
    case 'returned': returned(openId); break;
    case 'watchdel': { const s = $('#sheet'), f = clone(films.get(s.dataset.f)), before = clone(f); f.watches = f.watches.filter(w => w.id !== s.dataset.w); putFilm(f); s.close(); render(); viewFilm(f.id); toastUndo('Watch deleted', () => { putFilm(before); render(); viewFilm(before.id); }); break; }
    case 'delforever': deleteForever($('#sheet').dataset.ids.split(',')); break;
    case 'chcover': { const f = films.get(openId); preset = null; coverPicker(openId, [f.title, f.year].filter(Boolean).join(' ')); break; }
    case 'formcover': { const fm = $('#ff'); coverPicker('form', [fm.title.value, fm.year.value].filter(Boolean).join(' ')); break; }
    case 'formplain': pend = ''; $('#cprev').innerHTML = prevCover({ title: $('#ff').title.value }); break;
    case 'coverplain': applyCover(''); break;
    case 'newlist': listForm(); break;
    case 'golists': location.hash = 'lists'; break;
    case 'listedit': listForm(ds.l); break;
    case 'listdel': { const l = lists.get(ds.l); drop(ds.l); location.hash = 'lists'; toastUndo('Deleted ' + l.name, () => { putList(l); render(); }); break; }
    case 'mooddel': { delete st.moods[$('#sheet').dataset.k]; prefs(); $('#sheet').close(); render(); break; }
    case 'rankrest': { const q = [...films.values()].filter(f => isWatched(f) && f.rk == null).map(f => f.id); const first = q.shift(); if (first) rankStart(first, q); break; }
    case 'rkmove': { const f = films.get(openId), list = ranked().filter(x => x.id !== openId); rk = { id: openId, lo: 0, hi: list.length, list, queue: [] }; rankScroll(Math.max(0, ranked().findIndex(x => x.id === openId))); break; }
    case 'rkskip': rk = null; $('#rdlg').close(); break;
    case 'rsgo': if (rk) { st.rkmode = 'scroll'; prefs(); rankScroll(rk.lo); } break;
    case 'rsask': if (rk) { st.rkmode = 'ask'; prefs(); rk.lo = 0; rk.hi = rk.list.length; delete rk.at; rankAsk(); } break;
    case 'rsput': if (rk) rankPlace(); break;
    case 'rsquiet': st.quiet = !st.quiet; prefs(); t.textContent = st.quiet ? 'Clicks: off' : 'Clicks: on'; break;
    case 'undo': if (undoFn) { const f = undoFn; undoFn = null; $('#toast').hidden = true; f(); } break;
  }
});
document.addEventListener('submit', e => {
  e.preventDefault(); const id = e.target.id;
  if (id === 'ff') saveForm();
  else if (id === 'cf') saveCopy();
  else if (id === 'hpf') { const v = e.target.u.value.trim(); if (v && !/^https:\/\//.test(v)) { toast(W.helperBad); return; } st.helper = v; prefs(); $('#sheet').close(); toast(v ? W.helperSaved : W.helperOff); }
  else if (id === 'bxf') saveBox();
  else if (id === 'wf') saveWatch();
  else if (id === 'findf') findRun($('#findq').value.trim());
  else if (id === 'csf') coverSearch($('#cq').value.trim());
  else if (id === 'upcf') { const c = $('#upcIn').value.replace(/\D/g, ''); if (c) { $('#sdlg').close(); stopScan(); handleUPC(c); } }
  else if (id === 'lf') { const s = $('#sheet'), f = clone(films.get(s.dataset.f)), fm = e.target; f.loan = { to: fm.to.value.trim(), since: ldV(fm, 'since') }; putFilm(f); s.close(); render(); if ($('#dlg').open) viewFilm(f.id); sticker('With ' + f.loan.to); }
  else if (id === 'lsf') { const s = $('#sheet'), fm = e.target, lid = s.dataset.l, add = s.dataset.add ? s.dataset.add.split(',') : []; const l = lid ? clone(lists.get(lid)) : { id: mkid('l'), films: [], added: Date.now() }; l.name = fm.name.value.trim(); l.note = fm.note.value.trim(); if (!l.name) return; if (!lid) l.films = [...new Set([...add])]; putList(l); st.addToList = null; st.sel = null; s.close(); render(); if ($('#dlg').open && openId) viewFilm(openId); toast(lid ? W.saved : add.length ? W.listAdded + l.name : 'List made'); }
  else if (id === 'mf') { const s = $('#sheet'), v = e.target.t.value.trim(); if (v) st.moods[s.dataset.k] = v; else delete st.moods[s.dataset.k]; prefs(); s.close(); render(); }
});
document.addEventListener('input', e => {
  if (e.target.id === 'q') { st.q = e.target.value; render(); }
  if (e.target.id === 'cfl') { cf.label = e.target.value; drawCovers(); }
  if (e.target.id === 'cfy') { cf.year = e.target.value; drawCovers(); }
});
document.addEventListener('change', async e => {
  const t = e.target;
  if (t.id === 'sort') { st.sort = t.value; prefs(); render(); }
  if (t.name === 'how') { const fs = $('#cpfs'); if (fs) fs.hidden = t.value !== 'own'; }
  if (t.name === 'c_format') { /* region suggestions follow the format */ const r = $('#regions'); if (r) r.innerHTML = (REGIONS[t.value] || []).map(x => `<option value="${esc(x)}">`).join(''); }
  if (t.dataset.cfile != null && t.files[0]) { toast('Saving cover…'); try { applyCover(await fileToCover(t.files[0])); } catch (x) { toast("Couldn't read that photo"); } }
  if (t.id === 'scanFile' && t.files[0]) { const c = await decodePhoto(t.files[0]); if (c) { $('#sdlg').close(); stopScan(); handleUPC(String(c).replace(/\D/g, '')); } else { $('#scanMsg').textContent = "Couldn't read a barcode in that photo. Try again closer, or type the number."; } }
  if (t.id === 'restoreIn' && t.files[0]) restore(await t.files[0].text());
});
$('#dlg').addEventListener('cancel', e => { if ($('#ff') && ffDirty()) { e.preventDefault(); afterDiscard = null; askDiscard(); } });
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'bxq') { e.preventDefault(); bxFind(e.target.value.trim()); } });
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.dataset && e.target.dataset.tnew) { e.preventDefault(); tagAddTyped(e.target.dataset.tnew); } });
document.addEventListener('input', e => { if (e.target.closest && e.target.closest('#ff')) draftSave(); });
document.addEventListener('change', e => { if (e.target.closest && e.target.closest('#ff')) draftSave(); });
$$('dialog').forEach(d => d.addEventListener('close', () => { if (d.id === 'sdlg') stopScan(); if (d.id === 'dlg') openId = null; }));
addEventListener('hashchange', () => { lastView = null; render(); scrollTo(0, 0); });

// ---------- start ----------
(async () => {
  try { (await loadAll()).forEach(o => { const k = o.kind_; delete o.kind_; if (k === 'list') lists.set(o.id, o); else films.set(o.id, o); }); }
  catch (e) { toast("Couldn't open your saved films on this browser."); }
  render(); setTimeout(draftOffer, 900);
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
})();
