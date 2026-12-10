{
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const GROUPS=[['genre','Genre','literary, memoir, crime'],['theme','Themes','grief, labor, found family'],['setting','Setting','Ireland, 1980s, small town'],['mood','Mood','cozy, winter, angry'],['other','Other tags','book club, gift idea']];

// library number (Dewey): 8x1 poetry, 8x2 drama, 8x3 fiction, other numbers nonfiction
function ddcSec(ddc,subj){const m=String(ddc||'').match(/^(\d{3})/);if(m){const n=+m[1];if(n>=800&&n<900){const k=n%10;if(k===1)return'Poetry';if(k===2)return'Drama';if(k===3)return'Fiction'}return'Nonfiction'}
 subj=subj||'';if(/\bpoetry\b/.test(subj))return'Poetry';if(/\bdrama\b|\bplays\b/.test(subj))return'Drama';if(/\bfiction\b/.test(subj)&&!/nonfiction/.test(subj))return'Fiction';return''}
const lccTidy=v=>{const m=String(v||'').match(/^([A-Z]+)-0*(\d+)\.(\d*?)0*(?:\.(.*))?$/);return m?(m[1]+m[2]+(m[3]?'.'+m[3]:'')+(m[4]?' .'+m[4].replace(/^\./,''):'')).trim():String(v||'').trim()};
const lccKey=b=>{const m=String(b.lcc||'').toUpperCase().match(/^([A-Z]{1,3})\s*(\d+(?:\.\d+)?)\s*(.*)$/);return m?m[1].padEnd(3,' ')+String(parseFloat(m[2]).toFixed(4)).padStart(10,'0')+m[3]:null};
const ddcNum=b=>{const m=String(b.ddc||'').match(/\d{3}(\.\d+)?/);return m?parseFloat(m[0]):null};
const libKey=(b,sys)=>{if(sys==='lc'){const k=lccKey(b);return k?'0'+k:(secOf(b)==='Fiction'?'1':'2')+last(b.author)+'|'+b.title.toLowerCase()}const n=ddcNum(b);return n!=null?'0'+String(n.toFixed(4)).padStart(9,'0'):(secOf(b)==='Fiction'?'1':'2')+last(b.author)+'|'+b.title.toLowerCase()};
// ---- bookshop sections: section > genre > form (lists live in words.js) ----
const SECS=Object.keys(CATEGORIES);
const SECGUESS=[['Poetry',/\bpoe(m|try|tic)|haiku|tanka/],['Drama',/\b(play|plays|drama|screenplay)\b/],['Nonfiction',/memoir|biograph|nonfiction|non-fiction|essay|history|politic|philosoph|criticism|journalism|true crime|science|nature writing|travel writing|cook|sport|football|design|craft|relig|theolog|zen|buddh|aesthetic|spiritual/],['Fiction',/fiction|novel|novella|stories|fantasy|mystery|crime|thriller|romance|horror|sci-?fi|classic|fable|fairy/]];
function secOf(b){if(b.sec)return b.sec;if(b.type==='journal')return'';const ds=b.ddc&&ddcSec(b.ddc);if(ds)return ds;const g=((b.tags||{}).genre||[]).join(' ').toLowerCase();for(const[k,re]of SECGUESS)if(re.test(g)&&CATEGORIES[k])return k;return''}
function formOf(b){if(b.form)return b.form;const g=((b.tags||{}).genre||[]).map(x=>x.toLowerCase());const c=CATEGORIES[secOf(b)];return c&&c.forms.find(f=>g.includes(f.toLowerCase()))||''}
const secKey=b=>{const i=SECS.indexOf(secOf(b));return String(i<0?9:i)+'|'+String(((b.tags||{}).genre||[])[0]||'~').toLowerCase()};
const secLine=b=>[secOf(b),...((b.tags||{}).genre||[]).filter(g=>g.toLowerCase()!==formOf(b).toLowerCase()),formOf(b)].filter(Boolean);
const SHELFST=[['tbr','To read'],['reading','Reading'],['always','Always reading'],['read','Read'],['dnf','Set aside']];
const onShelf=b=>!b.gone&&b.status!=='want';
const STATUS=[['want','Wish list'],['tbr','To read'],['reading','Reading'],['always','Always reading'],['read','Read'],['dnf','Set aside']];
const BINDINGS=['Trade paperback','Mass market paperback','Hardcover','Hardcover with jacket','Library binding','Leather / fine binding','Spiral / staple bound','Ebook','Audiobook'];
const EDITIONS=['First edition, first printing','First edition, later printing','Later edition','Reprint','Book club edition','Advance copy / ARC','Uncorrected proof'],EDMARKS=['Signed','Inscribed'];
const GRADES=['As New','Fine','Near Fine','Very Good','Good','Fair','Poor','Reading copy'];
const FLAWS=['Faded or toned','Worn edges or corners','Creased or cracked spine','Loose binding','Marks or stains','Writing inside','Ex-library','Jacket worn'];
const OLDFLAW={'Spine sunned / faded':0,'Spine discolored':0,'Toned / tanned pages':0,'Foxing':0,'Bumped corners':1,'Edge wear':1,'Shelf wear':1,'Dog-eared':1,'Reading creases':2,'Spine cocked / leaning':2,'Cracked spine':2,'Loose hinges':3,'Loose pages':3,'Water damage / tide marks':4,'Stains':4,'Sticker / residue':4,'Remainder mark':4,'Previous owner name':5,'Underlining / highlighting':5,'Marginalia':5,'Ex-library':6,'Jacket chipped':7,'Jacket torn':7,'Price-clipped':7};
function tidyFlaws(b){const f=b.flaws||[];if(f.every(x=>FLAWS.includes(x)))return false;if(f.includes('Missing jacket')&&!b.jacket)b.jacket='No jacket';b.flaws=[...new Set(f.map(x=>FLAWS.includes(x)?x:OLDFLAW[x]!=null?FLAWS[OLDFLAW[x]]:null).filter(Boolean))].sort((p,q)=>FLAWS.indexOf(p)-FLAWS.indexOf(q));return true}
const COVERS=['#d9dde0','#e3e6e8','#cdd3d8','#dfe3e1','#c9d1d6','#e6e8ea','#c3ccd6','#d4dbd6','#dad6de','#eceeef'];
const STK=['♥','Reread me','Partway','Duplicate','Donor'];
// stickers come from the details: only the heart is set by hand
let autoS=null;
const wkey=b=>String(b.title||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').split(':')[0].replace(/^(the|a|an) /,'').replace(/[^a-z0-9]/g,'')+'|'+String(b.author||'').trim().split(/\s+/).pop().toLowerCase();
function autoStk(){if(autoS)return autoS;autoS=new Map();const add=(id,k)=>{if(!autoS.has(id))autoS.set(id,new Set());autoS.get(id).add(k)};
 const live=[...books.values()].filter(b=>onShelf(b)&&b.type!=='journal'&&!b.need),grp=new Map();
 live.forEach(b=>{const k=wkey(b);grp.set(k,[...(grp.get(k)||[]),b])});
 const gi=b=>{const i=GRADES.indexOf(b.grade);return i<0?-1:i};
 grp.forEach(bs=>{if(bs.length<2)return;const graded=bs.filter(b=>gi(b)>=0),best=graded.length?Math.min(...graded.map(gi)):-1;bs.forEach(b=>add(b.id,graded.length>1&&gi(b)>best?'Donor':'Duplicate'))});
 live.forEach(b=>{if(b.status==='dnf')add(b.id,'Partway')});
 const r=ranked().filter(b=>onShelf(b)&&b.status==='read');
 if(r.length>=6)r.slice(0,5).forEach(b=>add(b.id,'Reread me'));else live.forEach(b=>{if(b.status==='read'&&(b.stickers||[]).includes('♥'))add(b.id,'Reread me')});
 return autoS}
const stkOf=b=>{const m=new Set((b.stickers||[]).filter(x=>x==='♥'));(autoStk().get(b.id)||[]).forEach(x=>m.add(x));if(+b.pages>0&&+b.pages<=150)m.add('Short read');const e=(b.edition||'').split(', ');if(e.includes('Signed'))m.add('Signed');if(e.includes('Inscribed'))m.add('Inscribed');if(b.type==='zine')m.add('Zine');const pn=String(b.printing||'').match(/\d+/g);if(pn&&pn.length>2&&Math.min(...pn.map(Number))===1&&!m.has('1st edition'))m.add('1st printing');if(e.includes('First edition, first printing'))m.add('1st edition');return m};
const STK_ORDER=['♥','Signed','Inscribed','1st edition','1st printing','Reread me','Partway','Zine','Short read','Duplicate','Donor'];
const pad=n=>String(n).padStart(2,'0');
const today=()=>{const d=new Date();return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())};
const pd=s=>{const[y,m,d]=String(s).split('-').map(Number);return new Date(y,(m||1)-1,d||1)};
const daysSince=s=>String(s||'').length<10?null:Math.max(0,Math.round((pd(today())-pd(s))/864e5));
const SMN=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const ldF=(n,label,val)=>{const[y,m,d]=String(val||'').split('-');return`<div class="ld"><span class="ldl">${label}</span><div class="ldrow"><select name="${n}_d" aria-label="${label}: day"><option value="">Day</option>${Array.from({length:31},(_,i)=>`<option ${+d===i+1?'selected':''}>${i+1}</option>`).join('')}</select><select name="${n}_m" aria-label="${label}: month"><option value="">Month</option>${SMN.map((x,i)=>`<option value="${i+1}" ${+m===i+1?'selected':''}>${x}</option>`).join('')}</select><input name="${n}_y" inputmode="numeric" maxlength="4" placeholder="Year" aria-label="${label}: year" value="${esc(y||'')}"><button type="button" class="plain ldt" data-ldtoday="${n}">Today</button></div></div>`};
const ldV=(f,n)=>{const y=(f[n+'_y']?.value||'').trim(),m=+f[n+'_m']?.value||0,d=+f[n+'_d']?.value||0;if(!/^\d{4}$/.test(y))return'';return m?y+'-'+pad(m)+(d?'-'+pad(d):''):y};
const fd=s=>{if(!s)return'';const p=String(s).split('-');if(p.length===1)return p[0];if(p.length===2)return SMN[+p[1]-1]+' '+p[0];const d=pd(s);return d.toLocaleDateString(undefined,{month:'short',day:'numeric',...(d.getFullYear()!==new Date().getFullYear()?{year:'numeric'}:{})})};
const mkid=p=>p+Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const hsh=s=>{let h=0;for(const c of String(s))h=(h*31+c.charCodeAt(0))|0;return Math.abs(h)};
const col=b=>COVERS[Number.isInteger(b.cover)&&b.cover>=0&&b.cover<COVERS.length?b.cover:hsh(b.title)%COVERS.length];
const tagsOf=s=>[...new Set(String(s||'').split(',').map(t=>t.trim().toLowerCase().replace(/\s+/g,' ')).filter(Boolean))];
const img=b=>typeof b.img==='string'&&/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(b.img)?b.img:(typeof b.coverUrl==='string'&&/^https:\/\/[^\s"'<>]+$/.test(b.coverUrl)?esc(b.coverUrl):'');
const mini=(b,c='mini')=>img(b)?`<span class="${c} pic"><img src="${img(b)}" alt=""></span>`:`<span class="${c}" style="background:${col(b)}"></span>`;
const stars=n=>n>0?`<span class="stars" aria-label="${n} of 5 stars">${'★'.repeat(n)}${'☆'.repeat(5-n)}</span>`:'';
const stName=s=>(STATUS.find(x=>x[0]===s)||STATUS[1])[1];
const isbnNorm=s=>String(s||'').replace(/[^0-9Xx]/g,'').toUpperCase();

let books=new Map(),lists=new Map(),coll=null,editing=null,pend;
const chains={};
const st={q:'',f:new Set(),status:'',lent:false,sort:'added',look:'tiles',open:null,fOpen:innerWidth>820,del:null};
const LK='littleshelf.v1';let lastBackup=0;
try{const s=JSON.parse(localStorage.getItem(LK+'.prefs')||'{}');if(s.look)st.look={covers:'tiles',list:'ledger',cards:'ledger'}[s.look]||s.look;if(s.sort)st.sort=s.sort==='rating'?'added':s.sort==='library'?'lc':s.sort;st.goal=s.goal||0;st.themes=s.themes||{};st.waved=s.waved||{};st.px=s.px||0;st.yirSeen=s.yirSeen||0;st.rkmode=s.rkmode||'';st.scanAs=s.scanAs||'';st.moods=s.moods||{};st.vocab=s.vocab||{};st.vhide=s.vhide||{};st.quiet=!!s.quiet;lastBackup=s.lastBackup||0}catch(e){}
const prefs=()=>{try{localStorage.setItem(LK+'.prefs',JSON.stringify({look:st.look,sort:st.sort,px:st.px,lastBackup,goal:st.goal,themes:st.themes,waved:st.waved,yirSeen:st.yirSeen,rkmode:st.rkmode,quiet:st.quiet,scanAs:st.scanAs,moods:st.moods,vocab:st.vocab,vhide:st.vhide}))}catch(e){}};
function note(t,bad){const n=$('#saveNote');n.textContent=t;n.classList.toggle('bad',!!bad)}
let tt;function sticker(t){toast(t);$('#toast').classList.add('stk-toast')}
function toast(t){const e=$('#toast');e.classList.remove('stk-toast');e.textContent=t;e.hidden=false;clearTimeout(tt);tt=setTimeout(()=>e.hidden=true,2600)}
let dbp=null;
function idb(){return dbp||(dbp=new Promise((ok,no)=>{const r=indexedDB.open('littleshelf',1);r.onupgradeneeded=()=>r.result.createObjectStore('items',{keyPath:'id'});r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)}))}
async function tx(fn){const d=await idb();return new Promise((ok,no)=>{const t=d.transaction('items','readwrite');fn(t.objectStore('items'));t.oncomplete=()=>ok();t.onerror=()=>no(t.error);t.onabort=()=>no(t.error)})}
function store(o,kind){const c=JSON.parse(JSON.stringify(o));c.kind=kind;tx(s=>s.put(c)).catch(()=>note('That change didn\'t save. Your phone may be out of space.',true))}
function putBook(b){autoS=null;b.updated=Date.now();books.set(b.id,b);store(b,'book')}
function putList(l){l.updated=Date.now();lists.set(l.id,l);store(l,'list')}
function drop(id){autoS=null;books.delete(id);lists.delete(id);tx(s=>s.delete(id)).catch(()=>{})}
async function loadAll(){const d=await idb();return new Promise((ok,no)=>{const r=d.transaction('items').objectStore('items').getAll();r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)})}
const clone=o=>JSON.parse(JSON.stringify(o));

function hay(b){return[b.title,b.author,b.series,b.isbn,b.publisher,b.binding,b.edition,b.grade,b.jacket,b.where,b.notes,b.cnotes,b.loan&&b.loan.to,...(b.flaws||[]),...stkOf(b),b.issue,b.season,...(b.contents||[]).flatMap(c=>[c.kind,c.title,c.by]),secOf(b),formOf(b),b.lcc,b.trans,b.olang,b.otitle,...(b.about||[]),...(b.quotes||[]).map(q=>q.t),...Object.values(b.tags||{}).flat()].join(' \u0001 ').toLowerCase()}
function matches(b){
 if(st.status&&b.status!==st.status)return false;
 if(st.lent&&!b.loan)return false;
 for(const f of st.f){const i=f.indexOf(':'),g=f.slice(0,i),t=f.slice(i+1);
  if(g==='sec'){if(secOf(b)!==t)return false}
   else if(g==='olang'){if(b.olang!==t)return false}
   else if(g==='form'){if(formOf(b)!==t)return false}
   else if(g==='stk'){if(!stkOf(b).has(t))return false}
  else if(g==='cond'){if(!(b.flaws||[]).includes(t)&&b.grade!==t)return false}
  else if(g==='bind'){if(b.binding!==t&&!(b.edition||'').split(', ').includes(t))return false}
  else if(!((b.tags||{})[g]||[]).includes(t))return false}
 if(st.q){const h=hay(b);for(const w of st.q.toLowerCase().split(/\s+/).filter(Boolean))if(!h.includes(w))return false}
 return true}
const last=a=>String(a||'').trim().split(/\s+/).pop().toLowerCase();
function sorted(arr){const s=st.sort;return arr.sort((a,b)=>s==='title'?a.title.localeCompare(b.title):s==='author'?last(a.author).localeCompare(last(b.author))||a.title.localeCompare(b.title):s==='library'||s==='lc'?libKey(a,s==='lc'?'lc':'').localeCompare(libKey(b,s==='lc'?'lc':'')):s==='section'?secKey(a).localeCompare(secKey(b))||last(a.author).localeCompare(last(b.author))||a.title.localeCompare(b.title):s==='year'?(+a.year||9999)-(+b.year||9999):s==='rank'?(b.rk??-1e12)-(a.rk??-1e12)||(b.added||0)-(a.added||0):(b.added||0)-(a.added||0))}

const SAMPLE_IDS=new Set(['Small Things Like These|Claire Keegan','Foster|Claire Keegan','Ethan Frome|Edith Wharton','A Christmas Carol|Charles Dickens','Winter in Sokcho|Elisa Shua Dusapin','Train Dreams|Denis Johnson','Piranesi|Susanna Clarke','Convenience Store Woman|Sayaka Murata','The Snow Child|Eowyn Ivey']);
let undoFn=null;
function toastUndo(t,fn){const e=$('#toast');e.classList.remove('stk-toast');e.innerHTML=`<span>${esc(t)}</span><button type="button" data-act="undo">Undo</button>`;e.classList.add('undo');e.hidden=false;undoFn=fn;clearTimeout(tt);tt=setTimeout(()=>{e.hidden=true;e.classList.remove('undo');undoFn=null},7000)}
function removeBooks(ids,quiet){const gone=ids.map(id=>books.get(id)).filter(Boolean).map(clone),ls=[];
 lists.forEach(l=>{if((l.books||[]).some(x=>ids.includes(x))){ls.push(clone(l));const n=clone(l);n.books=n.books.filter(x=>!ids.includes(x));if(n.sample&&!n.books.length)drop(n.id);else putList(n)}});
 ids.forEach(id=>drop(id));if(st.sel)ids.forEach(id=>st.sel.delete(id));render();
 if(!quiet)toastUndo(gone.length===1?`Removed ${gone[0].title}`:`Removed ${gone.length} books`,()=>{gone.forEach(b=>{books.set(b.id,b);store(b,'book')});ls.forEach(l=>putList(l));render();toast('Back on your shelf')})}
const LEFT={gave:'Gave away',sold:'Sold',donated:'Donated',swapped:'Swapped',lost:'Lost',kept:'Never came back',borrowed:'Wasn\u2019t mine',worn:'Fell apart'};
function leaveSheet(ids){const one=ids.length===1&&books.get(ids[0]);
 $('#dlg').innerHTML=`<div class="dh"><h2 style="font-size:22px;line-height:1.15">How did ${one?esc(one.title):ids.length+' books'} leave your shelf?</h2><button type="button" data-act="close" aria-label="Close">✕</button></div>
 <div class="db qsheet"><p class="hint" style="margin:0">${W.leaveHint}</p>
 <div class="leavegrid">${Object.entries(LEFT).map(([k,n])=>`<button data-leave="${k}">${n}</button>`).join('')}</div>
 <label>${W.leaveNote}<input id="leaveNote" placeholder="${W.leaveNotePh}"></label>
 <button class="plain" data-act="delforever" style="justify-self:start;padding:0;min-height:36px;color:var(--mute)">Delete ${ids.length===1?'it':'them'} completely (added by mistake)</button></div>`;
 $('#dlg').dataset.leave=ids.join(',');const d=$('#dlg');if(!d.open)d.showModal()}
function markGone(ids,how,note){const before=ids.map(id=>books.get(id)).filter(Boolean).map(clone);const at=today();
 before.forEach(o=>{const b=books.get(o.id);b.gone={how,note:note||'',at};delete b.loan;putBook(b)});if(st.sel)ids.forEach(id=>st.sel.delete(id));render();
 toastUndo(before.length===1?`${LEFT[how]}: ${before[0].title}`:`${LEFT[how]}: ${before.length} books`,()=>{before.forEach(b=>{books.set(b.id,b);store(b,'book')});render();toast('Back on your shelf')})}
function quickSheet(id){const b=books.get(id);if(!b)return;const q=[['read','Mark as read'],['reading','Reading now'],['tbr','To read']].filter(([k])=>k!==b.status);
 $('#dlg').innerHTML=`<div class="dh"><h2 style="font-size:22px;line-height:1.15">${esc(b.title)}${b.author?`<span class="au" style="display:block;font-size:15px;font-weight:400">${esc(b.author)}</span>`:''}</h2><button type="button" data-act="close" aria-label="Close">✕</button></div>
 <div class="db qsheet"><button data-qopen="${esc(id)}">Open</button><button data-heart="${esc(id)}">${stkOf(b).has('♥')?W.heartOff:W.heartOn}</button><button data-qedit="${esc(id)}">Edit details</button><button data-chcover="${esc(id)}">Change cover</button>${q.map(([k,n])=>`<button data-qset="${esc(id)}|${k}">${n}</button>`).join('')}<button data-qsel="${esc(id)}">Select several…</button>${b.gone?`<button data-ungone="${esc(id)}">Back on my shelf</button><button class="plain" data-act="delforever1" data-id="${esc(id)}">Delete completely</button>`:`<button class="qrm" data-qrm="${esc(id)}">Remove from shelf</button>`}</div>`;
 const d=$('#dlg');if(!d.open)d.showModal()}
function stkSheet(id){const b=books.get(id);if(!b)return;
 $('#dlg').innerHTML=`<div class="dh"><h2 style="font-size:22px;line-height:1.15">${W.stickersBtn}</h2><button type="button" data-act="close" aria-label="Close">✕</button></div><div class="db qsheet"><p class="hint" style="margin:0">${esc(b.title)}</p><div class="chips">${STK.filter(k=>k!=='♥').map(k=>`<button class="chip" data-stktog="${esc(id)}|${esc(k)}" aria-pressed="${(b.stickers||[]).includes(k)}">${esc(k)}</button>`).join('')}</div><p class="hint" style="margin:0">${W.stickersHint}</p></div>`;
 const d=$('#dlg');if(!d.open)d.showModal()}
function render(){autoS=null;
 const view=['lent','playlists','calendar','review','ranking','album','wish'].includes(location.hash.slice(1))?location.hash.slice(1):'shelf';
 for(const v of['shelf','playlists','wish','ranking']){const a=$('#n-'+v);if(!a)continue;(v===view||v==='shelf'&&view==='lent'||v==='playlists'&&(view==='album'||view==='calendar'||view==='review'))?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current')}
 const all=[...books.values()].filter(onShelf),lent=all.filter(b=>b.loan).length,read=all.filter(b=>b.status==='read').length;
 $('#stats').textContent=all.length?`${all.length} book${all.length===1?'':'s'} · ${read} read · ${lists.size} list${lists.size===1?'':'s'}`:W.tagline;
 $('#main').innerHTML=view==='lent'?lentView():view==='playlists'?listsView():view==='calendar'?calendarView():view==='review'?reviewView():view==='ranking'?rankingView():view==='album'?albumView():view==='wish'?wishView():shelfView();
 if(st.sel)$('#main').querySelectorAll('[data-open]').forEach(el=>{el.toggleAttribute('data-sel',st.sel.has(el.dataset.open));el.setAttribute('aria-pressed',st.sel.has(el.dataset.open))});
 document.body.classList.toggle('selecting',!!st.sel)
}

function chip(key,label,count){return`<button class="chip" data-f="${esc(key)}" aria-pressed="${st.f.has(key)}">${esc(label)}${count!=null?` <small>${count}</small>`:''}</button>`}
function shelfView(){
 const every=[...books.values()],goneN=every.filter(b=>b.gone).length;if(!goneN)st.goneF=false;const all=st.goneF?every.filter(b=>b.gone):every.filter(onShelf);
 if(!all.length)return`<div class="box empty"><h2>${W.emptyTitle}</h2><p>${W.emptyText}</p><div class="btns"><button class="pri" data-act="add">${W.emptyAdd}</button><button data-act="samples">${W.emptySamples}</button><button data-act="backup">Restore a backup</button></div></div>`;
 const counts={};const selSec=[...st.f].filter(k=>k.startsWith('sec:')).map(k=>k.slice(4));const bump=(g,t)=>{const k=g+':'+t;counts[k]=(counts[k]||0)+1};
 all.forEach(b=>{stkOf(b).forEach(t=>bump('stk',t));GROUPS.forEach(([g])=>((b.tags||{})[g]||[]).forEach(t=>bump(g,t)));(b.flaws||[]).forEach(t=>bump('cond',t));if(b.grade)bump('cond',b.grade);if(b.binding)bump('bind',b.binding);(b.edition||'').split(', ').filter(Boolean).forEach(t=>bump('bind',t))});
 all.forEach(b=>{const c=secOf(b);if(c)counts['sec:'+c]=(counts['sec:'+c]||0)+1;const f=formOf(b);if(f&&(!selSec.length||selSec.includes(c)))counts['form:'+f]=(counts['form:'+f]||0)+1;if(b.olang)counts['olang:'+b.olang]=(counts['olang:'+b.olang]||0)+1;if(selSec.length&&!selSec.includes(c))((b.tags||{}).genre||[]).forEach(t=>{if(counts['genre:'+t]&&--counts['genre:'+t]<=0)delete counts['genre:'+t]})});
  const grp=(g,name)=>{const ks=Object.keys(counts).filter(k=>k.startsWith(g+':')).sort(g==='sec'?(a,b)=>SECS.indexOf(a.slice(4))-SECS.indexOf(b.slice(4)):(a,b)=>counts[b]-counts[a]||a.localeCompare(b));return ks.length?`<div class="grp"><h3>${name}</h3><div class="chips">${ks.map(k=>chip(k,k.slice(g.length+1),counts[k])).join('')}</div></div>`:''};
 const sc=s=>all.filter(b=>b.status===s).length;
 const isJ=st.kind==='journals',kindOk=b=>st.q||isJ===(b.type==='journal');
 const res=sorted(all.filter(b=>kindOk(b)&&matches(b)));
 const anyF=st.f.size||st.status||st.lent||st.q||st.goneF;
 const smp=every.filter(b=>b.sample).length;
 const selbar=st.sel?`<div class="selbar" role="toolbar" aria-label="Selected books"><span class="mono">${st.sel.size} selected</span><button class="plain" data-act="selall">Select all</button><label class="btn plain selph" ${st.sel.size?'':'aria-disabled="true"'}>${W.phSel}<input type="file" accept="image/*" class="sr" data-phsel ${st.sel.size?'':'disabled'}></label><button class="qrm" data-act="selrm" ${st.sel.size?'':'disabled'}>Remove</button><button data-act="select">Done</button></div>`:'';
 const narrow=innerWidth<=820;const FD=`<details class="box filters" ${st.fOpen?'open':''}><summary>Filters${st.f.size+(st.status?1:0)+(st.lent?1:0)?` · ${st.f.size+(st.status?1:0)+(st.lent?1:0)} on`:''}</summary>
 ${grp('sec',W.secLabel)}${grp('genre',W.genreLabel)}${grp('form',W.formLabel)}${grp('olang',W.olangFilter)}<div class="grp"><h3>Reading</h3><div class="chips">${SHELFST.map(([k,n])=>`<button class="chip" data-st="${k}" aria-pressed="${st.status===k}">${n} <small>${sc(k)}</small></button>`).join('')}<button class="chip" data-act="lentf" aria-pressed="${st.lent}">Lent out <small>${all.filter(b=>b.loan).length}</small></button>${goneN?`<button class="chip" data-act="gonef" aria-pressed="${!!st.goneF}">${W.goneFilter} <small>${goneN}</small></button>`:''}</div><a class="hint" href="#lent" style="display:inline-block;margin-top:8px;color:inherit">Lending log and history</a></div>
 ${grp('stk','Stickers')}${GROUPS.filter(([g])=>g!=='genre'&&g!=='other').map(([g,n])=>grp(g,n)).join('')}${grp('bind','Binding & edition')}${grp('cond','Condition')}
 <p class="hint" style="margin:14px 0 0">${W.filtersHint}</p></details>`;
 const need=all.filter(b=>b.need).length;
 return`${need?`<div class="smpbar needbar"><span>${need} ${need===1?W.needOne:W.needMany}</span><button data-act="fillneed">${W.needFill}</button></div>`:''}${smp?`<div class="smpbar"><span>${smp} ${smp===1?W.sampleOne:W.sampleMany}</span><button data-act="rmsamples">${W.removeSamples}</button></div>`:''}${selbar}<div class="${narrow?'':'cols'}">${narrow?'':FD}
 <section aria-label="Books"><div class="tools1"><div class="seg kinds" role="group" aria-label="Books or journals"><button data-kind="books" aria-pressed="${!isJ}">Books</button><button data-kind="journals" aria-pressed="${isJ}">Journals</button></div>${isJ&&!st.q?'':`<div class="seg looks" role="group" aria-label="Layout">${LOOKS.map(([k,n,i])=>`<button data-look="${k}" aria-pressed="${st.look===k}" aria-label="${n}" title="${n}">${i}</button>`).join('')}</div>`}</div>
 <div class="tools2">${narrow?FD:''}<label class="sr" for="sort">Sort</label><select id="sort">${[['added','Recently added'],['rank','My ranking'],['title','Title'],['author','Author'],['section',W.sortSection],['lc',W.sortLibrary],['year','Year']].map(([k,n])=>`<option value="${k}" ${st.sort===k?'selected':''}>${n}</option>`).join('')}</select><button data-act="select" aria-pressed="${!!st.sel}">${st.sel?'Done':'Select'}</button><button data-act="pick" class="dice" aria-label="Pick one for me" title="Pick one for me"><svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><rect x="2.5" y="2.5" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="7" cy="7" r="1.5" fill="currentColor"/><circle cx="13" cy="13" r="1.5" fill="currentColor"/><circle cx="13" cy="7" r="1.5" fill="currentColor"/><circle cx="7" cy="13" r="1.5" fill="currentColor"/></svg></button></div>
 ${anyF?`<div class="bar fcount"><span class="n">${(()=>{const tot=st.q?all.length:all.filter(kindOk).length,w=isJ&&!st.q?'issue':'book';return`${res.length} of ${tot} ${w}${tot===1?'':'s'}`})()}</span><button class="plain" data-act="clear">Clear filters</button></div>`:''}
 ${res.length?(isJ&&!st.q?journalWall(res):layoutHTML(res)):`<div class="box empty"><h3>${W.noMatchTitle}</h3><p>${W.noMatchText}</p><button data-act="clear">Clear filters</button></div>`}
 </section></div>`}
function nook(all){
 const rd=all.filter(b=>b.status==='reading').slice(0,2),out=all.filter(b=>b.loan).sort((a,b)=>String(a.loan.since).localeCompare(String(b.loan.since))),ls=[...lists.values()].sort((a,b)=>(b.updated||0)-(a.updated||0)).slice(0,3);
 return`<div class="nook"><div class="tile" style="background:var(--lilac)"><h3>Reading now</h3>${rd.length?rd.map(b=>`<div class="now">${cardHTML(b).replace(/<span class="meta">[\s\S]*<\/span><\/button>$/,'</button>')}<div><div class="f" style="font-size:22px">${esc(b.title)}</div><div class="hint">${esc(b.author)}</div></div></div>`).join(''):'<p class="hint" style="margin:0">Nothing on the go. Set a book to Reading and it shows up here.</p>'}</div>
 ${(()=>{const now=new Date(),m=now.getMonth(),t=themeFor(m),act=LIB.filter(x=>inWin(x,now)&&(x.kind==='week'||x.kind==='day'||x.kind==='leadup')).slice(0,2);return`<button class="tile calt" data-go="calendar"><h3>Calendar</h3><span class="mono">${MONTHS[m]}</span><b>${esc(t.name)}</b>${act.length?`<span class="hint">Also now: ${act.map(x=>esc(x.name)).join(', ')}</span>`:''}<span class="go">See the calendar</span></button>`})()}
 <div class="tile" style="background:var(--mint)"><h3>Lists</h3>${ls.map(l=>{const bs=(l.books||[]).map(id=>books.get(id)).filter(Boolean);return`<button class="plain" style="justify-content:flex-start;text-decoration:none;padding:0" data-list-go="${esc(l.id)}"><span class="stack">${bs.slice(0,5).map(b=>mini(b)).join('')}</span><b>${esc(l.name)}</b></button>`}).join('')||`<p class="hint" style="margin:0">${W.listsNone}</p>`}<a href="#playlists">All lists</a></div></div>`}
const IC=(d)=>`<svg width="22" height="22" viewBox="0 0 22 22" fill="currentColor" aria-hidden="true">${d}</svg>`;
const LOOKS=[['gallery','Big covers',IC('<rect x="2.5" y="3" width="7.5" height="16"/><rect x="12" y="3" width="7.5" height="16"/>')],['tiles','Small covers',IC('<rect x="2" y="2" width="5" height="7"/><rect x="8.5" y="2" width="5" height="7"/><rect x="15" y="2" width="5" height="7"/><rect x="2" y="12" width="5" height="7"/><rect x="8.5" y="12" width="5" height="7"/><rect x="15" y="12" width="5" height="7"/>')],['ledger','List',IC('<rect x="2" y="3" width="3" height="4"/><rect x="7" y="4" width="13" height="2"/><rect x="2" y="9" width="3" height="4"/><rect x="7" y="10" width="13" height="2"/><rect x="2" y="15" width="3" height="4"/><rect x="7" y="16" width="13" height="2"/>')]];
function callNo(b){const all=[...books.values()].sort((x,y)=>(x.added||0)-(y.added||0)||String(x.id).localeCompare(String(y.id)));return String(all.indexOf(b)+1).padStart(4,'0')}
function stTag(b){return b.loan?`<span class="lentk">Lent · ${esc(b.loan.to)}</span>`:`<span>${esc(stName(b.status))}</span>`}
const HEART=w=>`<svg viewBox="0 0 24 22" width="${w}" height="${Math.round(w*22/24)}" aria-label="Favorite" role="img"><path d="M12 20.5S2 14.4 2 7.6A5 5 0 0 1 12 5a5 5 0 0 1 10 2.6C22 14.4 12 20.5 12 20.5Z" fill="#f4877c" stroke="#fff" stroke-width="1.8" stroke-linejoin="round"/></svg>`;
function stk(b){if(b.gone)return`<i class="stk gone">${esc(LEFT[b.gone.how]||'Gone')}</i>`;const m=stkOf(b);const t=b.loan?'with '+b.loan.to:STK_ORDER.find(x=>m.has(x))||'';return t==='♥'&&!b.loan?`<i class="hst">${HEART(30)}</i>`:t?`<i class="stk${b.loan?' lent':''}">${esc(t)}</i>`:''}
function cov(b,cls,st2){return img(b)?`<span class="cv2 pic ${cls||''}"><img src="${img(b)}" alt="">${st2?stk(b):''}</span>`:`<span class="cv2 ${cls||''}" style="background:${col(b)}"><span>${esc(b.title)}</span>${st2?stk(b):''}</span>`}
function jlabel(b){return[b.issue&&'No. '+b.issue,b.season].filter(Boolean).join(' · ')}
function journalWall(res){const g=new Map();res.forEach(b=>{const k=b.title.trim();g.set(k,[...(g.get(k)||[]),b])});
 return`<div class="jwalls">${[...g.entries()].sort((a,b)=>a[0].localeCompare(b[0])).map(([name,is])=>{
  const nums=is.map(b=>parseInt(b.issue,10)).filter(n=>n>0),have=new Set(nums);
  const lo=Math.min(...nums),hi=Math.max(...nums),gaps=[];if(nums.length)for(let n=lo;n<=hi&&gaps.length<60;n++)if(!have.has(n))gaps.push(n);
  const items=[...is.map(b=>({b,n:parseInt(b.issue,10)||1e9})),...gaps.map(n=>({n}))].sort((a,b)=>a.n-b.n);
  return`<section class="jw"><div class="jwh"><h3>${esc(name)}</h3><span class="mono">${is.length} issue${is.length===1?'':'s'}${gaps.length?` · ${gaps.length} to find`:''}</span></div><div class="jgrid">${items.map(({b,n})=>b?`<button class="gcell" data-open="${esc(b.id)}" aria-label="${esc(name)} ${esc(jlabel(b))}">${cov(b,'',1)}<span class="mono">${esc(jlabel(b))}</span></button>`:`<button class="gcell jgap" data-addissue="${esc(name)}|${n}" aria-label="Add ${esc(name)} No. ${n}"><span class="cv2 gapc"><span>No. ${n}</span></span><span class="mono">To find</span></button>`).join('')}</div></section>`}).join('')}</div>`}
const auOf=b=>b.type==='journal'?jlabel(b):b.author;
function layoutHTML(res){const L=LOOKS.some(x=>x[0]===st.look)?st.look:'tiles',lab=b=>`${esc(b.title)}${b.author?' by '+esc(b.author):''}`;
 if(L==='cards')return`<div class="L-cards">${res.map(b=>`<button class="icard" data-open="${esc(b.id)}" aria-label="${lab(b)}">${cov(b)}<span class="ib"><b>${esc(b.title)}</b><span class="au">${esc(auOf(b))}${b.year?' · '+esc(b.year):''}</span></span><span class="mono r">${stTag(b)}</span></button>`).join('')}</div>`;
 if(L==='tiles')return`<div class="L-tiles">${res.map(b=>`<button class="gcell" data-open="${esc(b.id)}" aria-label="${lab(b)}">${cov(b,'',1)}<b>${esc(b.title)}</b><span class="au">${esc(auOf(b))}</span></button>`).join('')}</div>`;
 if(L==='ledger')return`<div class="L-ledger"><div class="lhd mono"><span></span><span>Title / Author</span><span>Status</span></div>${res.map(b=>`<button class="lrow" data-open="${esc(b.id)}" aria-label="${lab(b)}">${cov(b,'lth')}<span><b>${esc(b.title)}</b><span class="au">${esc(auOf(b))}${b.year?', '+esc(b.year):''}${b.loan?` · <span class="lentk">with ${esc(b.loan.to)}</span>`:''}</span></span><span class="mono st">${esc(stName(b.status))}${(()=>{const t=STK_ORDER.find(x=>stkOf(b).has(x));return t?`<br><i class="stk2">${esc(t)}</i>`:''})()}</span></button>`).join('')}</div>`;
 return`<div class="L-gallery">${res.map(b=>`<button class="gal" data-open="${esc(b.id)}" aria-label="${lab(b)}">${cov(b,'',1)}<span class="mono gl"><span>${esc(b.year||'')}</span><span>${esc(stName(b.status))}</span></span><b>${esc(b.title)}</b><span class="au">${esc(auOf(b))}</span></button>`).join('')}</div>`}
function cardHTML(b){return`<button class="bk" data-open="${esc(b.id)}" aria-label="${esc(b.title)}${b.author?' by '+esc(b.author):''}">${b.loan?`<span class="sticker">with ${esc(b.loan.to)}</span>`:''}${img(b)?`<span class="cv pic"><img src="${img(b)}" alt=""></span><span class="ptitle">${esc(b.title)}</span>`:`<span class="cv" style="background:${col(b)}"><span class="f t">${esc(b.title)}</span><span class="a">${esc(b.author)}</span></span>`}<span class="meta"><span class="pill s-${esc(b.status||'tbr')}">${stName(b.status)}</span></span></button>`}
function rowHTML(b){const tg=[...Object.values(b.tags||{}).flat(),b.grade,b.binding].filter(Boolean);return`<button class="row" data-open="${esc(b.id)}">${mini(b)}<span><b>${esc(b.title)}</b><span class="au">${esc(b.author)}${b.year?' · '+esc(b.year):''}</span></span><span class="tg">${esc(tg.join(' · '))}</span><span style="display:flex;gap:6px;align-items:center">${b.loan?`<span class="pill" style="background:var(--peach)">with ${esc(b.loan.to)}</span>`:''}<span class="pill s-${esc(b.status||'tbr')}">${stName(b.status)}</span></span></button>`}

function lentView(){
 const all=[...books.values()],out=all.filter(b=>b.loan).sort((a,b)=>String(a.loan.since).localeCompare(String(b.loan.since)));
 const hist=all.flatMap(b=>(b.history||[]).map(h=>({...h,b}))).sort((a,b)=>String(b.back).localeCompare(String(a.back))).slice(0,40);
 const people=[...new Set(out.map(b=>b.loan.to))];
 return`<div style="display:grid;gap:28px"><div><h2>Lent out</h2><p class="hint" style="margin:6px 0 0">${out.length?`${out.length} book${out.length===1?'':'s'} with ${people.length} ${people.length===1?'person':'people'}. Anything out longer than 30 days gets flagged.`:'Nothing is lent out right now. Open any book to lend it.'}</p></div>
 ${out.length?`<div class="box tw"><table class="stack"><thead><tr><th>Book</th><th>With</th><th>Since</th><th>Days</th><th></th></tr></thead><tbody>${out.map(b=>{const d=daysSince(b.loan.since);return`<tr><td><button class="plain" style="text-align:left;justify-content:flex-start" data-open="${esc(b.id)}">${esc(b.title)}</button></td><td><b>${esc(b.loan.to)}</b>${b.loan.note?`<div class="hint">${esc(b.loan.note)}</div>`:''}</td><td style="white-space:nowrap">${fd(b.loan.since)}</td><td class="num">${d==null?'':d>30?`<span class="late">${d} days</span>`:d+' days'}</td><td class="num"><button class="pri" data-ret="${esc(b.id)}">Returned</button></td></tr>`}).join('')}</tbody></table></div>`:''}
 <div><h3 style="font-size:22px;margin-bottom:10px">Lending history</h3>${hist.length?`<div class="box tw"><table class="stack"><thead><tr><th>Book</th><th>Borrowed by</th><th>Lent</th><th>Back</th></tr></thead><tbody>${hist.map(h=>`<tr><td>${esc(h.b.title)}</td><td>${esc(h.to)}</td><td style="white-space:nowrap">${fd(h.since)}</td><td style="white-space:nowrap">${fd(h.back)}</td></tr>`).join('')}</tbody></table></div>`:'<p class="hint">Returned books will show up here.</p>'}</div></div>`}

function schedOf(l){const sc=l.sched;if(!sc||!sc.start)return null;const bs=(l.books||[]).filter(id=>books.has(id)),st0=pd(sc.start),p=+sc.pace||14;return bs.map((id,i)=>{const a=new Date(st0);a.setDate(a.getDate()+i*p);const e=new Date(a);e.setDate(e.getDate()+p-1);return{id,a,e}})}
const sdF=d=>SM[d.getMonth()]+' '+d.getDate();
function schedNow(l){const sc=schedOf(l);if(!sc||!sc.length)return'';const t=new Date();t.setHours(0,0,0,0);const cur=sc.find(x=>t>=x.a&&t<=x.e),b=cur&&books.get(cur.id);if(b)return`${W.schedNow} ${esc(b.title)} · ${W.schedUntil} ${sdF(cur.e)}`;if(t<sc[0].a)return`${W.schedStarts} ${sdF(sc[0].a)}`;return W.schedDone}
function listsView(){
 const l=st.open&&lists.get(st.open);
 if(l)return listDetail(l);
 const ls=[...lists.values()].sort((a,b)=>(b.added||0)-(a.added||0)),now=new Date();
 const th=LIB.filter(x=>x.kind!=='anytime'&&inWin(x,now)).map(x=>[x,shelfFits(x)]).sort((p,q)=>(q[1].length>0)-(p[1].length>0)||KORD[p[0].kind]-KORD[q[0].kind]).slice(0,10);
 return`<div style="display:grid;gap:24px">
 ${yirOpen()?`<button class="calentry yir" data-act="yirgo"><span class="mono">${W.yirCardKicker}</span><b>Your ${now.getFullYear()-1} in books</b><span class="au">${W.yirCardSub}</span></button>`:''}
 <div class="lhead"><h2 class="n" style="font-size:clamp(26px,3.4vw,34px);margin:0">Lists</h2><p class="calintro" style="margin:0">${W.calIntro}</p></div>
 <form class="box" id="newList" style="padding:16px;display:grid;gap:10px;grid-template-columns:minmax(0,1fr) auto;align-items:end"><label>New list<input name="name" placeholder="${W.listNewPh}" required></label><button class="pri">Make it</button></form>
 ${ls.length?`<div class="lcards">${ls.map(l=>{const bs=(l.books||[]).map(id=>books.get(id)).filter(Boolean),sn=schedNow(l);return`<button class="lc" data-list="${esc(l.id)}"><span class="stack">${bs.slice(0,7).map(b=>`${mini(b)}`).join('')||'<span class="hint">No books yet</span>'}</span><span class="f" style="font-size:22px">${esc(l.name)}</span><span class="hint">${bs.length} book${bs.length===1?'':'s'}${l.note?' · '+esc(l.note):''}</span>${sn?`<span class="mono lsched">${sn}</span>`:''}</button>`}).join('')}</div>`:''}
 ${th.length?`<section class="bsec seas"><h3>${W.listsFromTheme}</h3><div class="seasrow">${th.map(([x,bs])=>`<button class="seascard" data-theme="${esc(x.id)}"><span class="seascv">${bs.slice(0,3).map(b=>mini(b)).join('')||'<span class="mini" style="background:var(--line)"></span>'}</span><b>${esc(x.name)}</b><span class="mono">${esc(whenOf(x).replace('All of ','All '))}</span><span class="hint">${bs.length?bs.length+' '+W.calOnShelf:W.calNoneShelf}</span></button>`).join('')}</div><div class="calfoot"><button class="plain" data-act="allthemes">${W.calBrowse}</button></div></section>`:`<div class="calfoot"><button class="plain" data-act="allthemes">${W.calBrowse}</button></div>`}
 ${(()=>{const n=albumPhotos().length;return`<button class="calentry albentry" data-go="album"><span class="mono">${W.albKicker}${n?` · ${n}`:''}</span><b>${W.albHead}</b><span class="au">${W.albTagline}</span></button>`})()}
 </div>`}
function listDetail(l){
 const bs=(l.books||[]).map(id=>books.get(id)).filter(Boolean);
 const q=(st.lq||'').toLowerCase().trim();
 const cand=q?[...books.values()].filter(b=>!(l.books||[]).includes(b.id)&&hay(b).includes(q)).slice(0,8):[];
 return`<div style="display:grid;gap:20px"><div class="btns"><button data-act="back">← All lists</button><button data-act="copylist">Copy as text</button></div>
 <div class="box" style="padding:18px;display:grid;gap:12px"><label>Name<input id="lname" value="${esc(l.name)}" style="font:600 22px Fredoka,sans-serif"></label><label>Note<input id="lnote" value="${esc(l.note||'')}" placeholder="${W.listNotePh}"></label></div>
 ${(()=>{const sc=l.sched;return`<div class="lsch">${sc&&sc.start?`<div class="lschrow"><label>${W.schedStart}<input type="date" id="schStart" value="${esc(sc.start)}"></label><label>${W.schedPace}<select id="schPace">${[[7,W.pace7],[14,W.pace14],[21,W.pace21],[30,W.pace30]].map(([v,n])=>`<option value="${v}" ${+sc.pace===v?'selected':''}>${n}</option>`).join('')}</select></label></div><button class="plain" data-act="schoff">${W.schedOff}</button>`:`<button class="plain" data-act="schon">${W.schedOn}</button><span class="hint">${W.schedHint}</span>`}</div>`})()}
 <div class="box" style="padding:8px 8px 12px">${bs.length?(()=>{const sc=schedOf(l),t=new Date();t.setHours(0,0,0,0);return bs.map((b,i)=>{const x=sc&&sc[i],on=x&&t>=x.a&&t<=x.e,past=x&&t>x.e;return`<div class="li${on?' lnow':''}${past?' lpast':''}"><span class="ix">${x?`<span class="mono ldate">${sdF(x.a)}</span>`:i+1}</span>${mini(b)}<button class="plain lit" data-open="${esc(b.id)}"><b>${esc(b.title)}</b>${b.author?`<span class="hint">${esc(b.author)}</span>`:''}</button><span class="acts"><button data-mv="${i},-1" aria-label="Move up" ${i?'':'disabled'}>↑</button><button data-mv="${i},1" aria-label="Move down" ${i<bs.length-1?'':'disabled'}>↓</button><button data-rm="${i}" aria-label="Remove from list">✕</button></span></div>`}).join('')})():`<p class="hint" style="padding:10px">${W.listEmpty}</p>`}</div>
 <div class="box" style="padding:16px;display:grid;gap:10px"><label>Add books<input id="lq" type="search" value="${esc(st.lq||'')}" placeholder="Search your shelf…" autocomplete="off"></label><div id="lres" class="rows">${cand.map(b=>`<div class="li" style="grid-template-columns:34px minmax(0,1fr) auto;border:0">${mini(b)}<span>${esc(b.title)} <span class="hint">· ${esc(b.author)}</span></span><button class="pri" data-addto="${esc(b.id)}">Add</button></div>`).join('')}</div></div>
 <div><button class="warn" data-act="dellist">${st.del===l.id?'Tap again to delete this list':'Delete list'}</button></div></div>`}


// ---- one steady tag list: starting tags (words.js) + ones added on purpose, near-duplicates folded ----
const sing=t=>t.length>4&&/[^s]s$/.test(t)?t.slice(0,-1):t;
function vocabOf(g){const used={};books.forEach(b=>((b.tags||{})[g]||[]).forEach(t=>used[t]=(used[t]||0)+1));
 const hide=new Set(st.vhide[g]||[]);const all=[...new Set([...(TAGS[g]||[]),...(st.vocab[g]||[]),...Object.keys(used)])].filter(t=>used[t]||!hide.has(t));
 return all.map(t=>({t,n:used[t]||0}))}
function foldTag(g,t){t=String(t||'').trim().toLowerCase().replace(/\s+/g,' ');if(!t)return'';if(TAG_ALIASES[t])t=TAG_ALIASES[t];
 const v=vocabOf(g).map(x=>x.t);if(v.includes(t))return t;const st1=sing(t);const hit=v.find(x=>sing(x)===st1||x.replace(/[-\s]/g,'')===t.replace(/[-\s]/g,''));return hit||t}
function nearTag(g,t){t=foldTag(g,t);const v=vocabOf(g).map(x=>x.t);if(v.includes(t))return t;
 const d=(a,b)=>{if(Math.abs(a.length-b.length)>2)return 9;const m=[...Array(b.length+1).keys()];for(let i=1;i<=a.length;i++){let p=m[0];m[0]=i;for(let j=1;j<=b.length;j++){const q=m[j];m[j]=Math.min(m[j]+1,m[j-1]+1,p+(a[i-1]===b[j-1]?0:1));p=q}}return m[b.length]};
 return v.find(x=>x.length>3&&d(x,t)<=(t.length>7?2:1))||''}
function tagPicker(g,n,cur,auto){const sel=new Set(cur),au=new Set(auto||[]);const v0=vocabOf(g);const v=[...v0,...cur.filter(t=>!v0.some(x=>x.t===t)).map(t=>({t,n:0}))].sort((a,b)=>(sel.has(b.t)-sel.has(a.t))||(b.n-a.n)||a.t.localeCompare(b.t));
 const chip=x=>`<button type="button" class="tchip${sel.has(x.t)?' on':''}${au.has(x.t)?' auto':''}" data-tpick="${g}" data-v="${esc(x.t)}" aria-pressed="${sel.has(x.t)}">${esc(x.t)}</button>`;
 const top=v.slice(0,Math.max(14,sel.size)),more=v.slice(top.length);
 return`<div class="tg" data-g="${g}"><span class="tgl">${n}</span><input type="hidden" name="t_${g}" value="${esc(cur.join(', '))}"><div class="tchips">${top.map(chip).join('')}${more.length?`<span class="tmore" hidden>${more.map(chip).join('')}</span><button type="button" class="plain tshow" data-tshow="${g}">${W.tagsMore} (${more.length})</button>`:''}<button type="button" class="tchip tnewbtn" data-tnewshow="${g}">${W.tagNewChip}</button></div>
 <div class="tnew" hidden><input data-tnew="${g}" placeholder="${W.tagNewPh}" autocomplete="off" enterkeyhint="done"><button type="button" data-tadd="${g}">${W.tagAdd}</button></div><div class="tdym" hidden></div></div>`}
function tagSet(g,list){const i=$(`#bf [name=t_${g}]`);if(i)i.value=list.join(', ');draftSave()}
function tagGet(g){const i=$(`#bf [name=t_${g}]`);return i?tagsOf(i.value):[]}
function tagAddTyped(g,confirmNew){const inp=$(`#bf [data-tnew="${g}"]`),hint=$(`#bf .tg[data-g="${g}"] .tdym`);if(!inp)return;const raw=inp.value.trim();if(!raw)return;
 const f=foldTag(g,raw),known=vocabOf(g).some(x=>x.t===f),near=known?'':nearTag(g,raw);
 if(known||confirmNew||!near){if(!known){st.vocab[g]=[...new Set([...(st.vocab[g]||[]),f])];prefs()}const c=tagGet(g);if(!c.includes(f))tagSet(g,[...c,f]);inp.value='';hint.hidden=true;tagRedraw(g);return}
 hint.hidden=false;hint.innerHTML=`<p>${W.tagCloseTo.replace('%',esc(near))}</p><span class="tdbtns"><button type="button" class="pri" data-tuse="${g}" data-v="${esc(near)}">${W.tagUseOld.replace('%',esc(near))}</button><button type="button" data-tconfirm="${g}">${W.tagKeepNew.replace('%',esc(f))}</button></span>`}
function tagRedraw(g){const box=$(`#bf .tg[data-g="${g}"]`);if(!box)return;const n=box.querySelector('.tgl').textContent,auto=[...box.querySelectorAll('.tchip.auto')].map(x=>x.dataset.v),open=box.querySelector('.tmore')&&!box.querySelector('.tmore').hidden;
 const tmp=document.createElement('div');tmp.innerHTML=tagPicker(g,n,tagGet(g),auto);const nb=tmp.firstElementChild;box.replaceWith(nb);if(open){const m=nb.querySelector('.tmore');if(m){m.hidden=false;nb.querySelector('.tshow').remove()}}}
// online subjects -> tags from the list (never invents new ones; places are offered, not added)
const SUBJ_MAP=[[/ghost|haunt|supernatural|gothic/,'mood','eerie'],[/horror|murder|crime|violence/,'mood','dark'],[/humor|humour|comic|satire|wit and/,'mood','funny'],[/love stories|romance|courtship/,'mood','romantic'],[/christmas/,'mood','cozy'],[/grief|death|bereave|mourning/,'mood','melancholy'],[/fairy tale|fantasy|magic|\bdreams?\b/,'mood','dreamy'],[/philosophy|metaphysics|epistemolog|dialectic|phenomenolog|critical theory/,'mood','challenging'],[/zen|buddhis|meditat|contemplat|mystic/,'mood','meditative'],[/winter|snow|christmas/,'mood','winter'],[/summer|beach|heat ?wave/,'mood','summer'],[/autumn|harvest|halloween/,'mood','autumn'],[/\bspring\b|springtime|easter/,'mood','spring'],[/poetry|poems/,'mood','lyrical'],
 [/zen|buddhis|christian|\bgod\b|relig|theolog|spiritual|islam|juda/,'theme','faith'],[/famil|mothers|fathers|sisters|brothers|daughters|\bsons\b/,'theme','family'],[/immigra|emigra|refugee|exile/,'theme','migration'],[/working class|labor|labour|strikes|unions/,'theme','labor'],[/homosexual|gay|lesbian|lgbt|queer|transgender/,'theme','queerness'],[/childhood|\bchildren\b(?!'s)|\bboys\b|\bgirls\b/,'theme','childhood'],[/coming of age|bildungsroman|teenage/,'theme','coming of age'],[/social class|poverty|wealth|aristocra/,'theme','class'],[/\bwars?\b|military|soldiers/,'theme','war'],[/colonial|imperialism/,'theme','colonialism'],[/racism|race relations|african american|slavery/,'theme','race'],[/women|feminis|gender/,'theme','gender'],[/ethics|moral/,'theme','ethics'],[/consciousness|mind and body/,'theme','consciousness'],[/memory|memories|nostalgia/,'theme','memory'],[/politic|government|revolution/,'theme','politics'],[/aesthetics|\bart\b|artists|painting/,'theme','art'],[/language|linguistic/,'theme','language'],[/nature|ecology|animals|landscape/,'theme','nature'],[/loneliness|solitude|isolation/,'theme','solitude'],[/soccer|football|\bsports?\b|athlet|tactics|cricket|baseball|boxing|cycling/,'theme','sport'],[/aesthetic|\bbeauty\b/,'theme','beauty'],[/handicraft|\bcrafts?\b|folk art|mingei|design|pottery|ceramics|woodwork/,'theme','craft'],[/everyday life|daily life|ordinary/,'theme','everyday life'],[/impermanence|transience|mono no aware/,'theme','impermanence'],[/epistemolog|theory of knowledge|knowledge/,'theme','knowledge'],[/travel|journeys|voyages|pilgrim/,'theme','travel'],
 [/19th century|nineteenth century|victorian/,'setting','19th century'],[/20th century|twentieth century/,'setting','20th century'],[/middle ages|medieval/,'setting','medieval'],[/ancient|greece|rome\b|classical/,'setting','ancient world'],[/\bislands?\b/,'setting','island'],[/small town|villages?\b/,'setting','small town'],[/farm|rural|country life/,'setting','countryside'],[/universit|college/,'setting','university'],[/\bschools?\b|boarding/,'setting','school'],[/city and town life|urban|new york|london|paris\b/,'setting','city'],[/seaside|\bsea\b|coast/,'setting','seaside']];
const SUBJ_NOISE=/^(nyt:|reading level|accessible book|protected daisy|in library|lending library|large type|fiction, general|fiction$|general$|literature$|english literature$|american literature$|novels?$|open library|overdrive|bestsellers?|award|new york times|book club|translations into|ebooks?|internet archive|staff picks|literary fiction$|fiction in english|long now|textbooks?|juvenile)/i;
const SRC_W={wd:2,gb:1.5,ol:1},SRC_N={wd:'Wikidata',gb:'Google Books',ol:'Open Library'};
function scoreTags(src){const out={};const esc2=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
 const add=(g,t,subj,s)=>{if(!vocabOf(g).some(x=>x.t===t))return;const k=g+'|'+t,o=out[k]||(out[k]={g,t,score:0,why:new Set(),from:new Set()});if(!o.why.has(subj)){o.why.add(subj);o.score+=SRC_W[s]}o.from.add(s)};
 for(const s in src)for(const subj of src[s]){const low=' '+subj.toLowerCase()+' ';
  for(const[re,g,t]of SUBJ_MAP)if(re.test(low))add(g,t,subj,s);
  for(const g of['theme','setting','mood'])vocabOf(g).forEach(({t})=>{if(t.length>3&&new RegExp('\\b'+esc2(t)+'s?\\b').test(low))add(g,t,subj,s)})}
 return Object.values(out).map(o=>({...o,why:[...o.why],from:[...o.from]})).sort((x,y)=>y.score-x.score)}
// only tags with real support: two subject headings, or one from a curated source
function credible(src){const out={theme:[],setting:[],mood:[]};scoreTags(src).forEach(o=>{if(o.score>=2&&out[o.g].length<3)out[o.g].push(o.t)});return out}
function autoTags(subjects){return credible({ol:(subjects||[]).filter(s=>!SUBJ_NOISE.test(String(s).trim()))})}
const fold=x=>String(x||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
// surnames match loosely (Dostoevsky = Dostoyevsky): same first five letters is enough, since the title already matched exactly
const surIn=(al,sur)=>{const a=fold(al);return a.includes(sur)||(sur.length>=5&&a.split(/[^a-z0-9]+/).some(w=>w.length>=5&&w.slice(0,5)===sur.slice(0,5)))};
const surOf=a=>fold(String(a||'').split(',')[0].trim().split(/\s+/).pop()).replace(/[^a-z0-9-]/g,'');
function wdTitleLabels(title,otitle){const out=new Set();[title,otitle].forEach(x=>{const t=String(x||'').split(':')[0].trim().replace(/["\\]/g,'');if(!t)return;const bare=t.replace(/^(the|a|an) /i,'');[t,bare,'The '+bare].forEach(v=>out.add(v))});return[...out].map(x=>`"${x}"@en`).join(' ')}
async function wdSubjects(b){const sur=surOf(b.author),labs=wdTitleLabels(b.title,b.otitle);if(!labs||!sur)return{subjects:[],places:[],period:[]};
 const q=`SELECT DISTINCT ?p ?vLabel ?al WHERE{VALUES ?l{${labs}}?w rdfs:label ?l;wdt:P50 ?a.?a rdfs:label ?al.FILTER(lang(?al)="en")VALUES ?p{wdt:P136 wdt:P921 wdt:P840 wdt:P2408}?w ?p ?v.SERVICE wikibase:label{bd:serviceParam wikibase:language "en".}}LIMIT 120`;
 const d=await jget('https://query.wikidata.org/sparql?format=json&query='+encodeURIComponent(q),8000);const rows=((d&&d.results&&d.results.bindings)||[]).filter(r=>r.al&&surIn(r.al.value,sur));const lab=r=>r.vLabel&&r.vLabel.value,pv=r=>String(r.p&&r.p.value||'').split('/').pop();
 return{subjects:rows.filter(r=>/P136|P921/.test(pv(r))).map(lab).filter(x=>x&&!/^Q\d+$/.test(x)),places:rows.filter(r=>pv(r)==='P840').map(lab).filter(x=>x&&!/^Q\d+$/.test(x)),period:rows.filter(r=>pv(r)==='P2408').map(lab).filter(Boolean)}}
async function gatherSubjects(b){const isbn=isbnNorm(b.isbn||''),src={wd:[],gb:[],ol:[]},places=new Set();
 await Promise.all([
  fetchSubjects(b).then(r=>{src.ol=r.subjects;r.places.forEach(p=>places.add(p))}).catch(()=>{}),
  (isbn?jget(`https://www.googleapis.com/books/v1/volumes?q=isbn:${isbn}`,6000):Promise.resolve(null)).then(d=>{const v=d&&d.items&&d.items[0]&&d.items[0].volumeInfo;if(v)src.gb=(v.categories||[]).flatMap(c=>c.split(/\s*\/\s*/))}).catch(()=>{}),
  wdSubjects(b).then(r=>{src.wd=[...r.subjects,...r.period];r.places.forEach(p=>places.add(p))}).catch(()=>{})]);
 for(const k in src)src[k]=[...new Set(src[k].map(s=>String(s).trim()).filter(s=>s&&s.length<80&&!SUBJ_NOISE.test(s)))];
 return{src,places:[...places].slice(0,8)}}
async function fetchSubjects(b){const q=b.isbn?`isbn=${encodeURIComponent(isbnNorm(b.isbn))}`:`title=${encodeURIComponent(b.title||'')}${b.author?'&author='+encodeURIComponent(names(b.author)[0]||''):''}`;
 try{const d=await J(`https://openlibrary.org/search.json?${q}&fields=subject,place,time&limit=3`);const docs=(d&&d.docs)||[];return{subjects:docs.flatMap(x=>[...(x.subject||[]),...(x.time||[])]).slice(0,80),places:[...new Set(docs.flatMap(x=>x.place||[]))].slice(0,6)}}catch(e){return{subjects:[],places:[]}}}
async function suggestTags(){const f=$('#bf');if(!f)return;const btn=$('#bf [data-act=tagsuggest]');if(btn){btn.disabled=true;btn.textContent=W.tagsLooking}
 const b={isbn:f.isbn?f.isbn.value:'',title:f.title.value,author:f.author?f.author.value:''};const{src,places}=await gatherSubjects(b);const a=credible(src);let n=0;const added=[];
 for(const g of['theme','setting','mood']){const c=tagGet(g);const add=a[g].filter(t=>!c.includes(t));n+=add.length;add.forEach(t=>added.push([g,t]));if(add.length){tagSet(g,[...c,...add]);tagRedraw(g);add.forEach(t=>{const x=$(`#bf .tg[data-g="${g}"] [data-v="${CSS.escape(t)}"]`);x&&x.classList.add('auto')})}}
 const pl=places.map(x=>x.toLowerCase()).filter(x=>!tagGet('setting').includes(x));const box=null;if(box)box.innerHTML=pl.length?`${W.tagPlaces} ${pl.map(x=>`<button type="button" class="tchip" data-tplace="${esc(x)}">${esc(x)}</button>`).join('')}`:'';
 if(btn){btn.disabled=false;btn.textContent=W.tagsSuggest}
 const res=$('#bf .tsugres'),gn=Object.fromEntries(GROUPS);const srcs=[...new Set(Object.keys(src).filter(k=>(src[k]||[]).length).map(k=>SRC_N[k]))];
 if(res){res.hidden=false;res.innerHTML=n?`<p><b>${W.tagsAddedHead.replace('#',n)}</b> ${added.map(([g,t])=>`${esc(t)} <span class="mute">(${esc(gn[g]||g)})</span>`).join(', ')}.</p><p class="hint">${W.tagsAddedHint}${srcs.length?' '+W.tagsFrom+' '+srcs.join(', ')+'.':''}</p>`:`<p><b>${W.tagsNoneHead}</b></p><p class="hint">${srcs.length?W.tagsNoneHint:W.tagsNoneOffline}</p>`;if(pl.length)res.innerHTML+=`<p>${W.tagPlacesQ}</p><div class="tchips">${pl.map(x=>`<button type="button" class="tchip" data-tplace="${esc(x)}">+ ${esc(x)}</button>`).join('')}</div>`;res.scrollIntoView({block:'nearest',behavior:'smooth'})}}

async function tagResearch(){const f=$('#bf');if(!f)return;const b={isbn:f.isbn?f.isbn.value:'',title:f.title.value,author:f.author?f.author.value:''};
 let d=$('#tdlg');if(!d){d=document.createElement('dialog');d.id='tdlg';d.setAttribute('aria-label',W.trTitle);document.body.appendChild(d)}
 d.innerHTML=`<div class="dh"><h2 style="font-size:22px">${W.trTitle}</h2><button type="button" data-act="trclose" aria-label="Close">✕</button></div><div class="db"><p class="hint" style="margin:0">${W.trLooking}</p></div>`;if(!d.open)d.showModal();
 const{src,places}=await gatherSubjects(b);if(!d.open)return;const sc=scoreTags(src),has=(g,t)=>tagGet(g).includes(t),GN={theme:'Themes',setting:'Setting',mood:'Mood'};
 const chip=(g,t,extra)=>`<button type="button" class="tchip${has(g,t)?' on':''}" data-tradd="${esc(g)}|${esc(t)}">${has(g,t)?'✓ ':'+ '}${esc(t)}${extra||''}</button>`;
 const strong=sc.filter(o=>o.score>=2),weak=sc.filter(o=>o.score<2);
 const row=o=>`<div class="trrow">${chip(o.g,o.t,` <small>${GN[o.g]}</small>`)}<span class="hint">${esc(o.why.slice(0,3).join('; '))} · ${o.from.map(s=>SRC_N[s]).join(', ')}</span></div>`;
 const raw=Object.entries(src).filter(([,v])=>v.length).map(([s,v])=>`<h4 class="mono">${W.trFrom} ${SRC_N[s]}</h4><div class="chips">${v.slice(0,30).map(x=>chip('theme',x.toLowerCase())).join('')}</div>`).join('');
 d.querySelector('.db').innerHTML=`<p class="hint" style="margin:0">${W.trHint}</p>
 ${strong.length?`<h3>${W.trStrong}</h3>${strong.map(row).join('')}`:`<p>${W.trNoStrong}</p>`}
 ${weak.length?`<h3>${W.trWeak}</h3>${weak.slice(0,10).map(row).join('')}`:''}
 ${places.length?`<h3>${W.trPlaces}</h3><div class="chips">${places.map(p=>chip('setting',p.toLowerCase())).join('')}</div>`:''}
 ${raw?`<h3>${W.trRaw}</h3><p class="hint" style="margin:0">${W.trRawHint}</p>${raw}`:''}
 ${!sc.length&&!raw&&!places.length?`<p>${W.trNothing}</p>`:''}`}
// ---- your tags: see, rename, merge and remove tags on purpose ----
function tagDupes(g){const v=vocabOf(g),out=[];for(let i=0;i<v.length;i++)for(let j=i+1;j<v.length;j++){const a=v[i],b=v[j];if(sing(a.t)===sing(b.t)||a.t.replace(/[-\s]/g,'')===b.t.replace(/[-\s]/g,'')||TAG_ALIASES[a.t]===b.t||TAG_ALIASES[b.t]===a.t){const[keep,drop]=a.n>=b.n?[a,b]:[b,a];out.push([drop.t,keep.t])}}return out}
function tagManager(){const G=GROUPS.filter(([g])=>g!=='genre'&&g!=='other');
 const body=G.map(([g,n],i)=>{const v=vocabOf(g),used=v.filter(x=>x.n).sort((a,b)=>b.n-a.n||a.t.localeCompare(b.t)),un=v.filter(x=>!x.n).sort((a,b)=>a.t.localeCompare(b.t)),du=tagDupes(g);
  const row=x=>`<button class="tmrow" data-tm="${g}|${esc(x.t)}"><span>${esc(x.t)}</span><small class="mono">${x.n||''}</small></button>`;
  return`<details class="tmg"${i===0?' open':''}><summary><b>${n}</b> <small class="mono">${v.length}</small></summary>
  ${du.length?`<div class="tmdup">${du.map(([a,b])=>`<div><span>“${esc(a)}” ${W.tmLooksLike} “${esc(b)}”</span><button class="plain" data-tmmerge="${g}|${esc(a)}|${esc(b)}">${W.tmMerge}</button></div>`).join('')}</div>`:''}
  <div class="tmlist">${used.map(row).join('')}</div>${un.length?`<p class="tmsub mono">${W.tmUnused} (${un.length})</p><div class="tmlist un">${un.map(row).join('')}</div>`:''}
  <div class="tnew tmadd"><input data-tmnew="${g}" placeholder="${W.tagNewPh}" autocomplete="off"><button class="plain" data-tmadd="${g}">${W.tagAdd}</button></div></details>`}).join('');
 $('#dlg').innerHTML=`<div class="dh"><h2 style="font-size:24px">${W.tmTitle}</h2><button type="button" data-act="close" aria-label="Close">✕</button></div><div class="db" style="display:grid;gap:12px"><p class="hint" style="margin:0">${W.tmHint}</p>${body}</div>`;
 const d=$('#dlg');if(!d.open)d.showModal()}
function tagSheet(g,t){const n=vocabOf(g).find(x=>x.t===t)?.n||0;
 $('#dlg').innerHTML=`<div class="dh"><h2 style="font-size:22px">${esc(t)}</h2><button type="button" data-act="tagmgr" aria-label="Back">✕</button></div><div class="db qsheet">
 <p class="hint" style="margin:0">${n?W.tmOnBooks.replace('#',n):W.tmUnused}</p>
 <label>${W.tmRename}<input id="tmName" value="${esc(t)}" autocomplete="off"><span class="hint">${W.tmRenameHint}</span></label>
 <button class="pri" data-tmren="${g}|${esc(t)}">${W.tmSave}</button>
 <button data-tmdel="${g}|${esc(t)}">${n?W.tmRemoveUsed.replace('#',n):W.tmRemove}</button></div>`}
function tagChange(g,from,to){const before=[...books.values()].filter(b=>((b.tags||{})[g]||[]).includes(from)).map(clone),pv={vocab:clone(st.vocab),vhide:clone(st.vhide)};
 before.forEach(o=>{const b=books.get(o.id);const l=b.tags[g].filter(x=>x!==from);if(to&&!l.includes(to))l.push(to);b.tags={...b.tags,[g]:l};putBook(b)});
 st.vocab[g]=(st.vocab[g]||[]).filter(x=>x!==from);if(to&&!(TAGS[g]||[]).includes(to))st.vocab[g]=[...new Set([...st.vocab[g],to])];
 if((TAGS[g]||[]).includes(from))st.vhide[g]=[...new Set([...(st.vhide[g]||[]),from])];if(to)st.vhide[g]=(st.vhide[g]||[]).filter(x=>x!==to);prefs();render();tagManager();
 toastUndo(to?`${from} → ${to}`:W.tmRemoved.replace('#',from),()=>{before.forEach(b=>{books.set(b.id,b);store(b,'book')});st.vocab=pv.vocab;st.vhide=pv.vhide;prefs();render();if($('#dlg').open)tagManager()})}
function tagSugs(g){const c={};books.forEach(b=>((b.tags||{})[g]||[]).forEach(t=>c[t]=(c[t]||0)+1));return Object.keys(c).sort((a,b)=>c[b]-c[a]).slice(0,14)}

// ---- people and links: books by someone, books about someone or something ----
const names=s=>String(s||'').split(/\s*(?:,|;|&|\band\b)\s*/).map(x=>x.trim()).filter(x=>x.length>1);
const nkey=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^a-z0-9 ]/g,'').replace(/\s+/g,' ').trim();
const sameName=(a,b)=>{a=nkey(a);b=nkey(b);if(!a||!b)return false;if(a===b)return true;const la=a.split(' ').pop(),lb=b.split(' ').pop();return la===lb&&(a.split(' ').length===1||b.split(' ').length===1)};
const byPerson=n=>[...books.values()].filter(b=>names(b.author).some(a=>sameName(a,n)));
const aboutThing=n=>[...books.values()].filter(b=>(b.about||[]).some(a=>sameName(a,n)||nkey(a)===nkey(n)));
const transBy=n=>[...books.values()].filter(b=>names(b.trans).some(a=>sameName(a,n)));
const bookNamed=n=>[...books.values()].find(b=>nkey(b.title)===nkey(n)||nkey(b.title.split(':')[0])===nkey(n));
const personBtn=n=>`<button class="plain pname" data-person="${esc(n)}">${esc(n)}</button>`;
function personSheet(n){const by=byPerson(n),ab=aboutThing(n),tr=transBy(n);
 const sec=(h,arr)=>arr.length?`<section class="bsec"><h3>${h} <small class="mono">${arr.length}</small></h3><div class="plist">${arr.map(b=>`<button class="prow" data-open="${esc(b.id)}">${mini(b)}<span><b>${esc(b.title)}</b><span class="au">${esc(b.author||'')}${b.year?' · '+esc(b.year):''}</span></span></button>`).join('')}</div></section>`:'';
 $('#dlg').innerHTML=`<div class="dh"><h2 style="font-size:24px">${esc(n)}</h2><button type="button" data-act="close" aria-label="Close">✕</button></div><div class="db" style="display:grid;gap:18px">${sec(W.personBy,by)}${sec(W.personAbout,ab)}${sec(W.personTrans,tr)}${by.length+ab.length+tr.length?'':`<p class="hint">${W.personNone}</p>`}</div>`;
 const d=$('#dlg');if(!d.open)d.showModal();d.scrollTop=0}
function viewBook(id){
 const b=books.get(id);if(!b)return;editing=null;
 const m=[...stkOf(b)];const ed=(b.edition||'').split(', ').filter(Boolean);
 const tags=GROUPS.filter(([g])=>g!=='genre'&&g!=='other').flatMap(([g])=>((b.tags||{})[g]||[]).map(t=>[g,t]));
 const inLists=[...lists.values()].filter(l=>(l.books||[]).includes(b.id));
 const row=(k,v)=>v?`<div class="kv"><span class="mono">${k}</span><span>${v}</span></div>`:'';
 const nextSt=b.status==='reading'?['read','Mark as read']:b.status==='read'||b.status==='always'?null:['reading','Start reading'];
 $('#dlg').innerHTML=`<div class="dh"><span class="mono" style="font-size:11px;text-transform:uppercase;color:var(--mute)">${esc(stName(b.status))}</span><span style="display:flex;gap:8px"><button type="button" class="heartbtn" data-heart="${esc(b.id)}" aria-pressed="${stkOf(b).has('♥')}" aria-label="${stkOf(b).has('♥')?'Remove heart':'Add heart'}">${HEART(26)}</button><button type="button" data-edit="${esc(b.id)}">Edit</button><button type="button" data-act="close" aria-label="Close">✕</button></span></div>
 <div class="db bp">${b.need&&b.isbn?`<div class="smpbar needbar"><span>${W.relookNeed}</span><button data-relook="${esc(b.id)}">${W.relook}</button></div>`:''}${b.gone?`<div class="gonebar"><span><b>${esc(LEFT[b.gone.how]||'Gone')}</b>${b.gone.note?' · '+esc(b.gone.note):''} · ${esc(fd(b.gone.at))}</span><button data-ungone="${esc(b.id)}">Back on my shelf</button></div>`:''}
  <div class="bphead"><button type="button" class="bpcbtn" data-chcover="${esc(b.id)}" aria-label="Change cover">${cov(b,'bpc')}${stkOf(b).has('♥')?`<i class="hst big">${HEART(56)}</i>`:''}<span class="chc">Change cover</span></button><div class="bpt">${secLine(b).length||b.lcc?`<p class="mono secln">${secLine(b).map(esc).join(' · ')}${b.lcc?`<span class="callno" title="Library of Congress">${esc(b.lcc)}</span>`:''}</p>`:''}<h2>${esc(b.title)}</h2>${b.subtitle?`<p class="bpsub">${esc(b.subtitle)}</p>`:''}${auOf(b)?`<p class="au" style="font-size:16px;margin:4px 0 0">${b.type==='journal'?esc(auOf(b)):names(b.author).map(personBtn).join(', ')}</p>`:''}${b.trans||b.olang?`<p class="au trl">${b.trans?`${W.transBy} ${names(b.trans).map(personBtn).join(', ')}`:''}${b.olang?`${b.trans?' ':''}${W.transFrom} ${esc(b.olang)}`:''}</p>`:''}${b.otitle?`<p class="au otl"><i>${esc(b.otitle)}</i></p>`:''}<p class="mono" style="font-size:11px;color:var(--mute);margin:10px 0 0;text-transform:uppercase">${[b.year,b.pages&&b.pages+' pages',b.series].filter(Boolean).map(esc).join(' · ')}</p>${rankNo(b)?`<button class="plain rkbadge" data-go="ranking">No. ${rankNo(b)} in your ranking</button>`:b.status==='read'&&b.type!=='journal'?`<button class="plain rkbadge" data-rankme="${esc(b.id)}">Place in your ranking</button>`:''}</div></div>
  ${m.length?`<div class="stks">${m.filter(t=>t!=='♥').map(t=>`<i class="stk3">${esc(t)}</i>`).join('')}</div>`:''}
  ${b.loan?`<div class="loan"><span>With <b>${esc(b.loan.to)}</b> since ${fd(b.loan.since)}</span><button class="pri" data-ret="${esc(b.id)}">Returned</button></div>`:''}
  <div class="stpick" role="group" aria-label="Reading">${SHELFST.map(([k,n])=>`<button type="button" data-qst="${k}" data-id="${esc(b.id)}" aria-pressed="${b.status===k}">${n}</button>`).join('')}</div>${b.status==='read'?`<div class="finln" id="finln">${b.finished?`<span>${W.finOn} <b>${esc(fd(b.finished))}</b></span><button class="plain" data-finpick="${esc(b.id)}">${W.finChange}</button>`:`<span class="mute">${W.finWhen}</span><button class="plain" data-fintoday="${esc(b.id)}">${W.finToday}</button><button class="plain" data-finpick="${esc(b.id)}">${W.finPick}</button>`}</div>`:''}
  <section class="bsec" id="websug"></section>
  <section class="bsec" id="photos"><h3>${W.phHead}${(b.photos||[]).length?` <small class="mono">${b.photos.length}</small>`:''}</h3>${(b.photos||[]).length?`<div class="phgrid">${b.photos.map((x,i)=>`<button type="button" class="phth" data-ph="${esc(b.id)}|${i}" aria-label="${W.phOpen} ${i+1}"><img src="${x.u}" alt="" loading="lazy"><span class="phcap mono">${x.at?esc(fd(x.at)):''}</span></button>`).join('')}</div>`:''}<p class="hint phhint">${W.phHint} <button type="button" class="plain" data-act="toalbum">${W.phAlbumLink}</button></p><label class="phadd">${W.phAdd}<input type="file" accept="image/*" multiple class="sr" data-phfile="${esc(b.id)}"></label></section><section class="bsec" id="quotes"><h3>${W.nqHead}</h3><div class="bnotes">${b.notes?`<span class="nqlab mono">${W.notesHead}</span><textarea data-notes="${esc(b.id)}" rows="3" placeholder="${W.notesPagePh}">${esc(b.notes||'')}</textarea><p class="hint nsaved" aria-live="polite"></p>`:`<details class="qadd nadd"><summary>${W.noteAdd}</summary><textarea data-notes="${esc(b.id)}" rows="3" placeholder="${W.notesPagePh}">${esc(b.notes||'')}</textarea><p class="hint nsaved" aria-live="polite"></p></details>`}</div>${(b.quotes||[]).length?`<span class="nqlab mono">${W.quotesHead} · ${b.quotes.length}</span>`:''}${(b.quotes||[]).map((q,i)=>`<blockquote class="qt"><p>${esc(q.t)}</p><footer class="mono">${q.p?'p. '+esc(q.p):''}<button class="plain" data-qdel="${esc(b.id)}|${i}" aria-label="${W.quoteDel}">✕</button></footer></blockquote>`).join('')}<details class="qadd"><summary>${W.quoteAdd}</summary><textarea id="qText" rows="3" placeholder="${W.quotePh}"></textarea><div class="qrow"><input id="qPage" placeholder="${W.quotePage}" inputmode="text"><button class="pri" data-qsave="${esc(b.id)}">${W.quoteSave}</button></div></details></section>
  ${b.type==='journal'&&(b.contents||[]).length?`<section class="bsec"><h3>What's inside</h3>${b.contents.map(c=>{const own=c.by&&[...books.values()].filter(x=>x.type!=='journal'&&x.author&&x.author.toLowerCase()===c.by.toLowerCase());return`<div class="piece">${c.kind?`<span class="mono">${esc(c.kind)}</span>`:''}<b>${esc(c.title)}</b>${c.by?`<span class="au">${esc(c.by)}</span>`:''}${own&&own.length?`<span class="chips">${own.slice(0,3).map(x=>`<button class="chip" data-open="${esc(x.id)}">On your shelf: ${esc(x.title)}</button>`).join('')}</span>`:''}</div>`}).join('')}</section>`:''}
  ${(()=>{if(b.type==='journal'||!b.author)return'';const a=b.author.toLowerCase(),hits=[...books.values()].filter(x=>x.type==='journal'&&(x.contents||[]).some(c=>(c.by||'').toLowerCase()===a));return hits.length?`<section class="bsec"><h3>Also in your journals</h3><div class="chips">${hits.map(x=>`<button class="chip" data-open="${esc(x.id)}">${esc(x.title)} ${esc(jlabel(x))}</button>`).join('')}</div></section>`:''})()}
  ${(b.about||[]).length?`<section class="bsec"><h3>${W.aboutHead}</h3><div class="chips">${b.about.map(a=>{const x=bookNamed(a);return x&&x.id!==b.id?`<button class="chip" data-open="${esc(x.id)}">${esc(x.title)}</button>`:`<button class="chip" data-person="${esc(a)}">${esc(a)}</button>`}).join('')}</div></section>`:''}${(()=>{const on=[...books.values()].filter(x=>x.id!==b.id&&(x.about||[]).some(a=>nkey(a)===nkey(b.title)||nkey(a)===nkey(b.title.split(':')[0])));return on.length?`<section class="bsec"><h3>${W.writtenOn}</h3><div class="chips">${on.map(x=>`<button class="chip" data-open="${esc(x.id)}">${esc(x.title)}${x.author?' · '+esc(x.author):''}</button>`).join('')}</div></section>`:''})()}
  ${tags.length?`<section class="bsec"><h3>Tags</h3><div class="chips">${tags.map(([g,t])=>`<button class="chip" data-tagjump="${esc(g+':'+t)}">${esc(t)}</button>`).join('')}</div></section>`:''}
  ${(b.binding||ed.length||b.grade||(b.flaws||[]).length||b.cnotes||b.bought||b.boughtAt)?`<section class="bsec"><h3>This copy</h3>${row('Bought',esc([fd(b.bought),b.boughtAt].filter(Boolean).join(' · ')))}${row('Binding',esc(b.binding))}${row('Edition',esc(ed.join(', ')))}${row('Condition',esc([b.grade,b.jacket&&'Jacket: '+b.jacket].filter(Boolean).join(' · ')))}${row('Wear',esc((b.flaws||[]).join(', ')))}${row('Notes',esc(b.cnotes))}${row('Publisher',esc([b.publisher,b.eyear].filter(Boolean).join(', ')))}${row('ISBN',esc(b.isbn))}${row('Lives',esc(b.where))}</section>`:''}
  ${inLists.length?`<section class="bsec"><h3>In your lists</h3><div class="chips">${inLists.map(l=>`<button class="chip" data-list-go="${esc(l.id)}">${esc(l.name)}</button>`).join('')}</div></section>`:''}
  <section class="bsec" id="more"></section>
  <section class="bsec" id="alike"></section>
  <section class="bsec bpact">${b.gone?`<button data-ungone="${esc(b.id)}">${W.backOnShelf}</button><button class="plain" data-act="delforever1" data-id="${esc(b.id)}">${W.deleteCompletely}</button>`:`<button data-qrm="${esc(b.id)}">${W.removeFromShelf}</button>`}${b.isbn&&b.type!=='journal'?`<button data-relook="${esc(b.id)}">${W.relook}</button>`:''}<button class="plain" data-qsel="${esc(b.id)}">${W.selectSeveral}</button></section>
  ${(b.history||[]).length?`<section class="bsec"><h3>Lending history</h3><ul class="hist">${b.history.map(h=>`<li>${esc(h.to)}, ${fd(h.since)} to ${fd(h.back)}</li>`).join('')}</ul></section>`:''}
 </div>`;
 const d=$('#dlg');if(!d.open)d.showModal();d.scrollTop=0;
 if(typeof moreAbout==='function')moreAbout(b)}
function openBook(id,preset){
 editing=id||null;st.del=null;pend=preset&&preset.pend||undefined;if(preset)delete preset.pend;
 const b=id?books.get(id):Object.assign({status:'tbr',tags:{},flaws:[]},preset||{});
 if(!b)return;
 const opt=(arr,v,blank)=>(blank?`<option value="">${blank}</option>`:'')+arr.map(x=>`<option ${x===v?'selected':''}>${esc(x)}</option>`).join('')+(v&&!arr.includes(v)?`<option selected>${esc(v)}</option>`:'');
 const ed=(b.edition||'').split(', ').filter(Boolean);
 const ls=[...lists.values()];
 const dupe=!id&&b.isbn&&[...books.values()].find(x=>isbnNorm(x.isbn)===isbnNorm(b.isbn));
 $('#dlg').innerHTML=`<form id="bf" novalidate><div class="dh"><h2 id="dt" style="font-size:24px">${id?(b.type==='journal'?'Edit issue':'Edit book'):'Add to your shelf'}</h2><button type="button" data-act="close" aria-label="Close">✕</button></div><div class="db">
 ${dupe?`<div class="loan" style="background:var(--butter)"><b>You already have this one: ${esc(dupe.title)}</b><button type="button" data-open="${esc(dupe.id)}">Open it</button></div>`:''}
 <div class="kindpick" role="radiogroup" aria-label="What is it"><label><input type="radio" name="kind" value="book" ${b.type!=='journal'&&b.type!=='zine'?'checked':''}><span>Book</span></label><label><input type="radio" name="kind" value="zine" ${b.type==='zine'?'checked':''}><span>${W.zine}</span></label><label><input type="radio" name="kind" value="journal" ${b.type==='journal'?'checked':''}><span>Journal issue</span></label></div>
 <div class="fhead"><button type="button" class="fcov" data-act="findcover" aria-label="${W.coverFind}"><span id="cvPrev">${coverPrev(b)}</span></button><div class="fhm"><label><span class="bonly">Title</span><span class="jonly">Journal name</span><input name="title" required value="${esc(b.need?'':b.title)}" autocomplete="off" list="jnames"></label><label class="bonly">${W.subtitleLabel}<input name="subtitle" value="${esc(b.subtitle)}" autocomplete="off" placeholder="${W.subtitlePh}"></label><label class="bonly">Author<input name="author" value="${esc(b.author)}" autocomplete="off"></label><div class="fcbtns"><button type="button" class="plain" data-act="findcover">${W.coverFind}</button><label class="plain lnk">${W.coverSnap}<input type="file" id="cvFile" accept="image/*" class="sr"></label><button type="button" class="plain" data-act="cvcolor">${W.cvColor}</button><button type="button" class="plain" data-act="noimg" ${img(b)?"":"hidden"}>${W.cvRemove}</button></div></div></div>
 <div class="fcsw" hidden><span class="hint">${W.cvColorHint}</span><div class="sw">${COVERS.map((c,i)=>`<label><input type="radio" name="cover" value="${i}" ${COVERS.indexOf(col(b))===i?'checked':''}><span style="background:${c}" title="Color ${i+1}"></span></label>`).join('')}</div></div>
 <div class="fg"><datalist id="jnames">${[...new Set([...books.values()].filter(x=>x.type==='journal').map(x=>x.title))].map(n=>`<option value="${esc(n)}">`).join('')}</datalist>
 <label class="jonly">Issue number<input name="issue" inputmode="numeric" value="${esc(b.issue)}" placeholder="247"></label>
 <label class="jonly">Season or date<input name="season" value="${esc(b.season)}" placeholder="Winter 2024"></label>
 <label class="jonly" style="grid-column:1/-1">What's inside<textarea name="contents" placeholder="One per line, like:&#10;Interview: The Art of Fiction — Annie Ernaux&#10;Essay: On Rent — Jane Doe">${esc((b.contents||[]).map(c=>(c.kind?c.kind+': ':'')+c.title+(c.by?' — '+c.by:'')).join('\n'))}</textarea><span class="hint">${W.contentsHint}</span></label>
 <label style="grid-column:1/-1">Reading<select name="status">${(b.status==='want'?STATUS:SHELFST).map(([k,n])=>`<option value="${k}" ${b.status===k?'selected':''}>${n}</option>`).join('')}</select></label><div class="finrow" ${b.status==='read'?'':'hidden'}>${ldF('finished','Finished',b.finished)}</div></div>
 <div class="fg gotrow">${ldF('bought',W.gotOn,b.bought)}<label>${W.gotFrom}<input name="boughtAt" value="${esc(b.boughtAt)}" placeholder="${W.boughtAtPh}" autocomplete="off" list="shops"></label><datalist id="shops">${[...new Set([...books.values()].map(x=>x.boughtAt).filter(Boolean))].map(n=>`<option value="${esc(n)}">`).join('')}</datalist></div>
 <details class="moredet"><summary><span>${W.moreDetails}<small class="mdsub">${W.moreDetailsSub}</small></span></summary><fieldset><legend>${W.fsBook}</legend><div class="fg"><label class="bonly">Year<input name="year" inputmode="numeric" value="${esc(b.year)}"></label>
 <label class="bonly">Series<input name="series" value="${esc(b.series)}"></label><label class="bonly">${W.transLabel}<input name="trans" value="${esc(b.trans)}" autocomplete="off" list="transl"></label><datalist id="transl">${[...new Set([...books.values()].map(x=>x.trans).filter(Boolean))].map(n=>`<option value="${esc(n)}">`).join('')}</datalist><label class="bonly">${W.olangLabel}<input name="olang" value="${esc(b.olang)}" autocomplete="off" list="olangs" placeholder="${W.olangPh}"></label><datalist id="olangs">${[...new Set([...W.languages,...[...books.values()].map(x=>x.olang).filter(Boolean)])].map(n=>`<option value="${esc(n)}">`).join('')}</datalist><label class="bonly" style="grid-column:1/-1">${W.otitleLabel}<input name="otitle" value="${esc(b.otitle)}" autocomplete="off"></label><label class="bonly" style="grid-column:1/-1">${W.aboutLabel}<input name="about" value="${esc((b.about||[]).join('; '))}" autocomplete="off" placeholder="${W.aboutPh}"><span class="hint">${W.aboutHint}</span></label>
 <label>Pages<input name="pages" inputmode="numeric" value="${esc(b.pages)}"></label>
 <label>Where it lives<input name="where" value="${esc(b.where)}" placeholder="${W.wherePh}"></label></div></fieldset>
 <fieldset class="bonly"><legend>${W.secLabel}</legend><div class="secpick" role="radiogroup" aria-label="Category">${SECS.map(k=>`<label><input type="radio" name="sec" value="${esc(k)}" ${secOf(b)===k?'checked':''}><span>${esc(k)}</span></label>`).join('')}<label><input type="radio" name="sec" value="" ${secOf(b)?'':'checked'}><span>${W.notSet}</span></label></div>
 <label>${W.genreLabel}<input name="t_genre" value="${esc(((b.tags||{}).genre||[]).join(', '))}" placeholder="${W.genrePh}" autocomplete="off"></label><div class="sugs" id="gsugs"></div>
 <label>${W.formLabel}<select name="form" id="formSel"></select></label><label>${W.lccLabel}<input name="lcc" value="${esc(b.lcc)}" placeholder="e.g. PR6061.E37" autocomplete="off" autocapitalize="characters"></label></fieldset>
 <fieldset class="tagsfs"><legend>Tags</legend><div class="tghead"><p class="hint" style="margin:0">${W.tagsHint}</p><span class="tgbtns"><button type="button" data-act="tagsuggest">${W.tagsSuggest}</button><button type="button" class="plain" data-act="tagresearch">${W.trBtn}</button></span></div><div class="tsugres" hidden></div>${GROUPS.filter(([g])=>g!=='genre'&&g!=='other').map(([g,n])=>tagPicker(g,n,((b.tags||{})[g]||[]),((b._auto||{})[g]||[]))).join('')}</fieldset>
 <fieldset><legend>This copy</legend><div class="fg"><label>Binding<select name="binding">${opt(BINDINGS,b.binding,'Not set')}</select></label><label>Publisher<input name="publisher" value="${esc(b.publisher)}"></label><label>Edition year<input name="eyear" inputmode="numeric" value="${esc(b.eyear)}"></label><label>ISBN<input name="isbn" inputmode="numeric" value="${esc(b.isbn)}"></label><label>Printing / number line<input name="printing" value="${esc(b.printing)}" placeholder="10 9 8 7 6 5 4 3 2 1"></label><label>Paid<input name="paid" value="${esc(b.paid)}" placeholder="$4 at a stoop sale"></label></div>
 <div class="checks">${EDMARKS.map(e=>`<label class="ck"><input type="checkbox" name="edition" value="${esc(e)}" ${ed.includes(e)?'checked':''}>${esc(e)}</label>`).join('')}</div>${ed.filter(e=>!EDMARKS.includes(e)).map(e=>`<input type="hidden" name="edition" value="${esc(e)}">`).join('')}</fieldset>
 <fieldset><legend>Condition</legend><div class="fg"><label>Book<select name="grade">${opt(GRADES,b.grade,'Not graded')}</select></label><label>Jacket<select name="jacket">${opt(['No jacket',...GRADES],b.jacket,'Not set')}</select></label></div>
 <div class="checks">${FLAWS.map(e=>`<label class="ck"><input type="checkbox" name="flaws" value="${esc(e)}" ${(b.flaws||[]).includes(e)?'checked':''}>${esc(e)}</label>`).join('')}</div>
 <label>Condition notes<textarea name="cnotes" placeholder="${W.condNotesPh}">${esc(b.cnotes)}</textarea></label></fieldset>
 <fieldset><legend>Lending</legend>${b.loan?`<div class="loan"><span>With <b>${esc(b.loan.to)}</b> since ${fd(b.loan.since)}${daysSince(b.loan.since)==null?'':' · '+daysSince(b.loan.since)+' days'}${b.loan.note?`<br><span class="hint" style="color:inherit">${esc(b.loan.note)}</span>`:''}</span><button type="button" class="pri" data-act="return">${W.returnedBtn}</button></div>`:`<div class="fg"><label>Lend to<input name="lendTo" placeholder="Name" autocomplete="off"></label>${ldF('lendSince','Since',today())}<label>Note<input name="lendNote" placeholder="${W.lendNotePh}"></label></div>${id?'<div><button type="button" class="sun" data-act="lend">Lend it</button></div>':''}`}
 ${(b.history||[]).length?`<div><b style="font-size:14px">Lent before</b><ul class="hist">${b.history.map(h=>`<li>${esc(h.to)}, ${fd(h.since)} to ${fd(h.back)}</li>`).join('')}</ul></div>`:''}</fieldset>
 <fieldset><legend>Lists</legend>${ls.length?`<div class="checks">${ls.map(l=>`<label class="ck"><input type="checkbox" name="lists" value="${esc(l.id)}" ${id&&(l.books||[]).includes(id)?'checked':''}>${esc(l.name)}</label>`).join('')}</div>`:''}<label>Start a new list with this book<input name="newList" placeholder="List name" autocomplete="off"></label></fieldset></details>
 </div><div class="foot">${id?`<button type="button" class="plain fdel" data-act="delbook">${W.delBook}</button>`:'<span></span>'}<span class="btns"><button type="button" data-act="close">Cancel</button><button class="pri">Save</button></span></div></form>`;
 const d=$('#dlg');if(!d.open)d.showModal();d.scrollTop=0;secForm(b);bfInit=bfSnap();
 if(!id)setTimeout(()=>{const t=d.querySelector('[name=title]');if(!t.value)t.focus()},30);
}
function coverPrev(b){const i=pend===null?'':pend?esc(pend):img(b);return i?`<span class="mini pic" style="width:90px;height:135px;box-shadow:4px 4px 0 var(--sh)"><img src="${i}" alt="Cover photo"></span>`:`<span class="mini" style="width:90px;height:135px;background:${col(b)};box-shadow:4px 4px 0 var(--sh)"></span>`}
const PXW=300,PXH=450;
function pxCanvas(src,sw,sh){const c=document.createElement('canvas');c.width=PXW;c.height=PXH;const x=c.getContext('2d');x.imageSmoothingQuality='high';x.fillStyle='#fff';x.fillRect(0,0,PXW,PXH);const r=Math.max(PXW/sw,PXH/sh),w=sw*r,h=sh*r;x.drawImage(src,(PXW-w)/2,(PXH-h)/2,w,h);return{c,x}}
function pxData(c){const w=c.toDataURL('image/webp',.82);return w.startsWith('data:image/webp')?w:c.toDataURL('image/jpeg',.85)}
async function toPhoto(file){const bm=await createImageBitmap(file),r=Math.min(1,1280/Math.max(bm.width,bm.height)),c=document.createElement('canvas');c.width=Math.round(bm.width*r);c.height=Math.round(bm.height*r);const x=c.getContext('2d');x.imageSmoothingQuality='high';x.drawImage(bm,0,0,c.width,c.height);const w=c.toDataURL('image/webp',.8);return{u:w.startsWith('data:image/webp')?w:c.toDataURL('image/jpeg',.82),w:c.width,h:c.height}}
const ymd=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
function wishView(){const ws=[...books.values()].filter(b=>b.status==='want'&&!b.gone).sort((a,c)=>(c.added||0)-(a.added||0));
 return`<div class="wish"><div class="albhead"><span class="mono">${W.wishKicker}</span><h2 class="n">${W.wishHead}</h2><p class="au" style="margin:0">${W.wishIntro}</p></div>
 <form class="wishadd" id="wishForm"><input name="wt" placeholder="${W.wishTitlePh}" autocomplete="off"><input name="wa" placeholder="${W.wishAuthorPh}" autocomplete="off"><input name="wn" placeholder="${W.wishNotePh}" autocomplete="off"><button class="pri">${W.wishAdd}</button></form>
 ${ws.length?`<ul class="wishlist">${ws.map(b=>`<li><div class="wt"><b>${esc(b.title)}</b>${b.author?`<span class="au">${esc(b.author)}</span>`:''}${b.wnote?`<span class="hint">${esc(b.wnote)}</span>`:''}</div><div class="wbtns"><button type="button" data-wishgot="${esc(b.id)}">${W.wishGot}</button><button type="button" class="plain" data-wishrm="${esc(b.id)}" aria-label="${W.wishRemove}">✕</button></div></li>`).join('')}</ul>`:`<p class="hint">${W.wishEmpty}</p>`}</div>`}
function albumPhotos(){const m=new Map();books.forEach(b=>(b.photos||[]).forEach((x,i)=>{const k=x.g||x.u.slice(-60)+x.u.length;if(!m.has(k))m.set(k,{x,ids:[],first:[b.id,i]});m.get(k).ids.push(b.id)}));return[...m.values()].sort((a,c)=>String(c.x.at||'').localeCompare(String(a.x.at||'')))}
function albumView(){const ps=albumPhotos();st._alb=ps;const nb=new Set(ps.flatMap(p=>p.ids)).size;
 if(!ps.length)return`<div class="album"><h2 class="n">${W.albHead}</h2><p class="hint">${W.albEmpty}</p></div>`;
 const groups=[];ps.forEach((p,k)=>{const mo=String(p.x.at||'').slice(0,7);let g=groups[groups.length-1];if(!g||g.mo!==mo){g={mo,items:[]};groups.push(g)}g.items.push([p,k])});
 return`<div class="album"><div class="albhead"><span class="mono">${W.albKicker}</span><h2 class="n">${W.albHead}</h2><p class="mono albcount">${ps.length} ${ps.length===1?W.albPhoto:W.albPhotos} · ${nb} ${nb===1?'book':'books'}</p></div>
 ${groups.map(g=>`<section class="albmo"><h3 class="mono">${g.mo?esc(fd(g.mo)):W.albUndated}<small>${g.items.length}</small></h3><div class="csheet">${g.items.map(([p,k])=>{const t=p.ids.map(i=>books.get(i)).filter(Boolean);return`<figure class="csit"><button type="button" class="csimg" data-alb="${k}" aria-label="${esc(t.map(b=>b.title).join(', '))}"><img src="${p.x.u}" alt="" loading="lazy"${p.x.w?` width="${p.x.w}" height="${p.x.h}"`:''}></button><figcaption class="cscap"><span class="csbooks">${t.map(b=>`<button type="button" data-open="${esc(b.id)}">${esc(b.title)}</button>`).join('<span class="sep">, </span>')}</span><span class="mono">${p.x.at?esc(fd(p.x.at)):''}</span></figcaption></figure>`}).join('')}</div></section>`).join('')}</div>`}
function albShow(k){const ps=st._alb||albumPhotos();if(!ps.length)return;k=(k+ps.length)%ps.length;const p=ps[k],x=p.x,d=$('#pdlg'),t=p.ids.map(i=>books.get(i)).filter(Boolean);
 d.innerHTML=`<div class="phv"><div class="phtop"><span class="mono">${x.at?esc(fd(x.at)):''} · ${k+1} / ${ps.length}</span><button type="button" data-phclose aria-label="Close">✕</button></div><img src="${x.u}" alt="">${ps.length>1?`<div class="phnav"><button type="button" data-alb="${k-1}" aria-label="${W.phPrev}">‹</button><button type="button" data-alb="${k+1}" aria-label="${W.phNext}">›</button></div>`:''}<div class="phalso"><span class="mono">${W.albIn}</span>${t.map(y=>`<button type="button" data-phgo="${esc(y.id)}">${esc(y.title)}</button>`).join('')}</div><div class="phbot"><button type="button" class="plain" data-phattach="${esc(p.first[0])}|${p.first[1]}">${W.phAttach}</button></div></div>`;
 if(!d.open)d.showModal()}
function phAttach(id,i){const b=books.get(id),x=b&&(b.photos||[])[i];if(!x)return;const has=new Set([...books.values()].filter(y=>x.g&&(y.photos||[]).some(z=>z.g===x.g)).map(y=>y.id));
 const all=[...books.values()].filter(y=>y.id!==id&&onShelf(y)).sort((a,c)=>(c.added||0)-(a.added||0)),d=$('#pdlg');
 d.innerHTML=`<div class="phpick"><div class="phtop"><b>${W.phAttachHead}</b><button type="button" data-ph="${esc(id)}|${i}" aria-label="Back">✕</button></div><img class="phmini" src="${x.u}" alt=""><input type="search" id="phq" placeholder="${W.phAttachFind}" autocomplete="off"><div class="phlist">${all.map(y=>`<label class="phrow" data-t="${esc((y.title+' '+(y.author||'')).toLowerCase())}"><input type="checkbox" value="${esc(y.id)}" ${has.has(y.id)?'checked disabled':''}><span><b>${esc(y.title)}</b>${y.author?` <span class="au">${esc(y.author)}</span>`:''}</span></label>`).join('')}</div><div class="phbot"><button type="button" class="pri" data-phattsave="${esc(id)}|${i}">${W.phAttachSave}</button></div></div>`;
 const q=$('#phq');q.oninput=()=>{const v=q.value.trim().toLowerCase();d.querySelectorAll('.phrow').forEach(r=>r.hidden=!!v&&!r.dataset.t.includes(v))}}
function phShow(id,i){const b=books.get(id),ps=(b&&b.photos)||[];if(!ps.length){$('#pdlg').close();return}i=(i+ps.length)%ps.length;const x=ps[i],d=$('#pdlg');
 d.innerHTML=`<div class="phv"><div class="phtop"><span class="mono">${x.at?esc(fd(x.at)):''}${ps.length>1?` · ${i+1} / ${ps.length}`:''}</span><button type="button" data-phclose aria-label="Close">✕</button></div><img src="${x.u}" alt="${esc(b.title)}">${ps.length>1?`<div class="phnav"><button type="button" data-ph="${esc(id)}|${i-1}" aria-label="${W.phPrev}">‹</button><button type="button" data-ph="${esc(id)}|${i+1}" aria-label="${W.phNext}">›</button></div>`:''}${x.g?(()=>{const o=[...books.values()].filter(y=>y.id!==id&&(y.photos||[]).some(z=>z.g===x.g));return o.length?`<div class="phalso"><span class="mono">${W.phAlso}</span>${o.map(y=>`<button type="button" data-phgo="${esc(y.id)}">${esc(y.title)}</button>`).join('')}</div>`:''})():''}<div class="phbot"><button type="button" class="plain" data-phattach="${esc(id)}|${i}">${W.phAttach}</button><button type="button" class="plain" data-phdel="${esc(id)}|${i}">${W.phDel}</button></div></div>`;
 if(!d.open)d.showModal()}
async function toCover(file){const bm=await createImageBitmap(file),{c,x}=pxCanvas(bm,bm.width,bm.height);return pxData(c)}
async function oldToCover(file){const bm=await createImageBitmap(file),W=300,H=450,c=document.createElement('canvas');c.width=W;c.height=H;const x=c.getContext('2d'),r=Math.max(W/bm.width,H/bm.height),w=bm.width*r,h=bm.height*r;x.fillStyle='#fff';x.fillRect(0,0,W,H);x.drawImage(bm,(W-w)/2,(H-h)/2,w,h);return c.toDataURL('image/jpeg',.78)}
function parseContents(t){return String(t||'').split('\n').map(l=>l.trim()).filter(Boolean).slice(0,200).map(l=>{let kind='',by='';const k=l.match(/^([A-Za-z ]{2,20}):\s*(.*)$/);if(k){kind=k[1].trim();l=k[2]}const d=l.split(/\s+[—–-]\s+/);if(d.length>1){by=d.pop().trim();l=d.join(' — ')}return{kind,title:l.trim(),by}})}
function secForm(b){const f=$('#bf');if(!f||!f.elements.form)return;
 const fill=()=>{const k=(f.querySelector('[name=sec]:checked')||{}).value||'',c=CATEGORIES[k];
  const lc=x=>x.toLowerCase(),mine=tagSugs('genre').filter(t=>!c||!SECS.some(o=>o!==k&&CATEGORIES[o].genres.map(lc).includes(t)));
  const sug=[...new Set([...(c?c.genres.map(lc):[]),...mine])].slice(0,24);
  $('#gsugs').innerHTML=sug.map(t=>`<button type="button" data-sug="genre" data-v="${esc(t)}">${esc(t)}</button>`).join('');
  const cur=f.elements.form.value||formOf(b),opts=[...new Set([...(c?c.forms:[]),...(cur?[cur]:[])])];
  f.elements.form.innerHTML=`<option value="">Not set</option>`+opts.map(o=>`<option ${o===cur?'selected':''}>${esc(o)}</option>`).join('')};
 fill();f.querySelectorAll('[name=sec]').forEach(r=>r.addEventListener('change',fill))}

// ---- never lose a book form: ask before discarding, keep a draft while typing ----
const DK=LK+'.draft';let bfInit=null,dT=null;
const bfSnap=()=>{const f=$('#bf');if(!f)return null;return JSON.stringify([...new FormData(f).entries()].filter(([k,v])=>typeof v==='string'))};
const bfDirty=()=>{const n=bfSnap();return n!=null&&bfInit!=null&&n!==bfInit};
function draftSave(){clearTimeout(dT);dT=setTimeout(()=>{const f=$('#bf');if(!f)return;if(!bfDirty()){try{localStorage.removeItem(DK)}catch(e){}return}
 try{localStorage.setItem(DK,JSON.stringify({id:editing,data:JSON.parse(bfSnap()),pend:typeof pend==='string'&&pend.length<200000?pend:undefined,at:Date.now()}))}catch(e){}},400)}
const draftClear=()=>{clearTimeout(dT);bfInit=null;try{localStorage.removeItem(DK)}catch(e){}};
function bfFill(data){const f=$('#bf');if(!f)return;const multi={};data.forEach(([k,v])=>(multi[k]=multi[k]||[]).push(v));
 Object.entries(multi).forEach(([k,vs])=>{const els=[...f.querySelectorAll(`[name="${CSS.escape(k)}"]`)];if(!els.length)return;
  if(els[0].type==='radio'||els[0].type==='checkbox')els.forEach(e=>e.checked=vs.includes(e.value));else els[0].value=vs[0]});
 f.querySelectorAll('[type=checkbox]').forEach(e=>{if(!multi[e.name])e.checked=false});
 GROUPS.forEach(([g])=>{if(g!=='genre'&&g!=='other')tagRedraw(g)});if(typeof secForm==='function'){const fs=f.elements.form;const keep=multi.form&&multi.form[0];secForm({});if(keep&&fs)fs.value=keep}}
function askDiscard(){const f=$('#bf');if(!f)return;let bar=$('#discardBar');if(bar){bar.scrollIntoView({block:'nearest'});return}
 bar=document.createElement('div');bar.id='discardBar';bar.className='discard';bar.innerHTML=`<span>${W.discardAsk}</span><button type="button" class="pri" data-act="keepediting">${W.discardKeep}</button><button type="button" data-act="discard">${W.discardYes}</button>`;
 f.querySelector('.dh').after(bar);bar.querySelector('.pri').focus()}
function closeDlg(){if($('#bf')&&bfDirty()){askDiscard();return}draftClear();$('#dlg').close()}
$('#dlg').addEventListener('cancel',e=>{if($('#bf')&&bfDirty()){e.preventDefault();askDiscard()}});
$('#dlg').addEventListener('close',()=>{if(!$('#bf'))return});
document.addEventListener('input',e=>{if(e.target.closest&&e.target.closest('#bf'))draftSave()});
// notes are written right on the book page and save themselves
document.addEventListener('toggle',e=>{const d=e.target;if(d.open&&d.classList&&d.classList.contains('qadd')){const x=d.querySelector('textarea');x&&setTimeout(()=>x.focus(),20)}},true);
document.addEventListener('input',e=>{const t=e.target;if(!t.dataset||!t.dataset.notes)return;clearTimeout(t._nt);t._nt=setTimeout(()=>{const b=books.get(t.dataset.notes);if(!b)return;b.notes=t.value;putBook(b);const s=t.parentNode.querySelector('.nsaved');if(s)s.textContent=W.notesSaved},500)});
document.addEventListener('change',e=>{if(e.target.closest&&e.target.closest('#bf'))draftSave()});
function draftOffer(){let d;try{d=JSON.parse(localStorage.getItem(DK)||'null')}catch(e){}if(!d||!d.data||Date.now()-d.at>14*864e5)return;
 const title=(d.data.find(([k])=>k==='title')||[])[1]||W.draftUntitled;const e=$('#toast');
 toastUndo(W.draftFound.replace('#',title),()=>{openBook(d.id&&books.has(d.id)?d.id:null,d.pend?{pend:d.pend}:undefined);bfFill(d.data);bfInit='[]';draftSave()});
 const u=$('#toast button');if(u)u.textContent=W.draftRestore}
function saveForm(mode){
 const f=$('#bf'),v=new FormData(f),g=k=>String(v.get(k)||'').trim();
 const title=g('title');if(!title){f.title.focus();toast(W.needTitle);return}
 const b=editing&&books.get(editing)?clone(books.get(editing)):{id:mkid('b'),added:Date.now(),history:[]};const wasRead=b.status==='read',wasExisting=!!(editing&&books.get(editing));
 Object.assign(b,{subSplit:1,title,subtitle:g('subtitle'),author:g('author'),year:g('year'),series:g('series'),status:g('status'),trans:g('trans'),olang:g('olang'),otitle:g('otitle'),about:String(v.get('about')||'').split(';').map(x=>x.trim().replace(/\s+/g,' ')).filter(Boolean),sec:g('sec'),form:g('form'),lcc:g('lcc'),finished:ldV(f,'finished'),bought:ldV(f,'bought'),boughtAt:g('boughtAt'),where:g('where'),pages:g('pages'),binding:g('binding'),publisher:g('publisher'),eyear:g('eyear'),isbn:g('isbn'),printing:g('printing'),paid:g('paid'),edition:v.getAll('edition').filter(Boolean).join(', '),grade:g('grade'),jacket:g('jacket'),type:g('kind')==='journal'?'journal':g('kind')==='zine'?'zine':'book',issue:g('issue'),season:g('season'),contents:parseContents(g('contents')),flaws:v.getAll('flaws'),cnotes:g('cnotes'),cover:+g('cover')});
 if(!Number.isInteger(b.cover))delete b.cover;
 delete b.need;
 if(pend===null){delete b.img;delete b.coverUrl}else if(pend&&pend.startsWith('data:')){b.img=pend;delete b.coverUrl}else if(pend){b.coverUrl=pend;delete b.img}
 const oldOther=(b.tags||{}).other||[];b.tags={other:oldOther};GROUPS.filter(([k])=>v.has('t_'+k)).forEach(([k])=>b.tags[k]=[...new Set(tagsOf(v.get('t_'+k)).map(t=>foldTag(k,t)).filter(Boolean))]);delete b._auto;
 if(!b.loan&&g('lendTo'))b.loan={to:g('lendTo'),since:ldV(f,'lendSince')||today(),note:g('lendNote')};
 if(mode==='lend'&&!b.loan){f.lendTo.focus();toast('Who is borrowing it?');return}
 if(mode==='return'&&b.loan){(b.history=b.history||[]).unshift({to:b.loan.to,since:b.loan.since,back:today()});delete b.loan;toast(W.returnedToast+title)}
 putBook(b);draftClear();
 const chosen=new Set(v.getAll('lists'));
 lists.forEach(l=>{const has=(l.books||[]).includes(b.id),want=chosen.has(l.id);if(has!==want){const n=clone(l);n.books=want?[...(n.books||[]),b.id]:n.books.filter(x=>x!==b.id);putList(n)}});
 if(g('newList'))putList({id:mkid('l'),name:g('newList'),note:'',books:[b.id],added:Date.now()});
 editing=b.id;render();
 if(mode)openBook(b.id);else{if(editing&&wasExisting)viewBook(b.id);else $('#dlg').close();if(b.status==='read'&&!wasRead){sticker('Read · '+new Date().toLocaleDateString(undefined,{month:'short',year:'numeric'}));rankSoon(b)}else toast(mode===undefined?W.saved:'')}
}
function returnBook(id){const b=books.get(id);if(!b||!b.loan)return;const n=clone(b);(n.history=n.history||[]).unshift({to:n.loan.to,since:n.loan.since,back:today()});delete n.loan;putBook(n);render();if($('#dlg').open)viewBook(id);toast(W.returnedToast+n.title)}

function backup(){
 const days=lastBackup?Math.round((Date.now()-lastBackup)/864e5):null;
 $('#dlg').innerHTML=`<div class="dh"><h2 id="dt" style="font-size:24px">Backup</h2><button type="button" data-act="close" aria-label="Close">✕</button></div><div class="db"><p style="margin:0">Your shelf lives on this phone. Save a backup file now and then (to Files, iCloud Drive or Google Drive) so you never lose it. ${days===null?'You haven\'t made one yet.':`Last backup: ${days===0?'today':days+' day'+(days===1?'':'s')+' ago'}.`}</p>
 <div class="btns"><button class="pri" data-act="savefile">Save backup file</button><button data-act="copyb">Copy as text</button></div>
 <fieldset><legend>Restore</legend><p class="hint" style="margin:0">Books already here stay, and matching ones are updated. This also brings over books from the first version of the app: use its Backup button, copy, and paste here.</p><label class="btn" style="justify-self:start">Open a backup file<input type="file" id="impFile" accept="application/json,.json,text/plain" class="sr"></label><label>Or paste a backup<textarea id="imp" rows="4"></textarea></label><div><button data-act="import">Restore from pasted text</button></div></fieldset></div>`;
 if(!$('#dlg').open)$('#dlg').showModal()}
const dump=()=>JSON.stringify({app:'little-shelf',saved:new Date().toISOString(),books:[...books.values()],lists:[...lists.values()]});
function restore(text){try{const o=JSON.parse(text);let n=0;(o.books||[]).forEach(b=>{if(b&&b.id&&b.title){const c=clone(b);tidyFlaws(c);putBook(c);n++}});(o.lists||[]).forEach(l=>{if(l&&l.id&&l.name)putList({...clone(l),books:Array.isArray(l.books)?l.books:[]})});$('#dlg').close();render();toast(n+' books restored')}catch(x){toast('That doesn\'t look like a backup')}}
function marked(){lastBackup=Date.now();prefs();render()}
function samples(){
 const T=(genre,theme,setting,mood,other)=>({genre,theme,setting,mood,other:other||[]});
 const S=[
 ['Small Things Like These','Claire Keegan','2021','read',5,T(['literary fiction','novella'],['complicity','kindness','christmas'],['ireland','1980s','small town'],['quiet','winter']),'Trade paperback','Very Good',['Creased or cracked spine'],{}],
 ['Foster','Claire Keegan','2010','read',5,T(['literary fiction','novella'],['childhood','belonging'],['ireland','farm','summer'],['tender']),'Hardcover with jacket','Fine',[],{loan:{to:'Maya',since:'2026-11-20',note:'Swapping for her copy of Stoner'}}],
 ['Ethan Frome','Edith Wharton','1911','tbr',0,T(['classic','novella'],['longing','duty'],['new england','winter'],['bleak','winter'],[]),'Mass market paperback','Good',['Faded or toned','Writing inside'],{}],
 ['A Christmas Carol','Charles Dickens','1843','read',4,T(['classic','novella'],['redemption','poverty','christmas'],['london','victorian'],['cozy','winter'],[]),'Hardcover','Very Good',['Worn edges or corners'],{}],
 ['Winter in Sokcho','Elisa Shua Dusapin','2016','reading',0,T(['literary fiction','novella','translated'],['identity','loneliness'],['south korea','seaside town','winter'],['quiet','winter']),'Trade paperback','Near Fine',[],{}],
 ['Train Dreams','Denis Johnson','2011','want',0,T(['literary fiction','novella'],['grief','change'],['american west','early 1900s'],['melancholy']),'','',[],{}],
 ['Piranesi','Susanna Clarke','2020','read',5,T(['fantasy'],['solitude','wonder'],['endless house'],['dreamy']),'Hardcover with jacket','Near Fine',['Faded or toned'],{loan:{to:'Theo',since:'2026-10-28',note:''},history:[{to:'Jun',since:'2026-03-02',back:'2026-04-10'}]}],
 ['Convenience Store Woman','Sayaka Murata','2016','read',4,T(['literary fiction','translated'],['work','conformity'],['tokyo'],['funny','odd'],['book club']),'Trade paperback','Good',['Worn edges or corners','Writing inside'],{}],
 ['The Snow Child','Eowyn Ivey','2012','tbr',0,T(['literary fiction','magical realism'],['grief','longing','parenthood'],['alaska','1920s','winter'],['winter','fairytale']),'Trade paperback','Very Good',['Marks or stains'],{}]];
 const ids={};let t=Date.now();
 S.forEach(([title,author,year,status,rating,tags,binding,grade,flaws,x],i)=>{const GM={'literary fiction':'literary','classic':'classics'},gl=tags.genre||[];if(gl.includes('translated'))tags.other=[...(tags.other||[]),'translated'];const form=gl.includes('novella')?'Novella':gl.includes('novel')?'Novel':'';tags.genre=gl.filter(g=>!['novella','novel','translated'].includes(g)).map(g=>GM[g]||g);
 const b={id:mkid('b'),added:t-i*1000,title,author,year,status,tags,sec:'Fiction',form,binding,grade,flaws,history:[],...x,sample:true};if(status==='read'&&!b.finished){const d=new Date();d.setMonth(Math.max(0,d.getMonth()-((i*3)%11)));d.setDate(5+i);b.finished=d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(Math.min(28,d.getDate()))}ids[title]=b.id;putBook(b)});
 putList({id:mkid('l'),sample:true,name:'Winter novellas',note:'Short and snowy, for December evenings',books:['Small Things Like These','Ethan Frome','Winter in Sokcho','A Christmas Carol','Train Dreams'].map(n=>ids[n]),added:t});
 putList({id:mkid('l'),sample:true,name:'Comfort rereads',note:'',books:['Piranesi','Foster','A Christmas Carol'].map(n=>ids[n]),added:t-1});
 render();toast('Sample books added')}

function pixelate(){
 document.querySelectorAll('.pic img:not([data-px]),.cpick img:not([data-px])').forEach(im=>{im.dataset.px='1';
  const go=()=>{if(!im.isConnected||!im.naturalWidth)return;if(im.naturalWidth<=PXW){im.classList.add('pxi');return}const{c,x}=pxCanvas(im,im.naturalWidth,im.naturalHeight);
   c.className='pxc';c.setAttribute('aria-hidden','true');im.style.display='none';im.after(c)};
  im.complete?go():im.addEventListener('load',go,{once:true})})}
new MutationObserver(()=>pixelate()).observe(document.body,{childList:true,subtree:true});
// the year a work first came out, not this edition: Wikidata's publication date for the work, else Open Library's first year for title + author
async function firstYear(title,author,otitle){const t=String(title||'').split(':')[0].trim().replace(/"/g,''),sur=surOf(author);if(!t||!sur)return 0;
 const bare=t.replace(/^(the|a|an) /i,''),labs=wdTitleLabels(title,otitle);const ys=[];
 const q=`SELECT DISTINCT ?d ?al WHERE{VALUES ?l{${labs}}?w rdfs:label ?l;wdt:P50 ?a;wdt:P577 ?d.?a rdfs:label ?al.FILTER(lang(?al)="en")}LIMIT 80`;
 const d=await jget('https://query.wikidata.org/sparql?format=json&query='+encodeURIComponent(q),8000);((d&&d.results&&d.results.bindings)||[]).forEach(r=>{const y=parseInt(String(r.d&&r.d.value||'').replace(/^\+/,''),10);if(r.al&&surIn(r.al.value,sur)&&y>0)ys.push(y)});
 const nt=x=>fold(x).replace(/^(the|a|an) /,'').replace(/[^a-z0-9]+/g,' ').trim();
 const r=await jget(`https://openlibrary.org/search.json?title=${encodeURIComponent(bare)}&author=${encodeURIComponent(String(author).split(',')[0].trim())}&fields=title,first_publish_year&sort=editions&limit=5`);(r&&r.docs||[]).forEach(x=>{if(x.first_publish_year&&nt(x.title)===nt(t))ys.push(x.first_publish_year)});
 const y=ys.filter(y=>y<=new Date().getFullYear());return y.length?Math.min(...y):0}
// books saved with an edition's year instead of the work's: check each once
async function fixYears(){if(!navigator.onLine)return;let n=0;
 for(const b of [...books.values()]){if(n>=30)break;if(b.type==='journal'||b.need||b.yrTried2||!b.title||!b.author)continue;n++;
  const y=await firstYear(b.title,b.author,b.otitle);const c=books.get(b.id);if(!c)continue;c.yrTried2=1;if(y&&(!+c.year||y<+c.year))c.year=String(y);putBook(c)}
 render()}
async function sharpenCovers(){if(!navigator.onLine)return;let n=0;
 for(const b of [...books.values()]){if(n>=40)break;if(b.type==='journal'||!b.isbn||b.sharpTried||typeof b.img!=='string'||!b.img.startsWith('data:'))continue;
  try{const im=new Image();im.src=b.img;await im.decode();if(im.naturalWidth>120)continue}catch(e){continue}
  n++;const isbn=isbnNorm(b.isbn);let k='';
  if(await probe(`https://covers.openlibrary.org/b/isbn/${isbn}-M.jpg?default=false`)){k=await keepCover(`https://covers.openlibrary.org/b/isbn/${isbn}-L.jpg`)}
  const c=books.get(b.id);if(!c)continue;c.sharpTried=1;if(k&&k.startsWith('data:'))c.img=k;putBook(c)}
 if(n)render()}
async function shrinkOld(){for(const b of books.values()){if(typeof b.img==='string'&&b.img.startsWith('data:image/jpeg')){try{const im=new Image();im.src=b.img;await im.decode();if(im.naturalWidth<=PXW)continue;const{c,x}=pxCanvas(im,im.naturalWidth,im.naturalHeight);b.img=pxData(c);putBook(b)}catch(e){}}}}
// ---- personal ranking: a few "which did you like more?" picks place each book ----
const ranked=()=>[...books.values()].filter(b=>b.rk!=null&&b.type!=='journal').sort((a,b)=>b.rk-a.rk);
const rankNo=b=>{if(b.rk==null)return 0;const r=ranked();return r.findIndex(x=>x.id===b.id)+1};
let rk=null;
// the old hand-written labels on Calendar and Ranking were removed; saved ones are kept but not shown
const moodChip=k=>'';
function moodSheet(k){const d=$('#dlg');d.innerHTML=`<div class="dh"><h2 style="font-size:22px">Your label</h2><button type="button" data-act="close" aria-label="Close">✕</button></div>
 <div class="db qsheet"><p class="hint" style="margin:0">A few words of your own${k==='rank'?' for your ranking':' for this month'}. Only you see it.</p>
 <input id="moodIn" maxlength="40" value="${esc(st.moods[k]||'')}" placeholder="${k==='rank'?'e.g. the ones that got under my skin':'e.g. snowed in, Russian novels'}">
 <div class="btns"><button class="pri" data-act="moodsave">Save</button>${st.moods[k]?'<button class="plain" data-act="moodclear">Remove it</button>':''}</div></div>`;d.dataset.mood=k;if(!d.open)d.showModal();setTimeout(()=>$('#moodIn').focus(),50)}
const BANDS=W.rankBands;
const bandOf=(i,n)=>{const t=Math.round(n/3);return i<t?0:i>=n-t?2:1};
function rankStart(id,queue){const b=books.get(id);if(!b)return;const list=ranked().filter(x=>x.id!==id);
 if(!list.length){b.rk=1000;putBook(b);render();sticker(W.rankFirst);rankNext(queue||[]);return}
 rk={id,lo:0,hi:list.length,list,queue:queue||[]};st.rkmode==='scroll'?rankScroll(Math.floor(list.length/2)):rankAsk()}
function rankAsk(){const{id,lo,hi,list}=rk;if(lo>=hi)return rankPlace();const mid=Math.floor((lo+hi)/2),a=books.get(id),o=list[mid];rk.mid=mid;
 const left=Math.max(1,Math.ceil(Math.log2(hi-lo+1)));const c=(b,k)=>`<button class="rkc" data-rkpick="${k}">${cov(b,'')}<b>${esc(b.title)}</b><span class="au">${esc(auOf(b))}</span></button>`;
 const d=$('#rdlg');d.innerHTML=`<div class="dh"><h2 style="font-size:22px">${W.rankAskTitle}</h2><button type="button" data-act="rkskip">Not now</button></div><div class="db rk"><div class="rkpair">${c(a,'new')}<span class="rkor mono">or</span>${c(o,'old')}</div><p class="hint" style="margin:0">${W.rankAskHint}</p><div class="rkfoot"><button class="plain" data-rkpick="same">${W.rankSame}</button><span class="mono">About ${left} more</span></div><button class="plain rsswap" data-act="rsgo">${W.rankToScroll}</button></div>`;if(!d.open)d.showModal()}
function rankPick(k){if(!rk)return;const m=rk.mid;if(k==='new')rk.hi=m;else if(k==='old')rk.lo=m+1;else{rk.lo=rk.hi=m+1}rankAsk()}
function rankPlace(){const{id,lo,list,queue}=rk;rk=null;const b=books.get(id);if(!b)return;const up=list[lo-1],dn=list[lo];
 let v=up&&dn?(up.rk+dn.rk)/2:up?up.rk-1000:dn?dn.rk+1000:1000;
 if(up&&dn&&Math.abs(up.rk-dn.rk)<1e-6){const all=[...list.slice(0,lo),b,...list.slice(lo)];all.forEach((x,i)=>{x.rk=(all.length-i)*1000;putBook(x)});v=b.rk}
 b.rk=v;putBook(b);$('#rdlg').close();render();if($('#dlg').open&&$('#dlg [data-chcover="'+id+'"]'))viewBook(id);
 sticker(`No. ${lo+1} of ${list.length+1}`);rankNext(queue)}
// ---- scroll to place: a still arrow that clicks between books ----
let actx=null;
function tickOn(){try{actx=actx||new(window.AudioContext||window.webkitAudioContext)();if(actx.state==='suspended')actx.resume()}catch(e){}}
function tick(){try{navigator.vibrate&&navigator.vibrate(5)}catch(e){}if(st.quiet||!actx||actx.state!=='running')return;
 try{const t=actx.currentTime,o=actx.createOscillator(),g=actx.createGain();o.type='square';o.frequency.setValueAtTime(2200,t);o.frequency.exponentialRampToValueAtTime(900,t+.018);g.gain.setValueAtTime(.05,t);g.gain.exponentialRampToValueAtTime(.0001,t+.03);o.connect(g);g.connect(actx.destination);o.start(t);o.stop(t+.035)}catch(e){}}
function rankScroll(start){if(!rk)return;const{id,list}=rk,b=books.get(id),n=list.length,big=n>=6;
 const row=(x,i)=>`<div class="rsrow"><span class="rkn mono">${i+1}</span>${mini(x)}<span class="rst"><b>${esc(x.title)}</b><span class="au">${esc(auOf(x))}</span></span>${x.gone?`<i class="rsgone mono">${esc(LEFT[x.gone.how]||'Gone')}</i>`:''}</div>`;
 const d=$('#rdlg');d.innerHTML=`<div class="dh"><h2 style="font-size:22px">${W.rankScrollTitle}</h2><button type="button" data-act="rkskip">Not now</button></div>
 <div class="db rs"><div class="rsnew">${mini(b)}<span class="rst"><b>${esc(b.title)}</b><span class="au">${esc(auOf(b))}</span></span><span class="rspos mono" aria-live="polite"></span></div>
 <div class="rsbox"><div class="rsmark" aria-hidden="true"><svg width="16" height="18" viewBox="0 0 16 18"><path d="M1 1 L15 9 L1 17 Z" fill="var(--acc2)" stroke="var(--ink)" stroke-width="1.5" stroke-linejoin="round"/></svg></div>
 <div class="rsscroll" tabindex="0" aria-label="Scroll to choose a spot"><div class="rspad"></div>${list.map((x,i)=>`<div class="rsgap" data-i="${i}"></div>${row(x,i)}`).join('')}<div class="rsgap" data-i="${n}"></div><div class="rspad"></div></div>
 <div class="rsrail" aria-hidden="true"><i></i></div></div>
 <div class="rsfoot"><button type="button" class="rsstep" data-rs="-1" aria-label="Up one">▲</button><button type="button" class="rsstep" data-rs="1" aria-label="Down one">▼</button><button type="button" class="pri" data-act="rsput">${W.rankPut}</button></div>
 <div class="rkfoot"><button class="plain" data-act="rsask">${W.rankToAsk}</button><button class="plain" data-act="rsquiet">${st.quiet?'Clicks: off':'Clicks: on'}</button></div></div>`;
 if(!d.open)d.showModal();
 const sc=d.querySelector('.rsscroll'),gaps=[...sc.querySelectorAll('.rsgap')],pos=d.querySelector('.rspos'),thumb=d.querySelector('.rsrail i'),rail=d.querySelector('.rsrail');
 let cur=-1,quiet=true;const mid=g=>g.offsetTop+g.offsetHeight/2;
 const at=()=>{const c=sc.scrollTop+sc.clientHeight/2;let best=0,bd=1e9;gaps.forEach((g,i)=>{const dd=Math.abs(mid(g)-c);if(dd<bd){bd=dd;best=i}});return best};
 const show=i=>{if(i===cur)return;cur=i;rk.at=i;gaps.forEach((g,j)=>g.classList.toggle('on',j===i));pos.textContent=`No. ${i+1} of ${n+1}`;if(!quiet)tick()};
 const go=(i,smooth)=>{i=Math.max(0,Math.min(n,i));sc.scrollTo({top:mid(gaps[i])-sc.clientHeight/2,behavior:smooth?'smooth':'auto'})};
 const upd=()=>{show(at());const m=sc.scrollHeight-sc.clientHeight;thumb.style.top=`calc(10px + ${m>0?sc.scrollTop/m:0} * (100% - 20px))`};
 sc.addEventListener('scroll',upd,{passive:true});
 sc.addEventListener('pointerdown',tickOn);sc.addEventListener('touchend',tickOn,{passive:true});
 sc.addEventListener('keydown',e=>{if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();go(cur+(e.key==='ArrowDown'?1:-1),true)}});
 d.querySelectorAll('[data-rs]').forEach(x=>x.onclick=()=>{tickOn();go(cur+ +x.dataset.rs,true)});
 const zip=e=>{const r=rail.getBoundingClientRect(),f=Math.max(0,Math.min(1,(e.clientY-r.top)/r.height));go(Math.round(f*n),false)};
 rail.addEventListener('pointerdown',e=>{tickOn();rail.setPointerCapture(e.pointerId);rail.classList.add('on');zip(e);rail.onpointermove=zip});
 const off=()=>{rail.onpointermove=null;rail.classList.remove('on')};rail.addEventListener('pointerup',off);rail.addEventListener('pointercancel',off);
 requestAnimationFrame(()=>{go(start==null?Math.floor(n/2):start,false);upd();setTimeout(()=>{quiet=false},80)})}
function rankNext(q){if(q&&q.length){const n=q.shift();setTimeout(()=>{const b=books.get(n);if(b&&b.rk==null)rankStart(n,q);else rankNext(q)},900)}}
function rankSoon(b){if(b&&b.type!=='journal'&&b.rk==null)setTimeout(()=>{const x=books.get(b.id);if(x&&x.rk==null&&x.status==='read'&&!$('#rdlg').open)rankStart(x.id)},1500)}
function rankingView(){const r=ranked(),rest=[...books.values()].filter(b=>b.status==='read'&&b.rk==null&&b.type!=='journal');
 return`<div style="display:grid;gap:22px"><section class="calhero">${moodChip('rank')}<h2>Your ranking</h2><p class="au" style="font-size:16px;margin:0">${W.rankIntro}</p></section>
 ${rest.length?`<div class="lastyr">${rest.length} read book${rest.length===1?' isn’t':'s aren’t'} ranked yet. <button class="plain" data-act="rankrest">${W.rankRest}</button>${W.rankRestTail}</div>`:''}
 ${r.length?`<ol class="rklist">${r.map((b,i)=>`<li><span class="rkn mono${i<3?' top':''}">${i+1}</span><button class="rkrow" data-open="${esc(b.id)}">${mini(b)}<span><b>${esc(b.title)}</b><span class="au">${esc(auOf(b))}${b.gone?` · <i class="rsgone mono">${esc(LEFT[b.gone.how]||'Gone')}</i>`:''}</span></span></button><button class="plain rkmv" data-rerank="${esc(b.id)}">Move</button></li>`).join('')}</ol>`:`<p class="hint">${W.rankNone}</p>`}
 </div>`}
// ---- reading calendar & year in review ----
const MONTHS=['January','February','March','April','May','June','July','August','September','October','November','December'];
const THEMES=[
 {tags:['doorstopper'],minPages:450},
 {tags:['romance','love story','love stories','love']},
 {stickers:['Partway']},
 {tags:['poetry','poems'],event:true},
 {tags:['short stories','stories','story collection']},
 {tags:['queer','lgbtq','pride'],event:true},
 {tags:['summer','beach','seaside']},
 {tags:['translated','translation','in translation'],event:true},
 {tags:['classic','school','coming of age']},
 {tags:['gothic','horror','ghost','spooky','haunted']},
 {tags:['novella'],stickers:['Short read'],event:true},
 {tags:['wintry','christmas','winter','snow'],must:[['Short read','novella']]}];
function themeFor(m){const o=(st.themes||{})[m]||{};const t=THEMES[m];return{...t,...o,tags:o.tags||t.tags}}
function fitsTheme(b,t){if(t.status&&t.status.length&&!t.status.includes(b.status))return false;
 // must: also has to be short, as well as fitting the rest (Advent reading = wintry AND short)
 if((t.must||[]).length){const s=stkOf(b),tg=Object.values(b.tags||{}).flat().map(x=>String(x).toLowerCase()),fm=String(formOf(b)).toLowerCase();if(!t.must.every(m=>[].concat(m).some(x=>s.has(x)||tg.includes(x)||fm===x)))return false}
 const lc=x=>String(x||'').toLowerCase(),tg=(t.tags||[]).map(lc),sk=t.stickers||[],au=(t.au||[]).map(lc);
 const extra=t.minPages||t.maxPages||t.trans||t.sec||t.form||t.about||t.journal||t.yto||t.oldShelf||t.gift;
 if(!tg.length&&!sk.length&&!au.length&&!extra)return!!(t.status&&t.status.length);
 const all=Object.values(b.tags||{}).flat().map(lc),s=stkOf(b),wd=(a,x)=>(' '+a.replace(/[^a-z0-9\u00c0-\u024f'’]+/g,' ')+' ').includes(' '+x.replace(/[^a-z0-9\u00c0-\u024f'’]+/g,' ').trim()+' ');
 if((t.not||[]).some(x=>all.some(a=>wd(a,lc(x)))))return false;
 if(t.and){const tests=[];if(tg.length)tests.push(tg.some(x=>all.some(a=>wd(a,x))));if(t.minPages)tests.push(+b.pages>=t.minPages);if(t.maxPages)tests.push(+b.pages>0&&+b.pages<=t.maxPages);if(t.sec)tests.push(secOf(b)===t.sec);return tests.every(Boolean)}
 return tg.some(x=>all.some(a=>wd(a,x)))||sk.some(x=>s.has(x))||au.some(x=>lc(b.author).includes(x))
  ||!!(t.minPages&&+b.pages>=t.minPages)||!!(t.maxPages&&+b.pages>0&&+b.pages<=t.maxPages)
  ||!!(t.trans&&(b.trans||b.olang))||!!(t.sec&&secOf(b)===t.sec)||!!(t.form&&lc(formOf(b))===t.form)
  ||!!(t.about&&(b.about||[]).length)||!!(t.journal&&b.type==='journal')||!!(t.yto&&+b.year>0&&+b.year<=t.yto)
  ||!!(t.oldShelf&&b.added&&Date.now()-b.added>t.oldShelf*864e5&&b.status!=='read')||!!(t.gift&&/gift|gave me|from /i.test(String(b.boughtAt||'')+' '+String(b.paid||'')))}
// season, month, week, day, leadup, anytime. Dates are [month(0-11), day]. approx: dates move a little each year.
const KINDS=[['now','Happening now'],['season','Seasons and stretches'],['month','Months and reading events'],['week','Weeks and days'],['leadup','Getting ready for'],['anytime','Any time at all']];
const KLAB={season:'Season',month:'Month',week:'Week',day:'Day',leadup:'Lead-up',anytime:'Any time'};
const LIB=[
 // seasons and stretches
 {id:'winter',kind:'season',from:[11,21],to:[2,19],tags:['winter','snow','wintry','midwinter']},
 {id:'spring',kind:'season',from:[2,20],to:[5,20],tags:['spring','springtime','blossom']},
 {id:'summer',kind:'season',from:[5,21],to:[8,21],tags:['summer','beach','seaside','summertime']},
 {id:'autumn',kind:'season',from:[8,22],to:[11,20],tags:['autumn','autumnal','harvest']},
 {id:'longnights',kind:'season',from:[11,1],to:[0,31],minPages:450,tags:['doorstopper','epic']},
 {id:'cabin',kind:'season',from:[1,1],to:[1,28],tags:['mystery','crime','detective','cozy mystery']},
 {id:'tidy',kind:'season',from:[2,20],to:[3,15],stickers:['Partway','Duplicate','Donor']},
 {id:'twenty',kind:'season',from:[5,1],to:[8,1],event:true,status:['tbr']},
 {id:'bigsummer',kind:'season',from:[6,1],to:[7,31],minPages:500},
 {id:'darkac',kind:'season',from:[8,1],to:[9,15],tags:['dark academia','campus novel','academia']},
 {id:'rip',kind:'season',from:[8,1],to:[9,31],event:true,tags:['mystery','gothic','suspense','thriller','horror']},
 {id:'prize',kind:'season',from:[6,25],to:[10,15],approx:true,event:true,tags:['booker','prize winner','award winner','prize']},
 // months and reading events
 {id:'japanuary',kind:'month',from:[0,1],to:[0,31],event:true,tags:['japan','japanese']},
 {id:'bhm',kind:'month',from:[1,1],to:[1,28],event:true,tags:['black history','black authors','african american','civil rights']},
 {id:'whm',kind:'month',from:[2,1],to:[2,31],event:true,tags:['feminism','feminist','women']},
 {id:'ireland',kind:'month',from:[2,1],to:[2,31],event:true,tags:['ireland','irish','dublin']},
 {id:'poetrymonth',kind:'month',from:[3,1],to:[3,30],event:true,tags:['poetry','poems']},
 {id:'shortstory',kind:'month',from:[4,1],to:[4,31],event:true,tags:['short stories','stories','story collection']},
 {id:'aapi',kind:'month',from:[4,1],to:[4,31],event:true,tags:['asian american','pacific islander','aapi','diaspora']},
 {id:'pride',kind:'month',from:[5,1],to:[5,30],event:true,tags:['queer','lgbtq','pride','gay','lesbian','trans']},
 {id:'paris',kind:'month',from:[6,1],to:[6,31],event:true,tags:['paris','france','french']},
 {id:'wit',kind:'month',from:[7,1],to:[7,31],event:true,tags:['translated','translation','in translation']},
 {id:'hhm',kind:'month',from:[8,15],to:[9,15],event:true,tags:['latin america','latin american','latinx','hispanic','mexico','spanish']},
 {id:'bhmuk',kind:'month',from:[9,1],to:[9,31],event:true,tags:['black history','black british','black authors']},
 {id:'spooky',kind:'month',from:[9,1],to:[9,31],tags:['gothic','horror','ghost','spooky','haunted']},
 {id:'novnov',kind:'month',from:[10,1],to:[10,30],event:true,tags:['novella'],stickers:['Short read']},
 {id:'nonfic',kind:'month',from:[10,1],to:[10,30],event:true,tags:['nonfiction','memoir','essays','history','biography']},
 {id:'german',kind:'month',from:[10,1],to:[10,30],event:true,tags:['german','germany','austria','swiss']},
 {id:'scifi',kind:'month',from:[10,1],to:[10,30],event:true,tags:['science fiction','sci-fi','speculative','dystopia']},
 {id:'aus',kind:'month',from:[10,1],to:[10,30],event:true,tags:['australia','australian','new zealand']},
 {id:'nahm',kind:'month',from:[10,1],to:[10,30],event:true,tags:['indigenous','native american','first nations']},
 {id:'winternov',kind:'month',from:[11,1],to:[11,31],tags:['christmas','winter','snow'],must:[['Short read','novella']]},
 // weeks and days
 {id:'newyear',kind:'week',from:[0,1],to:[0,7],stickers:['Reread me','♥']},
 {id:'valentine',kind:'week',from:[1,8],to:[1,14],tags:['romance','love story','love stories','love']},
 {id:'wbd',kind:'day',from:[2,1],to:[2,7],approx:true,event:true,tags:['childrens','children’s','children','middle grade','picture book']},
 {id:'iwd',kind:'day',from:[2,8],to:[2,8],event:true,tags:['feminism','feminist','women']},
 {id:'poetryday',kind:'day',from:[2,21],to:[2,21],event:true,tags:['poetry','poems']},
 {id:'earth',kind:'day',from:[3,22],to:[3,22],event:true,tags:['nature','climate','environment','ecology']},
 {id:'shakes',kind:'week',from:[3,20],to:[3,26],event:true,tags:['shakespeare'],au:['shakespeare']},
 {id:'indie',kind:'day',from:[3,24],to:[3,30],approx:true,event:true,status:['want']},
 {id:'mayday',kind:'day',from:[4,1],to:[4,1],event:true,tags:['labour','labor','working class','union','protest']},
 {id:'bloomsday',kind:'day',from:[5,16],to:[5,16],event:true,tags:['joyce','dublin','ireland','modernist']},
 {id:'juneteenth',kind:'day',from:[5,19],to:[5,19],event:true,tags:['black history','african american','civil rights']},
 {id:'midsummer',kind:'week',from:[5,19],to:[5,25],tags:['midsummer','fairy tale','folklore']},
 {id:'banned',kind:'week',from:[8,21],to:[9,7],approx:true,event:true,tags:['banned','challenged','censorship']},
 {id:'nobel',kind:'week',from:[9,1],to:[9,10],approx:true,event:true,tags:['nobel','laureate']},
 {id:'halloween',kind:'week',from:[9,25],to:[9,31],tags:['ghost','horror','haunted','witches','gothic']},
 {id:'solstice',kind:'day',from:[11,21],to:[11,21],tags:['solstice','midwinter','folklore','myth']},
 {id:'ghosts',kind:'week',from:[11,18],to:[11,24],tags:['ghost','ghost story','ghost stories','haunted']},
 // added from research: real events and dates (approx = date moves each year)
 {id:'burns',kind:'day',from:[0,25],to:[0,25],event:true,tags:['scottish poetry'],au:['burns']},
 {id:'lunar',kind:'week',from:[0,21],to:[1,20],approx:true,tags:['china','chinese','korea','korean','vietnam','taiwan','lunar new year']},
 {id:'intbooker',kind:'season',from:[1,25],to:[4,20],approx:true,event:true,tags:['international booker','booker'],trans:true},
 {id:'wprize',kind:'season',from:[2,3],to:[5,12],approx:true,event:true,tags:["women's prize",'orange prize','baileys']},
 {id:'wales',kind:'month',from:[2,1],to:[2,31],event:true,tags:['wales','welsh']},
 {id:'readacross',kind:'day',from:[2,2],to:[2,2],event:true,tags:['picture book','childrens','children’s']},
 {id:'tolkienday',kind:'day',from:[2,25],to:[2,25],event:true,tags:['middle-earth','tolkien'],au:['tolkien']},
 {id:'icbd',kind:'day',from:[3,2],to:[3,2],event:true,tags:['childrens','children’s','middle grade','fairy tale']},
 {id:'arabam',kind:'month',from:[3,1],to:[3,30],event:true,tags:['arab american','arab','arabic','lebanon','palestine','egypt','syria','iraq']},
 {id:'pocket',kind:'day',from:[3,23],to:[3,30],approx:true,event:true,sec:'Poetry',maxPages:150,and:true},
 {id:'yearclub1',kind:'week',from:[3,12],to:[3,26],approx:true,event:true},
 {id:'santjordi',kind:'day',from:[3,23],to:[3,23],event:true,tags:['catalan','catalonia','barcelona','spain','spanish'],stickers:['♥']},
 {id:'deweyspring',kind:'day',from:[3,20],to:[3,30],approx:true,event:true,status:['tbr','want'],maxPages:250},
 {id:'pulitzer',kind:'week',from:[4,1],to:[4,10],approx:true,event:true,tags:['pulitzer']},
 {id:'wyrd',kind:'month',from:[4,1],to:[4,31],event:true,tags:['fantasy','myth','folklore','fairy tale','magic']},
 {id:'jahm',kind:'month',from:[4,1],to:[4,31],event:true,tags:['jewish','judaism','yiddish','hebrew']},
 {id:'bigbook',kind:'season',from:[4,23],to:[8,1],approx:true,event:true,minPages:400,status:['tbr','want','reading']},
 {id:'meow',kind:'week',from:[5,9],to:[5,15],approx:true,event:true,tags:['cat','cats']},
 {id:'caribbean',kind:'month',from:[5,1],to:[5,30],event:true,tags:['caribbean','jamaica','trinidad','haiti','barbados','cuba','antigua','st lucia']},
 {id:'austen',kind:'month',from:[6,1],to:[6,31],event:true,tags:['austen','regency'],au:['austen']},
 {id:'moomin',kind:'day',from:[7,9],to:[7,9],tags:['moomin','finland','finnish'],au:['jansson']},
 {id:'literacy',kind:'day',from:[8,8],to:[8,8],event:true,tags:['literacy','reading','education']},
 {id:'tolkienweek',kind:'week',from:[8,18],to:[8,24],approx:true,event:true,tags:['middle-earth','tolkien','hobbit'],au:['tolkien']},
 {id:'transday',kind:'day',from:[8,30],to:[8,30],event:true,trans:true},
 {id:'victober',kind:'month',from:[9,1],to:[9,31],event:true,tags:['victorian','19th century'],au:['charles dickens','brontë','bronte','george eliot','thomas hardy','elizabeth gaskell','wilkie collins','anthony trollope','thackeray']},
 {id:'deweyautumn',kind:'day',from:[9,14],to:[9,25],approx:true,event:true,status:['tbr','want'],maxPages:250},
 {id:'yearclub2',kind:'week',from:[9,15],to:[9,28],approx:true,event:true},
 {id:'stoic',kind:'week',from:[9,25],to:[10,3],approx:true,event:true,tags:['stoic','stoicism','stoics'],au:['seneca','marcus aurelius','epictetus']},
 {id:'atwood',kind:'month',from:[10,1],to:[10,30],event:true,au:['atwood']},
 {id:'bwscot',kind:'week',from:[10,15],to:[10,23],approx:true,event:true,tags:['scotland','scottish','edinburgh','glasgow','highlands']},
 {id:'philday',kind:'day',from:[10,15],to:[10,21],approx:true,event:true,tags:['philosophy','philosophical','ethics'],au:['hegel','adorno','kant','plato','nietzsche','beauvoir','arendt','spinoza']},
 {id:'bodhi',kind:'day',from:[11,8],to:[11,8],tags:['zen','buddhism','buddhist','meditation','dharma']},
  // lead-ups
 {id:'pre-bloom',kind:'leadup',from:[5,1],to:[5,15],tags:['joyce','dublin','ireland','modernist']},
 {id:'pre-hall',kind:'leadup',from:[9,1],to:[9,24],tags:['gothic','ghost','spooky','witches']},
 {id:'pre-xmas',kind:'leadup',from:[11,1],to:[11,24],tags:['christmas','winter','advent'],must:[['Short read','novella']]},
 {id:'pre-booker',kind:'leadup',from:[7,1],to:[8,15],approx:true,tags:['booker','prize winner','prize']},
 {id:'pre-holiday',kind:'leadup',from:[5,20],to:[6,10],tags:['summer','beach','seaside'],status:['tbr']},
 {id:'pre-shakes',kind:'leadup',from:[3,1],to:[3,19],tags:['shakespeare'],au:['shakespeare']},
 {id:'pre-novnov',kind:'leadup',from:[9,15],to:[9,31],tags:['novella'],stickers:['Short read']},
 {id:'pre-val',kind:'leadup',from:[0,25],to:[1,7],tags:['romance','love story','love stories','love']},
 // any time
 {id:'short',kind:'anytime',stickers:['Short read']},
 {id:'comfort',kind:'anytime',stickers:['Reread me','♥']},
 {id:'finish',kind:'anytime',stickers:['Partway']},
 {id:'passon',kind:'anytime',stickers:['Duplicate','Donor']},
 {id:'doorstop',kind:'anytime',minPages:500},
 {id:'translated',kind:'anytime',tags:['translated','translation','in translation']},
 {id:'rainy',kind:'anytime',tags:['cozy','cosy','quiet','melancholy','rain']},
 {id:'classicspin',kind:'anytime',event:true,tags:['classic','classics'],status:['tbr','want']},
 {id:'longest',kind:'anytime',oldShelf:365},
 {id:'given',kind:'anytime',gift:true,tags:['gift']},
 {id:'birthyear',kind:'anytime'},
 {id:'yourplace',kind:'anytime'},
 {id:'wholerun',kind:'anytime'},
 {id:'onepress',kind:'anytime'},
 {id:'onetranslator',kind:'anytime',trans:true},
 {id:'debut',kind:'anytime',tags:['debut','first novel']},
 {id:'letters',kind:'anytime',tags:['letters','epistolary','diary','diaries','journals','correspondence']},
 {id:'novellaform',kind:'anytime',form:'novella',maxPages:150},
 {id:'storyaday',kind:'anytime',form:'story collection',tags:['short stories','stories','story collection']},
 {id:'slowread',kind:'anytime',minPages:700,status:['tbr','want','reading']},
 {id:'poemmonth',kind:'anytime',sec:'Poetry'},
 {id:'commentary',kind:'anytime',about:true},
 {id:'section',kind:'anytime',sec:'Nonfiction',minPages:400,and:true},
 {id:'philfic',kind:'anytime',tags:['philosophical','existential','ideas']},
 {id:'haiku',kind:'anytime',tags:['haiku','tanka','short poems']},
 {id:'craft',kind:'anytime',tags:['craft','design','architecture','making']},
 {id:'beauty',kind:'anytime',tags:['beauty','aesthetics','art']},
 {id:'sport',kind:'anytime',tags:['sport','football','games']},
 {id:'histfic',kind:'anytime',tags:['historical']},
 {id:'history',kind:'anytime',tags:['history'],sec:'Nonfiction',and:true},
 {id:'mystery',kind:'anytime',tags:['crime','mystery','thriller','detective']},
 {id:'otherworlds',kind:'anytime',tags:['science fiction','fantasy','speculative']},
 {id:'romance',kind:'anytime',tags:['romance','love stories']},
 {id:'funny',kind:'anytime',tags:['humor','humour','funny','comic']},
 {id:'younger',kind:'anytime',tags:['young adult','children']},
 {id:'lives',kind:'anytime',tags:['memoir','biography']},
 {id:'science',kind:'anytime',tags:['science','popular science','nature writing'],not:['science fiction']},
 {id:'food',kind:'anytime',tags:['food','cookbook','cooking']},
 {id:'musicfilm',kind:'anytime',tags:['music','film','cinema']},
 {id:'newlang',kind:'anytime',trans:true},
 {id:'world',kind:'anytime',tags:['travel','abroad'],trans:true},
 {id:'bookinbook',kind:'anytime',tags:['books about books','bookshop','library','reading']},
 {id:'backissues',kind:'anytime',journal:true},
 {id:'treasures',kind:'anytime',stickers:['Signed','Inscribed','1st edition','1st printing']},
 {id:'oldbooks',kind:'anytime',yto:1925},
 {id:'school',kind:'anytime',tags:['classic','school','coming of age'],status:['read']}];
LIB.forEach(t=>{const w=THEME_WORDS[t.id]||[t.id,''];t.name=w[0];t.blurb=w[1]||''});THEMES.forEach((t,i)=>{const w=MONTH_THEME_WORDS[i]||['',''];t.name=w[0];t.blurb=w[1]||''});
const LIBM=Object.fromEntries(LIB.map(t=>[t.id,t]));
const dn=(m,d)=>m*32+d;
function inWin(t,dt){if(!t.from)return false;const x=dn(dt.getMonth(),dt.getDate()),a=dn(...t.from),b=dn(...t.to);return a<=b?x>=a&&x<=b:x>=a||x<=b}
function inMonth(t,m){if(!t.from)return false;for(let d=1;d<=31;d++){if(inWin(t,new Date(2025,m,Math.min(d,new Date(2025,m+1,0).getDate()))))return true}return false}
const SM=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
function whenOf(t){if(!t.from)return'Any time';const[m1,d1]=t.from,[m2,d2]=t.to;let s;if(m1===m2&&d1===1&&d2>=new Date(2025,m1+1,0).getDate())s='All of '+MONTHS[m1];else if(m1===m2&&d1===d2)s=SM[m1]+' '+d1;else s=SM[m1]+' '+d1+' – '+SM[m2]+' '+d2;return(t.approx?'Around ':'')+s}
function daysUntil(t,now){const s=new Date(now.getFullYear(),t.from[0],t.from[1]);if(s<new Date(now.getFullYear(),now.getMonth(),now.getDate()))s.setFullYear(s.getFullYear()+1);return Math.round((s-new Date(now.getFullYear(),now.getMonth(),now.getDate()))/864e5)}
const KORD={day:0,week:1,leadup:2,month:3,season:4,anytime:5};
function shelfFits(t,only){return[...books.values()].filter(b=>onShelf(b)&&(!only||b.status==='tbr'||b.status==='want'||stkOf(b).has('Partway')||stkOf(b).has('Reread me'))&&fitsTheme(b,t))}
function thRow(t,extra){const n=shelfFits(t,1).length;return`<button class="thm" data-theme="${esc(t.id)}"><span class="mono">${esc(t.kind==='anytime'?'Any time':whenOf(t))}${t.event?' · event':''}${extra?' · '+esc(extra):''}</span><b>${esc(t.name)}</b>${n?`<span class="mono n">${n} on your shelf</span>`:''}</button>`}
function pickLine(t){const or=a=>a.length>1?a.slice(0,-1).join(', ')+' '+W.pickOr+' '+a[a.length-1]:a[0]||'';const parts=[];
 if((t.tags||[]).length)parts.push(W.pickTagged+' '+or(t.tags.slice(0,6)));if((t.stickers||[]).length)parts.push(W.pickSticker+' '+or(t.stickers));if(t.minPages)parts.push(W.pickPages.replace('#',t.minPages));if(t.maxPages)parts.push(W.pickMaxPages.replace('#',t.maxPages));if((t.au||[]).length)parts.push(W.pickBy+' '+or(t.au.filter(x=>x!=='bronte').slice(0,6)));if(t.trans)parts.push(W.pickTrans);if(t.sec)parts.push(W.pickSec+' '+t.sec);if(t.form)parts.push(W.pickForm+' '+t.form+'s');if(t.about)parts.push(W.pickAbout);if(t.journal)parts.push(W.pickJournal);if(t.yto)parts.push(W.pickYto.replace('#',t.yto));if(t.oldShelf)parts.push(W.pickOld);if(t.gift)parts.push(W.pickGift);
 const must=(t.must||[]).length?' '+W.pickMust:'';
 return parts.length?`<p class="hint pickln">${W.pickIntro} ${parts.join(' '+W.pickOr+' ')}${must}.</p>`:''}
function themeSheet(id){const t=LIBM[id];if(!t)return;const y=new Date().getFullYear(),key=y+'-'+id,waved=new Set((st.waved||{})[key]||[]);
 const pool=shelfFits(t,1).filter(b=>!waved.has(b.id)).sort((a,b)=>hsh(a.id+key)-hsh(b.id+key)).slice(0,6),done=shelfFits(t).filter(b=>b.status==='read');
 const hint=[...(t.tags||[]).slice(0,4),...(t.stickers||[]).map(s=>s+' sticker')];
 $('#dlg').innerHTML=`<div class="dh"><h2 style="font-size:24px">${esc(t.name)}</h2><button type="button" data-act="close" aria-label="Close">✕</button></div><div class="db" style="display:grid;gap:16px">
 <span class="mono acc">${esc(KLAB[t.kind])} · ${esc(whenOf(t))}${t.event?' · reading event':''}</span>${t.blurb?`<p style="margin:0">${esc(t.blurb)}</p>`:''}${pickLine(t)}<button class="pri" data-mklist="${esc(id)}" style="justify-self:start">${W.mkList}</button>
 ${pool.length?`<div class="picks">${pool.map(b=>`<div class="pick"><button class="gcell" data-open="${esc(b.id)}" aria-label="${esc(b.title)}">${cov(b,'',1)}<b>${esc(b.title)}</b></button><button class="plain wave" data-thwave="${esc(id)}|${esc(b.id)}">Not now</button></div>`).join('')}</div>`:`<p class="hint" style="margin:0">Nothing waiting on your shelf fits yet.${hint.length?' Books with '+esc(hint.join(', '))+' show up here.':''}</p>`}
 ${done.length?`<p class="hint" style="margin:0">Already read ${done.length} that fit${done.length===1?'s':''}: ${done.slice(0,4).map(b=>esc(b.title)).join(', ')}${done.length>4?'…':''}</p>`:''}
 </div>`;const d=$('#dlg');if(!d.open)d.showModal()}
function finishedIn(y,m){return[...books.values()].filter(b=>b.status==='read'&&b.finished&&pd(b.finished).getFullYear()===y&&(m==null||(String(b.finished).length>=7?pd(b.finished).getMonth():-1)===m))}
const yirOpen=()=>new Date().getMonth()===0&&finishedIn(new Date().getFullYear()-1).length>0;
function calendarView(){
 const now=new Date(),cm=now.getMonth(),m=st.calM??cm,y=m>=cm?now.getFullYear():now.getFullYear()+1,ut=(st.themes||{})[m],t=ut?themeFor(m):null,key=now.getFullYear()+'-'+m,dim=new Date(y,m+1,0).getDate();
 const waved=new Set((st.waved||{})[key]||[]);
 const pool=[...books.values()].filter(b=>onShelf(b)&&(b.status==='tbr'||b.status==='want'||stkOf(b).has('Partway')||stkOf(b).has('Reread me'))&&t&&fitsTheme(b,t)&&!waved.has(b.id));
 const picks=pool.sort((a,b)=>hsh(a.id+key)-hsh(b.id+key)).slice(0,3);
 const last=finishedIn(now.getFullYear()-(m>cm?0:1),m).filter(b=>m!==cm||pd(b.finished).getFullYear()<now.getFullYear());
 // themes touching this month, as day spans
 const span=t=>{let s0=0,e0=0;for(let d=1;d<=dim;d++){if(inWin(t,new Date(y,m,d))){if(!s0)s0=d;e0=d}}return s0?[s0,e0]:null};
 const rows=LIB.filter(x=>x.kind!=='anytime'&&(!t||x.name!==t.name)).map(x=>[x,span(x)]).filter(r=>r[1]).sort((p,q)=>p[1][0]-q[1][0]||(q[1][1]-q[1][0])-(p[1][1]-p[1][0]));
 const today=m===cm?now.getDate():0;
 const dl=([s0,e0])=>s0===1&&e0===dim?'All month':s0===e0?SM[m]+' '+s0:SM[m]+' '+s0+'–'+e0;
 const row=([x,sp])=>{const n=shelfFits(x,1).length,on=today&&today>=sp[0]&&today<=sp[1];return`<button class="tlr${x.event?' ev':''}" data-theme="${esc(x.id)}"><span class="tlt"><i class="dst">${dl(sp)}</i><b>${esc(x.name)}</b>${on?'<span class="nowk">on now</span>':''}${n?`<span class="tlc">${n} on your shelf</span>`:''}</span><span class="trk"><span class="tbar" style="left:${(sp[0]-1)/dim*100}%;width:${(sp[1]-sp[0]+1)/dim*100}%"></span>${today?`<span class="tdy" style="left:${(today-.5)/dim*100}%"></span>`:''}</span></button>`};
 const nm=(m+1)%12,next=LIB.filter(x=>x.kind!=='anytime'&&inMonth(x,nm)&&!inMonth(x,m)).slice(0,6);
 return`<div class="calx">
 ${yirOpen()?`<button class="calentry yir" data-act="yirgo"><span class="mono">${W.yirCardKicker}</span><b>Your ${now.getFullYear()-1} in books</b><span class="au">${W.yirCardSub}</span></button>`:''}
 <p class="mono calkick">${W.calKicker}</p><p class="calintro">${W.calIntro}</p><div class="mnav"><button class="plain" data-calm="${(m+11)%12}" aria-label="Previous month">‹</button><span class="mono">${MONTHS[m]} ${y}</span><button class="plain" data-calm="${nm}" aria-label="Next month">›</button>${m!==cm?`<button class="plain tday" data-calm="${cm}">Back to now</button>`:''}</div>
 ${t?`<section class="calhero">${moodChip(y+'-'+String(m+1).padStart(2,'0'))}<h2>${esc(t.name)}</h2>${t.blurb?`<p class="au" style="font-size:16px;margin:0">${esc(t.blurb)}</p>`:''}${pickLine(t)}
 ${picks.length?`<h3 class="mono sub">${W.stackTitle}</h3><div class="stack3">${picks.map((b,i)=>`<div class="pick p${i}"><button class="gcell" data-open="${esc(b.id)}" aria-label="${esc(b.title)}">${cov(b,'',1)}<b>${esc(b.title)}</b></button><button class="plain wave" data-wave="${esc(b.id)}">Not now</button></div>`).join('')}</div>`:`<p class="hint" style="margin:0">${W.stackNone}</p>`}
 <span class="calth"><button class="plain" data-edittheme="${m}" style="padding:0">${W.calChangeTheme}</button><button class="plain" data-resettheme="${m}" style="padding:0">${W.calRemoveTheme}</button></span></section>`:`<section class="calhero">${moodChip(y+'-'+String(m+1).padStart(2,'0'))}<h2>${MONTHS[m]}</h2>${(()=>{const rd=finishedIn(y,m);return rd.length?`<h3 class="mono sub">${W.calReadThis}</h3><div class="stack3">${rd.slice(0,6).map((b,i)=>`<div class="pick p${i%3}"><button class="gcell" data-open="${esc(b.id)}" aria-label="${esc(b.title)}">${cov(b,'',1)}<b>${esc(b.title)}</b></button></div>`).join('')}</div>`:''})()}<button class="plain" data-edittheme="${m}" style="justify-self:start;padding:0">${W.calAddTheme}</button></section>`}
 ${last.length?`<p class="lastyr">Last ${MONTHS[m]} you read ${last.slice(0,3).map(b=>`<button class="plain" data-open="${esc(b.id)}">${esc(b.title)}</button>`).join(', ')}${last.length>3?' and more':''}.</p>`:''}
 ${(()=>{const th=LIB.filter(x=>(m===cm?inWin(x,now):inMonth(x,m))&&(!t||x.name!==t.name)).map(x=>[x,shelfFits(x)]).sort((p,q)=>(q[1].length>0)-(p[1].length>0)||KORD[p[0].kind]-KORD[q[0].kind]).slice(0,10);
  return th.length?`<section class="bsec seas"><h3>${m===cm?W.calInSeason:W.calInSeasonIn+' '+MONTHS[m]}</h3><div class="seasrow">${th.map(([x,bs])=>`<button class="seascard" data-theme="${esc(x.id)}"><span class="seascv">${bs.slice(0,3).map(b=>mini(b)).join('')||'<span class="mini" style="background:var(--line)"></span>'}</span><b>${esc(x.name)}</b><span class="mono">${esc(whenOf(x).replace('All of ','All '))}</span><span class="hint">${bs.length?bs.length+' '+W.calOnShelf:W.calNoneShelf}</span></button>`).join('')}</div></section>`:''})()}
 <div class="calfoot"><button class="plain" data-act="allthemes">${W.calBrowse}</button></div>
 </div>`}
function calLib(m,now){
 if(m===now.getMonth()){const hn=themeFor(m).name,act=LIB.filter(t=>inWin(t,now)&&t.name!==hn).sort((a,b)=>KORD[a.kind]-KORD[b.kind]);
  const up=LIB.filter(t=>t.from&&!inWin(t,now)).map(t=>[t,daysUntil(t,now)]).filter(([,d])=>d<=60).sort((a,b)=>a[1]-b[1]).slice(0,6);
  return`${act.length?`<section class="bsec"><h3>Happening now</h3><div class="thlist">${act.map(t=>thRow(t)).join('')}</div></section>`:''}${up.length?`<section class="bsec"><h3>Coming up</h3><div class="thlist">${up.map(([t,d])=>thRow(t,d===1?'tomorrow':d<=7?'in '+d+' days':d<=13?'next week':'in '+Math.round(d/7)+' weeks')).join('')}</div></section>`:''}`}
 const inm=LIB.filter(t=>inMonth(t,m)).sort((a,b)=>KORD[a.kind]-KORD[b.kind]);
 return inm.length?`<section class="bsec"><h3>Also in ${MONTHS[m]}</h3><div class="thlist">${inm.map(t=>thRow(t)).join('')}</div></section>`:''}
function allThemes(){const g=[['season','Seasons and stretches'],['month','Months and reading events'],['week','Weeks and days'],['leadup','Getting ready for'],['anytime','Any time at all']];
 return g.map(([k,n])=>{const ts=LIB.filter(t=>k==='week'?t.kind==='week'||t.kind==='day':t.kind===k).sort((a,b)=>a.from&&b.from?dn(...a.from)-dn(...b.from):0);return`<details class="thgrp"><summary>${n} <span class="mono">${ts.length}</span></summary><div class="thlist">${ts.map(t=>thRow(t)).join('')}</div></details>`}).join('')}
function themeEditor(m){const t=(st.themes||{})[m]?themeFor(m):{name:'',blurb:'',tags:[]};$('#dlg').innerHTML=`<form id="tf" novalidate><div class="dh"><h2 style="font-size:24px">${MONTHS[m]}</h2><button type="button" data-act="close" aria-label="Close">✕</button></div><div class="db">
 <label>Theme<input name="name" value="${esc(t.name)}"></label><label>Short note<input name="blurb" value="${esc(t.blurb)}"></label>
 <label>Tags that fit<input name="tags" value="${esc((t.tags||[]).join(', '))}"><span class="hint">${W.themeTagsHint}</span></label>
 <div class="btns"><button class="pri" type="submit">Save</button><button type="button" class="plain" data-resettheme="${m}">Back to the original</button></div></div></form>`;$('#tf').dataset.m=m;const d=$('#dlg');if(!d.open)d.showModal()}
function goalEditor(){$('#dlg').innerHTML=`<form id="gf" novalidate><div class="dh"><h2 style="font-size:24px">Yearly goal</h2><button type="button" data-act="close" aria-label="Close">✕</button></div><div class="db"><p style="margin:0">${W.goalHint}</p><label>Books this year<input name="goal" inputmode="numeric" value="${esc(st.goal||'')}" placeholder="Leave empty for no goal"></label><div class="btns"><button class="pri" type="submit">Save</button></div></div></form>`;const d=$('#dlg');if(!d.open)d.showModal()}
const MOODC=['#7c6ad6','#9aa7b3','#5f8f8b','#c9a227','#b9bfc5','#8c84c7','#6c7a89','#a3b18a'];
function reviewView(){
 const years=[...new Set([...books.values()].filter(b=>b.status==='read'&&b.finished).map(b=>pd(b.finished).getFullYear()))].sort((a,b)=>b-a);
 const y=st.revY||years[0]||new Date().getFullYear();
 const rd=finishedIn(y).sort((a,b)=>String(a.finished).localeCompare(String(b.finished)));
 const head=`<div class="bar" style="margin:0"><h2 class="n" style="font-size:clamp(26px,3.4vw,34px)">Your year</h2>${years.length>1?`<span class="seg">${years.map(v=>`<button data-revy="${v}" aria-pressed="${v===y}">${v}</button>`).join('')}</span>`:''}</div>`;
 const readY=finishedIn(new Date().getFullYear()).length,goalBit=`<p class="hint" style="margin:0">${st.goal?`${readY} of ${st.goal} this year. ${readY>=st.goal?W.goalMet:W.goalNotYet}`:''} <button class="plain" data-act="goal" style="padding:0;min-height:0">${st.goal?W.goalChange:W.goalSet}</button></p>`;
 if(!rd.length)return`<div style="display:grid;gap:22px">${head}${goalBit}<div class="box empty"><h2>Your ${y} in books</h2><p>${W.yirEmpty}</p></div></div>`;
 const pages=rd.reduce((s,b)=>s+(+b.pages||0),0),withP=rd.filter(b=>+b.pages>0).sort((a,b)=>a.pages-b.pages);
 const count=(f)=>{const c={};rd.forEach(b=>f(b).forEach(t=>c[t]=(c[t]||0)+1));return Object.entries(c).sort((a,b)=>b[1]-a[1])};
 const moods=count(b=>(b.tags||{}).mood||[]),places=count(b=>(b.tags||{}).setting||[]),themes=count(b=>(b.tags||{}).theme||[]);
 const fav=rd.find(b=>stkOf(b).has('♥'))||[...rd].filter(b=>b.rk!=null).sort((a,b)=>b.rk-a.rk)[0];
 const mstrip=MONTHS.map((n,i)=>{const bs=rd.filter(b=>(String(b.finished).length>=7?pd(b.finished).getMonth():-1)===i);const mc={};bs.forEach(b=>((b.tags||{}).mood||[]).forEach(t=>mc[t]=(mc[t]||0)+1));const top=Object.entries(mc).sort((a,b)=>b[1]-a[1])[0];return{n,c:bs.length,mood:top&&top[0]}});
 const trad=MONTHS.map((n,i)=>{const t=themeFor(i),c=rd.filter(b=>(String(b.finished).length>=7?pd(b.finished).getMonth():-1)===i&&fitsTheme(b,t)).length;return c?`${c} for ${t.name} in ${n}`:''}).filter(Boolean);
 // a little chain through shared tags
 let chain='';const tagOf=b=>Object.values(b.tags||{}).flat();
 outer:for(const a of rd)for(const b of rd){if(a===b)continue;const s1=tagOf(a).find(t=>tagOf(b).includes(t));if(!s1)continue;for(const c of rd){if(c===a||c===b)continue;const s2=tagOf(b).find(t=>t!==s1&&tagOf(c).includes(t)&&!tagOf(a).includes(t));if(s2){chain=`<div class="chain"><button class="chip" data-open="${esc(a.id)}">${esc(a.title)}</button><span class="mono">${esc(s1)}</span><button class="chip" data-open="${esc(b.id)}">${esc(b.title)}</button><span class="mono">${esc(s2)}</span><button class="chip" data-open="${esc(c.id)}">${esc(c.title)}</button></div>`;break outer}}}
 const sup=[['Favorite',fav],['Shortest',withP[0]],['Longest',withP.length>1?withP[withP.length-1]:null]].filter(x=>x[1]);
 return`<div style="display:grid;gap:26px">${head}${goalBit}
 <section class="revhero"><span class="mono">Your year in books</span><h2>${y}</h2><p class="big">${rd.length} book${rd.length===1?'':'s'}${pages?` · ${pages.toLocaleString()} pages`:''}</p></section>
 <section class="bsec"><h3>${W.yirBooks}</h3><div class="ybook">${rd.map(b=>`<button class="yb" data-open="${esc(b.id)}" aria-label="${esc(b.title)}">${cov(b)}</button>`).join('')}</div></section>
 ${moods.length?`<section class="bsec"><h3>${W.yirMoods}</h3><div class="mstrip">${mstrip.map(x=>`<span class="ms" title="${x.n}${x.mood?': '+esc(x.mood):''}" style="background:${x.mood?MOODC[hsh(x.mood)%MOODC.length]:'transparent'}"><i>${x.n[0]}</i></span>`).join('')}</div><p class="hint" style="margin:0">Mostly ${moods.slice(0,3).map(m=>esc(m[0])).join(', ')}.</p></section>`:''}
 <section class="bsec"><h3>${W.yirAwards}</h3><div class="awards">${sup.map(([k,b])=>`<button class="award" data-open="${esc(b.id)}"><span class="mono">${k}</span><b>${esc(b.title)}</b>${k!=='Favorite'&&b.pages?`<span class="au">${esc(b.pages)} pages</span>`:''}</button>`).join('')}${themes[0]?`<div class="award"><span class="mono">${W.yirTheme}</span><b>${esc(themes[0][0])}</b></div>`:''}</div></section>
 ${places.length?`<section class="bsec"><h3>${W.yirPlaces}</h3><div class="stks">${places.slice(0,12).map(p=>`<i class="stk3">${esc(p[0])}</i>`).join('')}</div></section>`:''}
 ${trad.length?`<section class="bsec"><h3>Traditions</h3>${trad.map(t=>`<p style="margin:0">${esc(t)}</p>`).join('')}</section>`:''}
 ${chain?`<section class="bsec"><h3>Connected</h3>${chain}</section>`:''}
 <div class="btns"><button class="pri" data-act="yearcard" data-y="${y}">Save your year as a card</button></div>
 </div>`}
async function yearCard(y){
 const rd=finishedIn(y).sort((a,b)=>String(a.finished).localeCompare(String(b.finished)));
 const W=1080,H=1350,c=document.createElement('canvas');c.width=W;c.height=H;const x=c.getContext('2d');
 x.fillStyle='#eceff1';x.fillRect(0,0,W,H);x.fillStyle='#14171a';x.font='500 28px "IBM Plex Mono",monospace';x.fillText('YOUR YEAR IN BOOKS',80,120);
 x.font='700 160px "Inter Tight",Inter,sans-serif';x.fillText(String(y),72,280);
 const pages=rd.reduce((s,b)=>s+(+b.pages||0),0);x.font='600 48px "Inter Tight",Inter,sans-serif';x.fillText(`${rd.length} book${rd.length===1?'':'s'}${pages?' · '+pages.toLocaleString()+' pages':''}`,80,360);
 const cols=8,cw=100,ch=150,gap=14,x0=80;let y0=420;
 for(let i=0;i<Math.min(rd.length,40);i++){const b=rd[i],cx=x0+(i%cols)*(cw+gap),cy=y0+Math.floor(i/cols)*(ch+gap);x.fillStyle=col(b);x.fillRect(cx,cy,cw,ch);
  const u=img(b);if(u){try{const im=new Image();im.crossOrigin='anonymous';im.src=u.replace(/&amp;/g,'&');await im.decode();x.imageSmoothingEnabled=false;x.drawImage(im,cx,cy,cw,ch)}catch(e){}}
  else{x.fillStyle='#14171a';x.font='600 15px "Inter Tight",Inter,sans-serif';const w=b.title.split(' ');let ln='',ly=cy+24;for(const wd of w){if(ln&&x.measureText(ln+wd).width>cw-14){x.fillText(ln.trim(),cx+7,ly);ly+=18;ln=''}ln+=wd+' '}if(ly<cy+ch-6)x.fillText(ln.trim(),cx+7,ly)}
  x.strokeStyle='#14171a';x.lineWidth=2;x.strokeRect(cx,cy,cw,ch)}
 let ty=y0+Math.ceil(Math.min(rd.length,40)/cols)*(ch+gap)+60;const cnt=f=>{const c={};rd.forEach(b=>f(b).forEach(t=>c[t]=(c[t]||0)+1));return Object.entries(c).sort((a,b)=>b[1]-a[1]).slice(0,3).map(e=>e[0])};
 const fav=rd.find(b=>stkOf(b).has('♥'))||[...rd].filter(b=>b.rk!=null).sort((a,b)=>b.rk-a.rk)[0];
 const lines=[['FAVORITE',fav&&fav.title],['MOSTLY',cnt(b=>(b.tags||{}).mood||[]).join(', ')],['WHERE YOU WENT',cnt(b=>(b.tags||{}).setting||[]).join(', ')]].filter(l=>l[1]);
 for(const [k,v] of lines){if(ty>H-170)break;x.fillStyle='#5b49c4';x.font='500 22px "IBM Plex Mono",monospace';x.fillText(k,80,ty);x.fillStyle='#14171a';x.font='600 38px "Inter Tight",Inter,sans-serif';x.fillText(String(v).slice(0,40),80,ty+46);ty+=100}
 x.fillStyle='#7c6ad6';x.fillRect(80,H-110,24,24);x.fillStyle='#14171a';x.font='500 26px "IBM Plex Mono",monospace';x.fillText(W.appName.toUpperCase(),118,H-90);
 let blob;try{blob=await new Promise(ok=>c.toBlob(ok,'image/png'))}catch(e){}
 if(!blob){toast('Couldn\'t make the card');return}
 const f=new File([blob],`year-in-books-${y}.png`,{type:'image/png'});
 if(navigator.canShare&&navigator.canShare({files:[f]})){try{await navigator.share({files:[f]});return}catch(e){}}
 const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=f.name;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},1000)}
// ---- share my shelf (read-only file for friends) ----
function friendTag(b){const s=stkOf(b);if(b.loan)return'Out right now';if(s.has('Donor'))return'Free to a good home';if(s.has('Signed')||s.has('Inscribed')||s.has('1st edition'))return'Stays home';return'Ask to borrow'}
function shareDialog(){$('#dlg').innerHTML=`<form id="shf" novalidate><div class="dh"><h2 style="font-size:24px">Share your shelf</h2><button type="button" data-act="close" aria-label="Close">✕</button></div><div class="db">
 <p style="margin:0">${W.shareHint}</p>
 <label>Title on the page<input name="title" value="${esc(W.shareTitleDefault)}" maxlength="60"></label>
 <label class="ck"><input type="checkbox" name="lendable"> Only books I'm happy to lend</label>
 <label class="ck"><input type="checkbox" name="journals" checked> Include journals</label>
 <p class="hint" style="margin:0">Friends see small stickers: Ask to borrow, Out right now, Stays home (signed and first editions), Free to a good home (Donor). They never see who has a book, your notes or prices.</p>
 <div class="btns"><button class="pri" type="submit">Make the page</button></div></div></form>`;const d=$('#dlg');if(!d.open)d.showModal()}
async function makeShare(opt){
 const items=[...books.values()].filter(b=>onShelf(b)&&b.status!=='want'&&(opt.journals||b.type!=='journal')).map(b=>({t:b.title,a:b.type==='journal'?jlabel(b):b.author||'',y:b.year||'',j:b.type==='journal'?1:0,c:/^data:image\/(png|webp|jpeg);base64,/.test(b.img||'')?b.img:'',k:col(b),f:friendTag(b),g:Object.values(b.tags||{}).flat().slice(0,8)})).filter(x=>!opt.lendable||x.f==='Ask to borrow'||x.f==='Free to a good home').sort((a,b)=>a.t.localeCompare(b.t));
 const data=JSON.stringify(items).replace(/</g,'\\u003c');
 const title=opt.title||W.shareTitleDefault;
 const html=`<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title><style>
*{box-sizing:border-box}body{margin:0;background:#eceff1;color:#14171a;font:16px/1.45 "Inter Tight",Inter,system-ui,-apple-system,sans-serif}
header{padding:28px 18px 14px;border-bottom:1px solid #14171a}h1{margin:0;font-size:34px;letter-spacing:-.02em;line-height:1.05}
.m{font:500 11px ui-monospace,"IBM Plex Mono",monospace;letter-spacing:.06em;text-transform:uppercase;color:#666d73}
input{width:100%;margin-top:14px;font:16px inherit;border:0;border-bottom:1px solid #14171a;background:transparent;padding:10px 0}
.f{display:flex;gap:6px;flex-wrap:wrap;margin-top:12px}.f button{font:500 11px ui-monospace,monospace;text-transform:uppercase;letter-spacing:.05em;border:1px solid #14171a;background:#f7f8f9;color:#14171a;padding:7px 9px;box-shadow:2px 2px 0 #14171a;cursor:pointer}
.f button[aria-pressed=true]{background:#14171a;color:#eceff1}
main{padding:18px;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:20px 12px}@media(min-width:700px){main{grid-template-columns:repeat(auto-fill,minmax(140px,1fr))}}
.b{display:grid;gap:4px;align-content:start}.c{aspect-ratio:2/3;border:1px solid #14171a;position:relative;overflow:hidden}.c img{width:100%;height:100%;object-fit:cover;display:block}
.c span{display:block;padding:6px;font-weight:600;font-size:12px}.t{font-weight:600;font-size:14px;line-height:1.2}.a{font-size:12px;color:#666d73}
.s{position:absolute;right:5px;bottom:7px;font:500 9px ui-monospace,monospace;text-transform:uppercase;letter-spacing:.05em;background:#f7f8f9;border:1px solid #14171a;box-shadow:2px 2px 0 #14171a;padding:4px 5px;transform:rotate(-3deg);white-space:nowrap;max-width:calc(100% - 10px);overflow:hidden}
.s.o{background:#7c6ad6;color:#fff}.s.h{background:#14171a;color:#f7f8f9}
footer{padding:24px 18px 40px}</style></head><body>
<header><span class="m" id="n"></span><h1>${esc(title)}</h1><input id="q" type="search" placeholder="Search titles, authors, tags…" aria-label="Search"><div class="f" id="fs"></div></header><main id="g"></main>
<footer class="m">${esc(W.appName)} · a snapshot from ${new Date().toLocaleDateString(undefined,{month:'long',year:'numeric'})}</footer>
<script>const D=${data};const E=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));let F='';
const FS=['Ask to borrow','Free to a good home'];document.getElementById('fs').innerHTML=FS.map(x=>'<button data-f="'+x+'" aria-pressed="false">'+x+'</button>').join('');
function r(){const q=document.getElementById('q').value.toLowerCase().trim();const v=D.filter(b=>(!F||b.f===F)&&(!q||(b.t+' '+b.a+' '+b.g.join(' ')).toLowerCase().includes(q)));
document.getElementById('n').textContent=v.length+' of '+D.length;document.getElementById('g').innerHTML=v.map(b=>'<div class="b"><div class="c" style="background:'+E(b.k)+'">'+(b.c?'<img alt="" src="'+b.c+'">':'<span>'+E(b.t)+'</span>')+(b.f!=='Ask to borrow'?'<i class="s'+(b.f==='Out right now'?' o':b.f==='Stays home'?' h':'')+'">'+E(b.f)+'</i>':'')+'</div><div class="t">'+E(b.t)+'</div><div class="a">'+E(b.a)+'</div></div>').join('')}
document.getElementById('q').oninput=r;document.getElementById('fs').onclick=e=>{const b=e.target.closest('button');if(!b)return;F=F===b.dataset.f?'':b.dataset.f;document.querySelectorAll('#fs button').forEach(x=>x.setAttribute('aria-pressed',x.dataset.f===F));r()};r()<\/script></body></html>`;
 const file=new File([html],'shelf.html',{type:'text/html'});
 if(navigator.canShare&&navigator.canShare({files:[file]})){try{await navigator.share({files:[file],title});return}catch(e){if(e&&e.name==='AbortError')return}}
 const a=document.createElement('a');a.href=URL.createObjectURL(file);a.download='shelf.html';document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},1000);toast(W.shareSaved)}
// ---- more about this book (fetched only when a book is opened) ----
const WP='https://en.wikipedia.org',WD='https://www.wikidata.org/w/api.php';
const rcache=(()=>{try{return JSON.parse(localStorage.getItem(LK+'.rich')||'{}')}catch(e){return{}}})();
function rsave(){try{const k=Object.keys(rcache);if(k.length>400)k.slice(0,k.length-400).forEach(x=>delete rcache[x]);localStorage.setItem(LK+'.rich',JSON.stringify(rcache))}catch(e){}}
async function jget(u,ms=8000){const c=new AbortController(),t=setTimeout(()=>c.abort(),ms);try{const r=await fetch(u,{signal:c.signal});if(!r.ok)return null;return await r.json()}catch(e){return null}finally{clearTimeout(t)}}
let moreFresh=false;
async function wpFind(q,want,ok){const key='wp2:'+q.toLowerCase();if(!moreFresh&&key in rcache)return rcache[key];
 const s=await jget(`${WP}/w/rest.php/v1/search/page?q=${encodeURIComponent(q)}&limit=5`);if(!s)return undefined;
 const pages=s.pages||[];const hit=pages.find(p=>want.test(p.description||'')&&(!ok||ok(p)))||null;
 let out=null;if(hit){const m=await jget(`${WP}/api/rest_v1/page/summary/${encodeURIComponent(hit.key)}`);if(m&&m.type!=='disambiguation')out={title:m.title,text:m.extract||'',url:(m.content_urls&&m.content_urls.mobile&&m.content_urls.mobile.page)||`${WP}/wiki/${encodeURIComponent(hit.key)}`,qid:m.wikibase_item||''}}
 rcache[key]=out;rsave();return out}
const BOOKY=/novel|novella|book|story|stories|collection|poem|poetry|memoir|essay|non-?fiction|play\b|tragedy|drama|work\b|treatise|text|sutra|diary|journal|epic|dialogue|lectures?|anthology|haibun|travelogue|manual|study/i,PERSONY=/writer|author|novelist|poet|essayist|playwright|dramatist|journalist|critic|translator|philosopher|theorist|sociologist|historian|monk|priest|teacher|scholar|thinker|theologian|mystic|artist|designer|aesthetician|critic|composer|scientist|academic|psycholog|anthropolog|economist|activist|polymath/i;
const sent=(t,n)=>{const m=String(t).match(/[^.!?]+[.!?]+(\s|$)/g)||[t];return m.slice(0,n).join('').trim()};
const WDP={P737:'was influenced by',P1066:'studied with',P26:'was married to',P135:'movement',P69:'school',P166:'award',P463:'member of',P106:'occupation'};
async function wdClaims(qids){const need=qids.filter(q=>q&&(moreFresh||!(('wd:'+q) in rcache)));
 for(let i=0;i<need.length;i+=40){const r=await jget(`${WD}?action=wbgetentities&ids=${need.slice(i,i+40).join('|')}&props=claims|labels&languages=en&format=json&origin=*`);if(!r||!r.entities)return;
  for(const [q,e] of Object.entries(r.entities)){const c={};for(const p of Object.keys(WDP))c[p]=((e.claims||{})[p]||[]).map(x=>x.mainsnak&&x.mainsnak.datavalue&&x.mainsnak.datavalue.value&&x.mainsnak.datavalue.value.id).filter(Boolean);rcache['wd:'+q]={label:(e.labels&&e.labels.en&&e.labels.en.value)||'',c}}}
 rsave()}
async function wdLabels(ids){const need=ids.filter(q=>!(('lb:'+q) in rcache));for(let i=0;i<need.length;i+=45){const r=await jget(`${WD}?action=wbgetentities&ids=${need.slice(i,i+45).join('|')}&props=labels&languages=en&format=json&origin=*`);if(!r||!r.entities)return;for(const [q,e] of Object.entries(r.entities))rcache['lb:'+q]=(e.labels&&e.labels.en&&e.labels.en.value)||''}rsave()}
// direct pages Wikidata knows for a person or a work (a Stanford Encyclopedia entry, a Poetry Foundation page…), by site
async function wdDirect(qids){const out={};qids=qids.filter(Boolean);if(!qids.length)return out;
 const r=await jget(`${WD}?action=wbgetentities&ids=${qids.join('|')}&props=claims&format=json&origin=*`);if(!r||!r.entities)return out;const ids=[];
 for(const e of Object.values(r.entities))for(const[p,cs]of Object.entries(e.claims||{})){const m=cs[0]&&cs[0].mainsnak;if(m&&m.datatype==='external-id'&&m.datavalue)ids.push([p,String(m.datavalue.value),e.id===qids[0]?'a':'w'])}
 const need=[...new Set(ids.map(x=>x[0]))].filter(p=>(moreFresh||!(('pf:'+p) in rcache)));
 for(let i=0;i<need.length;i+=50){const f=await jget(`${WD}?action=wbgetentities&ids=${need.slice(i,i+50).join('|')}&props=claims&format=json&origin=*`);if(!f||!f.entities)break;
  for(const[p,e]of Object.entries(f.entities)){const c=((e.claims||{}).P1630||[])[0];rcache['pf:'+p]=c&&c.mainsnak&&c.mainsnak.datavalue?String(c.mainsnak.datavalue.value):''}}
 rsave();
 for(const[p,v,who]of ids){const f=rcache['pf:'+p];if(!f||!f.includes('$1'))continue;let h;try{h=new URL(f.replace('$1','x')).hostname.replace(/^www\./,'')}catch(e){continue}
  if(!out[h]||who==='w')out[h]={u:f.replace('$1',encodeURI(v)),who}}
 return out}
// what was found is kept with the book, so opening it again is instant; Refresh looks again
// bump when the page's contents change, so saved pages are looked up again
const MOREV='2|';
const moreFoot=b=>b.moreAt?`<p class="hint morefoot">${W.moreLooked.replace('%',new Date(b.moreAt).toLocaleDateString(undefined,{day:'numeric',month:'short',year:'numeric'}))} · <button type="button" class="plain" data-morere="${esc(b.id)}">${W.moreAgain}</button></p>`:'';
async function moreAbout(b,force){moreFresh=!!force;try{webSugShow(b,force);return await moreAbout1(b,force)}finally{moreFresh=false}}
// ---- suggestions from the web for empty fields: shown on the book page, each one confirmed or dismissed ----
const SUGF=['year','sec','form','genre','pages','series','otitle','olang','trans','lcc'];
const secFromKind=x=>/poem|poetry|haiku|verse/.test(x)?'Poetry':/\bplay\b|drama|tragedy|comedy|screenplay/.test(x)?'Drama':/novel|short stor|fiction|fairy tale|fable/.test(x)?'Fiction':/essay|treatise|non-?fiction|memoir|autobiograph|biograph|history|philosoph|monograph|study|letters|diary|sutra|scripture|manual|guide/.test(x)?'Nonfiction':'';
const formFromKind=x=>/novella/.test(x)?'Novella':/short stor(y|ies) collection|collection of short stories/.test(x)?'Short stories':/\bnovel\b/.test(x)?'Novel':'';
async function webSugFetch(b){const out=[],add=(f,v,src)=>{v=String(v==null?'':v).trim();if(v&&!out.some(o=>o.f===f))out.push({f,v,src})};
 const isbn=b.isbn?isbnNorm(b.isbn):'',sur=surOf(b.author),labs=wdTitleLabels(b.title,b.otitle);
 const jobs=[];
 // the work on Wikidata: when it came out, what kind of book, original title and language, series
 if(labs&&sur)jobs.push((async()=>{const q=`SELECT ?d ?al ?ot ?otl ?langL ?serL ?kindL ?genL WHERE{VALUES ?l{${labs}}?w rdfs:label ?l;wdt:P50 ?a.?a rdfs:label ?al.FILTER(lang(?al)="en")
  OPTIONAL{?w wdt:P577 ?d}OPTIONAL{?w wdt:P1476 ?ot.BIND(lang(?ot) AS ?otl)}OPTIONAL{?w wdt:P407 ?lang.?lang rdfs:label ?langL.FILTER(lang(?langL)="en")}OPTIONAL{?w wdt:P179 ?ser.?ser rdfs:label ?serL.FILTER(lang(?serL)="en")}
  OPTIONAL{?w wdt:P31 ?kind.?kind rdfs:label ?kindL.FILTER(lang(?kindL)="en")}OPTIONAL{?w wdt:P136 ?gen.?gen rdfs:label ?genL.FILTER(lang(?genL)="en")}}LIMIT 60`;
  const d=await jget('https://query.wikidata.org/sparql?format=json&query='+encodeURIComponent(q),9000);const rows=((d&&d.results&&d.results.bindings)||[]).filter(r=>r.al&&surIn(r.al.value,sur));if(!rows.length)return;
  const v=k=>rows.map(r=>r[k]&&r[k].value).filter(Boolean);
  const ys=v('d').map(x=>parseInt(x.replace(/^\+/,''),10)).filter(y=>y>0);if(ys.length)add('year',Math.min(...ys),'Wikidata');
  const kinds=[...v('kindL'),...v('genL')].join(' ').toLowerCase();add('sec',secFromKind(kinds),'Wikidata');add('form',formFromKind(kinds),'Wikidata');
  const lang=v('langL').find(x=>x!=='English');if(lang){add('olang',lang,'Wikidata');const ot=rows.find(r=>r.ot&&r.otl&&r.otl.value!=='en');if(ot&&fold(ot.ot.value)!==fold(b.title))add('otitle',ot.ot.value,'Wikidata')}
  add('series',v('serL')[0],'Wikidata')})().catch(()=>{}));
 // this edition on Open Library: pages, translator, original title, series
 if(isbn)jobs.push((async()=>{const e=await jget(`https://openlibrary.org/isbn/${isbn}.json`,9000);if(!e)return;
  if(e.number_of_pages)add('pages',e.number_of_pages,'Open Library');
  const tr=(e.contributors||[]).filter(c=>/translat/i.test(c.role||'')).map(c=>c.name).filter(Boolean);const bs=String(e.by_statement||'').match(/translated(?: from [a-z ]+)? by ([^;.\]]+)/i);
  add('trans',tr.length?tr.join(', '):bs&&bs[1],'Open Library');add('otitle',e.translation_of,'Open Library');add('series',(e.series||[])[0],'Open Library')})().catch(()=>{}));
 // Google Books: pages and a bookshop category
 if(isbn)jobs.push((async()=>{const g=await jget(`https://www.googleapis.com/books/v1/volumes?q=isbn:${isbn}`,9000);const vi=g&&g.items&&g.items[0]&&g.items[0].volumeInfo;if(!vi)return;
  if(vi.pageCount)add('pages',vi.pageCount,'Google Books');
  const cats=(vi.categories||[]).flatMap(c=>String(c).split('/').map(x=>x.trim()));const sec=b.sec||(out.find(o=>o.f==='sec')||{}).v||'';
  const pool=sec&&CATEGORIES[sec]?[[sec,CATEGORIES[sec]]]:Object.entries(CATEGORIES);for(const c of cats){for(const[k,o]of pool){const gname=o.genres.find(x=>fold(x)===fold(c)||fold(x).startsWith(fold(c))&&fold(c).length>3);if(gname){add('genre',gname,'Google Books');if(!sec)add('sec',k,'Google Books');break}}if(out.some(o=>o.f==='genre'))break}})().catch(()=>{}));
 // the Library of Congress number, from Open Library's catalogue
 if(isbn)jobs.push(jget(`https://openlibrary.org/search.json?isbn=${isbn}&fields=lcc,number_of_pages_median&limit=1`,9000).then(d=>{const x=d&&d.docs&&d.docs[0];if(!x)return;if(x.lcc&&x.lcc[0])add('lcc',lccTidy(x.lcc[0]),'Open Library');if(x.number_of_pages_median)add('pages',x.number_of_pages_median,'Open Library')}).catch(()=>{}));
 await Promise.all(jobs);return out}
const sugEmpty=(b,f)=>f==='genre'?!((b.tags||{}).genre||[]).length:f==='sec'?!b.sec:f==='form'?!b.form:!String(b[f]||'').trim();
async function webSugShow(b,force){const box=$('#websug');if(!box||b.type==='journal'||b.need)return;
 const key=MOREV+b.title+'|'+b.author;let list=b.webSug&&b.webSug.k===key&&!force?b.webSug.list:null;
 if(!list){if(navigator.onLine===false)return;list=await webSugFetch(b).catch(()=>[]);const c=books.get(b.id);if(c){c.webSug={k:key,at:Date.now(),list};store(c,'book')}}
 const c=books.get(b.id)||b,no=new Set(c.sugNo||[]);const show=list.filter(o=>SUGF.includes(o.f)&&sugEmpty(c,o.f)&&!no.has(o.f+'='+o.v));
 if($('#websug')!==box)return;
 box.innerHTML=show.length?`<h3>${W.sugTitle}</h3><p class="hint" style="margin:0 0 8px">${W.sugHint}</p>${show.map(o=>`<div class="sugrow wsug"><span><span class="mono wsf">${esc(W.sugF[o.f]||o.f)}</span><b>${esc(o.v)}</b><span class="au">${esc(o.src)}</span></span><span class="wsb"><button data-sugok="${esc(b.id)}|${esc(o.f)}|${esc(o.v)}">${W.sugUse}</button><button class="plain" data-sugno="${esc(b.id)}|${esc(o.f)}|${esc(o.v)}" aria-label="${W.sugNo}">✕</button></span></div>`).join('')}${show.length>1?`<button class="plain" data-sugall="${esc(b.id)}" style="padding:6px 0">${W.sugAll}</button>`:''}`:''}
function sugApply(b,f,v){if(f==='genre'){b.tags=b.tags||{};b.tags.genre=[...new Set([...(b.tags.genre||[]),v])]}else b[f]=v}
async function moreAbout1(b,force){
 const box=$('#more');if(!box)return;const same=()=>$('#more')===box&&box.isConnected;
 // local links first: same author, shared tags
 const ng=o=>Object.entries(o.tags||{}).filter(([g])=>g!=='genre').flatMap(([,v])=>v);const tg=new Set(ng(b));
 const sameA=b.author?[...books.values()].filter(x=>x.id!==b.id&&x.type!=='journal'&&x.author&&x.author===b.author):[];
 const near=[...books.values()].filter(x=>x.id!==b.id&&!sameA.includes(x)).map(x=>({x,s:ng(x).filter(t=>tg.has(t))})).filter(o=>o.s.length>=2).sort((a,c)=>c.s.length-a.s.length).slice(0,4);
 let local='';if(sameA.length||near.length)local=`<div class="morepart">${sameA.map(x=>`<button class="link" data-open="${esc(x.id)}"><b>${esc(x.title)}</b><span class="au">also by ${esc(b.author)}</span></button>`).join('')}${near.map(o=>`<button class="link" data-open="${esc(o.x.id)}"><b>${esc(o.x.title)}</b><span class="au">both ${esc(o.s.slice(0,3).join(', '))}</span></button>`).join('')}</div>`;
 const al=$('#alike');if(al)al.innerHTML=local?`<h3>${W.alikeTitle}</h3>${local}`:'';
 if(!force&&b.moreHtml&&b.moreKey===MOREV+b.title+'|'+b.author&&b.type!=='journal'){box.innerHTML=b.moreHtml+moreFoot(b);return}
 box.innerHTML=`<h3>More about this book</h3><p class="hint" id="moreNote" style="margin:0">${navigator.onLine===false?'Connect to the internet for facts and connections.':'Looking things up…'}</p>`;
 if(b.type==='journal'||navigator.onLine===false){const n=$('#moreNote');if(n)n.remove();box.innerHTML='';return}
 const nrm=x=>String(x||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\s*\(.*?\)\s*/g,' ').replace(/[^a-z0-9 ]/g,'').trim();
 const sur=nrm((b.author||'').split(/[ ,]/).filter(Boolean).pop());
 const art=x=>x.replace(/^(the|a|an) /,''),tts=[b.title,b.otitle].filter(Boolean).map(x=>art(nrm(String(x).split(':')[0])));const bookOk=p=>tts.includes(art(nrm(p.title)))&&(!sur||nrm(p.description).includes(sur));
 const authOk=p=>!sur||nrm(p.title).includes(sur);
 const [bk,au]=await Promise.all([wpFind(`${String(b.title).split(':')[0]} ${b.author||''}`.trim(),BOOKY,bookOk).then(r=>r||!b.otitle?r:wpFind(`${b.otitle} ${b.author||''}`.trim(),BOOKY,bookOk)),b.author?wpFind(b.author,PERSONY,authOk):null]);
 if(!same())return;
 let html='';
 if(bk&&bk.text)html+=`<div class="morepart"><h4 class="mono">About the book</h4><p>${esc(sent(bk.text,3))}</p><a href="${esc(bk.url)}" target="_blank" rel="noopener">Read more on Wikipedia</a></div>`;
 if(au&&au.text)html+=`<div class="morepart"><h4 class="mono">About ${esc(b.author)}</h4><p>${esc(sent(au.text,2))}</p><a href="${esc(au.url)}" target="_blank" rel="noopener">Read more on Wikipedia</a></div>`;
 // people connections between this author and other authors on the shelf
 if(au&&au.qid){const others=[...new Set([...books.values()].filter(x=>x.type!=='journal'&&x.author&&x.author!==b.author).map(x=>x.author))].slice(0,15);
  const found=(await Promise.all(others.map(a=>{const sn=nrm(a.split(/[ ,]/).filter(Boolean).pop());return wpFind(a,PERSONY,p=>nrm(p.title).includes(sn))}))).map((r,i)=>r&&r.qid?{name:others[i],qid:r.qid}:null).filter(Boolean);
  await wdClaims([au.qid,...found.map(f=>f.qid)]);const me=rcache['wd:'+au.qid];const links=[];
  if(me)for(const o of found){const them=rcache['wd:'+o.qid];if(!them)continue;
   for(const p of ['P737','P1066','P26'])if(me.c[p].includes(o.qid))links.push({o,t:`${b.author} ${WDP[p]} ${o.name}`});else if(them.c[p].includes(au.qid))links.push({o,t:`${o.name} ${WDP[p]} ${b.author}`});
   for(const p of ['P135','P69','P166','P463']){const sh=me.c[p].find(v=>them.c[p].includes(v));if(sh)links.push({o,p,v:sh})}}
  const ids=[...new Set(links.filter(l=>l.v).map(l=>l.v))];if(ids.length)await wdLabels(ids);
  // shared things (an award, a school, a movement) are grouped: one line, every author who shares it
  const rows=[],seenT=new Set();
  links.filter(l=>l.t).forEach(l=>{if(!seenT.has(l.t)){seenT.add(l.t);rows.push({t:l.t,os:[l.o]})}});
  const groups=new Map();links.filter(l=>l.v&&rcache['lb:'+l.v]).forEach(l=>{const k=l.p+'|'+l.v;if(!groups.has(k))groups.set(k,{p:l.p,v:l.v,os:[]});const g=groups.get(k);if(!g.os.some(o=>o.name===l.o.name))g.os.push(l.o)});
  [...groups.values()].sort((x,y)=>y.os.length-x.os.length).forEach(g=>rows.push({t:W.conGroup[g.p].replace('#',b.author).replace('%',rcache['lb:'+g.v]),os:g.os}));
  const who=o=>{const bk2=[...books.values()].find(x=>x.author===o.name);return bk2?`<button class="plain cname" data-open="${esc(bk2.id)}">${esc(o.name)}</button>`:esc(o.name)};
  const and=a=>a.length>1?a.slice(0,-1).join(', ')+' '+W.conAnd+' '+a[a.length-1]:a[0];
  if(rows.length)html+=`<div class="morepart"><h4 class="mono">Connections</h4>${rows.slice(0,6).map(r=>`<div class="link crow"><b>${esc(r.t)}${r.os.length&&!r.t.includes(r.os[0].name)?' '+and(r.os.map(who)):''}</b>${r.os.length===1&&r.t.includes(r.os[0].name)&&who(r.os[0]).startsWith('<')?`<span class="au">${who(r.os[0])}</span>`:''}</div>`).join('')}</div>`}
 if(!same())return;
 // more by this author, from Open Library, most-read first
 if(b.author){const skey='olau2:'+nrm(b.author),fulln=nrm(b.author);let sug=rcache[skey];
  if(sug===undefined||moreFresh){const r=await jget(`https://openlibrary.org/search.json?author=${encodeURIComponent(b.author)}&fields=title,author_name,first_publish_year,edition_count,language&sort=editions&limit=40`);
   sug=r&&r.docs?r.docs.filter(d=>d.title&&d.first_publish_year&&(d.edition_count||0)>=3&&(d.author_name||[]).length<=2&&(d.author_name||[]).some(n=>nrm(n).split(' ').sort().join(' ')===fulln.split(' ').sort().join(' '))&&(!d.language||d.language.includes('eng'))&&!/summary|study guide|analysis|sparknotes|cliffsnotes|workbook|conversations? with|interviews?|reader's guide|notes on|calendar|journal$|coloring|quotes/i.test(d.title)).map(d=>({t:d.title,y:d.first_publish_year||''})):null;if(r){rcache[skey]=sug;rsave()}}
  if(!same())return;
  if(sug&&sug.length){const have=new Set([...books.values()].map(x=>nrm(x.title))),seen=new Set();const tk=nrm(b.title).split(' ').slice(0,4).join(' '),near=k=>{const s=k.split(' ').slice(0,4).join(' ');return s===tk||k.startsWith(tk)||tk.startsWith(s)||[...have].some(h=>h&&(k.startsWith(h)||h.startsWith(k)))};const pick=sug.filter(d=>{const k=nrm(d.t);if(!k||near(k)||have.has(k)||k===nrm(b.title)||seen.has(k)||/ (collection|set|box|omnibus|works)$|^(complete|selected|collected) /.test(k))return false;seen.add(k);return true}).slice(0,4);
   if(pick.length)html+=`<div class="morepart"><h4 class="mono">More by ${esc(b.author)}</h4>${pick.map(d=>`<div class="sugrow"><span><b>${esc(d.t)}</b>${d.y?`<span class="au">${esc(d.y)}</span>`:''}</span><button data-want="${esc(d.t)}|${esc(b.author)}">Want</button></div>`).join('')}</div>`}}
 const direct=await wdDirect([au&&au.qid,bk&&bk.qid]).catch(()=>({}));if(!same())return;
 html+=await furtherReading(b,nrm,sur,direct);if(!same())return;
 const full=`<h3>More about this book</h3>${html}${html?'':`<p class="hint" style="margin:0">${W.moreNone}</p>`}`;
 const c=books.get(b.id);if(c){c.moreHtml=full;c.moreAt=Date.now();c.moreKey=MOREV+b.title+'|'+b.author;store(c,'book')}
 box.innerHTML=full+(c?moreFoot(c):'')}
// what kind of reading a book is, from its section, genres, tags and library numbers
function readKinds(b){const tg=b.tags||{},words=fold([...(tg.genre||[]),...(tg.theme||[]),...(tg.mood||[]),b.title,b.form].join(' ')),lcc=String(b.lcc||'').toUpperCase().replace(/\s/g,''),dd=parseFloat(b.ddc)||0,sec=secOf(b);
 const k={};k.phil=/philosoph|aesthetic|ethics|phenomenolog|metaphysic|epistemolog|critical theory|dialectic|existential/.test(words)||/^B([CDHJ])?\d/.test(lcc)||(dd>=100&&dd<200);
 k.buddh=/\bzen\b|buddh|dharma|sutra|koan|\bchan\b|dogen/.test(words)||/^BQ/.test(lcc)||(dd>=294.3&&dd<294.4);
 k.poetry=sec==='Poetry'||/haiku|poem|poetry|tanka|verse/.test(words)||(dd>=800&&dd<900&&Math.floor(dd)%10===1);
 k.drama=sec==='Drama';k.lit=['Fiction','Poetry','Drama'].includes(sec)||/literary|classic|essays/.test(words)||/^P[A-Z]?\d/.test(lcc)&&!/^P[1-9]/.test(lcc);
 k.trans=!!(b.trans||b.olang);k.nonfic=sec==='Nonfiction'||(!k.lit&&(k.phil||k.buddh));
 const fic=sec==='Fiction'||/fiction|novel|stories/.test(words)||/^P[A-Z]\d/.test(lcc);
 k.classic=/classic/.test(words)||(+b.year>0&&+b.year<1929&&sec!=='Nonfiction');
 k.hist=fic&&/historical/.test(words);
 k.crime=/crime|mystery|mysteries|detective|thriller|noir|suspense|whodunit|espionage|spy/.test(words);
 k.sff=/science fiction|sci-?fi|fantasy|horror|speculative|dystopi|ghost stor|weird fiction|space opera/.test(words);
 k.romance=/romance|love stories/.test(words);
 k.kids=/young adult|\bya\b|children|juvenile|picture book|middle grade/.test(words)||/^PZ/.test(lcc);
 k.art=/\bart\b|painting|artists|architecture|photograph|design|sculpture/.test(words)||/^N/.test(lcc)||(dd>=700&&dd<760);
 k.scholar=k.nonfic&&(/history|politic|society|sociolog|science|nature|econom|anthropolog|music|film|cinema|language|linguist|philosoph|religion|education|law/.test(words)||/^[A-Z]/.test(lcc)&&!/^P[A-Z]/.test(lcc));
 k.special=k.phil||k.buddh||k.poetry||k.trans||k.hist||k.crime||k.sff||k.romance||k.kids||k.art;return k}
// a few links that suit the book: a free text if there is one, up to two sources for its kind, one place for reviews, Open Library
async function furtherReading(b,nrm,sur,direct={}){const q=encodeURIComponent,ta=`${String(b.title).split(':')[0]} ${b.author||''}`.trim(),A=b.author||b.title,k=readKinds(b);
 const L0=(u,n,s)=>`<a class="link" href="${esc(u)}" target="_blank" rel="noopener"><b>${esc(n)}</b>${s?`<span class="au">${esc(s)}</span>`:''}</a>`;
 // a direct page beats a search: if Wikidata knows this site's page for the author or the book, link straight to it
 const L=(u,n,s)=>{let h='';try{h=new URL(u).hostname.replace(/^www\./,'')}catch(e){}const d=direct[h];return d?L0(d.u,n,W.frDirect.replace('%',d.who==='w'?String(b.title).split(':')[0]:A)).replace('<a ','<a data-d ') :L0(u,n,s)};
 const hit=u=>{try{return!!direct[new URL(u).hostname.replace(/^www\./,'')]}catch(e){return false}};const sp=[];
 // a free full text, only on an exact title and author match
 if(sur){const r=await jget(`https://gutendex.com/books?search=${q(nrm(b.title)+' '+sur)}`,6000);const g=r&&(r.results||[]).find(x=>nrm(x.title).split(/ ?[;:] ?/)[0]===nrm(b.title).split(/ ?[;:] ?/)[0]&&(x.authors||[]).some(p=>nrm(p.name).includes(sur)));
  if(g)sp.push(L(`https://www.gutenberg.org/ebooks/${g.id}`,W.frGutenberg,W.frGutenbergSub))}
 const gut=sp.length;
 if(k.phil)sp.push(L(`https://plato.stanford.edu/search/searcher.py?query=${q(A)}`,W.frSEP,W.frSEPSub));
 if(k.buddh)sp.push(L(`https://tricycle.org/?s=${q(A)}`,W.frTricycle,W.frSearchSub));
 if(k.poetry)sp.push(L(`https://www.poetryfoundation.org/search?query=${q(A)}`,W.frPoetryF,W.frPoetrySub));
 if(k.crime)sp.push(L(`https://crimereads.com/?s=${q(ta)}`,W.frCrimeReads,W.frSearchSub));
 if(k.sff)sp.push(L(`https://www.isfdb.org/cgi-bin/se.cgi?arg=${q(A)}&type=Name`,W.frISFDB,W.frISFDBSub));
 if(k.romance)sp.push(L(`https://smartbitchestrashybooks.com/?s=${q(ta)}`,W.frSBTB,W.frSearchSub));
 if(k.kids)sp.push(L(`https://www.kirkusreviews.com/search/books/?q=${q(ta)}`,W.frKirkus,W.frKirkusSub));
 if(k.hist)sp.push(L(`https://historicalnovelsociety.org/?s=${q(ta)}`,W.frHNS,W.frSearchSub));
 if(k.art)sp.push(L(`https://smarthistory.org/?s=${q(A)}`,W.frSmarthistory,W.frSmarthistorySub));
 if(k.trans)sp.push(L(`https://www.asymptotejournal.com/?s=${q(A)}`,W.frAsymptote,W.frTransSub));
 // free texts only when one is confirmed (the Gutenberg match above); no guessing by age
 if(k.scholar)sp.push(L(`https://www.jstor.org/action/doBasicSearch?Query=${q(ta)}`,W.frJSTOR,W.frJSTORSub));
 const ranked=[...sp.slice(0,gut),...sp.slice(gut).filter(x=>x.includes('data-d')),...sp.slice(gut).filter(x=>!x.includes('data-d'))];const out=ranked.slice(0,2);
 // one place for reviews and interviews
 const rev=[['theparisreview.org',W.frParis],['nybooks.com',W.frNYRB],['lrb.co.uk',W.frLRB],['newyorker.com',W.frNewYorker]].find(([h])=>direct[h]);
 if(rev)out.push(L0(direct[rev[0]].u,rev[1],W.frDirect.replace('%',direct[rev[0]].who==='w'?String(b.title).split(':')[0]:A)));else if(!k.kids)out.push((k.lit||k.drama)&&+b.year>=1950?L(`https://www.theparisreview.org/search?q=${q(A)}`,W.frParis,W.frParisSub):k.nonfic?L(`https://fivebooks.com/?s=${q(ta)}`,W.frFiveBooks,W.frFiveBooksSub):L(`https://www.nybooks.com/search/?s=${q(ta)}`,W.frNYRB,W.frSearchSub));
 out.push(L(b.isbn?`https://openlibrary.org/isbn/${q(isbnNorm(b.isbn))}`:`https://openlibrary.org/search?q=${q(ta)}`,W.frOL,W.frOLSub));
 return`<div class="morepart"><h4 class="mono">${W.frTitle}</h4>${out.join('')}</div>`}
let scanStop=null;
function stopScan(){if(scanStop){try{scanStop()}catch(e){}scanStop=null}}
$('#sdlg').addEventListener('close',stopScan);
let scanSeen=new Map(),scanN=0;
async function startScan(){
 const d=$('#sdlg');tickOn();scanSeen=new Map();scanN=0;
 d.innerHTML=`<div class="dh"><h2 style="font-size:24px">${W.scanTitle}</h2><button type="button" data-act="scanclose" aria-label="Close">✕</button></div><div class="db"><div class="vf"><video id="vid" playsinline muted autoplay></video><span class="aim" aria-hidden="true"></span><span class="vflash" id="vflash"></span></div>
 <div class="scanbar"><p class="hint" id="scanMsg" style="margin:0">${W.scanAim}</p><label class="scanas">${W.scanAs}<select id="scanAs">${STATUS.map(([k,n])=>`<option value="${k}" ${(st.scanAs||'tbr')===k?'selected':''}>${n}</option>`).join('')}</select></label></div>
 <div id="scanList" class="scanlist" aria-live="polite"></div>
 <details class="scanmore"><summary>${W.scanOther}</summary><div class="fg" style="grid-template-columns:minmax(0,1fr) auto;align-items:end"><label>ISBN<input id="isbnIn" inputmode="numeric" autocomplete="off" placeholder="978…"></label><button class="pri" data-act="isbngo">Add</button></div><label class="btn" style="justify-self:start;margin-top:8px">${W.scanPhoto}<input type="file" accept="image/*" id="scanFile" class="sr"></label></details></div>
 <div class="foot"><span class="hint" id="scanCount"></span><button class="pri" data-act="scanclose">${W.scanDone}</button></div>`;
 d.showModal();
 const v=$('#vid');let hold=0;
 const msg=t=>{const m=$('#scanMsg');if(m)m.textContent=t};
 const got=c=>{const n=isbnNorm(c),now=Date.now();if(now<hold)return;
  const known=[...books.values()].some(b=>b.type==='journal'&&b.jcode===n);
  if(!/^97[789]\d{10}$/.test(n)&&!/^\d{9}[\dX]$/.test(n)&&!known){if(!scanSeen.has('x'+n)){scanSeen.set('x'+n,now);scanOther(n)}return}
  if(scanSeen.has(n)){if(scanSeen.get(n)<now-3000){scanSeen.set(n,now);msg(W.scanAgain)}return}
  scanSeen.set(n,now);hold=now+1300;tick();const f=$('#vflash');if(f){f.classList.add('on');setTimeout(()=>f.classList.remove('on'),180)}msg(W.scanAim);scanOne(n)};
 try{
  if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia)throw 0;
  if('BarcodeDetector' in window&&(await BarcodeDetector.getSupportedFormats()).includes('ean_13')){
   const bd=new BarcodeDetector({formats:['ean_13','upc_a']});const s=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}},audio:false});v.srcObject=s;await v.play();let on=true;scanStop=()=>{on=false;s.getTracks().forEach(t=>t.stop())};
   const loop=async()=>{if(!on)return;try{const r=await bd.detect(v);const isb=r.find(x=>/^97[89]/.test(x.rawValue));if(isb)got(isb.rawValue);else if(r[0])got(r[0].rawValue)}catch(e){}setTimeout(loop,160)};loop();
  }else{
   const H=new Map();H.set(ZXing.DecodeHintType.POSSIBLE_FORMATS,[ZXing.BarcodeFormat.EAN_13,ZXing.BarcodeFormat.UPC_A]);
   const R=new ZXing.BrowserMultiFormatReader(H,200);scanStop=()=>R.reset();
   await R.decodeFromConstraints({video:{facingMode:{ideal:'environment'}},audio:false},v,res=>{if(res)got(res.getText())});
  }
 }catch(e){msg(W.scanNoCamera);const m=d.querySelector('details.scanmore');if(m)m.open=true}
}
async function scanCover(isbn,o){if(await probe(`https://covers.openlibrary.org/b/isbn/${isbn}-M.jpg?default=false`))return`https://covers.openlibrary.org/b/isbn/${isbn}-L.jpg`;return o&&o.gthumb||''}
function scanRow(b,extra){return`${mini(b)}<span class="st"><b>${esc(b.need?W.scanUnknown:b.title)}</b><span class="hint">${esc(b.need?W.scanNeedHint:b.author||'')}</span></span><span class="sact">${extra||`<button data-scanedit="${esc(b.id)}">${W.scanEdit}</button><button class="plain" data-scanundo="${esc(b.id)}">${W.scanUndo}</button>`}</span>`}
function scanCountShow(){const c=$('#scanCount');if(c)c.textContent=scanN?`${scanN} ${scanN===1?W.scanCountOne:W.scanCountMany}`:''}
function issnOf(n){if(!/^977\d{10}$/.test(n))return'';const s=n.slice(3,10);let t=0;for(let i=0;i<7;i++)t+=(8-i)*+s[i];const c=(11-t%11)%11;return s.slice(0,4)+'-'+s.slice(4)+(c===10?'X':c)}
async function issnTitle(issn){
 try{const q=`SELECT ?l WHERE{?j wdt:P236 "${issn}";rdfs:label ?l. FILTER(lang(?l)="en")}LIMIT 1`;const d=await J('https://query.wikidata.org/sparql?format=json&query='+encodeURIComponent(q));const v=d.results.bindings[0];if(v)return v.l.value}catch(e){}
 try{const d=await J('https://api.crossref.org/journals/'+issn);if(d.message&&d.message.title)return d.message.title}catch(e){}
 return''}
