/* Allnaat.com bot shield (24 Dec 2026) — blocks likely headless/automated
   browsers before GA4 fires; real users and known crawlers pass unchanged.
   GATE=true on root pages (this file loads GA4 itself when allowed).
   The same code is embedded at the top of lyric-page.js with GATE=false
   (lyric pages already carry the inline GA4 tag; there the shield only
   disables GA4 + replaces the page when a bot is flagged). Keep in sync. */
(function () {
  'use strict';
  var GATE = false;
  var GA_ID = 'G-2M5WZXD0V9';
  var ua = (navigator && navigator.userAgent) || '';

  /* Known search / AI / link-preview crawlers: always allowed. */
  var CRAWLER = /googlebot|google-inspectiontool|bingbot|duckduckbot|yandex(bot|images)|baiduspider|sogou|petalbot|applebot|gptbot|oai-searchbot|chatgpt-user|claudebot|claude-web|anthropic-ai|ccbot|bytespider|meta-externalagent|facebookexternalhit|twitterbot|linkedinbot|slackbot|discordbot|telegrambot|whatsapp\/|perplexitybot|amazonbot|cohere-ai|ai2bot|duckassistbot|google-extended/i;

  function verdict() {
    if (CRAWLER.test(ua)) return { blocked: false, reason: 'crawler' };
    /* Hard automation signals. */
    if (navigator.webdriver) return { blocked: true, reason: 'webdriver' };
    if (/headless|phantomjs|slimerjs|nightmare|puppeteer|playwright|selenium/i.test(ua))
      return { blocked: true, reason: 'headless-ua' };
    if (window._phantom || window.callPhantom || window.__nightmare ||
        window.domAutomation || window.domAutomationController)
      return { blocked: true, reason: 'automation-global' };
    /* Soft signals — block only on a combination (conservative:
       real Android/iPhone/WhatsApp/desktop browsers score 0). */
    var score = 0, why = [];
    var mobile = /android|iphone|ipad|ipod|mobile/i.test(ua);
    var desktopChrome = !mobile && /chrome\/\d+/i.test(ua) && !/edg\/|opr\//i.test(ua);
    if (!navigator.languages || !navigator.languages.length) { score += 2; why.push('no-languages'); }
    if (desktopChrome && navigator.plugins && navigator.plugins.length === 0) { score += 1; why.push('no-plugins'); }
    if (desktopChrome && !window.chrome) { score += 1; why.push('no-chrome-obj'); }
    if (window.outerWidth === 0 && window.outerHeight === 0 && window.innerWidth > 0) { score += 2; why.push('zero-outer'); }
    if (window.screen && (window.screen.width === 0 || window.screen.height === 0)) { score += 2; why.push('zero-screen'); }
    if (navigator.hardwareConcurrency === 0) { score += 1; why.push('zero-cores'); }
    return { blocked: score >= 3, reason: why.join('+') || 'ok', score: score };
  }

  var v;
  try { v = verdict(); } catch (e) { v = { blocked: false, reason: 'error-pass' }; }
  window.__botShield = v;

  if (!v.blocked) {
    if (GATE) {
      window.dataLayer = window.dataLayer || [];
      window.gtag = function () { window.dataLayer.push(arguments); };
      window.gtag('js', new Date());
      window.gtag('config', GA_ID);
      var s = document.createElement('script');
      s.async = true;
      s.src = 'https://www.googletagmanager.com/gtag/js?id=' + GA_ID;
      (document.head || document.documentElement).appendChild(s);
    }
    return;
  }

  /* Flagged bot: GA4 must not fire, page replaced with a blocked note. */
  window['ga-disable-' + GA_ID] = true;
  window.dataLayer = [];
  window.gtag = function () {};
  try {
    var tags = document.querySelectorAll('script[src*="googletagmanager"]');
    for (var i = 0; i < tags.length; i++) tags[i].parentNode.removeChild(tags[i]);
  } catch (e) {}
  var hide = document.createElement('style');
  hide.textContent = 'html{display:none!important}';
  (document.head || document.documentElement).appendChild(hide);
  function showBlocked() {
    if (!document.body) return;
    document.body.innerHTML = '<main style="font-family:sans-serif;text-align:center;padding:48px 16px">' +
      '<h1>Allnaat.com</h1><p>Automated access is blocked. Please open this page in a normal browser.</p></main>';
    if (hide.parentNode) hide.parentNode.removeChild(hide);
  }
  if (document.body) showBlocked();
  else document.addEventListener('DOMContentLoaded', showBlocked);
  /* Lyric embed: stop the rest of lyric-page.js running on a blocked page. */
  if (!GATE) throw new Error('bot-shield: blocked');
})();

