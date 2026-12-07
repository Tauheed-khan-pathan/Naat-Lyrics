const DV='v=13';
let all=[], poets=[], cat='All', size=1.05, full=null, fullLoading=false;
// "Other" group (homepage category boxes only): the small categories live
// under one box, but cards/pages still show their real category.
const OTHER_SUBS=['Dua','Durood','Tasbih','Tarana'];
function inCat(x){return cat==='All'||x.category===cat||(cat==='Other'&&OTHER_SUBS.includes(x.category));}
fetch('poets.json?'+DV).then(r=>r.json()).then(d=>{poets=d; if(all.length) render(false);}).catch(()=>{});
const PAGE=20; let shown=PAGE;
const tabsEl=document.getElementById('tabs'), listEl=document.getElementById('list'), searchEl=document.getElementById('search');
fetch('lyrics-index.json?'+DV).then(r=>r.json()).then(d=>{all=d; const q=new URLSearchParams(location.search).get('q'); if(q){searchEl.value=q; syncClear();} buildTabs(); render();}).catch(()=>{document.getElementById('list').innerHTML='<div class="empty"><p>Could not load the index. Please try again.</p></div>';document.body.classList.remove('loading');});
// Rounded counts (never exact detail above 100): exact below 100,
// nearest 100+ below 1000, nearest K+ at 1000+ (1, 44, 100+, 200+, 500+, 900+, 1K+, 3K+).
function fmtCount(n){
  if(n>=1000) return Math.floor(n/1000)+'K+';
  if(n>=100) return Math.floor(n/100)+'00+';
  return String(n);
}
function buildTabs(){
  const cats=['All',...new Set(all.map(x=>x.category))];
  tabsEl.innerHTML=cats.map(c=>{
    return `<button class="tab ${c===cat?'active':''}" data-cat="${c}">${c}</button>`;
  }).join('');
  tabsEl.querySelectorAll('.tab').forEach(b=>b.onclick=()=>{cat=b.dataset.cat; buildTabs(); render();});
  scrollActiveTabIntoView();
}
// Tab auto-scroll (v13): after any tab/category selection, if the active tab is
// hidden off-screen right (or left) in the scrollable tab row, scroll the row so
// it is always visible. No scroll when the active tab is already fully visible.
function scrollActiveTabIntoView(){
  const t=tabsEl.querySelector('.tab.active');
  if(!t) return;
  const r=t.getBoundingClientRect(), c=tabsEl.getBoundingClientRect();
  if(r.left<c.left||r.right>c.right) t.scrollIntoView({behavior:'smooth',inline:'center',block:'nearest'});
}
// ---- Typo-tolerant (fuzzy) search ----
// Words are split on anything that is not a letter or digit, so
// "tajdar-e-haram" becomes [tajdar, haram] and glue words (e, ke, ki)
// are ignored. A query matches when EVERY word (3+ letters) matches
// some word of the lyric, in any order, either as a substring or
// within 1-2 edits (Damerau-Levenshtein, transposition counts as 1).
// Exact-phrase matches keep working exactly as before (fast path).
function queryWords(q){
  return q.toLowerCase().split(/[^a-z0-9\u0900-\u097F\u0600-\u06FF]+/).filter(w=>w.length>=3);
}
function editDist(a,b){
  const m=a.length, n=b.length, d=[];
  for(let i=0;i<=m;i++) d[i]=[i];
  for(let j=0;j<=n;j++) d[0][j]=j;
  for(let i=1;i<=m;i++) for(let j=1;j<=n;j++){
    const cost=a[i-1]===b[j-1]?0:1;
    let v=Math.min(d[i-1][j]+1, d[i][j-1]+1, d[i-1][j-1]+cost);
    if(i>1&&j>1&&a[i-1]===b[j-2]&&a[i-2]===b[j-1]) v=Math.min(v, d[i-2][j-2]+1);
    d[i][j]=v;
  }
  return d[m][n];
}
function wordMatch(qw, hay){
  const words=hay.split(/[^a-z0-9\u0900-\u097F\u0600-\u06FF]+/);
  for(const w of words){
    if(!w) continue;
    if(w.includes(qw)) return true;
    const lim=w.length<=5?1:2;
    if(Math.abs(w.length-qw.length)>lim) continue;
    if(editDist(qw,w)<=lim) return true;
  }
  return false;
}
function fuzzyMatch(text,q){
  if(!q) return true;
  const hay=text.toLowerCase();
  if(hay.includes(q)) return true;
  const qwords=queryWords(q);
  if(!qwords.length) return false;
  return qwords.every(qw=>wordMatch(qw,hay));
}
let vocabCache=null, vocabCacheFor=null;
function getVocab(){
  const src=full||all;
  if(vocabCache&&vocabCacheFor===src) return vocabCache;
  const s=new Set();
  const texts=full
    ? full.map(x=>[x.title,...(x.roman||[]),...(x.hindi||[]),...(x.urdu||[]),...((x.other_version||{}).roman||[]),...((x.other_version||{}).hindi||[]),...((x.other_version||{}).urdu||[])].join(' '))
    : all.map(x=>[x.title,x.poet,x.category,x.khawan||'',(x.preview||[]).join(' ')].join(' '));
  for(const t of texts) for(const w of t.toLowerCase().split(/[^a-z0-9\u0900-\u097F\u0600-\u06FF]+/)) if(w.length>=3) s.add(w);
  vocabCache=s; vocabCacheFor=src; return s;
}
// "Did you mean" suggestion: corrects each query word to its nearest
// vocabulary word (1 edit for short words, 2 for longer ones).
// Returns the corrected query string, or null when nothing to correct.
function suggestCorrection(q){
  const vocab=getVocab();
  const qwords=queryWords(q);
  if(!qwords.length) return null;
  let changed=false;
  const corrected=qwords.map(qw=>{
    if(vocab.has(qw)) return qw;
    const lim=qw.length<=5?1:2;
    let best=null, bestD=lim+1;
    for(const w of vocab){
      if(Math.abs(w.length-qw.length)>lim) continue;
      const d=editDist(qw,w);
      if(d<bestD){bestD=d; best=w; if(d===1) break;}
    }
    if(best){changed=true; return best;}
    return qw;
  });
  return changed?corrected.join(' '):null;
}
function matchesIndex(x,q){
  if(!q) return true;
  return fuzzyMatch(indexText(x), q);
}
// Strong index match: every query word appears EXACTLY (as a substring)
// in the title/preview text. Fuzzy-only index hits (e.g. "kardey" for
// "kareem") must NOT block the full-lyrics search, otherwise a line
// search whose words merely resemble other titles/previews never
// reaches the lyric that actually contains the line.
function strongMatch(text,q){
  if(!q) return true;
  const hay=text.toLowerCase();
  if(hay.includes(q)) return true;
  const qwords=queryWords(q);
  if(!qwords.length) return false;
  const words=hay.split(/[^a-z0-9\u0900-\u097F\u0600-\u06FF]+/);
  return qwords.every(qw=>words.some(w=>w && w.includes(qw)));
}
function indexText(x){
  return x.title+' '+x.poet+' '+x.category+' '+(x.khawan||'')+' '+x.preview.join(' ');
}
function matchesFull(x,q){
  if(!q) return true;
  return fuzzyMatch(fullText(x), q);
}
function fullText(x){
  const ov=x.other_version||{};
  return x.title+' '+(x.roman||[]).join(' ')+' '+(x.hindi||[]).join(' ')+' '+((x.urdu)||[]).join(' ')
    +' '+((ov.roman)||[]).join(' ')+' '+((ov.hindi)||[]).join(' ')+' '+((ov.urdu)||[]).join(' ');
}
// ---- Search highlight ----
// The matched line (title or a sher line) is marked with a yellow
// highlighter in the card, like a highlighter pen on a page. It runs ONLY
// on the cards already rendered (max 20 per page), never during the search
// scan, so searching stays exactly as fast as before. Words are marked
// whole (substring or 1-2 edits — the same rule the search itself uses),
// so a typo hit still highlights its word.
function esc(s){return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');}
function highlight(text,q){
  if(!q) return text;
  const low=text.toLowerCase();
  const qwords=queryWords(q);
  const spans=[];
  const sep=/[^a-z0-9\u0900-\u097F\u0600-\u06FF]+/g;
  let m, last=0;
  const markWord=(w,s,e)=>{ if(w && qwords.some(qw=>wordMatch(qw,w))) spans.push([s,e]); };
  while((m=sep.exec(low))!==null){ markWord(low.slice(last,m.index),last,m.index); last=sep.lastIndex; }
  markWord(low.slice(last),last,low.length);
  // Very short query (no 3+ letter words): fall back to the exact phrase.
  if(!spans.length && low.includes(q)){ const i=low.indexOf(q); spans.push([i,i+q.length]); }
  if(!spans.length) return esc(text);
  spans.sort((a,b)=>a[0]-b[0]);
  let out='', pos=0;
  for(const [s,e] of spans){
    if(s<pos) continue;
    out+=esc(text.slice(pos,s))+'<mark>'+esc(text.slice(s,e))+'</mark>';
    pos=e;
  }
  return out+esc(text.slice(pos));
}
// First lyric line (Roman, then Hindi, Urdu, Other Version) that matches
// the query — shown as a highlighted snippet when the match is deeper than
// the card's 2-line preview. Only called for rendered full-text hits.
function firstMatchLine(x,q){
  const pools=[...(x.roman||[]),...(x.hindi||[]),...(x.urdu||[])];
  const ov=x.other_version||{};
  pools.push(...(ov.roman||[]),...(ov.hindi||[]),...(ov.urdu||[]));
  for(const line of pools){ if(strongMatch(line,q)) return line; }
  for(const line of pools){ if(fuzzyMatch(line,q)) return line; }
  return null;
}
function card(x,q,fullOnly){
  const preview=x.preview || (x.roman||[]).slice(0,2);
  const poetObj=poets.find(p=>p.name===x.poet);
  const poetName=highlight(x.poet,q||'');
  const poetHtml=poetObj?`<a href="poet.html?id=${poetObj.id}">${poetName}</a>`:poetName;
  let snippet='';
  if(q && fullOnly && fullOnly.has(x.id)){
    const ml=firstMatchLine(x,q);
    if(ml && !preview.includes(ml)) snippet=`<div class="lines preview" style="font-size:${size}rem">… ${highlight(ml,q)}</div>`;
  }
  return `<article class="card"><h2><a href="lyric/${x.id}.html">${highlight(x.title,q||'')}</a></h2><div class="meta">${highlight(x.category,q||'')} • Shayar: ${poetHtml}</div><div class="lines preview" style="font-size:${size}rem">${preview.map(l=>highlight(l,q||'')).join('\n')}</div>${snippet}<a class="read" href="lyric/${x.id}.html">Read full ${x.category||'lyrics'}</a></article>`;
}
function miniCard(x){
  return `<a class="mini-card" href="lyric/${x.id}.html"><strong>${x.title}</strong><span>${x.category} • Shayar: ${x.poet}</span></a>`;
}
function render(reset=true){
  if(reset) shown=PAGE;
  const q=searchEl.value.trim().toLowerCase();
  let fullOnly=null;
  // Exact first: a plain substring scan is cheap; the fuzzy (edit-distance)
  // scan runs only when no exact match exists, so typing stays fast.
  let items=all.filter(x=>inCat(x) && (!q || strongMatch(indexText(x),q)));
  if(q && items.length===0) items=all.filter(x=>inCat(x) && matchesIndex(x,q));
  const strong=!q || items.some(x=>strongMatch(indexText(x),q));
  if(q && !full && !fullLoading && (items.length===0 || !strong)){
    fullLoading=true;
    Promise.all([
      fetch('lyrics-a.json?'+DV).then(r=>r.json()).catch(()=>[]),
      fetch('lyrics-b.json?'+DV).then(r=>r.json()).catch(()=>[]),
      fetch('lyrics-c.json?'+DV).then(r=>r.json()).catch(()=>[]),
      fetch('lyrics-d.json?'+DV).then(r=>r.json()).catch(()=>[]),
      fetch('lyrics-e.json?'+DV).then(r=>r.json()).catch(()=>[]),
      fetch('lyrics-f.json?'+DV).then(r=>r.json()).catch(()=>[])
    ]).then(parts=>{full=[...parts[0],...parts[1],...parts[2],...parts[3],...parts[4],...parts[5]]; fullLoading=false; render();});
    listEl.innerHTML='<div class="empty"><p>Searching full lyrics, please wait…</p></div>';
    return;
  }
  if(q && full){
    const fm=full.filter(x=>inCat(x) && matchesFull(x,q));
    const exact=fm.filter(x=>strongMatch(fullText(x),q));
    const exactIds=new Set(exact.map(x=>x.id));
    const indexIds=new Set(items.map(x=>x.id));
    items=[...exact, ...items.filter(x=>!exactIds.has(x.id)), ...fm.filter(x=>!exactIds.has(x.id) && !indexIds.has(x.id))];
    // Full-text-only hits (no index match): their matching line may be deeper
    // than the card preview, so the card shows it as a highlighted snippet.
    fullOnly=new Set(items.filter(x=>!indexIds.has(x.id)).map(x=>x.id));
  }
  if(!q && cat==='All'){
    const cats=[...new Set(all.map(x=>x.category))];
    const popular=[...all].slice(0,10);
    const recent=[...all].slice(-10).reverse();
    // Category boxes: the small categories (Dua/Durood/Tasbih/Tarana) share
    // one "Other" box at the first sub-category's position, with a sub-count
    // line under the total. Cards/pages still show the real category.
    const boxes=[];
    let otherDone=false;
    for(const c of cats){
      if(OTHER_SUBS.includes(c)){
        if(!otherDone){
          otherDone=true;
          const n=OTHER_SUBS.reduce((t,s)=>t+all.filter(x=>x.category===s).length,0);
          const sub=OTHER_SUBS.map(s=>`${s} ${fmtCount(all.filter(x=>x.category===s).length)}`).join(' • ');
          boxes.push(`<button class="catbox" data-cat="Other"><strong>Other</strong><span>${fmtCount(n)} kalaam</span><span style="font-size:.78rem;opacity:.75">${sub}</span></button>`);
        }
        continue;
      }
      const n=all.filter(x=>x.category===c).length;
      boxes.push(`<button class="catbox" data-cat="${c}"><strong>${c}</strong><span>${fmtCount(n)} kalaam</span></button>`);
    }
    const boxesHtml=boxes.join('') + `<a class="catbox" href="a-z.html" style="text-decoration:none"><strong>All A-Z</strong><span>Index of ${fmtCount(all.length)} kalaam</span></a>`;
    listEl.innerHTML =
      `<section><h2 class="section-title">Categories</h2><div class="catgrid">${boxesHtml}</div></section>` +
      `<section><div class="section-head"><h2 class="section-title">Most Famous</h2><a class="see-all" href="most-read.html">See All ›</a></div><div class="hscroll">${popular.map(miniCard).join('')}<a class="mini-card see-all-card" href="most-read.html">See All ›</a></div></section>` +
      `<section><div class="section-head"><h2 class="section-title">Recently Added</h2><a class="see-all" href="recent.html">See All ›</a></div><div class="hscroll">${recent.map(miniCard).join('')}<a class="mini-card see-all-card" href="recent.html">See All ›</a></div></section>` +
      (poets.length?`<section><div class="section-head"><h2 class="section-title">Shuara (Poets)</h2><a class="see-all" href="poets.html">See All ›</a></div><div class="hscroll">${poets.slice(0,10).map(pp=>{const n=all.filter(x=>x.poet===pp.name).length; return `<a class="poet-card" href="poet.html?id=${pp.id}"><strong>${pp.name}</strong><span>${pp.honorific||''}</span><span>${fmtCount(n)} kalaam</span></a>`;}).join('')}<a class="poet-card see-all-card" href="poets.html">See All ›</a></div></section>`:'') +
      `<section><h2 class="section-title">All Lyrics</h2>${items.slice(0,shown).map(x=>card(x,q,fullOnly)).join('')}${items.length>shown?`<button id="seeMore" class="see-more">See more (${items.length-shown} more)</button>`:''}</section>`;
    listEl.querySelectorAll('.catbox').forEach(b=>b.onclick=()=>{cat=b.dataset.cat; buildTabs(); render(); window.scrollTo({top:0,behavior:'smooth'});});
  } else {
    // "Did you mean" scans the whole vocabulary — run it only when nothing
    // matched, not on every keystroke.
    const sugg=(q && items.length===0)?suggestCorrection(q):null;
    const suggHtml=sugg?`<div class="empty"><p>Did you mean: <a href="#" id="didYouMean">${sugg}</a>?</p></div>`:'';
    listEl.innerHTML = suggHtml + (items.length ? items.slice(0,shown).map(x=>card(x,q,fullOnly)).join('') + (items.length>shown?`<button id="seeMore" class="see-more">See more (${items.length-shown} more)</button>`:'') : '<div class="empty"><p>No results found.</p><p>Try another word, or just part of a line — search works across every line and word.</p></div>');
    const suggLink=document.getElementById('didYouMean');
    if(suggLink) suggLink.onclick=(e)=>{e.preventDefault(); searchEl.value=sugg; syncClear(); render(); searchEl.focus();};
  }
  _wireSeeMore();
  document.body.classList.remove('loading');
}
const _wireSeeMore=()=>{const b=document.getElementById('seeMore'); if(b) b.onclick=()=>{shown+=PAGE; render(false);};};
const clearBtn=document.getElementById('clearSearch');
function syncClear(){ if(clearBtn) clearBtn.classList.toggle('show', !!searchEl.value); }
syncClear();
// Debounce: search only after the user pauses typing (250ms), so each
// keystroke doesn't run a full scan over all 3,114 lyrics.
let searchTimer=null;
searchEl.oninput=()=>{syncClear(); clearTimeout(searchTimer); searchTimer=setTimeout(()=>render(),250);};
if(clearBtn) clearBtn.onclick=()=>{searchEl.value=''; syncClear(); render(); searchEl.focus();};

const darkBtn=document.getElementById('darkToggle');
function applyDark(){const d=localStorage.getItem('naat-dark')==='1';document.body.classList.toggle('dark',d);}
applyDark();
if(darkBtn)darkBtn.onclick=()=>{localStorage.setItem('naat-dark',document.body.classList.contains('dark')?'0':'1');applyDark();};
window.addEventListener('pageshow',applyDark);
window.addEventListener('storage',e=>{if(e.key==='naat-dark')applyDark();});

// Logo click from a search (?q=) page replaces the search entry instead of
// stacking a plain homepage on top of it, so browser Back never returns to
// a stale "No results found" search page.
const logoLink = document.querySelector('.logo');
if (logoLink) logoLink.addEventListener('click', e => {
  if (new URLSearchParams(location.search).get('q')) { e.preventDefault(); location.replace(logoLink.getAttribute('href')); }
});

// A-Z link click (Categories box or footer): clean the homepage entry
// BEFORE leaving for a-z.html, so browser Back from the Index page returns
// to a clean homepage — not to a search / "No results found" state.
// The click itself is left to navigate normally; clearing the input and
// the ?q= URL here is what the Back/Forward cache restores on return.
document.addEventListener('click', e => {
  const a = e.target && e.target.closest ? e.target.closest('a[href="a-z.html"]') : null;
  if (!a) return;
  searchEl.value = '';
  cat = 'All';
  syncClear();
  if (location.search) { try { history.replaceState(null, '', 'index.html'); } catch (err) {} }
});

// When the homepage is restored from the Back/Forward cache, re-render
// from the (now clean) search/category state instead of showing the frozen
// "No results found" list left behind by a search before the A-Z visit.
window.addEventListener('pageshow', e => {
  if (e.persisted && all.length) { buildTabs(); render(false); }
});

// Back-to-top button (WhatsApp scroll button jaisa): sirf tab dikhta hai jab
// user thoda neeche scroll kar jaaye; click par smooth scroll se top par le
// jaata hai; top par pahunchte hi gayab ho jaata hai. Chhupa hone par us
// jagah click ka koi asar nahi hota (pointer-events none + visibility
// hidden), aur dikhna/gayab hona animation ke saath hota hai.
(function () {
  const b = document.createElement('button');
  b.className = 'to-top-btn';
  b.setAttribute('aria-label', 'Back to top');
  b.title = 'Back to top';
  b.innerHTML = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 15l6-6 6 6"/></svg>';
  b.onclick = () => { window.scrollTo({ top: 0, behavior: 'smooth' }); };
  document.body.appendChild(b);
  const sync = () => { b.classList.toggle('show', window.scrollY > 300); };
  window.addEventListener('scroll', sync, { passive: true });
  window.addEventListener('pageshow', sync);
  sync();
})();

// Scroll-condense header (v11, flicker-free): scrolling DOWN past 120px shrinks
// the sticky header into a slim bar; scrolling back UP above 60px restores it.
// Direction-aware + hysteresis (60px gap), 5px dead zone, rAF throttle.
// Shared with app.js (home/list pages) as an identical IIFE — no single JS
// file is loaded by both page types, so the two entry files each carry it.
(function () {
  var DOWN_AT = 120, UP_AT = 60, DEAD = 5, lastY = 0, ticking = false;
  function apply() {
    ticking = false;
    var y = window.scrollY || window.pageYOffset;
    var dy = y - lastY;
    if (dy > DEAD && y > DOWN_AT) { document.body.classList.add('condensed'); }
    else if (dy < -DEAD && y < UP_AT) { document.body.classList.remove('condensed'); }
    else if (y <= 0) { document.body.classList.remove('condensed'); }
    lastY = y;
  }
  function onScroll() { if (!ticking) { ticking = true; requestAnimationFrame(apply); } }
  window.addEventListener('scroll', onScroll, { passive: true });
  apply();
})();