function scanOther(n){const list=$('#scanList');if(!list)return;const row=document.createElement('div');row.className='scrow new';row.innerHTML=`<span class="mini" style="background:var(--line)"></span><span class="st"><b>${W.scanNotBook}</b><span class="hint mono">${esc(n)}</span></span><span class="sact"><button data-scanj="${esc(n)}">${W.scanAsJournal}</button></span>`;list.prepend(row)}
async function scanJournal(n,row){
 const issn=issnOf(n),prev=[...books.values()].filter(b=>b.type==='journal'&&(issn?b.issn===issn:b.jcode===n)).sort((x,y)=>(y.added||0)-(x.added||0))[0];
 const title=prev?prev.title:issn?await issnTitle(issn):'';
 const b={id:mkid('b'),added:Date.now(),history:[],status:($('#scanAs')||{}).value||st.scanAs||'tbr',flaws:[],tags:{},type:'journal',jcode:n};
 if(issn)b.issn=issn;
 if(title)b.title=title;else{b.title=W.scanUnknownJ;b.need=true}
 putBook(b);scanN++;scanCountShow();render();
 row.innerHTML=`${mini(b)}<span class="st"><b>${esc(b.need?W.scanUnknownJ:b.title)}</b><span class="hint">${b.need?W.scanNeedHintJ:''}</span><label class="sciss">${W.scanIssueNo}<input data-scaniss="${esc(b.id)}" inputmode="numeric" autocomplete="off"></label></span><span class="sact"><button data-scanedit="${esc(b.id)}">${W.scanEdit}</button><button class="plain" data-scanundo="${esc(b.id)}">${W.scanUndo}</button></span>`}
