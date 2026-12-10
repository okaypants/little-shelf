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
  'base set shadowless': 'base set', 'black and white': 'black and white', 'diamond and pearl': 'diamond and pearl',
  'ruby and sapphire': 'ruby and sapphire', 'firered and leafgreen': 'firered and leafgreen', 'team magma vs team aqua': 'team magma vs team aqua',
};
// Promo groups, by the card list's set id
const PROMO = [[/scarlet and violet promo/, 'svp'], [/sword and shield promo/, 'swshp'], [/^sm promos?$/, 'smp'], [/^xy promos?$/, 'xyp'],
  [/black and white promos?/, 'bwp'], [/hgss promos?/, 'hgssp'], [/diamond and pearl promos?/, 'dpp'], [/nintendo promos?/, 'np'],
  [/wotc promo/, 'basep'], [/mega evolution promo/, 'mep']];
const EXTRA_PARTS = /\b(trainer gallery|galarian gallery|shiny vault|radiant collection|classic collection)\b/;
const numKey = v => String(v || '').toUpperCase().replace(/\s+/g, '').replace(/^([A-Z]*)0+(?=\d)/, '$1');
const ext = (p, k) => (p.extendedData || []).find(x => x.name === k)?.value || '';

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
  const matched = [];

  const gaps = {}, unmatched = [];
  const ordered = groups.slice().sort((a, b) => String(b.publishedOn || '').localeCompare(String(a.publishedOn || '')));
  for (const g of ordered) {
    const base = groupBase(g.name);
    if (/\b(code card|jumbo|deck exclusive|prerelease|world championship)\b/.test(base)) continue;
    const mainName = base.replace(EXTRA_PARTS, '').trim();
    const promo = PROMO.find(([re]) => re.test(base));
    const d = (promo && byId.get(promo[1])) || byName.get(base) || byName.get(ALIAS[base]) || byName.get(mainName) || byName.get(ALIAS[mainName]) || byName.get(base.replace(/ base set$/, ''));
    if (!d) { unmatched.push(g.name); continue; }
    matched.push(g.name + ' -> ' + d.id + ' ' + d.name);
    const products = (await io.get(TCGCSV + g.groupId + '/products'))?.results || [];
    await (io.pause || wait)(250);
    const have = new Set((d.cards || []).map(c => numKey(c.localId)));
    const haveName = new Map((d.cards || []).map(c => [numKey(c.localId), norm(c.name)]));
    for (const p of products) {
      const printed = ext(p, 'Number');
      if (!printed) continue; // sealed products, code cards
      const n = printed.split('/')[0].trim();
      const k = numKey(n);
      if (!k) continue;
      const full = String(p.name || '').replace(/\s*-\s*[A-Z]*\d+\/?[A-Z]*\d*\s*$/i, '').trim();
      const tag = (full.match(/\(([^)]*)\)\s*$/) || [])[1] || '';
      const name = full.replace(/\s*\([^)]*\)\s*$/, '').trim();
      if (!have.has(k)) {
        (gaps[d.id] = gaps[d.id] || []).push({ n, name, r: ext(p, 'Rarity'), p: p.productId });
        have.add(k); haveName.set(k, norm(name));
      } else if (tag && !/^(reverse|holo|non holo|normal)/i.test(tag)) {
        // A stamped or special version of a card that's listed: keep it as its own card.
        const v = k + '_' + norm(tag).replace(/ /g, '');
        if (have.has(v)) continue;
        (gaps[d.id] = gaps[d.id] || []).push({ n, v: tag, name, r: ext(p, 'Rarity'), p: p.productId });
        have.add(v);
      }
    }
  }
  for (const id in gaps) gaps[id].sort((a, b) => numKey(a.n).localeCompare(numKey(b.n), 'en', { numeric: true }));
  io.log(`${Object.keys(gaps).length} sets with missing cards, ${Object.values(gaps).reduce((a, x) => a + x.length, 0)} cards; ${unmatched.length} TCGplayer groups not matched`);
  return { gaps, unmatched, matched };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { gaps, unmatched, matched } = await findGaps();
  await mkdir(new URL('../data/', import.meta.url), { recursive: true });
  await writeFile(OUT, JSON.stringify({ gaps }) + '\n');
  await writeFile(new URL('../data/unmatched.txt', import.meta.url), unmatched.join('\n') + '\n');
  await writeFile(new URL('../data/matched.txt', import.meta.url), matched.join('\n') + '\n');
}
