/* Shared sample data and behavior for the four design prototypes.
   Each look supplies its own renderer (window.LOOK) and styles. */
(function () {
  const NAMES = "Bulbasaur Ivysaur Venusaur Charmander Charmeleon Charizard Squirtle Wartortle Blastoise Caterpie Metapod Butterfree Weedle Kakuna Beedrill Pidgey Pidgeotto Pidgeot Rattata Raticate Spearow Fearow Ekans Arbok Pikachu Raichu Sandshrew Sandslash Nidoran♀ Nidorina Nidoqueen Nidoran♂ Nidorino Nidoking Clefairy Clefable Vulpix Ninetales Jigglypuff Wigglytuff Zubat Golbat Oddish Gloom Vileplume Paras Parasect Venonat Venomoth Diglett Dugtrio Meowth Persian Psyduck Golduck Mankey Primeape Growlithe Arcanine Poliwag Poliwhirl Poliwrath Abra Kadabra Alakazam Machop Machoke Machamp Bellsprout Weepinbell Victreebel Tentacool Tentacruel Geodude Graveler Golem Ponyta Rapidash Slowpoke Slowbro Magnemite Magneton Farfetch'd Doduo Dodrio Seel Dewgong Grimer Muk Shellder Cloyster Gastly Haunter Gengar Onix Drowzee Hypno Krabby Kingler Voltorb Electrode Exeggcute Exeggutor Cubone Marowak Hitmonlee Hitmonchan Lickitung Koffing Weezing Rhyhorn Rhydon Chansey Tangela Kangaskhan Horsea Seadra Goldeen Seaking Staryu Starmie Mr. Mime Scyther Jynx Electabuzz Magmar Pinsir Tauros Magikarp Gyarados Lapras Ditto Eevee Vaporeon Jolteon Flareon Porygon Omanyte Omastar Kabuto Kabutops Aerodactyl Snorlax Articuno Zapdos Moltres Dratini Dragonair Dragonite Mewtwo Mew".split(' ').map(s => s.replace(' ', ' '));
  const TY = "GGGRRRWWWGGGGGGCCCCCCCDDLLFFDDDDDDPPRRCCDDGGGGGGGFFCCWWFFRRWWWPPPFFFGGGWWFFFRRWWLLCCCWWDDWWPPPFPPWWLLGGFFFFCDDFFCGCWWWWWWPGWLRGCWWWCCWLRCWWFFFCWLRNNNPP";
  const TYPE = { G: 'Grass', R: 'Fire', W: 'Water', L: 'Lightning', P: 'Psychic', F: 'Fighting', D: 'Darkness', C: 'Colorless', N: 'Dragon' };
  const COLOR = { Grass: 'Green', Fire: 'Red', Water: 'Blue', Lightning: 'Yellow', Psychic: 'Purple', Fighting: 'Brown', Darkness: 'Dark', Colorless: 'Colorless', Dragon: 'Dragon' };
  const DEX = NAMES.map((n, i) => ({ n: i + 1, name: n, type: TYPE[TY[i]] }));
  const dexOf = name => { const b = name.replace(/ ex$/, ''); const i = NAMES.indexOf(b); return i < 0 ? 0 : i + 1; };
  const sprite = n => `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${n}.png`;

  const BASE = "Alakazam Blastoise Chansey Charizard Clefairy Gyarados Hitmonchan Machamp Magneton Mewtwo Nidoking Ninetales Poliwrath Raichu Venusaur Zapdos Beedrill Dragonair Dugtrio Electabuzz Electrode Pidgeotto Arcanine Charmeleon Dewgong Dratini Farfetch'd Growlithe Haunter Ivysaur Jynx Kadabra Kakuna Machoke Magikarp Magmar Nidorino Poliwhirl Porygon Raticate Seel Wartortle Abra Bulbasaur Caterpie Charmander Diglett Doduo Drowzee Gastly Koffing Machop Magnemite Metapod Nidoran♂ Onix Pidgey Pikachu Poliwag Ponyta Rattata Sandshrew Squirtle Starmie Staryu Tangela Voltorb Vulpix Weedle".split(' ');
  const JUNGLE = "Clefable Electrode Flareon Jolteon Kangaskhan Mr. Mime Nidoqueen Pidgeot Pinsir Scyther Snorlax Vaporeon Venomoth Victreebel Vileplume Wigglytuff".replace('Mr. Mime', 'Mr.Mime').split(' ').map(s => s.replace('Mr.Mime', 'Mr. Mime'));
  const EX151 = [3, 6, 9, 24, 38, 40, 65, 76, 115, 124, 145, 151];

  const SETS = [
    { id: 'sv03.5', code: 'MEW', name: '151', series: 'Scarlet & Violet Series', year: 2023, total: 151 },
    { id: 'base2', code: 'JU', name: 'Jungle', series: 'WOTC era', year: 1999, total: 16, note: 'Holo cards only in this sample' },
    { id: 'base1', code: 'BS', name: 'Base Set', series: 'WOTC era', year: 1999, total: 69, note: 'Cards 1 to 69 in this sample' },
  ];
  const CARDS = [];
  const price = (rar, n) => +(rar === 'Holo Rare' ? 20 + (n * 37 % 60) : rar === 'Double Rare' ? 4 + (n * 13 % 30) : rar === 'Rare' ? 3 + (n % 5) : rar === 'Uncommon' ? 0.6 + (n % 4) * 0.3 : 0.25 + (n % 3) * 0.15).toFixed(2);
  NAMES.forEach((nm, i) => { const n = i + 1, ex = EX151.includes(n); const rar = ex ? 'Double Rare' : n % 3 ? 'Common' : 'Uncommon'; CARDS.push({ id: 'sv03.5-' + n, set: 'sv03.5', num: String(n).padStart(3, '0'), name: nm + (ex ? ' ex' : ''), dex: n, type: DEX[i].type, rarity: rar, prints: ex ? ['Holo'] : ['Regular', 'Reverse holo'], price: n === 6 ? 38 : n === 151 ? 12 : price(rar, n), img: `https://assets.tcgdex.net/en/sv/sv03.5/${String(n).padStart(3, '0')}/low.webp`, artist: ['Mitsuhiro Arita', 'Kouki Saitou', 'Saya Tsuruta', 'Naoki Saito', 'Akira Komayama'][n % 5] }); });
  JUNGLE.forEach((nm, i) => { const n = i + 1, d = dexOf(nm); CARDS.push({ id: 'base2-' + n, set: 'base2', num: String(n), name: nm, dex: d, type: DEX[d - 1].type, rarity: 'Holo Rare', prints: ['Holo', '1st edition'], price: price('Holo Rare', n + 7), img: `https://assets.tcgdex.net/en/base/base2/${n}/low.webp`, artist: ['Ken Sugimori', 'Mitsuhiro Arita', 'Kagemaru Himeno'][n % 3] }); });
  BASE.forEach((nm, i) => { const n = i + 1, d = dexOf(nm); const rar = n <= 16 ? 'Holo Rare' : n <= 22 ? 'Rare' : n <= 42 ? 'Uncommon' : 'Common'; CARDS.push({ id: 'base1-' + n, set: 'base1', num: String(n), name: nm, dex: d, type: DEX[d - 1].type, rarity: rar, prints: rar === 'Holo Rare' ? ['Holo', '1st edition'] : ['Regular', '1st edition'], price: n === 4 ? 310 : n === 2 ? 95 : n === 15 ? 70 : price(rar, n), img: `https://assets.tcgdex.net/en/base/base1/${n}/low.webp`, artist: ['Mitsuhiro Arita', 'Ken Sugimori', 'Kagemaru Himeno', 'Keiji Kinebuchi'][n % 4] }); });
  const BYID = Object.fromEntries(CARDS.map(c => [c.id, c]));
  const SETBY = Object.fromEntries(SETS.map(s => [s.id, s]));

  const SEED = ['base1-4', 'base1-2', 'base1-15', 'base1-58', 'base1-46', 'base1-63', 'base1-44', 'base1-24', 'base1-42', 'base1-30', 'base1-10', 'base1-35', 'base1-60', 'base1-68', 'base2-11', 'base2-3', 'base2-12', 'sv03.5-1', 'sv03.5-4', 'sv03.5-6', 'sv03.5-7', 'sv03.5-25', 'sv03.5-25', 'sv03.5-26', 'sv03.5-133', 'sv03.5-134', 'sv03.5-135', 'sv03.5-136', 'sv03.5-143', 'sv03.5-151', 'sv03.5-150', 'sv03.5-94', 'sv03.5-92', 'sv03.5-93', 'sv03.5-37', 'sv03.5-38', 'sv03.5-129', 'sv03.5-130', 'sv03.5-131', 'sv03.5-147', 'sv03.5-148', 'sv03.5-52', 'sv03.5-54', 'sv03.5-39', 'sv03.5-35', 'sv03.5-16', 'sv03.5-17', 'sv03.5-2', 'sv03.5-5', 'sv03.5-8', 'sv03.5-63', 'sv03.5-10'];

  const KEY = 'drawerlook.' + (document.documentElement.dataset.look || 'x');
  let S;
  function fresh() {
    const copies = {};
    SEED.forEach((id, i) => { (copies[id] = copies[id] || []).push({ print: BYID[id].prints[i % 3 === 0 && BYID[id].prints[1] ? 1 : 0], cond: 'NM', spare: i % 9 === 4, at: Date.now() - (SEED.length - i) * 3600e3 }); });
    return { copies, hearts: ['base1-4', 'sv03.5-151', 'base2-11'], wants: ['base1-16', 'sv03.5-149', 'sv03.5-9'], face: {}, binders: [{ id: 'b1', name: 'Fire cards', rule: { k: 'color', v: 'Fire' } }, { id: 'b2', name: 'Favorites', rule: { k: 'heart' } }], introSeen: false, view: {} };
  }
  try { S = JSON.parse(localStorage.getItem(KEY)) || fresh(); } catch (e) { S = fresh(); }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} };

  const count = id => (S.copies[id] || []).length;
  const owned = () => CARDS.filter(c => count(c.id));
  const ownedIn = sid => CARDS.filter(c => c.set === sid && count(c.id));
  const setCards = sid => CARDS.filter(c => c.set === sid);
  const worthOf = list => list.reduce((t, c) => t + count(c.id) * c.price, 0);
  const money = v => '$' + (v >= 100 ? Math.round(v).toLocaleString() : v.toFixed(2));
  const found = n => CARDS.some(c => c.dex === n && count(c.id));
  const faceOf = n => { const f = S.face[n]; if (f && count(f)) return BYID[f]; const mine = CARDS.filter(c => c.dex === n && count(c.id)); mine.sort((a, b) => b.price - a.price); return mine[0]; };
  const cardsOf = n => CARDS.filter(c => c.dex === n);
  const hearted = id => S.hearts.includes(id);
  const wanted = id => S.wants.includes(id);
  const recent = () => Object.entries(S.copies).flatMap(([id, l]) => l.map(x => ({ id, at: x.at || 0 }))).sort((a, b) => b.at - a.at).map(x => BYID[x.id]).filter((c, i, a) => a.indexOf(c) === i).slice(0, 8);
  const binderCards = b => { const r = b.rule; return owned().filter(c => r.k === 'heart' ? hearted(c.id) : r.k === 'color' ? c.type === r.v : r.k === 'pick' ? (b.ids || []).includes(c.id) : true); };
  const spares = () => owned().filter(c => (S.copies[c.id] || []).some(x => x.spare));
  const doubles = () => owned().filter(c => count(c.id) > 1);

  function search(q) {
    q = q.trim().toLowerCase(); if (!q) return [];
    const words = q.split(/\s+/);
    return CARDS.filter(c => {
      const set = SETBY[c.set];
      return words.every(w => {
        const m = w.match(/^0*(\d+)(?:\/\d+)?$/);
        if (m) return String(+c.num) === m[1];
        return c.name.toLowerCase().includes(w) || set.name.toLowerCase().includes(w) || set.code.toLowerCase() === w || COLOR[c.type].toLowerCase() === w || c.type.toLowerCase() === w;
      });
    }).slice(0, 60);
  }

  let undoStack = [];
  const A = {
    add(id, print, cond) { const c = BYID[id]; (S.copies[id] = S.copies[id] || []).push({ print: print || S.nextPrint || c.prints[0], cond: cond || S.nextCond || 'NM', at: Date.now() }); S.wants = S.wants.filter(x => x !== id); undoStack.push(id); save(); toast(`${c.name} added. You have ${count(id)}.`, true); },
    sub(id) { const l = S.copies[id]; if (!l || !l.length) return; l.pop(); if (!l.length) delete S.copies[id]; save(); toast(`Removed ${BYID[id].name}.`); },
    undo() { const id = undoStack.pop(); if (id) { const l = S.copies[id]; l && l.pop(); if (l && !l.length) delete S.copies[id]; save(); toast('Undone.'); } },
    heart(id) { if (hearted(id)) { S.hearts = S.hearts.filter(x => x !== id); if (!count(id)) S.wants = S.wants.filter(x => x !== id); } else { S.hearts.push(id); if (!count(id) && !wanted(id)) { S.wants.push(id); toast('Added to your wish list.'); } } save(); },
    face(id) { S.face[BYID[id].dex] = id; save(); toast('Now showing in your Pokédex.'); },
    lastCopy(id, k, v) { const l = S.copies[id]; if (l && l.length) l[l.length - 1][k] = v; if (k === 'print') S.nextPrint = v; if (k === 'cond') S.nextCond = v; save(); },
    spare(id) { const l = S.copies[id]; if (l && l.length) { const x = l.find(y => !y.spare) || l[0]; x.spare = !x.spare; save(); } },
    reset() { S = fresh(); S.introSeen = true; save(); toast('Sample cards reset.'); },
  };

  /* Card picture: the real card from TCGdex, with a drawn stand-in if it can't load. */
  function pic(c, cls) {
    return `<span class="pic ${cls || ''}" data-type="${c.type}"><img loading="lazy" src="${c.img}" alt="${esc(c.name)}" onerror="this.parentNode.classList.add('noimg');this.remove()"><span class="stand"><span class="sw"><img loading="lazy" src="${sprite(c.dex)}" alt=""></span><span class="sl1"></span><span class="sl2"></span><span class="sl3"></span></span></span>`;
  }
  const esc = s => String(s).replace(/[&<>"]/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[m]);

  let toastT;
  function toast(msg, undo) {
    let t = document.getElementById('toast'); if (!t) { t = document.createElement('div'); t.id = 'toast'; document.body.appendChild(t); }
    t.innerHTML = `<span>${esc(msg)}</span>${undo ? '<button data-act="undo">Undo</button>' : ''}`; t.className = 'show';
    clearTimeout(toastT); toastT = setTimeout(() => t.className = '', 3200);
  }

  /* Stand-in card, used only when the real card picture can't load: a plain card shape, no words. */
  const SC = { Grass: '#9cc98a', Fire: '#ef9a74', Water: '#8db8e3', Lightning: '#f2d65a', Psychic: '#c39ad8', Fighting: '#d19a6e', Darkness: '#7d8288', Colorless: '#d9d6cf', Dragon: '#cdb46a' };
  const st = document.createElement('style');
  st.textContent = `html .pic.noimg .stand{display:block;position:absolute;inset:0;padding:5.5%;background:#f2c53d;border-radius:4.5%/3.2%;border:0;overflow:hidden}
  html .pic.noimg .stand .sw{display:block;position:absolute;left:8%;right:8%;top:11%;height:42%;background:#fff;border:1.5px solid #00000030;box-shadow:inset 0 0 0 2px #ffffff80;overflow:hidden}
  html .pic.noimg .stand .sw img{width:100%;height:100%;object-fit:contain;filter:none!important;opacity:1!important;padding:6%}
  html .pic.noimg .stand:before{content:'';position:absolute;left:8%;right:8%;top:4.5%;height:4.5%;background:#ffffff8c;border-radius:2px}
  html .pic.noimg .stand .sl1,html .pic.noimg .stand .sl2,html .pic.noimg .stand .sl3{position:absolute;left:10%;height:3.2%;background:#00000024;border-radius:2px}
  html .pic.noimg .stand .sl1{top:62%;right:30%}html .pic.noimg .stand .sl2{top:70%;right:14%}html .pic.noimg .stand .sl3{top:84%;right:50%}
  html .pic.noimg .stand:after{content:'';position:absolute;inset:4.5%;border-radius:3%;background:var(--sc);z-index:-1}
  html .pic.noimg{background:#f2c53d}
  html .pic.noimg .stand{isolation:isolate}
  ${Object.entries(SC).map(([t, c]) => `html .pic.noimg[data-type=${t}] .stand{--sc:${c}}`).join('')}`;
  document.head.appendChild(st);
  const D = { DEX, CARDS, SETS, BYID, SETBY, COLOR, TYPE, sprite, get S() { return S; } };
  const H = { count, owned, ownedIn, setCards, worthOf, money, found, faceOf, cardsOf, hearted, wanted, recent, binderCards, spares, doubles, search, pic, esc, toast };
  const HELP = [
    ['Pokédex', 'Shows your card for each Pokémon you have. Tap a Pokémon to see all its cards.'],
    ['Add cards', 'Tap Add. Scan a card, search, or pick from a set.'],
    ['Tap a card', 'Use + and − to change how many you have. Choose the print and condition below.'],
    ['Favorites', 'Tap ♥ to save a favorite. If you don’t own the card, it’s added to Trade > Wants.'],
    ['Binder', 'All your cards, your own binders, and a binder for each set. Type a name to find a card.'],
    ['Sets', 'Your sets are listed first. Faded cards are ones you don’t have.'],
    ['Prices', 'Estimated ungraded prices. Totals include duplicates. Prices in this sample are made up.'],
  ];
  const NOTE = 'Design preview with sample cards. Changes here don’t affect your real collection.';

  /* Router and events */
  const route = () => { const [v, a] = (location.hash.slice(1) || 'dex').split('/'); return { v, a: a && decodeURIComponent(a) }; };
  function draw() {
    const r = route(); const L = window.LOOK;
    const fn = L[r.v] || L.dex;
    document.getElementById('app').innerHTML = L.shell(fn(r.a), r.v === 'mon' ? 'dex' : r.v === 'set' ? 'sets' : r.v);
    drawPeek();
    if (!S.introSeen) intro();
    L.after && L.after(r);
    const v = document.querySelector('video[data-cam]');
    if (v) startCam(v); else stopCam();
  }
  let stream;
  function stopCam() { if (stream) { stream.getTracks().forEach(t => t.stop()); stream = null; } }
  function startCam(v) {
    const fail = () => v.closest('[data-camwrap]') && v.closest('[data-camwrap]').classList.add('nocam');
    if (stream) { v.srcObject = stream; v.play().catch(() => {}); return; }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return fail();
    navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false }).then(s => { stream = s; v.srcObject = s; v.play().catch(() => {}); }).catch(fail);
  }
  function drawPeek() {
    let p = document.getElementById('peek');
    if (!S.peek) { if (p) p.remove(); document.body.classList.remove('peeking'); return; }
    if (!p) { p = document.createElement('div'); p.id = 'peek'; document.body.appendChild(p); }
    p.innerHTML = window.LOOK.peek(BYID[S.peek]); document.body.classList.add('peeking');
  }
  function intro() { let s = document.getElementById('sheet'); if (s) return; s = document.createElement('div'); s.id = 'sheet'; s.innerHTML = window.LOOK.intro(NOTE); document.body.appendChild(s); }
  function sheet(html) { let s = document.getElementById('sheet'); if (!s) { s = document.createElement('div'); s.id = 'sheet'; document.body.appendChild(s); } s.innerHTML = html; }
  function closeSheet() { const s = document.getElementById('sheet'); if (s) s.remove(); }

  document.addEventListener('click', e => {
    const b = e.target.closest('[data-act]'); if (!b) return;
    const d = b.dataset, act = d.act;
    if (act === 'go') { S.peek = null; location.hash = d.to; return; }
    if (act === 'peek') { S.peek = d.id; drawPeek(); return; }
    if (act === 'close') { S.peek = null; drawPeek(); draw(); return; }
    if (act === 'add') { A.add(d.id); }
    else if (act === 'sub') A.sub(d.id);
    else if (act === 'undo') A.undo();
    else if (act === 'heart') A.heart(d.id);
    else if (act === 'face') A.face(d.id);
    else if (act === 'print') A.lastCopy(d.id, 'print', d.v);
    else if (act === 'cond') A.lastCopy(d.id, 'cond', d.v);
    else if (act === 'spare') A.spare(d.id);
    else if (act === 'view') { S.view[d.k] = d.v; save(); }
    else if (act === 'intro-ok') { S.introSeen = true; save(); closeSheet(); return; }
    else if (act === 'help') { sheet(window.LOOK.help(HELP, NOTE)); return; }
    else if (act === 'sheet-close') { closeSheet(); return; }
    else if (act === 'reset') { A.reset(); closeSheet(); }
    else if (act === 'scan') { const pool = CARDS.filter(c => c.set !== 'base2'); const c = pool[(Date.now() / 7 | 0) % pool.length]; A.add(c.id); S.peek = c.id; }
    else if (act === 'zoom') { sheet(window.LOOK.zoom(BYID[d.id])); return; }
    else return window.LOOK.act && window.LOOK.act(act, d, b);
    draw();
  });
  document.addEventListener('input', e => {
    const t = e.target; if (!t.dataset.q) return;
    const out = document.getElementById(t.dataset.q); if (!out) return;
    out.innerHTML = window.LOOK.results(search(t.value), t.value);
  });
  window.addEventListener('hashchange', () => { window.scrollTo(0, 0); draw(); });
  window.DRAWER = { D, H, A, HELP, NOTE, draw, sheet, closeSheet, save };
  document.addEventListener('DOMContentLoaded', draw);
})();