async function scanOne(n,dupOk){
 const list=$('#scanList');if(!list)return;
 const row=document.createElement('div');row.className='scrow new';row.innerHTML=`<span class="mini sload"></span><span class="st"><b>${W.scanLooking}</b><span class="hint mono">${esc(n)}</span></span><span></span>`;list.prepend(row);
 if(/^977/.test(n)||[...books.values()].some(b=>b.type==='journal'&&b.jcode===n)){scanJournal(n,row);return}
 const have=!dupOk&&[...books.values()].find(b=>onShelf(b)&&isbnNorm(b.isbn)===n);
 if(have){row.innerHTML=scanRow(have,`<button data-scandup="${esc(n)}">${W.scanAnother}</button>`);row.querySelector('.hint').textContent=W.dupe;return}
 const wished=[...books.values()].find(b=>!b.gone&&b.status==='want'&&isbnNorm(b.isbn)===n),as=($('#scanAs')||{}).value||st.scanAs||'tbr';
 if(wished&&as!=='want'){const c=clone(wished);c.status=as;if(!c.bought)c.bought=today();putBook(c);row.innerHTML=scanRow(c,'');row.querySelector('.hint').textContent=W.wishMoved;render();return}
 const info=await lookup(n);
 let more={subjects:[]};if(info.title&&!info.subjects.length){try{more=await fetchSubjects(info)}catch(e){}}
 const b={id:mkid('b'),added:Date.now(),history:[],status:($('#scanAs')||{}).value||st.scanAs||'tbr',flaws:[],isbn:n,type:'book',tags:{}};
 ['title','author','year','publisher','eyear','pages','ddc','lcc','sec'].forEach(k=>{if(info[k])b[k]=info[k]});
 let au={};try{const{src}=await gatherSubjects({isbn:n,title:info.title,author:info.author});src.ol=[...new Set([...src.ol,...(info.subjects||[]).filter(s=>!SUBJ_NOISE.test(String(s)))])];au=credible(src)}catch(e){}Object.keys(au).forEach(g=>{if((au[g]||[]).length)b.tags[g]=au[g]});
 if(!b.title){b.title=W.scanUnknown;b.need=true}
 const u=await scanCover(n,info);if(u)b.coverUrl=u;
 putBook(b);scanN++;scanCountShow();render();
 row.innerHTML=scanRow(b);
 if(b.coverUrl){const k=await keepCover(b.coverUrl);const c=books.get(b.id);if(c&&k&&k.startsWith('data:')&&c.coverUrl===b.coverUrl){c.img=k;delete c.coverUrl;putBook(c);render()}}
}
async function retryNeed(){if(!navigator.onLine)return;const ns=[...books.values()].filter(b=>b.need&&!b.gone&&b.isbn).slice(0,10);let ch=0;
 for(const b of ns){const o=await lookup(isbnNorm(b.isbn));const c=books.get(b.id);if(!o.title||!c||!c.need)continue;const n=clone(c);n.title=o.title;delete n.need;['author','year','publisher','eyear','pages','ddc','lcc','sec'].forEach(k=>{if(o[k]&&!n[k])n[k]=o[k]});if(!img(n)){const u=await scanCover(n.isbn,o);if(u)n.coverUrl=u}putBook(n);ch++}
 if(ch){render();toast(ch===1?W.needFoundOne:ch+' '+W.needFoundMany)}}
