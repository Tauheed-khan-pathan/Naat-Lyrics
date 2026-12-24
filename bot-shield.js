/* Allnaat.com bot shield (24 Dec 2026) — blocks likely headless/automated
   browsers before GA4 fires; real users and known crawlers pass unchanged.
   GATE=true on root pages (this file loads GA4 itself when allowed).
   The same code is embedded at the top of lyric-page.js with GATE=false
   (lyric pages already carry the inline GA4 tag; there the shield only
   disables GA4 + replaces the page when a bot is flagged). Keep in sync. */
(function () {
  'use strict';
  var GATE = true;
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
