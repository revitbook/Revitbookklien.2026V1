(function () {
  'use strict';

  // ===== Service Worker =====
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').catch(function (e) {
        console.warn('SW gagal didaftarkan:', e);
      });
    });
  }

  // ===== Deteksi sudah terinstall / iOS =====
  var isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
  var isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) && !window.MSStream;
  if (isStandalone) return;

  var deferredPrompt = null;

  // ===== Style modal =====
  var css = '' +
    '#pwa-overlay{position:fixed;inset:0;z-index:99999;display:none;align-items:center;justify-content:center;padding:20px;background:rgba(0,0,0,.45);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Inter,Roboto,sans-serif}' +
    '#pwa-overlay.show{display:flex;animation:pwaFade .25s ease}' +
    '#pwa-modal{width:100%;max-width:360px;text-align:center;padding:28px 24px 22px;border-radius:22px;background:#fff;color:#1d1d1f;box-shadow:0 24px 70px rgba(0,0,0,.4);animation:pwaShake 1.4s ease-in-out .3s infinite}' +
    '#pwa-modal:hover{animation-play-state:paused}' +
    '#pwa-modal img{width:72px;height:72px;border-radius:18px;box-shadow:0 6px 18px rgba(102,126,234,.45);margin-bottom:12px}' +
    '#pwa-modal h2{font-size:19px;font-weight:700;margin-bottom:6px}' +
    '#pwa-modal p{font-size:14px;color:#6e6e73;line-height:1.5;margin-bottom:20px}' +
    '#pwa-modal .pwa-btns{display:flex;gap:10px}' +
    '#pwa-modal button{flex:1;padding:12px 0;border:0;border-radius:12px;font-size:15px;font-weight:600;cursor:pointer;transition:transform .15s,opacity .15s}' +
    '#pwa-modal button:active{transform:scale(.96)}' +
    '#pwa-install{background:linear-gradient(135deg,#667eea,#764ba2);color:#fff}' +
    '#pwa-later{background:#ececf0;color:#1d1d1f}' +
    '@media (prefers-color-scheme:dark){#pwa-modal{background:#2a2a30;color:#f5f5f7}#pwa-modal p{color:#a1a1a6}#pwa-later{background:#3a3a42;color:#f5f5f7}}' +
    '@keyframes pwaFade{from{opacity:0}to{opacity:1}}' +
    '@keyframes pwaShake{0%,100%{transform:translateX(0) rotate(0)}10%{transform:translateX(-7px) rotate(-2deg)}20%{transform:translateX(7px) rotate(2deg)}30%{transform:translateX(-6px) rotate(-1.5deg)}40%{transform:translateX(6px) rotate(1.5deg)}50%{transform:translateX(-3px) rotate(-.8deg)}60%{transform:translateX(3px) rotate(.8deg)}70%,100%{transform:translateX(0) rotate(0)}}' +
    '@media (prefers-reduced-motion:reduce){#pwa-modal{animation:none}}';
  var st = document.createElement('style');
  st.textContent = css;
  document.head.appendChild(st);

  // ===== Modal =====
  var iosText = 'Ketuk tombol <b>Bagikan</b> (ikon kotak panah) di Safari, lalu pilih <b>Tambah ke Layar Utama</b>.';
  var normalText = 'Pasang aplikasi ke perangkatmu agar bisa dibuka cepat langsung dari layar utama.';

  var overlay = document.createElement('div');
  overlay.id = 'pwa-overlay';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.innerHTML =
    '<div id="pwa-modal">' +
      '<img src="icon-192.png" alt="Logo RevitBook">' +
      '<h2>Install Revitbook-2026.v1</h2>' +
      '<p id="pwa-text">' + (isIOS ? iosText : normalText) + '</p>' +
      '<div class="pwa-btns">' +
        '<button id="pwa-later" type="button">Nanti</button>' +
        '<button id="pwa-install" type="button">' + (isIOS ? 'Mengerti' : 'Install') + '</button>' +
      '</div>' +
    '</div>';

  var manualText = 'Buka menu browser (ikon titik tiga ⋮), lalu pilih <b>Install aplikasi</b> atau <b>Tambahkan ke layar utama</b>.';

  function setMode() {
    var canNative = !!deferredPrompt && !isIOS;
    document.getElementById('pwa-text').innerHTML = isIOS ? iosText : (canNative ? normalText : manualText);
    document.getElementById('pwa-install').textContent = canNative ? 'Install' : 'Mengerti';
  }
  function show() { setMode(); overlay.classList.add('show'); }
  function hide() { overlay.classList.remove('show'); }

  function doInstall() {
    if (isIOS || !deferredPrompt) { hide(); return; }
    var dp = deferredPrompt;
    hide();
    dp.prompt();
    dp.userChoice.then(function () {
      deferredPrompt = null;
    });
  }

  function mount() {
    document.body.appendChild(overlay);
    document.getElementById('pwa-later').addEventListener('click', hide);
    document.getElementById('pwa-install').addEventListener('click', doInstall);

    // Tombol Install di halaman (di samping "Lihat fitur")
    var pageBtn = document.getElementById('pwaInstallBtn');
    if (pageBtn) {
      pageBtn.hidden = false; // aplikasi belum terinstall -> tombol tampil
      pageBtn.addEventListener('click', function () {
        if (deferredPrompt && !isIOS) doInstall();
        else show(); // iOS / prompt tidak tersedia -> tampilkan petunjuk
      });
    }
    // iOS tidak punya beforeinstallprompt -> tampilkan petunjuk manual
    if (isIOS) setTimeout(show, 800);
  }

  if (document.body) mount(); else document.addEventListener('DOMContentLoaded', mount);

  // ===== Event install (Chrome/Edge/Android) =====
  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    deferredPrompt = e;
    function go() { setTimeout(show, 600); }
    if (document.body) go(); else document.addEventListener('DOMContentLoaded', go);
  });

  window.addEventListener('appinstalled', function () {
    deferredPrompt = null;
    hide();
    var b = document.getElementById('pwaInstallBtn');
    if (b) b.hidden = true;
  });
})();