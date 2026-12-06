// Video Section lookup helper: a tiny Cloudflare Worker.
// It asks the UPCitemdb product database about a disc barcode on the app's behalf,
// because that database doesn't answer web pages directly.
// Only answers pages on okaypants.github.io, and only for barcodes.

const ALLOWED = ['https://okaypants.github.io'];

export default {
  async fetch(request) {
    const origin = request.headers.get('Origin') || '';
    const cors = {
      'Access-Control-Allow-Origin': ALLOWED.includes(origin) ? origin : ALLOWED[0],
      'Access-Control-Allow-Methods': 'GET',
      'Vary': 'Origin',
    };
    if (request.method === 'OPTIONS') return new Response(null, { headers: cors });
    const json = (body, status = 200, extra = {}) => new Response(body, { status, headers: { ...cors, 'Content-Type': 'application/json', ...extra } });

    const upc = (new URL(request.url).searchParams.get('upc') || '').replace(/\D/g, '');
    if (!/^\d{8,14}$/.test(upc)) return json('{"error":"not a barcode"}', 400);

    // remember answers for a month so repeat scans don't use up the daily limit
    const key = new Request('https://lookup.cache/upc/' + upc);
    try { const hit = await caches.default.match(key); if (hit) return json(await hit.text()); } catch (e) {}

    const r = await fetch('https://api.upcitemdb.com/prod/trial/lookup?upc=' + upc, { headers: { Accept: 'application/json' } });
    const body = await r.text();
    if (r.ok) { try { await caches.default.put(key, new Response(body, { headers: { 'Cache-Control': 'max-age=2592000' } })); } catch (e) {} }
    return json(body, r.status);
  },
};
