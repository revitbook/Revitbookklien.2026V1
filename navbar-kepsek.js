/* navbar-kepsek.js - Menampilkan Nama, NIP, dan Foto Kepala Sekolah di navbar kanan.
   Data diambil dari tabel identitas_program (diisi lewat halaman identitas-sekolah.html).
   Pasang SETELAH config.js:  <script src="navbar-kepsek.js"></script> */
(function () {
  var CFG = window.APP_CONFIG || {};
  var TABEL = (CFG.TABEL && CFG.TABEL.identitas_program) || 'identitas_program';
  var CACHE = 'revitbook_kepsek';

  /* Gaya avatar/foto (aman bila halaman sudah punya gaya serupa) */
  var st = document.createElement('style');
  st.textContent =
    '.sp-kepsek{flex:1}' +
    '.acct{display:flex;align-items:center;gap:10px;padding:4px 6px 4px 12px;border-radius:99px;background:var(--track,rgba(120,120,128,.16))}' +
    '.acct div{text-align:right;line-height:1.2}' +
    '.acct b{display:block;font-size:13px;max-width:220px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
    '.acct small{display:block;font-size:11px;color:var(--muted,#8e8e93);max-width:220px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
    '.acct .avatar{flex:none;width:36px;height:36px;border-radius:50%;display:grid;place-items:center;font-size:13px;font-weight:700;color:#fff;overflow:hidden;background:linear-gradient(160deg,#4da3ff,#7c3aed)}' +
    '.acct .avatar img{width:100%;height:100%;object-fit:cover}';
  document.head.appendChild(st);

  function esc(t) { return String(t == null ? '' : t); }
  function inisial(n) {
    var p = esc(n).replace(/,.*$/, '').trim().split(/\s+/).filter(Boolean);
    return ((p[0] || 'K')[0] + (p.length > 1 ? p[1][0] : '')).toUpperCase();
  }

  /* Pastikan ada blok .acct di navbar (beberapa halaman belum punya) */
  function ambilAcct() {
    var nav = document.querySelector('header.nav');
    if (!nav) return null;
    var a = nav.querySelector('.acct');
    if (a) return a;
    var sp = document.createElement('span'); sp.className = 'sp-kepsek';
    a = document.createElement('div'); a.className = 'acct'; a.setAttribute('aria-label', 'Kepala Sekolah');
    a.innerHTML = '<div><b>Kepala Sekolah</b><small></small></div><span class="avatar">KS</span>';
    nav.appendChild(sp); nav.appendChild(a);
    return a;
  }

  var kini = null, sibuk = false;
  function terapkan(d) {
    var a = ambilAcct(); if (!a || !d) return;
    kini = d; sibuk = true;
    var nama = esc(d.nama_kepsek).trim(), nip = esc(d.nip_kepsek).trim(), foto = esc(d.foto_kepsek_url).trim();
    var b = a.querySelector('b'), sm = a.querySelector('small'), av = a.querySelector('.avatar');
    if (b) { b.textContent = nama || 'Kepala Sekolah'; b.title = nama; }
    if (sm) sm.textContent = nip ? 'NIP. ' + nip : 'Kepala Sekolah';
    if (av) {
      if (foto) {
        var img = new Image(); img.alt = nama || 'Kepala Sekolah';
        img.onload = function () { av.textContent = ''; av.appendChild(img); };
        img.onerror = function () { av.textContent = inisial(nama); };
        img.src = foto;
      } else { av.textContent = inisial(nama); }
    }
    sibuk = false;
  }

  /* Tampilkan cache dulu supaya tidak berkedip, lalu segarkan dari Supabase */
  try { var c = JSON.parse(sessionStorage.getItem(CACHE) || 'null'); if (c) terapkan(c); } catch (e) {}

  async function muat() {
    var sb = window.sb; if (!sb) return;
    try {
      var r = await sb.from(TABEL).select('nama_kepsek,nip_kepsek,foto_kepsek_url')
        .order('created_at', { ascending: true }).limit(1).maybeSingle();
      if (r.error || !r.data) return;
      try { sessionStorage.setItem(CACHE, JSON.stringify(r.data)); } catch (e) {}
      terapkan(r.data);
    } catch (e) { /* biarkan tampilan bawaan */ }
  }

  /* Bila skrip lain (mis. navbar-sekolah.js) menimpa teks, pulihkan lagi */
  function jaga() {
    var a = document.querySelector('header.nav .acct'); if (!a || !window.MutationObserver) return;
    new MutationObserver(function () {
      if (sibuk || !kini) return;
      var b = a.querySelector('b'), want = esc(kini.nama_kepsek).trim() || 'Kepala Sekolah';
      if (b && b.textContent !== want) terapkan(kini);
    }).observe(a, { childList: true, subtree: true, characterData: true });
  }

  function mulai() { ambilAcct(); muat().then(jaga); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mulai); else mulai();
})();
