/* سكينة — تثبيت التطبيق
   A shared install affordance for every page on the site: it shows the
   browser's own install prompt on Chromium, and clear Add-to-Home-Screen
   steps everywhere else. A dismissal is remembered for two weeks, and the
   bar never appears when the site is already running as an installed app.
   Optional attribute on the tag: data-gap="84" lifts the bar above a page's
   own fixed bottom bar. */
(function () {
  'use strict';

  var DISMISS_KEY = 'sakina.install.dismissedAt';
  var DONE_KEY = 'sakina.install.done';
  var DISMISS_MS = 14 * 24 * 60 * 60 * 1000;
  var me = document.currentScript;
  var gap = me && me.getAttribute('data-gap') ? parseInt(me.getAttribute('data-gap'), 10) : 16;
  if (!(gap >= 0)) gap = 16;

  /* Register the site's root-scope service worker from every page that loads
     this script, so a first visit to any owned entry point (/apps, /quran/,
     /misbaha) starts caching the site for offline use. It sits before the
     standalone/dismissed early returns below, so an already installed app
     still registers. /app2 registers the same worker itself. */
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    try {
      navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(function () {});
    } catch (e) {}
  }

  var api = { visible: false, promptReady: false, dismiss: dismiss, show: show };
  window.SKInstall = api;

  function store(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function read(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }

  function standalone() {
    try {
      var mm = window.matchMedia;
      if (mm && (mm('(display-mode: standalone)').matches ||
                 mm('(display-mode: minimal-ui)').matches ||
                 mm('(display-mode: fullscreen)').matches)) return true;
    } catch (e) {}
    return navigator.standalone === true;
  }
  function isIOS() {
    var u = navigator.userAgent || '';
    return /iPad|iPhone|iPod/.test(u) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  }
  function isAndroid() { return /Android/i.test(navigator.userAgent || ''); }

  var deferred = null;
  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    deferred = e;
    api.promptReady = true;
  });
  window.addEventListener('appinstalled', function () {
    store(DONE_KEY, '1');
    hide();
  });

  if (standalone() || read(DONE_KEY)) return;
  var dismissedAt = Number(read(DISMISS_KEY) || 0);
  if (dismissedAt && (Date.now() - dismissedAt) < DISMISS_MS) return;

  var bar = null, sheet = null, goBtn = null, built = false;

  var ARCH = '<svg viewBox="0 0 48 48" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round">'
    + '<path d="M11 41V23a13 13 0 0 1 26 0v18"/>'
    + '<path d="M17.5 41V24.5a6.5 6.5 0 0 1 13 0V41"/>'
    + '<circle cx="24" cy="20" r="2.3" fill="currentColor" stroke="none"/></svg>';

  var CSS = ''
    + '#skins-bar{position:fixed;z-index:30;left:12px;right:12px;'
    + 'bottom:calc(' + gap + 'px + env(safe-area-inset-bottom));max-width:440px;margin:0 auto;'
    + 'display:flex;align-items:center;gap:11px;padding:12px 12px 12px 13px;'
    + 'background:#fffdf9;color:#241c17;border:1px solid rgba(36,28,23,.12);border-radius:18px;'
    + 'box-shadow:0 2px 6px rgba(30,24,18,.08),0 18px 44px rgba(30,24,18,.18);'
    + 'font-family:"IBM Plex Sans Arabic","Segoe UI",Tahoma,system-ui,sans-serif;'
    + 'animation:skins-in .34s cubic-bezier(.2,.8,.2,1) both}'
    + '#skins-bar[hidden]{display:none}'
    + '#skins-bar .skins-ic{flex:0 0 auto;width:38px;height:38px;border-radius:12px;display:grid;place-items:center;'
    + 'background:#2e6f62;color:#f7f2ea}'
    + '#skins-bar .skins-ic svg{width:22px;height:22px;display:block}'
    + '#skins-bar .skins-tx{flex:1 1 auto;min-width:0;display:flex;flex-direction:column;gap:2px}'
    + '#skins-bar .skins-tx b{font-size:.92rem;font-weight:700;line-height:1.35}'
    + '#skins-bar .skins-tx span{font-size:.76rem;line-height:1.45;color:#6b5c50}'
    + '#skins-bar .skins-go{flex:0 0 auto;border:0;border-radius:12px;background:#2e6f62;color:#fffdf9;'
    + 'font:inherit;font-size:.85rem;font-weight:700;padding:10px 15px;cursor:pointer}'
    + '#skins-bar .skins-go:active{transform:scale(.97)}'
    + '#skins-bar .skins-x{flex:0 0 auto;width:30px;height:30px;border:0;border-radius:9px;background:transparent;'
    + 'color:#8d7c6d;font:inherit;font-size:1rem;line-height:1;cursor:pointer;padding:0}'
    + 'html[data-theme="dark"] #skins-bar{background:#22201d;color:#f2ece3;border-color:rgba(242,236,227,.14);'
    + 'box-shadow:0 2px 6px rgba(0,0,0,.35),0 18px 44px rgba(0,0,0,.4)}'
    + 'html[data-theme="dark"] #skins-bar .skins-ic{background:#8fc4b4;color:#12211c}'
    + 'html[data-theme="dark"] #skins-bar .skins-tx span{color:#c6b9ab}'
    + 'html[data-theme="dark"] #skins-bar .skins-go{background:#8fc4b4;color:#12211c}'
    + 'html[data-theme="dark"] #skins-bar .skins-x{color:#9a8b7d}'
    + '@media(prefers-color-scheme:dark){'
    + 'html:not([data-theme="light"]) #skins-bar{background:#22201d;color:#f2ece3;border-color:rgba(242,236,227,.14)}'
    + 'html:not([data-theme="light"]) #skins-bar .skins-ic{background:#8fc4b4;color:#12211c}'
    + 'html:not([data-theme="light"]) #skins-bar .skins-tx span{color:#c6b9ab}'
    + 'html:not([data-theme="light"]) #skins-bar .skins-go{background:#8fc4b4;color:#12211c}}'
    + '@media(max-width:355px){#skins-bar .skins-ic{display:none}}'
    + '@keyframes skins-in{from{opacity:0;transform:translateY(16px)}to{opacity:1;transform:none}}'
    + '#skins-sheet{position:fixed;inset:0;z-index:60;display:flex;align-items:flex-end;justify-content:center;'
    + 'background:rgba(20,16,12,.45);padding:0 0 env(safe-area-inset-bottom);'
    + 'font-family:"IBM Plex Sans Arabic","Segoe UI",Tahoma,system-ui,sans-serif}'
    + '#skins-sheet[hidden]{display:none}'
    + '#skins-sheet .skins-card{width:100%;max-width:440px;margin:0 12px 12px;background:#fffdf9;color:#241c17;'
    + 'border-radius:20px;padding:18px 18px 14px;box-shadow:0 -8px 40px rgba(0,0,0,.28)}'
    + '#skins-sheet h3{margin:0 0 10px;font-size:1rem;font-weight:700}'
    + '#skins-sheet ol{margin:0;padding-inline-start:20px}'
    + '#skins-sheet li{font-size:.9rem;line-height:1.8;margin-bottom:6px}'
    + '#skins-sheet .skins-ok{display:block;width:100%;margin-top:10px;border:1px solid rgba(36,28,23,.14);'
    + 'border-radius:13px;background:transparent;color:inherit;font:inherit;font-weight:700;padding:11px;cursor:pointer}'
    + 'html[data-theme="dark"] #skins-sheet .skins-card{background:#22201d;color:#f2ece3}'
    + 'html[data-theme="dark"] #skins-sheet .skins-ok{border-color:rgba(242,236,227,.18)}';

  function steps() {
    if (isIOS()) return [
      'دوس زر المشاركة اللي تحت في سفاري (مربع فيه سهم لفوق).',
      'اسحب لتحت واختار «إضافة إلى الشاشة الرئيسية».',
      'دوس «إضافة» فوق على اليمين.'
    ];
    if (isAndroid()) return [
      'افتح قائمة المتصفح (التلات نقط اللي فوق).',
      'اختار «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية».',
      'دوس «تثبيت».'
    ];
    return [
      'دوس أيقونة التثبيت اللي في شريط العنوان (شكل شاشة صغيرة).',
      'أو من قائمة المتصفح اختار «تثبيت».'
    ];
  }

  function build() {
    if (built) return;
    built = true;
    var style = document.createElement('style');
    style.textContent = CSS;
    document.head.appendChild(style);

    bar = document.createElement('div');
    bar.id = 'skins-bar';
    bar.setAttribute('role', 'region');
    bar.setAttribute('aria-label', 'تثبيت التطبيق');
    bar.hidden = true;
    bar.innerHTML = '<span class="skins-ic">' + ARCH + '</span>'
      + '<span class="skins-tx"><b>ثبّت التطبيق على جهازك</b>'
      + '<span>أيقونة على الشاشة الرئيسية تفتح على طول، من غير ما تكتب العنوان.</span></span>'
      + '<button type="button" class="skins-go">تثبيت</button>'
      + '<button type="button" class="skins-x" aria-label="إغلاق">&#10005;</button>';
    document.body.appendChild(bar);

    goBtn = bar.querySelector('.skins-go');
    goBtn.addEventListener('click', tapInstall);
    bar.querySelector('.skins-x').addEventListener('click', function () { dismiss(); });

    sheet = document.createElement('div');
    sheet.id = 'skins-sheet';
    sheet.hidden = true;
    sheet.innerHTML = '<div class="skins-card" role="dialog" aria-modal="true" aria-labelledby="skins-sh-t">'
      + '<h3 id="skins-sh-t">طريقة التثبيت</h3><ol></ol>'
      + '<button type="button" class="skins-ok">تمام</button></div>';
    document.body.appendChild(sheet);

    var ol = sheet.querySelector('ol');
    steps().forEach(function (s) {
      var li = document.createElement('li');
      li.textContent = s;
      ol.appendChild(li);
    });
    sheet.querySelector('.skins-ok').addEventListener('click', function () { sheet.hidden = true; });
    sheet.addEventListener('click', function (e) { if (e.target === sheet) sheet.hidden = true; });
  }

  function firePrompt() {
    var p = deferred;
    deferred = null;
    try { p.prompt(); } catch (e) { return openSheet(); }
    if (p.userChoice && p.userChoice.then) {
      p.userChoice.then(function (res) {
        if (res && res.outcome === 'accepted') hide();
        else dismiss();
      }).catch(function () {});
    }
  }

  function openSheet() {
    build();
    sheet.hidden = false;
  }

  function tapInstall() {
    if (deferred) return firePrompt();
    if (isIOS()) return openSheet();
    /* Chromium fires beforeinstallprompt shortly after load; give it a moment
       before falling back to the manual steps. */
    var waited = 0;
    goBtn.disabled = true;
    goBtn.textContent = 'لحظة…';
    var t = setInterval(function () {
      waited += 200;
      if (deferred) {
        clearInterval(t);
        goBtn.disabled = false;
        goBtn.textContent = 'تثبيت';
        firePrompt();
        return;
      }
      if (waited >= 2000) {
        clearInterval(t);
        goBtn.disabled = false;
        goBtn.textContent = 'تثبيت';
        openSheet();
      }
    }, 200);
  }

  function show() {
    if (!document.body) return;
    build();
    bar.hidden = false;
    api.visible = true;
    document.dispatchEvent(new CustomEvent('sk-install-change'));
  }

  function hide() {
    if (bar) bar.hidden = true;
    if (sheet) sheet.hidden = true;
    api.visible = false;
    document.dispatchEvent(new CustomEvent('sk-install-change'));
  }

  function dismiss() {
    store(DISMISS_KEY, String(Date.now()));
    hide();
  }

  api.openSheet = openSheet;

  if (document.body) show();
  else document.addEventListener('DOMContentLoaded', show);
})();
