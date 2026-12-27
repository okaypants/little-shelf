// Finds cards the main card list (TCGdex) is missing, set by set, newest first,
// by comparing it with TCGplayer's catalog (through tcgcsv.com, refreshed daily).
// Writes card-section/data/gaps.json: { "<setId>": [{ n, name, r, p }] }
//   n = card number as printed, name, r = rarity, p = TCGplayer product id (for the picture).
// Run: node card-section/tools/gaps.mjs
import { writeFile, mkdir } from 'node:fs/promises';

const TCGDEX = 'https://api.tcgdex.net/v2/en/';
const TCGCSV = 'https://tcgcsv.com/tcgplayer/3/';
const UA = { 'User-Agent': 'little-shelf-card-gaps/1.0' };
const OUT = new URL('../data/gaps.json', import.meta.url);
const wait = ms => new Promise(r => setTimeout(r, ms));

async function get(url, tries = 3) {
  for (let i = 0; i < tries; i++) {
    try {
      const r = await fetch(url, { headers: UA });
      if (r.status === 404) return null;
      if (r.ok) return await r.json();
    } catch (e) {}
    await wait(1500 * (i + 1));
  }
  return null;
}

const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
  .replace(/&/g, ' and ').replace(/pok[eé]mon/g, 'pokemon').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
// "SV10: Destined Rivals" -> "destined rivals"; "ME: 30th Celebration" -> "30th celebration"
// "SV10: Destined Rivals", "SM - Team Up", "EX Emerald" -> the set's own name
const groupBase = n => norm(String(n).replace(/^(?:[A-Z]{1,5}\d{0,3}[a-z]?\s*[:-]|EX(?=\s))\s*/, ''));
// TCGplayer names that differ from the card list's names
const ALIAS = {
  'scarlet and violet 151': '151', 'scarlet and violet base set': 'scarlet and violet', 'sword and shield base set': 'sword and shield',
  'sm base set': 'sun and moon', 'sun and moon base set': 'sun and moon', 'xy base set': 'xy', 'expedition': 'expedition base set',
  'base set shadowless': 'base set', 'mcdonald s 25th anniversary promos': 'mcdonald s collection 2021', 'black and white': 'black and white', 'diamond and pearl': 'diamond and pearl',
  'ruby and sapphire': 'ruby and sapphire', 'best of promos': 'best of game', 'unseen forces unown collection': 'unseen forces unown collection', 'firered and leafgreen': 'firered and leafgreen', 'team magma vs team aqua': 'team magma vs team aqua',
};
// Promo groups, by the card list's set id
const PROMO = [[/scarlet and violet promo/, 'svp'], [/sword and shield promo/, 'swshp'], [/^sm promos?$/, 'smp'], [/^xy promos?$/, 'xyp'],
  [/black and white promos?/, 'bwp'], [/hgss promos?/, 'hgssp'], [/diamond and pearl promos?/, 'dpp'], [/nintendo promos?/, 'np'],
  [/wotc promo/, 'basep'], [/mega evolution promo/, 'mep']];
const EXTRA_PARTS = /\b(trainer gallery|galarian gallery|shiny vault|radiant collection|classic collection)\b/;
const numKey = v => String(v || '').toUpperCase().replace(/\s+/g, '').replace(/^([A-Z]*)0+(?=\d)/, '$1');
// Attack and ability names from TCGplayer's card text, e.g. "[1C] Thunder Shock (20)<br>Flip a coin…" or "<strong>Ability: Psychic Embrace</strong>".
const clean = t => String(t || '').replace(/<[^>]*>/g, '\n').replace(/&amp;/g, '&').replace(/&#39;|&rsquo;/g, '’').replace(/&[a-z]+;/g, ' ');
function movesOf(p) {
  const out = [];
  const keep = n => { n = n.replace(/\s+/g, ' ').trim(); if (n.length >= 3 && n.length <= 40 && /[a-z]/i.test(n) && !out.includes(n)) out.push(n); };
  for (const k of ['Attack 1', 'Attack 2', 'Attack 3', 'Attack 4']) {
    const line = clean(ext(p, k)).split('\n').map(x => x.trim()).find(Boolean) || '';
    keep(line.replace(/^\s*\[[^\]]*\]\s*/, '').replace(/^(?:Ability|Poké-?Power|Poké-?Body|Pokémon Power|Ancient Trait)\s*[:—–-]\s*/i, '').replace(/\s*\([^)]*\)\s*$/, '').replace(/\s+\d+[+×x-]?\s*$/, ''));
  }
  const text = clean(ext(p, 'CardText') || ext(p, 'Card Text'));
  for (const m of text.matchAll(/(?:^|\n)\s*(?:Ability|Poké-?Power|Poké-?Body|Pokémon Power|Ancient Trait|VSTAR Power|GX attack|Tera)\s*[:—–-]\s*([^\n:]{3,40})/gi)) keep(m[1]);
  return out;
}
let extSample = [];
const ext = (p, k) => (p.extendedData || []).find(x => x.name === k || x.displayName === k || x.name === k.replace(/ /g, ''))?.value || '';

