/* =====================================================================
   navbar-sekolah.js — Isi navbar kiri (logo, nama sekolah, NPSN, alamat)
   dengan data dari tabel identitas_program (halaman Identitas Program).

   Pasang di akhir <body>, SETELAH script halaman:
     <script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.js"></script>
     <script src="config.js"></script>
     <script src="navbar-sekolah.js"></script>

   Elemen yang diisi: #navLogo, #navName (nama), #navSub (NPSN), #navAlamat (dibuat otomatis, alamat)
   ===================================================================== */
(function () {
  'use strict';

  var CACHE_KEY = 'revitbook_sekolah_v1';
  var logoEl = document.getElementById('navLogo');
  var nameEl = document.getElementById('navName');
  var subEl  = document.getElementById('navSub');
  if (!nameEl || !subEl) return;

  var defaultLogo = logoEl ? logoEl.innerHTML : '';
  var shownLogo = '';

  /* Susunan teks: nama sekolah, NPSN, lalu alamat (alamat boleh turun baris, tidak dipotong) */
  var box = nameEl.parentNode;                 /* .sch-name */
  var alamatEl = document.createElement('small');
  alamatEl.id = 'navAlamat';
  alamatEl.className = 'sch-alamat';
  alamatEl.hidden = true;
  box.insertBefore(alamatEl, subEl.nextSibling);

  var css = document.createElement('style');
  css.textContent =
    '.sch-name{max-width:min(620px,100%)}' +
    '.sch-name small[hidden]{display:none}' +
    '.sch-name small.sch-alamat{white-space:normal;overflow:visible;text-overflow:clip;overflow-wrap:anywhere}';
  document.head.appendChild(css);

  function oneLine(t) { return String(t || '').replace(/\s+/g, ' ').trim(); }

  function setLogo(url) {
    if (!logoEl || url === shownLogo) return;
    shownLogo = url || '';
    if (!url) { logoEl.innerHTML = defaultLogo; return; }
    var img = new Image();
    img.alt = '';
    img.onload = function () { if (shownLogo === url) { logoEl.innerHTML = ''; logoEl.appendChild(img); } };
    img.onerror = function () { if (shownLogo === url) { logoEl.innerHTML = defaultLogo; shownLogo = ''; } };
    img.src = url;
  }

  function apply(d) {
    if (!d) return;
    var nama = oneLine(d.nama_sekolah), npsn = oneLine(d.npsn), alamat = oneLine(d.alamat_lengkap);

    if (nama) nameEl.textContent = nama;                       /* baris 1 */

    subEl.textContent = npsn ? 'NPSN ' + npsn : '';            /* baris 2 */
    subEl.hidden = !npsn;

    alamatEl.textContent = alamat;                             /* baris 3 */
    alamatEl.hidden = !alamat;

    setLogo(d.logo_url || '');
  }

  /* 1) Tampilkan data tersimpan terakhir agar tidak berkedip */
  try { apply(JSON.parse(localStorage.getItem(CACHE_KEY) || 'null')); } catch (e) {}

  /* 2) Ambil data terbaru dari Supabase */
  var sb = window.sb;
  var cfg = window.APP_CONFIG || {};
  var tabel = (cfg.TABEL && cfg.TABEL.identitas_program) || 'identitas_program';
  if (!sb) { console.warn('[navbar-sekolah] window.sb tidak ada. Pastikan supabase-js dan config.js dimuat lebih dulu.'); return; }

  sb.from(tabel)
    .select('nama_sekolah,alamat_lengkap,npsn,logo_url')
    .order('created_at', { ascending: true })
    .limit(1)
    .maybeSingle()
    .then(function (r) {
      if (r.error) { console.warn('[navbar-sekolah] Gagal memuat identitas:', r.error.message); return; }
      if (!r.data) return;                      /* belum ada data: biarkan tampilan bawaan */
      apply(r.data);
      try { localStorage.setItem(CACHE_KEY, JSON.stringify(r.data)); } catch (e) {}
    });
})();