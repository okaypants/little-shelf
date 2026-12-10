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
const groupBase = n => norm(String(n).replace(/^[A-Za-z0-9 .&-]{1,12}:\s*/, ''));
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
  const byName = new Map();
  for (const d of detail) { const k = norm(d.name); if (!byName.has(k)) byName.set(k, d); }

  const gaps = {}, unmatched = [];
  const ordered = groups.slice().sort((a, b) => String(b.publishedOn || '').localeCompare(String(a.publishedOn || '')));
  for (const g of ordered) {
    const base = groupBase(g.name);
    if (/\b(code card|jumbo|deck exclusive|prerelease|world championship)\b/.test(base)) continue;
    const mainName = base.replace(EXTRA_PARTS, '').trim();
    const d = byName.get(base) || byName.get(mainName);
    if (!d) { unmatched.push(g.name); continue; }
    const products = (await io.get(TCGCSV + g.groupId + '/products'))?.results || [];
    await (io.pause || wait)(250);
    const have = new Set((d.cards || []).map(c => numKey(c.localId)));
    const haveName = new Map((d.cards || []).map(c => [numKey(c.localId), norm(c.name)]));
    for (const p of products) {
      const printed = ext(p, 'Number');
      if (!printed) continue; // sealed products, code cards
      const n = printed.split('/')[0].trim();
      const k = numKey(n);
      if (!k || have.has(k)) continue;
      const name = String(p.name || '').replace(/\s*-\s*[A-Z]*\d+\/?[A-Z]*\d*\s*$/i, '').replace(/\s*\((?:[^)]*)\)\s*$/, '').trim();
      (gaps[d.id] = gaps[d.id] || []).push({ n, name, r: ext(p, 'Rarity'), p: p.productId });
      have.add(k); haveName.set(k, norm(name));
    }
  }
  for (const id in gaps) gaps[id].sort((a, b) => numKey(a.n).localeCompare(numKey(b.n), 'en', { numeric: true }));
  io.log(`${Object.keys(gaps).length} sets with missing cards, ${Object.values(gaps).reduce((a, x) => a + x.length, 0)} cards; ${unmatched.length} TCGplayer groups not matched`);
  return { gaps, unmatched };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { gaps, unmatched } = await findGaps();
  await mkdir(new URL('../data/', import.meta.url), { recursive: true });
  await writeFile(OUT, JSON.stringify({ gaps }) + '\n');
  await writeFile(new URL('../data/unmatched.txt', import.meta.url), unmatched.join('\n') + '\n');
}