async function decodePhoto(file){
 if('BarcodeDetector' in window){try{const r=await new BarcodeDetector({formats:['ean_13','upc_a']}).detect(await createImageBitmap(file));if(r[0])return r[0].rawValue}catch(e){}}
 const url=URL.createObjectURL(file);try{const r=await new ZXing.BrowserMultiFormatReader().decodeFromImageUrl(url);return r&&r.getText()}catch(e){return null}finally{URL.revokeObjectURL(url)}}
const J=async(u,ms=12000)=>{const c=new AbortController(),t=setTimeout(()=>c.abort(),ms);try{const r=await fetch(u,{signal:c.signal});if(!r.ok)throw new Error(r.status);return await r.json()}finally{clearTimeout(t)}};
const yr=s=>(String(s||'').match(/\d{4}/)||[''])[0];
function isbn10(n){if(!/^978\d{10}$/.test(n))return'';const c=n.slice(3,12);let s=0;for(let i=0;i<9;i++)s+=(10-i)*+c[i];const k=(11-s%11)%11;return c+(k===10?'X':String(k))}
// "Martyr!: A Novel" -> title "Martyr!", subtitle "A Novel"
function splitTitle(t){t=String(t||'').trim();let sub='';const m=t.match(/^(.{2,}?)\s*(?::|\s[—–-]\s)\s*(.+)$/);if(m&&!/^\d+$/.test(m[1].trim())){t=m[1].trim();sub=m[2].trim()}
 const g=t.match(/^(.+?)(?:[,.]\s*|\s*\(|\s+)(a novel in stories|a novel|a memoir|a novella)\)?$/i)||t.match(/^(.+?)(?:,\s*|\s*\()(novel|stories|poems)\)?$/i);if(g&&!sub){t=g[1].trim();sub=g[2]}
 return{title:t,subtitle:sub}}
