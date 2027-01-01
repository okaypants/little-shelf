// Chinese Gem Pack cards (Simplified Chinese, CBB1C, CBB2C, …): names, numbers, pictures and prices from PriceCharting.
// Writes card-section/data/gems.json: { sets: [{ id, vol, name, code, date, cards: [{ n, name, v, img, p }] }], at }
import { writeFile } from 'node:fs/promises';

const BASE = 'https://www.pricecharting.com/console/pokemon-chinese-gem-pack';
const UA = { 'User-Agent': 'Mozilla/5.0 (card list for a personal collection app)', 'Accept': 'text/html,application/json' };
const PROBE = process.argv.includes('--probe');

const get = async (url, opt = {}) => { const r = await fetch(url, { headers: UA, ...opt }); return { status: r.status, text: await r.text() }; };
const unent = s => s.replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').trim();

function rows(html) {
  const out = [];
  for (const m of html.matchAll(/<tr[^>]*id="product-(\d+)"[\s\S]*?<\/tr>/g)) {
    const tr = m[0];
    const a = tr.match(/<td class="title"[\s\S]*?<a href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/);
    const img = tr.match(/<img[^>]*src="([^"]+)"/);
    const price = tr.match(/<td class="price numeric used_price"[\s\S]*?<span class="js-price">\s*\$([\d,.]+)/);
    if (!a) continue;
    out.push({ id: +m[1], href: a[1], title: unent(a[2].replace(/<[^>]+>/g, '')), img: img ? img[1] : '', price: price ? +price[1].replace(/,/g, '') : null });
  }
  return out;
}

async function volume(v) {
  const url = v === 1 ? BASE : `${BASE}-${v}`;
  const first = await get(url + '?sort=&view=table');
  if (PROBE) { console.log('VOL', v, first.status, first.text.length); if (v === 1) { const i = first.text.indexOf('product-'); console.log(first.text.slice(Math.max(0, i - 400), i + 2500)); const j = first.text.search(/cursor/i); console.log('CURSOR AT', j, first.text.slice(Math.max(0, j - 600), j + 600)); } }
  if (first.status !== 200) return null;
  const all = rows(first.text), seen = new Set(all.map(x => x.id));
  // More rows come 50 at a time.
  for (let cursor = 50, i = 0; i < 20; i++, cursor += 50) {
    const r = await get(url + `?sort=&view=table&cursor=${cursor}&format=json`);
    if (PROBE && i === 0) console.log('JSON', r.status, r.text.slice(0, 1500));
    let got = [];
    try { const j = JSON.parse(r.text); got = (j.products || []).map(p => ({ id: +p.id, href: p.url || '', title: unent(String(p.productName || p.product_name || '')), img: p.imageUri || p.image || '', price: p.price1 != null ? +String(p.price1).replace(/[$,]/g, '') || null : null })); } catch (e) { got = rows(r.text); }
    got = got.filter(x => x.id && !seen.has(x.id)); if (!got.length) break;
    got.forEach(x => { seen.add(x.id); all.push(x); });
  }
  return { url, all };
}

if (PROBE) {
  const W = 'https://bulbapedia.bulbagarden.net/w/api.php?format=json&';
  for (const v of [1, 7]) {
    const t = `Gem_Pack_Vol._${v}_(ATCG)`;
    const r = await get(`https://bulbapedia.bulbagarden.net/w/index.php?title=${t}&action=raw`);
    const i = r.text.indexOf('== Card list');
    console.log('RAW', v, r.status, r.text.slice(i, i + 5000).replace(/\n/g, ' | '));
    const f = await get(W + `action=query&generator=categorymembers&gcmtitle=Category:Gem_Pack_Vol._${v}&gcmtype=file&gcmlimit=500&prop=imageinfo&iiprop=url&iiurlwidth=300`);
    console.log('FILES', v, f.status, f.text.slice(0, 2500));
  }
  const r8 = await get('https://bulbapedia.bulbagarden.net/w/index.php?title=Gem_Pack_Vol._8_(ATCG)&action=raw'); console.log('VOL8', r8.status, r8.text.slice(0, 600).replace(/\n/g, ' | '));
  process.exit(0);
}
const sets = [];
for (let v = 1; v <= 12; v++) {
  const r = await volume(v).catch(e => { console.log('vol', v, e.message); return null; });
  if (!r) { if (v > 8) break; continue; }
  const cards = [];
  for (const x of r.all) {
    const m = x.title.match(/^(.*?)\s*(?:\[([^\]]+)\])?\s*#\s*([\w-]+)\s*$/);
    if (!m) continue; // sealed products have no number
    cards.push({ n: m[3], name: m[1].trim(), v: m[2] || '', img: x.img, p: x.price, pc: x.id });
  }
  console.log(`Gem Pack Vol. ${v}: ${cards.length} cards (${r.all.length} rows)`);
  if (PROBE) console.log(JSON.stringify(cards.slice(0, 5)));
  if (cards.length) sets.push({ id: `gem${v}`, vol: v, code: `CBB${v}C`, name: `Gem Pack Vol. ${v}`, cards });
}
if (!PROBE && sets.length) await writeFile(new URL('../data/gems.json', import.meta.url), JSON.stringify({ at: new Date().toISOString(), sets }) + '\n');