export async function findGaps(io = { get, log: console.log }) {
  const sets = await io.get(TCGDEX + 'sets');
  const groups = (await io.get(TCGCSV + 'groups'))?.results;
  if (!Array.isArray(sets) || !Array.isArray(groups)) throw new Error('could not read the set lists');
  // Newest first, so the sets people are opening now are done first.
  const detail = [];
  for (const s of sets) {
    if (/^(A\d|B\d|P-A|P-B)/i.test(s.id)) continue; // digital-only cards
    const d = await io.get(TCGDEX + 'sets/' + encodeURIComponent(s.id));
    if (d) detail.push(d);
  }
  detail.sort((a, b) => String(b.releaseDate || '').localeCompare(String(a.releaseDate || '')));
  const byName = new Map(), byId = new Map(detail.map(d => [d.id, d]));
  for (const d of detail) { const k = norm(d.name); if (!byName.has(k)) byName.set(k, d); const k2 = k.replace(/ base set$/, ''); if (!byName.has(k2)) byName.set(k2, d); }
  const matched = [], tpSets = [];

  const gaps = {}, related = {}, prints = {}, imgs = {}, values = {}, folds = [], rars = {}, kinds2 = {}, hps = {}, mvs = {}, promoCards = {}, unmatched = [], kinds = {};
  const seen = (id, k) => { const m = kinds[id] = kinds[id] || {}; m[k] = (m[k] || 0) + 1; };
  const ordered = groups.slice().sort((a, b) => String(b.publishedOn || '').localeCompare(String(a.publishedOn || '')));
  for (const g of ordered) {
    const base = groupBase(g.name);
    if (/\b(code card|jumbo|deck exclusive|prerelease|world championship)\b/.test(base)) continue;
    const mainName = base.replace(EXTRA_PARTS, '').trim();
    const promo = PROMO.find(([re]) => re.test(base));
    let d = (promo && byId.get(promo[1])) || byName.get(base) || byName.get(ALIAS[base]) || byName.get(mainName) || byName.get(ALIAS[mainName]) || byName.get(base.replace(/ base set$/, '')) || byName.get(base.replace(/^mcdonald s promos (\d{4})$/, 'mcdonald s collection $1')) || byName.get('pokemon ' + base) || byName.get(ALIAS[base.replace(/^ex /, '')]);
    if (!d && /\benergies\b/.test(base)) {
      // Energy groups (e.g. "MEE: Mega Evolution Energies"): an energy marked with a set's name belongs to that set.
      const ps = (await io.get(TCGCSV + g.groupId + '/products'))?.results || [];
      await (io.pause || wait)(250);
      for (const p of ps) {
        const full = String(p.name || '').trim(), m = full.match(/\(([^)]*)\)\s*$/); if (!m || !/\benergy\b/i.test(full)) continue;
        const r = ext(p, 'Rarity'); if (!r || /^none$/i.test(r)) continue; // plain energies from decks aren't part of the set
        const o = byName.get(norm(m[1])) || byName.get(norm(m[1]).replace(/ (stamp|stamped|holo|holofoil|foil)$/, '')); if (!o) continue;
        const num = (full.match(/-\s*(\d+)\s*\(/) || [])[1] || '', name = full.replace(/\s*-\s*\d+\s*\(.*$/, '').replace(/\s*\(.*$/, '').trim();
        const n = 'E' + (num || String(Object.keys(prints[o.id] || {}).length)), key = numKey(n); const P = prints[o.id] = prints[o.id] || {};
        if (P[key]) continue; P[key] = ['holo']; (imgs[o.id] = imgs[o.id] || {})[key] = p.productId;
        (gaps[o.id] = gaps[o.id] || []).push({ n, name, r, p: p.productId });
      }
      matched.push(g.name + ' -> energies by set name');
      continue;
    }
    if (!d) {
      unmatched.push(g.name);
      // A TCGplayer group the card list doesn't have at all (a brand-new set, trainer kits, McDonald's…): keep it as a set of its own.
      const date = String(g.publishedOn || '').slice(0, 10);
      // Series: from the name when it says ("XY Trainer Kit", "Battle Academy 2022"), else by date. TCGplayer re-dates old groups, so mixed bags go under Other.
      const pre = { EX: 'ex', XY: 'xy', SM: 'sm', BW: 'bw', HGSS: 'hgss', DP: 'dp', SWSH: 'swsh', SV: 'sv', ME: 'me' }[(String(g.name).match(/^(EX|XY|SM|BW|HGSS|DP|SWSH|SV|ME)\b/) || [])[1]];
      const yr = (String(g.name).match(/\b(19|20)\d\d\b/) || [])[0];
      const mixed = /miscellaneous|blister|professor|league|alternate art|deck exclusives|player placement|countdown|burger king|kids wb|e-reader|world collection|prize pack|exclusives|battle stadium/i.test(g.name);
      const main = x => !/^(tk|misc|pop|mc|tcgp|tp)$/i.test(x.serie?.id || '') && !String(x.id).startsWith('tp-');
      const near = pre ? detail.find(x => x.serie?.id === pre) : yr ? detail.find(x => main(x) && String(x.releaseDate || '') <= yr + '-12-31') : mixed ? null : detail.find(x => main(x) && String(x.releaseDate || '') <= date);
      const when = (pre || yr) && near ? near.releaseDate : date;
      d = { id: 'tp-' + g.groupId, name: String(g.name).replace(/^[A-Z]{1,5}\d{0,3}[a-z]?\s*:\s*/, ''), releaseDate: when, serie: near?.serie || { id: '', name: '' }, cards: [], tp: true };
      detail.push(d); byId.set(d.id, d);
      tpSets.push({ id: d.id, name: d.name, date: when, s: d.serie.id || '', sn: d.serie.name || '' });
    }
    matched.push(g.name + ' -> ' + d.id + ' ' + d.name);
    if (g.abbreviation && !promo) { const A = (globalThis.__abbr = globalThis.__abbr || {}); (A[d.id] = A[d.id] || new Set()).add(String(g.abbreviation).toUpperCase()); }
    const viaExtra = !byName.get(base) && !byName.get(ALIAS[base]) && !(promo && byId.get(promo[1])) && EXTRA_PARTS.test(base);
    const label = viaExtra ? (base.match(EXTRA_PARTS) || [])[0].replace(/\b\w/g, x => x.toUpperCase()) : '';
    if (viaExtra) folds.push([d, label]);
    const products = (await io.get(TCGCSV + g.groupId + '/products'))?.results || [];
    await (io.pause || wait)(250);
    // Which prints each card comes in (regular, holo, reverse holo, 1st edition), from TCGplayer's price list.
    const subs = new Map(), mk = new Map();
    for (const x of (await io.get(TCGCSV + g.groupId + '/prices'))?.results || []) {
      const t = String(x.subTypeName || ''); seen(d.id, 'print: ' + t); const k = /1st edition/i.test(t) ? 'firstEdition' : /reverse/i.test(t) ? 'reverse' : /holo/i.test(t) ? 'holo' : 'normal';
      if (!subs.has(x.productId)) subs.set(x.productId, new Set()); subs.get(x.productId).add(k);
      // Raw (ungraded) market price per print, in US dollars.
      const mp = x.marketPrice ?? x.midPrice; if (mp != null) { if (!mk.has(x.productId)) mk.set(x.productId, {}); const o = mk.get(x.productId); if (o[k] == null) o[k] = +(+mp).toFixed(2); }
    }
    await (io.pause || wait)(250);
    const P = prints[d.id] = prints[d.id] || {};
    const I = imgs[d.id] = imgs[d.id] || {};
    const V = values[d.id] = values[d.id] || {}, RR = rars[d.id] = rars[d.id] || {}, TT = kinds2[d.id] = kinds2[d.id] || {}, HH = hps[d.id] = hps[d.id] || {}, MV = mvs[d.id] = mvs[d.id] || {};
    const pr = (key, x) => { if (!I[key]) I[key] = x.p; if (!V[key] && mk.get(x.p)) V[key] = mk.get(x.p); if (!RR[key] && x.r && !/^none$/i.test(x.r)) RR[key] = x.r; if (!TT[key] && x.ct) TT[key] = x.ct; if (!HH[key] && +x.hp) HH[key] = +x.hp; if (!MV[key] && x.mv?.length) MV[key] = x.mv; const v = [...(subs.get(x.p) || ['normal'])]; P[key] = [...new Set((P[key] || []).concat(v))]; };
    const have = new Set((d.cards || []).map(c => numKey(c.localId)));
    const rows = [];
    for (const p of products) {
      const printed = ext(p, 'Number');
      let full = String(p.name || '').trim(); const tags = [];
      if (!printed) {
        // The plain booster pack's picture, for the app's pack log (the shortest "… Booster Pack" name wins).
        // Sealed products (collections, tins, blisters, boxes…), so a purchase can be linked to the real release.
        if (/collection|\bbox\b|\btin\b|blister|bundle|premium|elite trainer|build & battle|\bdeck\b|booster pack|\bkit\b|binder|portfolio|stacking|pin|figure|mini tin|poster|chest|calendar|pack/i.test(full) && !/\bcase\b|display|code card|lot of|\bset of\b|\d+\s*x\b/i.test(full)) {
          const SE = (globalThis.__sealed = globalThis.__sealed || {}), o = (SE[d.id] = SE[d.id] || { n: d.name, l: [] });
          if (!o.l.some(x => x[0] === p.productId)) { const pr = Object.values(mk.get(p.productId) || {})[0]; o.l.push(pr != null ? [p.productId, full, pr] : [p.productId, full]); }
        }
        // Every pack art the set has (plain and sleeved boosters), plain first, so the app can offer a choice.
        if (/\bbooster pack\b/i.test(full) && !/art bundle|code|case|display|blister|\bbox\b|bundle|\d+\s*x\b|lot|set of/i.test(full)) {
          const PI = (globalThis.__packimg = globalThis.__packimg || {}), L = (PI[d.id] = PI[d.id] || []);
          if (!L.some(x => x.p === p.productId)) L.push({ p: p.productId, k: (/sleeved/i.test(full) ? 1000 : 0) + full.length });
        }
        // Basic Energy cards carry no number; special foil ones still belong to the set. Sealed products are skipped.
        if (!ext(p, 'Rarity') || /^none$/i.test(ext(p, 'Rarity')) || !/\benergy\b/i.test(full) || /\b(box|bundle|pack|tin|deck|collection|code|sleeve|binder|case|display)\b/i.test(full)) continue;
        const v = full.replace(/\s*-\s*$/, '');
        rows.push({ n: 'E', k: 'E', energy: v, name: v, tags: [], r: ext(p, 'Rarity'), p: p.productId, m: mk.get(p.productId) });
        continue;
      }
      const n = printed.split('/')[0].trim(), k = numKey(n);
      if (!k) continue;
      for (let m; (m = full.match(/\s*\(([^)]*)\)\s*$/)); full = full.slice(0, m.index)) tags.unshift(m[1].trim());
      const name = full.replace(/\s*-\s*[A-Z]*\d+[a-z]?(\/[A-Z0-9-]+)?\s*$/i, '').trim();
      for (const t of tags) seen(d.id, 'tag: ' + t);
      rows.push({ n, k, name, tags: tags.filter(t => !/^\d+$/.test(t)), r: ext(p, 'Rarity'), ct: ext(p, 'Card Type'), hp: parseInt(ext(p, 'HP')) || 0, mv: movesOf(p), p: p.productId, m: mk.get(p.productId) });
      if (extSample.length < 6 && (ext(p, 'Attack 1') || ext(p, 'CardText'))) extSample.push(`${name}: ${JSON.stringify(p.extendedData).slice(0, 700)}\n    -> ${movesOf(p).join(' | ')}`);
    }
    const perNum = new Map(); for (const x of rows) perNum.set(x.k, (perNum.get(x.k) || 0) + 1);
    if (promo) { const pp = promoCards[d.id] = promoCards[d.id] || new Map(); for (const x of rows) if (!pp.has(x.k) || !x.tags.length) pp.set(x.k, x); }
    const add = (id, o) => (gaps[id] = gaps[id] || []).push(o);
    for (const x of rows) {
      if (x.energy) {
        const key = 'E_' + norm(x.energy).replace(/ /g, '');
        if (have.has(key)) continue; have.add(key); pr(key, x); add(d.id, { n: 'E', v: x.energy, name: x.name, r: x.r, p: x.p });
        continue;
      }
      // A card printed for another set's release (e.g. "(30th Celebration)") also belongs with that set.
      if (promo) for (const t of x.tags) { const o = byName.get(norm(t)); if (o && o.id !== d.id) (related[o.id] = related[o.id] || []).push({ s: d.id, n: x.n, name: x.name, r: x.r, p: x.p, m: x.m }); }
      const tag = x.tags.filter(t => !byName.get(norm(t))).join(' · ');
      if (viaExtra) {
        // A subset the card list doesn't have on its own (e.g. a Classic Collection): keep every card, marked.
        const v = label + (tag ? ' · ' + tag : ''), key = x.k + '_' + norm(v + ' ' + x.name).replace(/ /g, '');
        if (have.has(key)) continue; have.add(key); pr(key, x); add(d.id, { n: x.n, v, name: x.name, r: x.r, p: x.p });
      } else if (!have.has(x.k)) {
        have.add(x.k); pr(x.k, x); add(d.id, { n: x.n, name: x.name, r: x.r, p: x.p });
      } else if (!tag || perNum.get(x.k) === 1) {
        pr(x.k, x); // the listed card itself
      } else if (tag && perNum.get(x.k) > 1 && !/^(reverse|holo|non holo|normal|full art|alternate)/i.test(tag)) {
        // A second version of a listed card (a stamp, a pattern, a store exclusive): its own card.
        const key = x.k + '_' + norm(tag).replace(/ /g, '');
        if (have.has(key)) continue; have.add(key); pr(key, x); add(d.id, { n: x.n, v: tag, name: x.name, r: x.r, p: x.p });
      }
    }
  }
  // Cards in the card list that TCGplayer numbers differently (Radiant Collection "RC1", Classic Collection "CC001",
  // trainer kits sold as one two-deck group): match them by name, so they get TCGplayer's price and picture and aren't listed twice.
  {
    const gkey = x => x.n === 'E' && x.v ? 'E_' + norm(x.v).replace(/ /g, '') : numKey(x.n) + (x.v ? '_' + norm(x.v + (EXTRA_PARTS.test(norm(x.v)) ? ' ' + x.name : '')).replace(/ /g, '') : '');
    const bare = n => norm(String(n).replace(/\s*\([^)]*\)\s*$/, '').replace(/\s*-\s*[A-Z]*\d+[a-z]?(\/[A-Z0-9-]+)?\s*$/i, ''));
    const digits = v => String(v).replace(/\D/g, '').replace(/^0+/, '');
    const take = (x, src) => {
      const pool = gaps[src] || []; let n = 0;
      for (const c of x.cards || []) {
        const k = numKey(c.localId); if (values[x.id]?.[k] || (src === x.id && prints[x.id]?.[k] && imgs[x.id]?.[k])) continue;
        let cs = pool.filter(g => bare(g.name) === norm(c.name) && (src !== x.id || numKey(g.n) !== k || EXTRA_PARTS.test(norm(g.v || '')))); // same number in the same set = a second version, leave it (a subset like Radiant Collection is the card itself)
        const same = cs.filter(g => digits(g.n) === digits(c.localId));
        // Same number wins; a different number only for cards numbered their own way (RC1, CC001), and only when the name is unique.
        cs = same.length ? same : /[a-z]/i.test(c.localId) ? cs : [];
        if (cs.length !== 1) continue;
        const g = cs[0], gk = gkey(g);
        const cp = (M, id) => { if (M[src]?.[gk] != null) (M[id] = M[id] || {})[k] = M[src][gk]; };
        for (const M of [values, imgs, prints, rars, kinds2, hps, mvs]) cp(M, x.id);
        pool.splice(pool.indexOf(g), 1); n++;
      }
      return n;
    };
    let fixed = 0;
    for (const x of detail) if (!x.tp && (x.cards || []).length) fixed += take(x, x.id);
    // Trainer kits: the card list has each half ("XY trainer Kit (Latias)"), TCGplayer one group for both.
    const kitWords = n => norm(n).replace(/^hs /, 'hgss ').split(' ');
    for (const x of detail.filter(x => /^tk-/.test(x.id))) {
      const want = kitWords(x.name);
      const t = detail.find(y => y.tp && want.every(w => kitWords(y.name).includes(w)));
      if (t) fixed += take(x, t.id);
    }
    // A TCGplayer-only set whose cards all found their place in the card list isn't needed on its own.
    for (const t of detail.filter(y => y.tp)) if (prints[t.id] && !(gaps[t.id] || []).length) {
      detail.splice(detail.indexOf(t), 1); tpSets.splice(tpSets.findIndex(z => z.id === t.id), 1);
      for (const M of [gaps, prints, imgs, values, rars, kinds2, hps, mvs]) delete M[t.id];
    }
    io.log(`${fixed} cards matched to TCGplayer by name`);
  }
  // Promos given out with a set (prerelease, blisters, Elite Trainer Boxes, collections), from Bulbapedia's promo lists.
  const PAGES = { mep: 'MEP Black Star Promos (TCG)', svp: 'SVP Black Star Promos (TCG)', swshp: 'SWSH Black Star Promos (TCG)', smp: 'SM Black Star Promos (TCG)' };
  const names = detail.filter(d => !/promo/i.test(d.name) && norm(d.name).length >= 4).map(d => [norm(d.name), d]).sort((a, b) => b[0].length - a[0].length);
  // Bulbapedia doesn't answer the job, so the ones looked up by hand come first (MEP Black Star Promos list, Dec 2026).
  const KNOWN = { mep: { me01: '1-10', me02: '14-22', 'me02.5': '31-36', me03: '64-70', me04: '74-80', me05: '82-88', '30th': '94-110' } };
  for (const [pid, sets] of Object.entries(KNOWN)) {
    const pp = promoCards[pid]; if (!pp) continue;
    for (const [sid, range] of Object.entries(sets)) {
      if (!byId.get(sid)) continue;
      const [a, b] = range.split('-').map(Number);
      for (let i = a; i <= b; i++) { const x = pp.get(String(i)); if (!x) continue; const list = related[sid] = related[sid] || []; if (!list.some(r => r.s === pid && numKey(r.n) === x.k)) list.push({ s: pid, n: x.n, name: x.name, r: x.r, p: x.p, m: x.m }); }
    }
  }
  // Delta Reign's promos aren't numbered on the list yet: match them by name among the newest promos.
  const BYNAME = { me06: ['Masquerain', 'Magmortar', 'Enamorus', 'Kommo-o', 'Kyogre'] };
  for (const [sid, nm] of Object.entries(BYNAME)) {
    const pp = promoCards.mep; if (!pp || !byId.get(sid)) continue;
    for (const x of pp.values()) if (+x.k > 110 && nm.some(n => norm(x.name) === norm(n))) { const list = related[sid] = related[sid] || []; if (!list.some(r => r.s === 'mep' && numKey(r.n) === x.k)) list.push({ s: 'mep', n: x.n, name: x.name, r: x.r, p: x.p, m: x.m }); }
  }
  for (const [pid, page] of Object.entries(PAGES)) {
    const pp = promoCards[pid]; if (!pp) continue;
    const j = await io.get('https://bulbapedia.bulbagarden.net/w/api.php?action=parse&format=json&prop=wikitext&page=' + encodeURIComponent(page));
    const text = j?.parse?.wikitext?.['*'] || '';
    let found = 0;
    for (const row of text.split(/\n\|-/)) {
      const m = row.match(/(?:^|[|\s])(?:SWSH|SM)?(\d{2,3})\s*(?:\||\}\}|$)/m); if (!m) continue;
      const x = pp.get(numKey(m[1])); if (!x) continue;
      const flat = ' ' + norm(row.replace(/\[\[([^\]|]*\|)?([^\]]*)\]\]/g, '$2').replace(/\{\{[^}|]*\|/g, ' ')) + ' ';
      const hit = names.find(([n]) => flat.includes(' ' + n + ' '));
      if (!hit || hit[1].id === pid) continue;
      const list = related[hit[1].id] = related[hit[1].id] || [];
      if (!list.some(r => r.s === pid && numKey(r.n) === x.k)) { list.push({ s: pid, n: x.n, name: x.name, r: x.r, p: x.p, m: x.m }); found++; }
    }
    io.log(`${page}: ${found} promos linked to their sets`);
  }

  // A card-list set that only repeats a subset already folded into its main set (e.g. "30th Classic Collection"): hide it there.
  const folded = {};
  for (const [d, label] of folds) for (const x of detail) if (x.id !== d.id && !prints[x.id] && norm(x.name).includes(norm(label)) && (x.id.startsWith(d.id) || norm(x.name).split(' ')[0] === norm(d.name).split(' ')[0])) folded[x.id] = { into: d.id, v: label };
  // Era and release date of every set, so cards from many sets can be put in order.
  const setinfo = {}; for (const d of detail) { const ab = new Set([d.abbreviation?.official, ...(globalThis.__abbr?.[d.id] || [])].filter(Boolean).map(x => String(x).toUpperCase())); setinfo[d.id] = { s: d.serie?.id || '', sn: d.serie?.name || '', d: d.releaseDate || '' }; if (ab.size) setinfo[d.id].a = [...ab].join(' '); }
  globalThis.__setinfo = setinfo;
  globalThis.__noMatch = detail.filter(d => !prints[d.id]).map(d => `${d.id}\t${d.name}\t${(d.cards || []).length}\t${d.releaseDate || ''}`);
  // A small search index of every card: number -> "name|hp|attack|ability…", so searches can mix name, HP, set, number and attacks.
  const find = {};
  for (const d of detail) {
    const H = hps[d.id] || {}, M = mvs[d.id] || {}, c = {};
    let base = '';
    for (const x of d.cards || []) {
      const k = numKey(x.localId);
      const id = x.id === d.id + '-' + x.localId ? '' : x.id;
      if (!base && x.image) base = x.image.slice(0, x.image.length - String(x.localId).length);
      const tp = imgs[d.id]?.[k] || imgs[d.id.replace(/(sv|tg|gg)$/, '')]?.[k];
      const img = !x.image ? (tp ? 'p' + tp : '-') : x.image === base + x.localId ? '' : x.image;
      c[x.localId] = [x.name, H[k] || '', (M[k] || []).join('~'), id, img].join('|').replace(/\|+$/, '');
    }
    // Cards only TCGplayer lists (secret rares, Classic Collection…): number|version|name|TCGplayer product
    const g = (gaps[d.id] || []).filter(x => x.p).map(x => [x.n, x.v || '', x.name, x.p, x.r && !/^none$/i.test(x.r) ? x.r : ''].join('|').replace(/\|+$/, ''));
    find[d.id] = g.length ? { b: base, c, g } : { b: base, c };
  }
  // One total per set: every card and every version of it (the "master set").
  const counts = {}, report = [];
  for (const d of detail) {
    const P = prints[d.id]; if (!P) continue;
    const keys = new Set((d.cards || []).map(c => numKey(c.localId)));
    for (const x of gaps[d.id] || []) keys.add(numKey(x.n) + (x.v ? '_' + norm(x.v + (EXTRA_PARTS.test(norm(x.v)) ? ' ' + x.name : '')).replace(/ /g, '') : ''));
    let versions = 0; for (const k of keys) versions += (P[k] || ['normal']).length;
    counts[d.id] = { cards: keys.size, versions };
  }
  for (const d of detail.slice(0, 8)) report.push(`${d.releaseDate} ${d.id} ${d.name}: promos ${(related[d.id] || []).length}, card list ${(d.cards || []).length}, filled in ${(gaps[d.id] || []).filter(x => !x.v).length}, second versions/subsets ${(gaps[d.id] || []).filter(x => x.v).length}, cards ${counts[d.id]?.cards}, every version ${counts[d.id]?.versions}\n    seen: ${Object.entries(kinds[d.id] || {}).map(([k, v]) => k + ' ×' + v).join(', ')}`);
  for (const id in gaps) gaps[id].sort((a, b) => numKey(a.n).localeCompare(numKey(b.n), 'en', { numeric: true }));
  io.log(`${Object.keys(gaps).length} sets with missing cards, ${Object.values(gaps).reduce((a, x) => a + x.length, 0)} cards; ${unmatched.length} TCGplayer groups not matched`);
  globalThis.__tp = tpSets;
  report.push('', 'Card text samples:', ...extSample);
  return { gaps, related, prints, imgs, values, rars, kinds2, folded, counts, report, unmatched, matched, find };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { gaps, related, prints, imgs, values, rars, kinds2, folded, counts, report, unmatched, matched, find } = await findGaps();
  await writeFile(new URL('../data/find.json', import.meta.url), JSON.stringify(find) + '\n');
  await writeFile(new URL('../data/tpsets.json', import.meta.url), JSON.stringify((globalThis.__tp || []).map(x => Object.assign(x, { n: counts[x.id]?.cards || 0 })).filter(x => x.n)) + '\n');
  await mkdir(new URL('../data/sets/', import.meta.url), { recursive: true });
  await writeFile(OUT, JSON.stringify({ gaps, related }) + '\n');
  await writeFile(new URL('../data/counts.json', import.meta.url), JSON.stringify(counts) + '\n');
  // When TCGplayer prices were last refreshed, so the app can say how fresh they are (else: when this check ran).
  let pricedAt = new Date().toISOString();
  try { const r = await fetch('https://tcgcsv.com/last-updated.txt'); const t = r.ok ? (await r.text()).trim().replace(/([+-]\d\d)(\d\d)$/, '$1:$2') : ''; const d = Date.parse(t); if (!isNaN(d)) pricedAt = new Date(d).toISOString(); console.log('prices updated', t); } catch (e) {}
  await writeFile(new URL('../data/priced.json', import.meta.url), JSON.stringify({ at: pricedAt }) + '\n');
  await writeFile(new URL('../data/folded.json', import.meta.url), JSON.stringify(folded) + '\n');
  await writeFile(new URL('../data/sealed.json', import.meta.url), JSON.stringify(globalThis.__sealed || {}) + '\n');
  await writeFile(new URL('../data/packimg.json', import.meta.url), JSON.stringify(Object.fromEntries(Object.entries(globalThis.__packimg || {}).map(([k, v]) => [k, v.sort((a, b) => a.k - b.k).slice(0, 8).map(x => x.p)]))) + '\n');
  await writeFile(new URL('../data/setinfo.json', import.meta.url), JSON.stringify(globalThis.__setinfo || {}) + '\n');
  const parents = {}; for (const [sid, list] of Object.entries(related)) for (const r of list) parents[r.s + '-' + r.n] = sid;
  await writeFile(new URL('../data/promo-parents.json', import.meta.url), JSON.stringify(parents) + '\n');
  for (const id of new Set([...Object.keys(imgs), ...Object.keys(prints), ...Object.keys(gaps), ...Object.keys(related)]))
    await writeFile(new URL('../data/sets/' + encodeURIComponent(id) + '.json', import.meta.url), JSON.stringify({ gaps: gaps[id] || [], related: related[id] || [], prints: prints[id] || {}, img: imgs[id] || {}, value: values[id] || {}, rarity: rars[id] || {}, type: kinds2[id] || {}, count: counts[id] || null }) + '\n');
  await writeFile(new URL('../data/unmatched.txt', import.meta.url), unmatched.join('\n') + '\n');
  await writeFile(new URL('../data/matched.txt', import.meta.url), matched.join('\n') + '\n');
  await writeFile(new URL('../data/tcgdex-unmatched.txt', import.meta.url), (globalThis.__noMatch || []).join('\n') + '\n');
  await writeFile(new URL('../data/report.txt', import.meta.url), report.join('\n') + '\n');
}