async function lookup(isbn){
 const o={isbn,subjects:[]},fill=(k,v)=>{if(v&&!o[k])o[k]=v};
 const gmap=v=>{if(!v)return;fill('title',v.title&&v.title+(v.subtitle?': '+v.subtitle:''));fill('author',(v.authors||[]).join(', '));fill('publisher',v.publisher);fill('eyear',yr(v.publishedDate));if(v.pageCount)fill('pages',String(v.pageCount));(v.categories||[]).forEach(c=>o.subjects.push(c));const t=v.imageLinks&&(v.imageLinks.thumbnail||v.imageLinks.smallThumbnail);if(t)fill('gthumb',t.replace(/^http:/,'https:').replace('&edge=curl',''))};
 const gq=q=>J(`https://www.googleapis.com/books/v1/volumes?q=${q}`).then(d=>d.items&&d.items[0]&&d.items[0].volumeInfo).catch(()=>null);
 const [ol,gb]=await Promise.all([J(`https://openlibrary.org/api/books?bibkeys=ISBN:${isbn}&format=json&jscmd=data`).then(d=>d['ISBN:'+isbn]).catch(()=>null),gq('isbn:'+isbn)]);
 if(ol){fill('title',ol.title&&ol.title+(ol.subtitle?': '+ol.subtitle:''));fill('author',(ol.authors||[]).map(a=>a.name).join(', '));fill('publisher',((ol.publishers||[])[0]||{}).name);fill('eyear',yr(ol.publish_date));if(ol.number_of_pages)fill('pages',String(ol.number_of_pages));const cl=ol.classifications||{};if(cl.dewey_decimal_class&&cl.dewey_decimal_class[0])o.ddc=cl.dewey_decimal_class[0];if(cl.lc_classifications&&cl.lc_classifications[0])o.lcc=cl.lc_classifications[0].trim();(ol.subjects||[]).forEach(x=>o.subjects.push(x.name||x))}
 gmap(gb);
 // newer books: Open Library's ISBN page fetches them from partner catalogues when it doesn't have them yet
 if(!o.title||!o.author){try{const e=await J(`https://openlibrary.org/isbn/${isbn}.json`);fill('title',e.title&&e.title+(e.subtitle?': '+e.subtitle:''));fill('publisher',(e.publishers||[])[0]);fill('eyear',yr(e.publish_date));if(e.number_of_pages)fill('pages',String(e.number_of_pages));if(!o.author&&e.authors)o.author=(await Promise.all(e.authors.slice(0,3).map(x=>J(`https://openlibrary.org${x.key}.json`).then(r=>r.name||'').catch(()=>'')))).filter(Boolean).join(', ')}catch(e){}}
 if(!o.title||!o.author){const t=isbn10(isbn);gmap(await gq(isbn));if(t&&(!o.title||!o.author))gmap(await gq('isbn:'+t))}
 o._subj=o.subjects.join(' ').toLowerCase();
 if(o.title){const sp=splitTitle(o.title);o.title=sp.title;if(sp.subtitle&&!o.subtitle)o.subtitle=sp.subtitle}
 if(o.title){try{const d=await J(`https://openlibrary.org/search.json?isbn=${isbn}&fields=first_publish_year,ddc,lcc&limit=1`);const x=d.docs&&d.docs[0];const y=x&&x.first_publish_year;if(y)o.year=String(y);if(!o.ddc&&x&&x.ddc&&x.ddc[0])o.ddc=x.ddc[0];if(!o.lcc&&x&&x.lcc&&x.lcc[0])o.lcc=lccTidy(x.lcc[0])}catch(e){}}
 if(o.title&&o.author){try{const y=await firstYear(o.title,o.author);if(y&&(!+o.year||y<+o.year))o.year=String(y)}catch(e){}}
 if(!o.year&&o.eyear)o.year=o.eyear;
 const gs=ddcSec(o.ddc,o._subj);if(gs)o.sec=gs;delete o._subj;
 return o}