/*brand-name*/(function(){function b(){document.querySelectorAll('.logo,.foot-logo,.loading-name .ghost,.loading-name .solid').forEach(function(e){e.textContent='Allnaat.com';});}if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',b);else b();})();
// Shared behaviour for static lyric pages (lyric/<id>.html) — Audit D.
// The lyric text is already in the HTML (one div per language); this
// script only toggles languages, font size, font choice, dark mode,
// the header search pill, the footer-aware button lift and the share button.
// No fetch, no loader: a static page renders instantly.
// Special-language pages (Bengali/Arabic/Sanskrit/English-only): the
// original-language button carries class=active in the HTML, so the page
// opens in that language. Normal pages keep Eng (roman) default.
let lang = (document.querySelector('.lang button[data-lang].active') || {}).dataset?.lang || 'roman', size = 1.1;
// Roman button ab "Eng" hai (Tauheed 1 Jan 2027) — header me jagah bane.
// Purani static pages me abhi "Roman" likha hai, yahan badal dete hain.
document.querySelectorAll('.lang button[data-lang="roman"]').forEach(b => { b.textContent = 'Eng'; b.title = 'English / Roman'; });
const FONT_NAMES = {roman: ['Default', 'Merriweather', 'Lora'], hindi: ['Default', 'Noto Sans Devanagari', 'Baloo 2'], urdu: ['Noto Nastaliq', 'Scheherazade New', 'System Default'], bengali: ['Default', 'Noto Sans Bengali', 'Hind Siliguri'], arabic: ['Default', 'Noto Naskh Arabic', 'Scheherazade New'], sanskrit: ['Default', 'Noto Sans Devanagari', 'Baloo 2']};
const FONT_DEFAULT = {roman: 0, hindi: 2, urdu: 0, bengali: 1, arabic: 1, sanskrit: 1};
// Lazy web fonts (Problem 4, Tauheed 23 Dec 2026): page opens in the
// system default font with ZERO web-font downloads. A font's CSS is
// injected only when its script tab is opened or the user picks it in
// the font cycler (or a saved preference needs it on open). Browser
// cache keeps it after first load; display=swap avoids invisible text.
const FONT_CSS = {
  roman: {1: 'Merriweather:wght@400;700', 2: 'Lora:wght@400;700'},
  hindi: {1: 'Noto+Sans+Devanagari:wght@400;700', 2: 'Baloo+2:wght@400;700'},
  urdu: {0: 'Noto+Nastaliq+Urdu:wght@400;700', 1: 'Scheherazade+New:wght@400;700'},
  bengali: {1: 'Noto+Sans+Bengali:wght@400;700', 2: 'Hind+Siliguri:wght@400;700'},
  arabic: {1: 'Noto+Naskh+Arabic:wght@400;700', 2: 'Scheherazade+New:wght@400;700'},
  sanskrit: {1: 'Noto+Sans+Devanagari:wght@400;700', 2: 'Baloo+2:wght@400;700'}
};
const loadedFonts = {};
function ensureFont(l, idx) {
  const fam = FONT_CSS[l] && FONT_CSS[l][idx];
  if (!fam || loadedFonts[fam]) return;
  loadedFonts[fam] = true;
  const pre1 = document.createElement('link');
  pre1.rel = 'preconnect'; pre1.href = 'https://fonts.googleapis.com';
  const pre2 = document.createElement('link');
  pre2.rel = 'preconnect'; pre2.href = 'https://fonts.gstatic.com'; pre2.crossOrigin = '';
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = 'https://fonts.googleapis.com/css2?family=' + fam + '&display=swap';
  document.head.appendChild(pre1);
  document.head.appendChild(pre2);
  document.head.appendChild(link);
}
function fontKey(l) { return 'naat-font-' + l; }
function savedFont(l) {
  const names = FONT_NAMES[l] || FONT_NAMES.roman;
  const def = (FONT_DEFAULT[l] === undefined ? 0 : FONT_DEFAULT[l]);
  const raw = localStorage.getItem(fontKey(l));
  const v = raw === null ? def : parseInt(raw, 10);
  return (v >= 0 && v < names.length) ? v : def;
}
let fontIdx = savedFont(lang);
function updateDashes() {
  const b = document.getElementById('fontCycleBtn'); if (!b) return;
  const names = FONT_NAMES[lang] || FONT_NAMES.roman;
  const d = document.getElementById('fontDashes');
  if (d) {
    d.innerHTML = '';
    names.forEach((n, i) => {
      const s = document.createElement('span');
      s.className = 'fdash' + (i === fontIdx ? ' on' : '');
      d.appendChild(s);
    });
  }
  b.setAttribute('aria-label', 'Change font, current: ' + names[fontIdx]);
}
updateDashes();
function showLang() {
  document.querySelectorAll('.lines[data-lang]').forEach(d => {
    const l = d.dataset.lang;
    const active = l === lang;
    d.hidden = !active;
    if (active) {
      d.dataset.font = savedFont(l);
      ensureFont(l, parseInt(d.dataset.font, 10));
      d.style.fontSize = (((l === 'urdu' || l === 'arabic') ? size + 0.4 : size)) + 'rem';
    }
  });
  document.querySelectorAll('.lang button[data-lang]').forEach(y => y.classList.toggle('active', y.dataset.lang === lang));
  if (window.__updateLift) window.__updateLift();
}
showLang();
document.querySelectorAll('.lang button[data-lang]').forEach(b => b.onclick = () => {
  if (b.disabled) return; // black-and-white band button (special-language page)
  lang = b.dataset.lang;
  fontIdx = savedFont(lang);
  updateDashes();
  showLang();
});
const fontCycleBtn = document.getElementById('fontCycleBtn');
if (fontCycleBtn) fontCycleBtn.onclick = () => {
  fontIdx = (fontIdx + 1) % ((FONT_NAMES[lang] || FONT_NAMES.roman).length);
  try { localStorage.setItem(fontKey(lang), String(fontIdx)); } catch (e) {}
  updateDashes();
  showLang();
};
document.getElementById('fontUp').onclick = () => { size = Math.min(1.4, size + 0.1); showLang(); };
document.getElementById('fontDown').onclick = () => { size = Math.max(0.9, size - 0.1); showLang(); };
// Header search pill: Enter opens homepage search.
(function () {
  var s = document.getElementById('lyricSearch'), c = document.getElementById('lyricClear');
  if (s) {
    var sync = function () { if (c) c.classList.toggle('show', !!s.value); };
    s.addEventListener('input', sync);
    s.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && s.value.trim()) { var o = document.getElementById('navLoader'); if (o) o.classList.add('show'); location.href = '../index.html?q=' + encodeURIComponent(s.value.trim()); }
    });
    if (c) c.onclick = function () { s.value = ''; sync(); s.focus(); };
    sync();
  }
})();
// Dark mode (shared key naat-dark, site-wide).
(function () {
  var b = document.getElementById('darkToggle');
  function apply() { var d = localStorage.getItem('naat-dark') === '1'; document.body.classList.toggle('dark', d); }
  apply();
  if (b) b.onclick = function () { localStorage.setItem('naat-dark', document.body.classList.contains('dark') ? '0' : '1'); apply(); };
  window.addEventListener('pageshow', apply);
  window.addEventListener('storage', function (e) { if (e.key === 'naat-dark') apply(); });
})();
// Footer-aware lift: keep both floating buttons (Font pill + back-to-top)
// just above the footer — neither may overlap it. The lift is a CSS var
// (--lift) so both buttons move together and stop on the same line.
// It is re-measured on every update because font changes reflow the page
// and move the footer; showLang() calls __updateLift after every change.
(function () {
  var foot = document.querySelector('.site-footer');
  if (!foot) return;
  var last = -1, ticking = false;
  function update() {
    ticking = false;
    var footTop = foot.getBoundingClientRect().top + window.scrollY;
    var lift = Math.max(0, Math.round((window.scrollY + window.innerHeight) - footTop));
    if (lift !== last) { last = lift; document.documentElement.style.setProperty('--lift', lift + 'px'); }
  }
  function req() { if (!ticking) { ticking = true; requestAnimationFrame(update); } }
  window.addEventListener('scroll', req, { passive: true });
  window.addEventListener('resize', update);
  window.addEventListener('load', update);
  if (document.fonts && document.fonts.ready) { document.fonts.ready.then(update); }
  window.__updateLift = update;
  update();
})();