function probe(url){return new Promise(ok=>{const i=new Image();i.onload=()=>ok(i.naturalWidth>20);i.onerror=()=>ok(false);i.src=url;setTimeout(()=>ok(false),8000)})}
const BIGPUB=/penguin|oxford|norton|vintage|modern library|everyman|nyrb|new york review|bantam|signet|puffin|folio society|faber|picador|farrar|\bfsg\b|knopf|random house|harper|macmillan|bloomsbury|scribner|anchor|simon|little, brown|houghton|viking|chatto|jonathan cape|grove|new directions|graywolf|riverhead|cambridge university|broadview|bedford|hogarth|virago|persephone|pushkin|fitzcarraldo|canongate|granta|serpent|melville|coffee house|europa|archipelago|ecco|doubleday|knopf|pantheon|w\. ?w\.|classics/i;
const PODPUB=/createspace|independently published|independent publishing|lulu|kessinger|forgotten books|nabu|bibliolife|blurb|general books|lightning source|amazon|wentworth|hansebooks|outlook verlag|kindle|digireads|ediciones|editorial|editora|edizioni|verlag|éditions|editions gallimard|createspace|book on demand|bod\b|public domain|true sign|fv editions|sheba blake|lector house|alpha editions|anboco|maven|culturea|dreamscape|pinnacle press|suzeteo/i;
// Apple Books (JSONP, no key): good covers for many small-press and nonfiction books the catalogues lack
function jsonp(url,ms=10000){return new Promise((ok,no)=>{const cb='ls'+Math.random().toString(36).slice(2),sc=document.createElement('script');const done=()=>{delete window[cb];sc.remove()};
 window[cb]=d=>{done();ok(d)};sc.onerror=()=>{done();no(new Error('jsonp'))};sc.src=url+'&callback='+cb;document.head.appendChild(sc);setTimeout(()=>{if(window[cb]){done();no(new Error('timeout'))}},ms)})}
async function appleBooks(term){const d=await jsonp(`https://itunes.apple.com/search?media=ebook&entity=ebook&limit=25&term=${encodeURIComponent(term)}`);
 return(d.results||[]).filter(r=>r.artworkUrl100).map(r=>({url:r.artworkUrl100.replace(/\/\d+x\d+bb\./,'/600x900bb.'),thumb:r.artworkUrl100.replace(/\/\d+x\d+bb\./,'/200x300bb.'),title:r.trackName||'',year:String(r.releaseDate||'').slice(0,4)}))}
async function coverOptions(q){
 const cand=[],seen=new Set(),add=(url,label,thumb,other,meta)=>{if(url&&!seen.has(url)){seen.add(url);cand.push({url,label,thumb:thumb||url,other:!!other,...(meta||{})})}};
 const LN={fre:'French',ger:'German',spa:'Spanish',ita:'Italian',por:'Portuguese',rus:'Russian',jpn:'Japanese',chi:'Chinese',kor:'Korean',dut:'Dutch',swe:'Swedish',nor:'Norwegian',dan:'Danish',pol:'Polish',tur:'Turkish',gre:'Greek',heb:'Hebrew',ara:'Arabic',fin:'Finnish',cze:'Czech',hun:'Hungarian',cat:'Catalan',gle:'Irish'};
 const jobs=[],mine=[];const pub=((st.cf||{}).pub||'').trim();
 if(q.isbn)jobs.push(probe(`https://covers.openlibrary.org/b/isbn/${q.isbn}-M.jpg?default=false`).then(ok=>{if(ok)mine.push({url:`https://covers.openlibrary.org/b/isbn/${q.isbn}-L.jpg`,label:'Your scanned edition',thumb:`https://covers.openlibrary.org/b/isbn/${q.isbn}-M.jpg`,mine:true,lang:'en'})}));
 // a typed ISBN: find the book it belongs to, then search as usual
 if(q.isbn&&!q.title){try{const d=await J(`https://openlibrary.org/search.json?isbn=${q.isbn}&fields=title,author_name&limit=1`,8000);const x=d.docs&&d.docs[0];if(x){q={...q,title:x.title,author:(x.author_name||[])[0]||''}}}catch(e){}
  if(!q.title)jobs.push(J(`https://www.googleapis.com/books/v1/volumes?q=isbn:${q.isbn}`,8000).then(g=>(g.items||[]).forEach(x=>{const v=x.volumeInfo||{},t=v.imageLinks&&(v.imageLinks.thumbnail||v.imageLinks.smallThumbnail);if(t){const u=t.replace(/^http:/,'https:').replace('&edge=curl','');add(u,[v.publisher,yr(v.publishedDate)].filter(Boolean).join(' · ')||'Edition',u,false,{lang:'en',pub:v.publisher||''})}})).catch(()=>{}))}
 if(q.title){
  const T=String(q.title).split(':')[0].trim(),Au=String(q.author||'').split(',')[0].trim();
  const olq=q.free?`q=${encodeURIComponent(q.free)}`:`title=${encodeURIComponent(T)}${Au?'&author='+encodeURIComponent(Au):''}`;
  // quick: the covers of the best-matching works straight from the search
  const quick=J(`https://openlibrary.org/search.json?${olq}&fields=key,cover_i,title,first_publish_year&limit=8`,9000).catch(()=>J(`https://openlibrary.org/search.json?q=${encodeURIComponent(T+' '+Au)}&fields=key,cover_i,title,first_publish_year&limit=8`,9000)).catch(()=>({docs:[]}));
  jobs.push(quick.then(s=>(s.docs||[]).forEach(x=>{if(x.cover_i>0)add(`https://covers.openlibrary.org/b/id/${x.cover_i}-L.jpg`,[x.title,x.first_publish_year].filter(Boolean).join(' · '),`https://covers.openlibrary.org/b/id/${x.cover_i}-M.jpg`,false,{lang:'',pub:'',et:x.title||''})})));
  // every edition of the work on Open Library, not just the first few
  jobs.push((async()=>{const s=await quick;const k=s.docs&&s.docs[0]&&s.docs[0].key;if(!k)return;
   const pages=await Promise.all([0,200].map(o=>J(`https://openlibrary.org${k}/editions.json?limit=200&offset=${o}`,12000).catch(()=>({}))));
   pages.flatMap(e=>e.entries||[]).forEach(x=>{const id=(x.covers||[]).find(c=>c>0);const ls=(x.languages||[]).map(l=>String(l.key||'').split('/').pop());const oth=ls.length&&!ls.includes('eng');if(id)add(`https://covers.openlibrary.org/b/id/${id}-L.jpg`,[oth?(LN[ls[0]]||ls[0].toUpperCase()):'',(x.publishers||[])[0],x.physical_format,yr(x.publish_date)].filter(Boolean).join(' · ')||'Edition',`https://covers.openlibrary.org/b/id/${id}-M.jpg`,oth,{lang:ls.length?(oth?'other':'en'):'',fmt:x.physical_format||'',pub:(x.publishers||[]).join(' '),et:x.title||''})})})().catch(()=>{}));
  // Google Books, English editions, plus the publisher if you typed one
  const gq=q.free||('intitle:'+T+(Au?' inauthor:'+Au:''));
  const gget=qq=>J(`https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(qq)}&maxResults=40&printType=books${((st.cf||{}).lang??'en')==='en'?'&langRestrict=en':''}`).then(g=>(g.items||[]).forEach(x=>{const v=x.volumeInfo||{},t=v.imageLinks&&(v.imageLinks.thumbnail||v.imageLinks.smallThumbnail);const oth=v.language&&v.language!=='en';if(t){const u=t.replace(/^http:/,'https:').replace('&edge=curl','').replace('zoom=1','zoom=2');add(u,[oth?String(v.language).toUpperCase():'',v.publisher,yr(v.publishedDate)].filter(Boolean).join(' · ')||'Edition',u.replace('zoom=2','zoom=1'),oth,{lang:v.language?(oth?'other':'en'):'',fmt:'',pub:v.publisher||'',et:v.title||''})}})).catch(()=>{});
  jobs.push(appleBooks(q.free||[T,Au].filter(Boolean).join(' ')).then(rs=>rs.forEach(r=>add(r.url,['Apple Books',r.year].filter(Boolean).join(' · '),r.thumb,false,{lang:'en',pub:'',et:r.title}))).catch(()=>{}));
  jobs.push(gget(gq).then(()=>{if(!cand.some(o=>/googleapis|books\.google/.test(o.url)))return gget(q.free||(T+' '+Au))}));if(pub)jobs.push(gget(gq+' inpublisher:'+pub));const fm=(st.cf||{}).fmt;if(fm)jobs.push(gget(gq+' '+fm));
 }
 await Promise.all(jobs);
 const score=o=>(o.lang==='en'?2:o.other?-6:0)+(BIGPUB.test(o.pub)?5:0)+(PODPUB.test(o.pub)?-8:0)+(o.fmt?1:0)+(o.pub?1:0);
 cand.forEach(o=>o.sc=score(o));cand.sort((a,b)=>b.sc-a.sc);
 // mix publishers so the first screen shows variety, best ones first
 const mixed=[];[...new Set(cand.map(o=>o.sc))].forEach(t=>{const grp=new Map();cand.filter(o=>o.sc===t).forEach(o=>{const k=String(o.pub||'?').toLowerCase().split(/[,;]/)[0].replace(/\b(ltd|inc|books|press|publishing|classics)\b/g,'').trim();if(!grp.has(k))grp.set(k,[]);grp.get(k).push(o)});const gs=[...grp.values()],n=gs.reduce((a,g)=>a+g.length,0),start=mixed.length;for(let i=0;mixed.length-start<n;i++)gs.forEach(g=>{if(g[i])mixed.push(g[i])})});
 mixed.forEach((o,i)=>o.ord=i);
 return[...mine,...mixed]}
let coverCb=null;
async function pickCover(q,cb){
 coverCb=cb;st.cfAll=false;st.cfN=48;const d=$('#cdlg');
 d.innerHTML=`<div class="dh"><h2 style="font-size:24px">${q.chg?'Change cover':'Pick a cover'}</h2><button type="button" data-act="coverskip">${q.chg?'Cancel':'Skip'}</button></div><div class="db"><div class="ctop"><form id="cagain" class="crow"><label class="sr" for="cq">Search covers</label><input id="cq" placeholder="Search by title, author or ISBN" value="${esc([q.title,q.author].filter(Boolean).join(' '))}"><button>Search</button></form><div class="cfil" id="cfil">${coverFilters()}</div><label class="btn sun" style="justify-self:start">Take or choose a photo<input type="file" id="coverFile" accept="image/*" class="sr"></label></div>${q.isbn?`<p class="hint" style="margin:0">ISBN ${esc(q.isbn)}</p>`:''}<p class="hint" id="cmsg" style="margin:0">Finding covers from online editions…</p><div class="cgrid" id="cgrid"></div><div class="cfoot"><h3 class="mono">Other ways</h3>
 <form id="clink" class="crow"><label class="sr" for="cl">Image link</label><input id="cl" inputmode="url" placeholder="Paste an image link from a bookshop site"><button>Use</button></form>
 <button type="button" class="plain" data-act="coverplain" style="justify-self:start;padding:0">${W.coverPlain}</button></div></div>`;
 d.dataset.q=JSON.stringify(q);
 if(!d.open)d.showModal();
 const opts=await coverOptions(q).catch(()=>[]);
 if(!d.open||coverCb!==cb)return;
 showCovers(opts,q);}
let lastOpts=[],coverQ={},cvTok=0;
async function recover(){const tk=++cvTok;$('#cmsg').textContent='Searching…';const o=await coverOptions(coverQ).catch(()=>[]);if(tk!==cvTok||!$('#cdlg').open)return;showCovers(o)}
const FMT={paperback:/paper|soft|trade|pbk|pb\b/i,hardcover:/hard|cloth|hbk|hb\b|bound|library binding/i,'mass market':/mass/i};
function coverFilters(){const f=st.cf||(st.cf={lang:'en',fmt:'',pub:''});const ch=(k,v,l)=>`<button type="button" class="chip" data-cf="${k}|${v}" aria-pressed="${f[k]===v}">${l}</button>`;
 return`<div class="chips">${ch('lang','en','English')}${ch('lang','','Any language')}<span class="csep"></span>${ch('fmt','','Any format')}${ch('fmt','paperback','Paperback')}${ch('fmt','hardcover','Hardcover')}${ch('fmt','mass market','Mass market')}</div><label class="sr" for="cpub">Publisher</label><input id="cpub" placeholder="Publisher, if you know it (Penguin, NYRB…)" value="${esc(f.pub)}">`}