// Clear a stale search pill value when the lyric page is restored from the
// Back/Forward cache: the pill is only a navigation input, so a query typed
// before leaving must not still sit in the box on return.
window.addEventListener('pageshow', function (e) {
  if (e.persisted) { var s = document.getElementById('lyricSearch'); if (s) s.value = ''; }
});

// Share button (placed at the bottom of the lyric article, centred below
// the last sher, so every static lyric page gets it from this one file —
// no page regeneration needed, no extra data per page). On phones it opens
// the native share sheet (WhatsApp etc.); elsewhere it opens a WhatsApp
// share link with the lyric title + page URL.
(function () {
  var card = document.querySelector('article.card');
  if (!card) return;
  var st = document.createElement('style');
  st.textContent = '.share-row{margin:14px 0 2px;display:flex;justify-content:center}';
  document.head.appendChild(st);
  var row = document.createElement('div');
  row.className = 'share-row';
  var b = document.createElement('button');
  b.className = 'share-btn';
  b.type = 'button';
  b.setAttribute('aria-label', 'Share this lyric');
  b.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></svg> Share';
  b.onclick = function () {
    var url = location.href;
    var text = document.title + ' — ' + url;
    // GA4 "share" event (key-event candidate): total shares, per-lyric and
    // per-method counts in GA4. method is the path taken here, NOT the app
    // the user picks inside the native sheet — GA4 can never see that, and
    // it can never see who shared or how many recipients got it.
    // Guarded: if GA is blocked (ad blocker), the share still works.
    try {
      if (typeof gtag === 'function') {
        var slug = location.pathname.split('/').pop().replace(/\.html$/, '');
        var h1 = card.querySelector('h1');
        var title = h1 ? h1.textContent.trim() : document.title.replace(/ Lyrics — Naat Lyrics$/, '');
        gtag('event', 'share', {
          method: navigator.share ? 'native_share' : 'whatsapp',
          content_type: 'lyric',
          item_id: slug,
          content_title: title
        });
      }
    } catch (e) {}
    if (navigator.share) {
      navigator.share({ title: document.title, text: document.title, url: url }).catch(function () {});
    } else {
      window.open('https://wa.me/?text=' + encodeURIComponent(text), '_blank');
    }
  };
  row.appendChild(b);
  card.appendChild(row);
})();

// Back-to-top button (WhatsApp scroll button jaisa): sirf tab dikhta hai jab
// title + shuru ke 1-2 ashar upar nikal jaayein; click par smooth scroll se
// top par le jaata hai; top par pahunchte hi gayab ho jaata hai. Chhupa
// hone par us jagah click ka koi asar nahi hota (pointer-events none +
// visibility hidden), aur dikhna/gayab hona animation ke saath hota hai.
(function () {
  var b = document.createElement('button');
  b.className = 'to-top-btn';
  b.setAttribute('aria-label', 'Back to top');
  b.title = 'Back to top';
  b.innerHTML = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 15l6-6 6 6"/></svg>';
  b.onclick = function () { window.scrollTo({ top: 0, behavior: 'smooth' }); };
  document.body.appendChild(b);
  function sync() { b.classList.toggle('show', window.scrollY > 300); }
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