function showCovers(opts,q){if(opts)lastOpts=opts;if(q)coverQ=q;opts=lastOpts;const f=st.cf||(st.cf={lang:'en',fmt:'',pub:''});
 const nw=x=>String(x||'').toLowerCase().replace(/[^a-z0-9 ]/g,' ').split(/\s+/).filter(w=>w.length>2&&!['the','and','books','press','publishing','publishers','ltd','inc','house','group'].includes(w));
 const tw=nw(coverQ.title);
 const judge=o=>{let miss=0,unk=0;
  if(f.lang==='en'){if(o.other||(!o.lang&&PODPUB.test(o.pub||'')&&/editorial|ediciones|editora|edizioni|verlag|éditions/i.test(o.pub)))miss++;else if(!o.lang){const ew=nw(o.et);if(ew.length&&tw.length&&!tw.every(w=>ew.includes(w)))miss++;else unk++}}
  if(f.fmt){if(o.fmt){if(!FMT[f.fmt].test(o.fmt))miss++}else unk++}
  if(f.pub.trim()){const pw=nw(f.pub);if(o.pub){if(!pw.some(w=>nw(o.pub).some(x=>x.startsWith(w)||w.startsWith(x))))miss++}else unk++}
  return{miss,unk}};
 const sc=opts.map(o=>({o,...judge(o)})),shown=sc.filter(x=>!x.miss||st.cfAll).sort((p,q)=>p.miss-q.miss||p.unk-q.unk||(p.o.ord??0)-(q.o.ord??0)),hid=sc.length-sc.filter(x=>!x.miss).length;
 const cell=({o,miss})=>`<button class="cpick${miss?' miss':''}" data-cover="${esc(o.url)}"><img src="${esc(o.thumb)}" alt="" loading="lazy"><span>${esc(o.label)}</span></button>`;
 $('#cmsg').innerHTML=shown.length?`Pick the one that matches your copy.${hid&&!st.cfAll?` <button type="button" class="plain" data-act="cfall">Show ${hid} more</button>`:''}`:opts.length?`${W.noMatchTitle} those filters. <button type="button" class="plain" data-act="cfall">Show all ${opts.length}</button>`:'No covers found online. Try a different search, or a photo.';
 const N=st.cfN||48,page=shown.slice(0,N),left=shown.length-page.length;
 $('#cgrid').innerHTML=page.map(cell).join('')+(left?`<button type="button" class="cmore" data-act="cfmore">More covers (${left} left)</button>`:'');
 if(left&&'IntersectionObserver' in window){const io=new IntersectionObserver(es=>{if(es.some(x=>x.isIntersecting)){io.disconnect();st.cfN=(st.cfN||48)+48;showCovers()}},{root:$('#cdlg'),rootMargin:'400px'});io.observe($('#cgrid .cmore'))}
 const tidy=()=>{const g=$('#cgrid');if(!g)return;const o=g.querySelector('details.cother');if(o&&!o.querySelector('.cpick'))o.remove();if(!g.querySelector('.cpick'))$('#cmsg').textContent='No covers found online. Try the options below.'};
 $('#cgrid').querySelectorAll('img').forEach(i=>{const rm=()=>{i.closest('button').remove();tidy()};i.onerror=rm;i.onload=()=>{if(i.naturalWidth<20)rm()}});
}
async function keepCover(url){try{const r=await fetch(url,{mode:'cors'});if(!r.ok)throw 0;return await toCover(await r.blob())}catch(e){return url}}
async function handleIsbn(n,dupOk){
 const have=!dupOk&&[...books.values()].find(b=>onShelf(b)&&isbnNorm(b.isbn)===n);
 if(have){const d=$('#sdlg');d.innerHTML=`<div class="dh" style="background:var(--peach)"><h2 style="font-size:24px">${W.dupe}</h2><button type="button" data-act="scanclose" aria-label="Close">✕</button></div><div class="db"><div style="display:flex;gap:14px;align-items:center">${mini(have)}<span><b>${esc(have.title)}</b>${have.author?', '+esc(have.author):''}<br><span class="hint">${esc([have.binding,have.grade,have.loan?'with '+have.loan.to:''].filter(Boolean).join(' · '))}</span></span></div><div class="btns"><button class="pri" data-act="ownedopen" data-id="${esc(have.id)}">Open it</button><button data-act="owneddup" data-id="${esc(have.id)}">Add another copy</button><button data-act="scanclose">Never mind</button></div></div>`;if(!d.open)d.showModal();return}
 toast('Looking it up…');
 const info=await lookup(n);
 if(!info.title)toast('Couldn\'t find details online. Fill in what you know.');
 let more={subjects:[],places:[]};if(info.title&&!(info.subjects||[]).length)more=await fetchSubjects(info);const au=autoTags([...(info.subjects||[]),...more.subjects]);delete info.subjects;info.tags={...au};info._auto=au;
 pickCover(info,u=>{$('#cdlg').open&&$('#cdlg').close();openBook(null,{...info,pend:u})});
}
$('#q').addEventListener('input',e=>{st.q=e.target.value;if(location.hash&&location.hash!=='#shelf'){location.hash='shelf';return}render()});
$('#add').onclick=()=>openBook(null);
document.querySelectorAll('[data-act=scan]').forEach(b=>b.onclick=e=>{e.preventDefault();startScan()});
addEventListener('hashchange',()=>{st.open=null;render();scrollTo(0,0)});
document.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.matches&&e.target.matches('[data-tnew]')){e.preventDefault();tagAddTyped(e.target.dataset.tnew,false);return}if(e.key==='/'&&!/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)&&!$('#dlg').open){e.preventDefault();$('#q').focus()}});
let rzT;addEventListener('resize',()=>{clearTimeout(rzT);rzT=setTimeout(()=>{if((innerWidth<=820)!==(document.querySelector('.cols')===null))render()},200)});
document.addEventListener('toggle',e=>{if(e.target.matches&&e.target.matches('details.filters'))st.fOpen=e.target.open},true);
document.addEventListener('change',async e=>{const t=e.target;
 if(t.id==='impFile'){const f=t.files[0];if(f)restore(await f.text());return}
 if(t.id==='scanFile'){const f=t.files[0];t.value='';if(!f)return;$('#scanMsg').textContent='Reading the photo…';const c=await decodePhoto(f);if(c){$('#scanMsg').textContent=W.scanAim;scanOne(isbnNorm(c))}else $('#scanMsg').textContent='Couldn\'t find a barcode in that photo. Try closer and sharper, or type the ISBN.';return}
 if(t.id==='coverFile'){const f=t.files[0];if(!f)return;try{const u=await toCover(f);$('#cdlg').close();coverCb&&coverCb(u)}catch(x){toast('Couldn\'t open that picture')}return}
 if(t.closest&&t.closest('#bf')&&t.name==='status'){const r=$('#bf .finrow');if(r)r.hidden=t.value!=='read'}
 if(t.closest&&t.closest('#bf')&&t.name==='cover'){const b=Object.assign({},books.get(editing)||{},{cover:+t.value});if(!pend&&!(pend!==null&&img(b)))$('#cvPrev').innerHTML=coverPrev(b)}
 if(t.dataset&&t.dataset.phsel!==undefined){const f=t.files[0];t.value='';if(!f||!st.sel||!st.sel.size)return;let P;try{P=await toPhoto(f)}catch(x){toast(W.phFail);return}const u=P.u;const g=mkid('p'),at=ymd(new Date(f.lastModified||Date.now()));let n=0;st.sel.forEach(id=>{const b=books.get(id);if(!b)return;const c=clone(b);c.photos=[...(c.photos||[]),{u,at,g,w:P.w,h:P.h}];putBook(c);n++});toast(W.phStack.replace('{n}',n));render();return}
 if(t.dataset&&t.dataset.phfile){const fs=[...t.files];t.value='';const b=books.get(t.dataset.phfile);if(!b||!fs.length)return;toast(W.phAdding);const add=[];for(const f of fs){try{add.push({...await toPhoto(f),at:ymd(new Date(f.lastModified||Date.now()))})}catch(x){}}if(!add.length){toast(W.phFail);return}const n=books.get(b.id);n.photos=[...(n.photos||[]),...add];putBook(n);viewBook(n.id);toast(add.length===1?W.phAdded1:W.phAddedN.replace('{n}',add.length));setTimeout(()=>{const q=$('#photos');q&&q.scrollIntoView({block:'start'})},30);return}
 if(t.id==='cvFile'){const f=t.files[0];if(!f)return;try{pend=await toCover(f);$('#cvPrev').innerHTML=coverPrev({});const r=$('[data-act=noimg]');if(r)r.hidden=false}catch(x){toast('Couldn\'t open that picture')}return}
 if(t.dataset&&t.dataset.scaniss){const b=books.get(t.dataset.scaniss);if(b){b.issue=t.value.trim();putBook(b);render()}return}
 if(t.id==='scanAs'){st.scanAs=t.value;prefs();return}
 if(t.id==='sort'){st.sort=t.value;prefs();render()}
 if((t.id==='schStart'||t.id==='schPace')&&st.open){const l=clone(lists.get(st.open));l.sched={...(l.sched||{}),[t.id==='schStart'?'start':'pace']:t.id==='schPace'?+t.value:t.value};if(l.sched.start){putList(l);render()}return}
 if((t.id==='lname'||t.id==='lnote')&&st.open){const l=clone(lists.get(st.open));if(t.id==='lname')l.name=t.value.trim()||l.name;else l.note=t.value.trim();putList(l);toast(W.saved)}});
document.addEventListener('input',e=>{if(e.target.id==='cpub'){st.cf.pub=e.target.value;st.cfAll=false;clearTimeout(window._cpT);window._cpT=setTimeout(()=>{showCovers();recover()},700);return}if(e.target.id==='lq'){st.lq=e.target.value;const p=e.target.selectionStart;render();const i=$('#lq');i.focus();i.setSelectionRange(p,p)}});
document.addEventListener('submit',async e=>{e.preventDefault();if(e.target.id==='wishForm'){const f=e.target,ti=f.wt.value.trim();if(!ti){f.wt.focus();return}if([...books.values()].some(x=>!x.gone&&x.title.toLowerCase()===ti.toLowerCase()&&x.status!=='want')){toast(W.wishHave);return}putBook({id:mkid('b'),added:Date.now(),title:ti,author:f.wa.value.trim(),wnote:f.wn.value.trim(),status:'want',tags:{},flaws:[],history:[]});render();setTimeout(()=>{const n=$('#wishForm [name=wt]');n&&n.focus()},30);return}if(e.target.id==='bf')saveForm();
 if(e.target.id==='cagain'){const v=$('#cq').value.trim();if(!v)return;const n=v.replace(/[^0-9Xx]/g,'');const q=/^[0-9Xx\s-]+$/.test(v)&&(n.length===10||n.length===13)?{isbn:n}:{title:v,free:v};coverQ=q;$('#cgrid').innerHTML='';recover();return}
 if(e.target.id==='clink'){const v=$('#cl').value.trim();if(!/^https:\/\/\S+$/.test(v)){toast('That needs to be a link starting with https://');return}$('#cdlg').close();toast('Saving cover…');const u=await keepCover(v);coverCb&&coverCb(u);return}
 if(e.target.id==='tf'){const v=new FormData(e.target),m=+e.target.dataset.m;const nm=String(v.get('name')||'').trim();if(!nm){delete st.themes[m];prefs();$('#dlg').close();render();return}st.themes={...st.themes,[m]:{name:nm,blurb:String(v.get('blurb')||'').trim(),tags:tagsOf(v.get('tags'))}};prefs();$('#dlg').close();render();toast(W.saved)}
 if(e.target.id==='shf'){const v=new FormData(e.target);$('#dlg').close();makeShare({title:String(v.get('title')||'').trim(),lendable:!!v.get('lendable'),journals:!!v.get('journals')});return}
 if(e.target.id==='gf'){const n=parseInt(new FormData(e.target).get('goal'),10);st.goal=n>0?n:0;prefs();$('#dlg').close();render()}
 if(e.target.id==='finForm'){const b=clone(books.get(e.target.dataset.id));const v=ldV(e.target,'pfin');if(v)b.finished=v;else delete b.finished;putBook(b);render();viewBook(b.id);return}
 if(e.target.id==='newList'){const n=new FormData(e.target).get('name').trim();if(!n)return;const l={id:mkid('l'),name:n,note:'',books:[],added:Date.now()};putList(l);st.open=l.id;st.lq='';render()}});
// one tap on a book opens its short menu (Open, Edit, heart, status, Remove)
// one tap on a book opens its page

document.addEventListener('selectstart',e=>{if(e.target.closest&&e.target.closest('#main [data-open]'))e.preventDefault()});
document.addEventListener('click',async e=>{const t=e.target.closest('button');if(!t)return;const d=t.dataset;
 if(d.cover!==undefined&&t.closest('#cdlg')){const u=d.cover;$('#cdlg').close();toast('Saving cover…');const v=await keepCover(u);coverCb&&coverCb(v);return}
 if(d.open){if(st.sel&&t.closest('#main')){st.sel.has(d.open)?st.sel.delete(d.open):st.sel.add(d.open);render();return}viewBook(d.open);return}
 if(d.cf){const[k,v]=d.cf.split('|');st.cf[k]=v;st.cfAll=false;st.cfN=48;$('#cfil').innerHTML=coverFilters();showCovers();recover();return}
 if(d.rkpick){rankPick(d.rkpick);return}
 if(d.sugok||d.sugno){const[id,f,...rest]=(d.sugok||d.sugno).split('|'),v=rest.join('|'),c=books.get(id);if(!c)return;if(d.sugok)sugApply(c,f,v);else c.sugNo=[...(c.sugNo||[]),f+'='+v];putBook(c);if(d.sugok){toast(W.sugDone);render();viewBook(id)}else webSugShow(c);return}
 if(d.sugall){const c=books.get(d.sugall);if(!c||!c.webSug)return;const no=new Set(c.sugNo||[]);c.webSug.list.filter(o=>SUGF.includes(o.f)&&sugEmpty(c,o.f)&&!no.has(o.f+'='+o.v)).forEach(o=>sugApply(c,o.f,o.v));putBook(c);toast(W.sugDone);render();viewBook(c.id);return}
 if(d.morere){const c=books.get(d.morere);if(c){delete c.moreHtml;moreAbout(c,true)}return}
 if(d.relook){const id=d.relook,c=books.get(id);if(!c||!c.isbn)return;document.querySelectorAll('[data-relook]').forEach(x=>{x.disabled=true;x.textContent=W.scanLooking});
  const o=await lookup(isbnNorm(c.isbn)),n=clone(books.get(id)||c);let got=0;
  if(o.title&&(n.need||!n.title)){n.title=o.title;delete n.need;got++}
  ['author','year','publisher','eyear','pages','ddc','lcc','sec'].forEach(k=>{if(o[k]&&!n[k]){n[k]=o[k];got++}});
  if(!img(n)){const u=await scanCover(isbnNorm(n.isbn),o);if(u){n.coverUrl=u;got++}}
  if(got){putBook(n);render();viewBook(id);toast(W.relookFound)}else{document.querySelectorAll('[data-relook]').forEach(x=>{x.disabled=false;x.textContent=W.relook});toast(W.relookNone)}return}
 if(d.tradd){const i=d.tradd.indexOf('|'),g=d.tradd.slice(0,i),tg=d.tradd.slice(i+1),c=tagGet(g),on=c.includes(tg);tagSet(g,on?c.filter(x=>x!==tg):[...c,tg]);tagRedraw(g);t.classList.toggle('on',!on);t.firstChild&&(t.firstChild.textContent=(on?'+ ':'✓ ')+tg);return}
 if(d.scanj){const row=t.closest('.scrow');row.innerHTML=`<span class="mini sload"></span><span class="st"><b>${W.scanLooking}</b></span><span></span>`;scanJournal(d.scanj,row);return}
 if(d.scandup){t.closest('.scrow').remove();scanOne(d.scandup,true);return}
 if(d.scanedit){stopScan();$('#sdlg').close();openBook(d.scanedit);return}
 if(d.scanundo){const id=d.scanundo;drop(id);t.closest('.scrow').remove();scanN=Math.max(0,scanN-1);scanCountShow();render();return}
 if(d.rerank){const b=books.get(d.rerank);if(!b)return;const was=rankNo(b)-1,old=b.rk;delete b.rk;putBook(b);const list=ranked().filter(x=>x.id!==b.id);if(!list.length){b.rk=old;putBook(b);return}tickOn();rk={id:b.id,lo:0,hi:list.length,list,queue:[],undo:old};rankScroll(was);return}
 if(d.ldtoday){const f=t.form,n=d.ldtoday,x=new Date();f[n+'_d'].value=x.getDate();f[n+'_m'].value=x.getMonth()+1;f[n+'_y'].value=x.getFullYear();return}
 if(d.qsave){const b=books.get(d.qsave),t=$('#qText').value.trim();if(!b||!t)return;b.quotes=[...(b.quotes||[]),{t,p:$('#qPage').value.trim(),at:today()}];putBook(b);viewBook(b.id);setTimeout(()=>{const q=$('#quotes');q&&q.scrollIntoView({block:'start'})},30);return}
 if(d.phgo){$('#pdlg').close();viewBook(d.phgo);return}
 if(d.phattach){const[id,i]=d.phattach.split('|');phAttach(id,+i);return}
 if(d.phattsave){const[id,i]=d.phattsave.split('|'),b=clone(books.get(id)),x=b.photos[+i];if(!x.g){x.g=mkid('p');putBook(b)}const ids=[...$('#pdlg').querySelectorAll('.phrow input:checked:not(:disabled)')].map(e=>e.value);ids.forEach(k=>{const c=clone(books.get(k));c.photos=[...(c.photos||[]),{u:x.u,at:x.at,g:x.g,w:x.w,h:x.h}];putBook(c)});if(ids.length)toast(W.phStack.replace('{n}',ids.length));phShow(id,+i);return}
 if(d.wishgot){const b=books.get(d.wishgot);if(!b)return;const old=clone(b);b.status='tbr';if(!b.bought)b.bought=today();putBook(b);render();toastUndo(W.wishMoved,()=>{books.set(old.id,old);store(old,'book');render()});return}
 if(d.wishrm){const b=books.get(d.wishrm);if(!b)return;const old=clone(b);drop(b.id);render();toastUndo(W.wishGone,()=>{books.set(old.id,old);store(old,'book');render()});return}
 if(d.alb!==undefined){albShow(+d.alb);return}
 if(d.ph){const[id,i]=d.ph.split('|');phShow(id,+i);return}
 if(t.closest&&t.closest('[data-phclose]')){$('#pdlg').close();return}
 if(d.phdel){const[id,i]=d.phdel.split('|'),b=books.get(id);if(!b)return;const old=clone(b);b.photos=(b.photos||[]).filter((_,j)=>j!==+i);putBook(b);$('#pdlg').close();viewBook(id);toastUndo(W.phGone,()=>{books.set(old.id,old);store(old,'book');viewBook(old.id)});return}
 if(d.qdel){const[id,i]=d.qdel.split('|'),b=books.get(id);if(!b)return;const old=clone(b);b.quotes=(b.quotes||[]).filter((_,j)=>j!==+i);putBook(b);viewBook(id);toastUndo(W.quoteGone,()=>{books.set(old.id,old);store(old,'book');viewBook(old.id)});return}
 if(d.tm){const[g,...r]=d.tm.split('|');tagSheet(g,r.join('|'));return}
 if(d.tmmerge){const[g,a,b]=d.tmmerge.split('|');tagChange(g,a,b);return}
 if(d.tmren){const[g,...r]=d.tmren.split('|'),from=r.join('|'),to=foldTag(g,$('#tmName').value)||'';if(!to||to===from){tagManager();return}tagChange(g,from,to);return}
 if(d.tmdel){const[g,...r]=d.tmdel.split('|');tagChange(g,r.join('|'),'');return}
 if(d.tmadd){const i=$(`[data-tmnew="${d.tmadd}"]`),g=d.tmadd,f=foldTag(g,i.value);if(f){st.vocab[g]=[...new Set([...(st.vocab[g]||[]),f])];st.vhide[g]=(st.vhide[g]||[]).filter(x=>x!==f);prefs();tagManager();const det=[...document.querySelectorAll('.tmg')];det.forEach(x=>x.open=!!x.querySelector(`[data-tmnew="${g}"]`))}return}
 if(d.tpick){const g=d.tpick,c=tagGet(g),v=d.v;tagSet(g,c.includes(v)?c.filter(x=>x!==v):[...c,v]);t.classList.toggle('on');t.classList.remove('auto');t.setAttribute('aria-pressed',t.classList.contains('on'));return}
 if(d.tnewshow){const box=t.closest('.tg'),n=box.querySelector('.tnew');n.hidden=false;t.hidden=true;n.querySelector('input').focus();return}
 if(d.tshow){const box=t.closest('.tg');box.querySelector('.tmore').hidden=false;t.remove();return}
 if(d.tadd){tagAddTyped(d.tadd,false);return}
 if(d.tconfirm){tagAddTyped(d.tconfirm,true);return}
 if(d.tuse){const g=d.tuse,c=tagGet(g);if(!c.includes(d.v))tagSet(g,[...c,d.v]);const i=$(`#bf [data-tnew="${g}"]`);if(i)i.value='';tagRedraw(g);return}
 if(d.tplace){const g='setting',c=tagGet(g),f=foldTag(g,d.tplace);st.vocab[g]=[...new Set([...(st.vocab[g]||[]),f])];prefs();if(!c.includes(f))tagSet(g,[...c,f]);t.remove();tagRedraw(g);return}
 if(d.person){personSheet(d.person);return}
 if(d.qstk){stkSheet(d.qstk);return}
 if(d.stktog){const[id,k]=d.stktog.split('|');const b=books.get(id);if(!b)return;const on=(b.stickers||[]).includes(k);b.stickers=on?b.stickers.filter(x=>x!==k):[...(b.stickers||[]),k];putBook(b);render();stkSheet(id);return}
 if(d.heart){const b=books.get(d.heart);if(!b)return;const on=(b.stickers||[]).includes('♥');b.stickers=on?(b.stickers||[]).filter(x=>x!=='♥'):[...(b.stickers||[]),'♥'];putBook(b);render();if($('#dlg').open&&$('#dlg [data-edit]'))viewBook(b.id);else{$('#dlg').close()}if(!on)sticker('♥');return}
 if(d.mood){moodSheet(d.mood);return}
 if(d.rankme){rankStart(d.rankme);return}
 if(d.chcover){const id=d.chcover,b=books.get(id);if(!b)return;if(t.closest('.qsheet'))$('#dlg').close();pickCover({title:b.title,author:b.author,isbn:b.isbn,chg:true},u=>{const x=books.get(id);if(u===undefined||!x)return;if(u===null){delete x.img;delete x.coverUrl}else if(u.startsWith('data:')){x.img=u;delete x.coverUrl}else{x.coverUrl=u;delete x.img}putBook(x);render();if($('#dlg').open)viewBook(id);toast('Cover updated')});return}
 if(d.qopen){$('#dlg').close();viewBook(d.qopen);return}
 if(d.qedit){$('#dlg').close();openBook(d.qedit);return}
 if(d.qset){const[id,k]=d.qset.split('|'),b=books.get(id);b.status=k;putBook(b);$('#dlg').close();render();toast(W.saved);if(k==='read')rankSoon(b);return}
 if(d.qsel){$('#dlg').close();st.sel=new Set([d.qsel]);if(location.hash&&location.hash!=='#shelf')location.hash='shelf';render();return}
 if(d.qrm){leaveSheet([d.qrm]);return}
 if(d.leave){const ids=($('#dlg').dataset.leave||'').split(',').filter(Boolean),note=($('#leaveNote')||{}).value||'';$('#dlg').close();markGone(ids,d.leave,note.trim());return}
 if(d.ungone){const b=books.get(d.ungone);if(!b)return;delete b.gone;putBook(b);render();viewBook(b.id);toast('Back on your shelf');return}
 if(d.edit){openBook(d.edit);return}
 if(d.fintoday){const b=clone(books.get(d.fintoday));b.finished=today();putBook(b);render();viewBook(b.id);return}
 if(d.finpick){const b=books.get(d.finpick),el=$('#finln');if(!b||!el)return;el.innerHTML=`<form id="finForm" data-id="${esc(b.id)}" class="finform">${ldF('pfin',W.finLabel,b.finished)}<div class="btns"><button class="pri">${W.finSave}</button>${b.finished?`<button type="button" class="plain" data-finclear="${esc(b.id)}">${W.finClear}</button>`:''}<button type="button" class="plain" data-finx="${esc(b.id)}">${W.finCancel}</button></div></form>`;return}
 if(d.finclear){const b=clone(books.get(d.finclear));delete b.finished;putBook(b);render();viewBook(b.id);return}
 if(d.finx){viewBook(d.finx);return}
 if(d.qst){const b=clone(books.get(d.id));const was=b.status;if(was===d.qst)return;b.status=d.qst;putBook(b);render();viewBook(b.id);if(d.qst==='read'&&was!=='read')rankSoon(b);return}
 if(d.tagjump){$('#dlg').close();st.f.clear();st.f.add(d.tagjump);location.hash='shelf';render();return}
 if(d.f){st.f.has(d.f)?st.f.delete(d.f):st.f.add(d.f);render();return}
 if(d.st){st.status=st.status===d.st?'':d.st;render();return}
 if(d.look){st.look=d.look;prefs();render();return}
 if(d.kind){st.kind=d.kind;render();return}
 if(d.go){location.hash=d.go;return}
 if(d.want){const[ti,au]=d.want.split('|');if([...books.values()].some(x=>x.title.toLowerCase()===ti.toLowerCase())){toast('Already on your shelf');return}putBook({id:mkid('b'),added:Date.now(),title:ti,author:au,status:'want',tags:{},flaws:[],history:[]});render();t.textContent='Added';t.disabled=true;toast(W.wishAdded);return}
 if(d.calm){st.calM=+d.calm;render();return}
 if(d.theme){themeSheet(d.theme);return}
 if(d.mklist){const t=LIBM[d.mklist];if(!t)return;const unread=shelfFits(t,1),rest=shelfFits(t).filter(b=>!unread.includes(b)&&b.status!=='read');const ids=[...unread,...rest].slice(0,12).map(b=>b.id);const l={id:mkid('l'),name:t.name,note:t.blurb||'',books:ids,added:Date.now()};putList(l);$('#dlg').open&&$('#dlg').close();st.open=l.id;st.lq='';st.del=null;location.hash='playlists';render();scrollTo(0,0);toast(ids.length?W.mkListDone.replace('{n}',ids.length):W.mkListEmpty);return}
 if(d.usetheme){const t=LIBM[d.usetheme];if(!t)return;const m=st.calM??new Date().getMonth();st.themes={...st.themes,[m]:{name:t.name,blurb:t.blurb||'',tags:t.tags||[]}};prefs();$('#dlg').close();location.hash='calendar';render();return}
 if(d.thwave){const[id,bid]=d.thwave.split('|'),k=new Date().getFullYear()+'-'+id;st.waved={...st.waved,[k]:[...((st.waved||{})[k]||[]),bid]};prefs();themeSheet(id);return}
 if(d.usetheme){const[id,mm]=d.usetheme.split('|'),t=LIBM[id];st.themes={...st.themes,[+mm]:{name:t.name,blurb:t.blurb,tags:t.tags||[],stickers:t.stickers||[],minPages:t.minPages||0,status:t.status||[],event:!!t.event}};prefs();$('#dlg').close();st.calM=+mm;if(location.hash!=='#calendar')location.hash='calendar';else render();toast(W.saved);return}
 if(d.wave){const k=new Date().getFullYear()+'-'+(st.calM??new Date().getMonth());st.waved={[k]:[...((st.waved||{})[k]||[]),d.wave]};prefs();render();return}
 if(d.edittheme!==undefined){themeEditor(+d.edittheme);return}
 if(d.resettheme!==undefined){delete st.themes[+d.resettheme];prefs();$('#dlg').close();render();return}
 if(d.revy){st.revY=+d.revy;render();return}
 if(d.addissue){const[t,n]=d.addissue.split('|');openBook(null,{type:'journal',title:t,issue:n,status:'tbr'});return}
 if(d.ret){returnBook(d.ret);return}
 if(d.listGo){st.open=d.listGo;st.lq='';location.hash='playlists';render();return}
 if(d.list){st.open=d.list;st.lq='';st.del=null;render();scrollTo(0,0);return}
 if(d.sug){const i=$(`[name=t_${d.sug}]`),cur=tagsOf(i.value);if(!cur.includes(d.v))i.value=[...cur,d.v].join(', ');return}
 const L=st.open&&lists.get(st.open);
 if(d.mv&&L){const[i,s]=d.mv.split(',').map(Number),l=clone(L),bs=l.books.filter(id=>books.has(id)),j=i+s;[bs[i],bs[j]]=[bs[j],bs[i]];l.books=bs;putList(l);render();return}
 if(d.rm&&L){const l=clone(L);l.books=l.books.filter(id=>books.has(id));l.books.splice(+d.rm,1);putList(l);render();return}
 if(d.addto&&L){const l=clone(L);l.books=[...(l.books||[]),d.addto];putList(l);render();const i=$('#lq');if(i)i.focus();return}
 switch(d.act){
 case'add':openBook(null);break;
 case'toalbum':$('#dlg').close();location.hash='album';break;
 case'cvcolor':{const w=$('#bf .fcsw');w.hidden=!w.hidden;break}
 case'noimg':pend=null;$('#cvPrev').innerHTML=coverPrev(books.get(editing)||{});t.hidden=true;break;
 case'close':closeDlg();break;
  case'keepediting':{const b=$('#discardBar');b&&b.remove();break}
  case'discard':draftClear();$('#dlg').close();break;
 case'goal':goalEditor();break;
 case'share':shareDialog();break;
 case'yearcard':yearCard(+t.dataset.y);break;
 case'samples':samples();break;
  case'allthemes':$('#dlg').innerHTML=`<div class="dh"><h2 style="font-size:24px">All themes</h2><button type="button" data-act="close" aria-label="Close">✕</button></div><div class="db"><p class="hint" style="margin:0 0 6px">${W.allThemesHint}</p>${allThemes()}</div>`;if(!$('#dlg').open)$('#dlg').showModal();break;
  case'undo':{const f=undoFn;undoFn=null;$('#toast').hidden=true;$('#toast').classList.remove('undo');f&&f();break}
  case'select':st.sel=st.sel?null:new Set();render();break;
  case'selall':$('#main').querySelectorAll('section[aria-label=Books] [data-open]').forEach(el=>st.sel.add(el.dataset.open));render();break;
  case'selrm':{const ids=[...st.sel];st.sel=null;render();leaveSheet(ids);break}
  case'delforever1':$('#dlg').close();removeBooks([t.dataset.id]);break;
  case'delforever':{const ids=($('#dlg').dataset.leave||'').split(',').filter(Boolean);$('#dlg').close();removeBooks(ids);break}
  case'rmsamples':{const ids=[...books.values()].filter(b=>b.sample).map(b=>b.id);removeBooks(ids);break}
 case'backup':backup();break;
 case'clear':st.f.clear();st.status='';st.lent=false;st.goneF=false;st.q='';$('#q').value='';render();break;
 case'lentf':st.lent=!st.lent;render();break;
  case'gonef':st.goneF=!st.goneF;render();break;
 case'pick':{const r=[...books.values()].filter(onShelf).filter(matches),u=r.filter(b=>b.status==='tbr'||b.status==='want'),p=u.length?u:r;if(p.length)viewBook(p[Math.floor(Math.random()*p.length)].id);break}
 case'lend':saveForm('lend');break;
 case'return':saveForm('return');break;
 case'delbook':if(t.dataset.sure){const id=editing;drop(id);lists.forEach(l=>{if((l.books||[]).includes(id)){const n=clone(l);n.books=n.books.filter(x=>x!==id);putList(n)}});$('#dlg').close();render();toast('Deleted')}else{t.dataset.sure=1;t.textContent='Tap again to delete'}break;
 case'back':st.open=null;render();break;
 case'schon':{const l=clone(lists.get(st.open));l.sched={start:today(),pace:14};putList(l);render();break}
 case'schoff':{const l=clone(lists.get(st.open));delete l.sched;putList(l);render();break}
 case'dellist':if(st.del===st.open){drop(st.open);st.open=null;st.del=null}else st.del=st.open;render();break;
 case'copylist':{const l=lists.get(st.open);const txt=l.name+(l.note?'\n'+l.note:'')+'\n\n'+(l.books||[]).map(id=>books.get(id)).filter(Boolean).map((b,i)=>`${i+1}. ${b.title}${b.author?' by '+b.author:''}`).join('\n');try{await navigator.clipboard.writeText(txt);toast('Copied')}catch(x){toast('Copy didn\'t work here')}break}
 case'copyb':try{await navigator.clipboard.writeText(dump());marked();toast('Backup copied')}catch(x){toast('Copy didn\'t work here. Try Save backup file.')}break;
 case'savefile':{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([dump()],{type:'application/json'}));a.download='book-section-backup-'+today()+'.json';document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},1000);marked();toast('Backup saved');break}
 case'findcover':{const f=$('#bf'),q={isbn:isbnNorm(f.isbn.value),title:f.title.value.trim(),author:f.author.value.trim()};if(!q.title&&!q.isbn){toast('Add a title first');break}pickCover(q,u=>{if(u===undefined)return;pend=u;$('#cvPrev').innerHTML=coverPrev({});const r=$('[data-act=noimg]');if(r)r.hidden=false});break}
 case'scanclose':stopScan();$('#sdlg').close();break;
 case'fillneed':{const b=[...books.values()].find(x=>x.need&&!x.gone);if(b)openBook(b.id);break}
 case'isbngo':{const v=isbnNorm($('#isbnIn').value);if(v.length<10){toast('That ISBN looks too short');break}$('#isbnIn').value='';scanOne(v);break}
 case'rkskip':{if(rk&&rk.undo!=null){const b=books.get(rk.id);if(b){b.rk=rk.undo;putBook(b)}}rk=null;$('#rdlg').close();render();break}
  case'rsgo':{tickOn();st.rkmode='scroll';prefs();rankScroll(rk&&rk.mid);break}
  case'rsask':{if(!rk)break;st.rkmode='';prefs();rk.lo=0;rk.hi=rk.list.length;rankAsk();break}
  case'rsput':{if(!rk||rk.at==null)break;rk.lo=rk.at;rankPlace();break}
  case'rsquiet':{st.quiet=!st.quiet;prefs();if(!st.quiet)tickOn();t.textContent=st.quiet?'Clicks: off':'Clicks: on';break}
  case'moodsave':case'moodclear':{const k=$('#dlg').dataset.mood,v=d.act==='moodclear'?'':$('#moodIn').value.trim();if(v)st.moods[k]=v;else delete st.moods[k];prefs();$('#dlg').close();render();break}
  case'tagmgr':tagManager();break;
  case'tagsuggest':suggestTags();break;
  case'tagresearch':tagResearch();break;
  case'trclose':$('#tdlg').close();break;
  case'rankrest':{const q=[...books.values()].filter(b=>b.status==='read'&&b.rk==null&&b.type!=='journal').map(b=>b.id);if(q.length)rankStart(q.shift(),q);break}
  case'yirgo':st.yirSeen=new Date().getFullYear()-1;st.revY=st.yirSeen;prefs();$('#dlg').open&&$('#dlg').close();location.hash='review';break;
  case'yirlater':st.yirSeen=new Date().getFullYear()-1;prefs();$('#dlg').close();break;
  case'cfall':st.cfAll=true;showCovers();break;
  case'cfmore':st.cfN=(st.cfN||48)+48;showCovers();break;
  case'coverplain':$('#cdlg').close();coverCb&&coverCb(null);break;
  case'coverskip':$('#cdlg').close();coverCb&&coverCb(undefined);break;
 case'ownedopen':$('#sdlg').close();openBook(t.dataset.id);break;
 case'owneddup':{$('#sdlg').close();const o=books.get(t.dataset.id);handleIsbn(isbnNorm(o.isbn),true);break}
 case'import':restore($('#imp').value);break;
 }});
loadAll().then(items=>{items.forEach(o=>{const k=o.kind;delete o.kind;(k==='list'?lists:books).set(o.id,o)});books.forEach(b=>{let ch=tidyFlaws(b);if(!b.subSplit&&b.title&&b.type!=='journal'){b.subSplit=1;const sp=splitTitle(b.title);if(sp.subtitle&&sp.title){b.title=sp.title;if(!b.subtitle)b.subtitle=sp.subtitle}ch=true}const md=(b.tags||{}).mood;if(md&&md.includes('wintry')){b.tags.mood=[...new Set(md.map(t=>t==='wintry'?'winter':t))];ch=true}const eds=(b.edition||'').split(', ');if(eds.includes('Zine / small press')){b.type='zine';b.edition=eds.filter(x=>x!=='Zine / small press').join(', ');ch=true}if(!b.sample&&SAMPLE_IDS.has(b.title+'|'+b.author)&&b.added&&!b.updatedByUser){b.sample=true;ch=true}if(ch)putBook(b)});lists.forEach(l=>{if(!l.sample&&['Winter novellas','Comfort rereads'].includes(l.name)&&(l.books||[]).length&&(l.books||[]).every(id=>books.get(id)&&books.get(id).sample)){l.sample=true;putList(l)}});render();setTimeout(draftOffer,900);setTimeout(retryNeed,2500);setTimeout(shrinkOld,1500);setTimeout(sharpenCovers,4000);setTimeout(fixYears,7000);setTimeout(()=>{const y=new Date().getFullYear()-1;if(new Date().getMonth()===0&&st.yirSeen!==y&&finishedIn(y).length&&!$('#dlg').open){$('#dlg').innerHTML=`<div class="dh"><h2 style="font-size:24px">${W.yirPopTitle}</h2><button type="button" data-act="yirlater" aria-label="Close">✕</button></div><div class="db" style="display:grid;gap:14px"><p style="margin:0">You read ${finishedIn(y).length} book${finishedIn(y).length===1?'':'s'}${W.yirPopAsk}</p><div class="btns"><button class="pri" data-act="yirgo">See your ${y} in books</button><button class="plain" data-act="yirlater">Later</button></div><p class="hint" style="margin:0">It stays on the Calendar all January.</p></div>`;$('#dlg').showModal()}},1200);
 const need=books.size&&(!lastBackup||Date.now()-lastBackup>30*864e5);note(books.size?(need?W.savedBackupDue:W.savedPhone):W.savedPhone);
 if(navigator.storage&&navigator.storage.persist)navigator.storage.persist().catch(()=>{});
}).catch(()=>note('This browser won\'t let the app save. Try Safari or Chrome, outside private browsing.',true));
render();

// iPhone: keep the page behind an open sheet still, so the text cursor stays on its field
(()=>{let y=0,locked=false;const B=document.body;const sync=()=>{const any=!!document.querySelector('dialog[open]');if(any&&!locked){y=scrollY;locked=true;Object.assign(B.style,{position:'fixed',top:-y+'px',left:'0',right:'0',width:'100%'})}else if(!any&&locked){locked=false;Object.assign(B.style,{position:'',top:'',left:'',right:'',width:''});scrollTo(0,y)}};
 const sm=HTMLDialogElement.prototype.showModal;HTMLDialogElement.prototype.showModal=function(){const r=sm.apply(this,arguments);sync();return r};
 document.addEventListener('close',()=>setTimeout(sync,0),true);
 if(window.visualViewport)visualViewport.addEventListener('resize',()=>{const a=document.activeElement;if(a&&/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)&&a.closest('dialog'))setTimeout(()=>a.scrollIntoView({block:'center'}),60)})})();
if('serviceWorker' in navigator){const had=!!navigator.serviceWorker.controller;let reloaded=false;navigator.serviceWorker.addEventListener('controllerchange',()=>{if(had&&!reloaded){reloaded=true;location.reload()}});addEventListener('load',()=>navigator.serviceWorker.register('sw.js',{updateViaCache:'none'}).then(r=>{r.update();document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')r.update()})}).catch(()=>{}))}
}
