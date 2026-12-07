/* =====================================================================
   ttd-laporan.js — Modal "Pilih Penanda Tangan" sebelum cetak laporan
   Muat SETELAH config.js dan SEBELUM script halaman:

     <script src="config.js"></script>
     <script src="ttd-laporan.js"></script>

   Pemakaian di halaman laporan:

     TTD.pilih({tempat: 'Kecamatan'}, function (blokHTML) {
       document.getElementById('lapTtd').innerHTML = blokHTML;
       window.print();
     });

   Data penanda tangan diambil dari tabel "penanda_tangan"
   (dikelola di halaman penanda-tangan.html).
   ===================================================================== */
(function () {
  'use strict';

  var CFG = window.APP_CONFIG || {}, TB = CFG.TABEL || {};
  var T_TTD = TB.penanda_tangan || 'penanda_tangan';
  var MAKS = 3;                         /* jumlah penanda tangan maksimum per laporan */
  var LS = 'revitbook_ttd_laporan';     /* ingatan pilihan terakhir (per browser) */
  var BLN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function pad(n) { n = String(n); return n.length < 2 ? '0' + n : n; }
  function hariIni() { var d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function tglPanjang(d) { var a = String(d || '').split('-'); if (a.length < 3 || !a[0]) return '…………'; return (+a[2]) + ' ' + BLN[+a[1] - 1] + ' ' + a[0]; }
  function pref() { try { return JSON.parse(localStorage.getItem(LS) || '{}') || {}; } catch (e) { return {}; } }
  function simpanPref(o) { try { localStorage.setItem(LS, JSON.stringify(o)); } catch (e) { /* abaikan */ } }

  /* ---------- Gaya (modal + blok tanda tangan di laporan) ---------- */
  var CSS = ''
    + '#lapTtd{display:none}'
    + '@media print{body:not(.printing-surat) #lapTtd{display:block}}'
    + '.ttd-wrap{margin-top:18px;font-family:"Times New Roman",Times,"Liberation Serif",serif;font-size:10.5pt;line-height:1.3;color:#000;page-break-inside:avoid;break-inside:avoid}'
    + '.ttd-row{display:flex;justify-content:space-between;gap:12mm}'
    + '.ttd-row.one{justify-content:flex-end}'
    + '.ttd-c{width:70mm;text-align:center}'
    + '.ttd-tg{min-height:1.4em}'
    + '.ttd-jb{font-weight:700}'
    + '.ttd-sg{height:22mm}'
    + '.ttd-nm{font-weight:700;text-decoration:underline}'
    + '.ttd-nip{font-size:10pt}'
    /* modal */
    + '.ttd-ov{position:fixed;inset:0;z-index:80;display:grid;place-items:center;padding:16px;background:rgba(0,0,0,0);visibility:hidden;pointer-events:none;transition:background .3s,visibility 0s linear .3s}'
    + '.ttd-ov.open{background:rgba(20,20,40,.38);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);visibility:visible;pointer-events:auto;transition:background .3s,visibility 0s}'
    + '.ttd-card{width:min(520px,100%);max-height:calc(100dvh - 32px);overflow:auto;background:rgba(255,255,255,.96);color:#1d1d1f;border-radius:16px;box-shadow:0 14px 40px rgba(30,30,80,.25),0 0 0 .5px rgba(0,0,0,.14);padding:22px;opacity:0;transform:translateY(24px) scale(.94);transition:opacity .25s,transform .38s cubic-bezier(.2,.9,.25,1.15);font-family:-apple-system,BlinkMacSystemFont,"SF Pro Text","Segoe UI",Inter,Roboto,Helvetica,Arial,sans-serif;line-height:1.5}'
    + '.ttd-ov.open .ttd-card{opacity:1;transform:none}'
    + '.ttd-card h3{font-size:18px;letter-spacing:-.01em;margin:0 0 4px}'
    + '.ttd-p{font-size:13px;color:#6e6e73;margin:0 0 14px}'
    + '.ttd-list{display:flex;flex-direction:column;gap:8px;max-height:260px;overflow:auto;margin-bottom:14px;padding:2px}'
    + '.ttd-it{display:flex;align-items:flex-start;gap:10px;padding:10px 12px;border-radius:12px;background:rgba(120,120,128,.1);cursor:pointer;margin:0;font-weight:400;transition:background .15s,box-shadow .15s}'
    + '.ttd-it:hover{background:rgba(120,120,128,.18)}'
    + '.ttd-it.on{background:rgba(10,122,255,.12);box-shadow:inset 0 0 0 1.5px #0a7aff}'
    + '.ttd-it.off{opacity:.45;cursor:not-allowed}'
    + '.ttd-it input{margin-top:4px;width:16px;height:16px;flex:none;accent-color:#0a7aff}'
    + '.ttd-it b{display:block;font-size:14px}'
    + '.ttd-it small{display:block;font-size:12px;color:#6e6e73}'
    + '.ttd-id{flex:none;font:600 11px ui-monospace,SFMono-Regular,Menlo,monospace;padding:2px 8px;border-radius:7px;background:rgba(120,120,128,.18);margin-top:2px}'
    + '.ttd-g{display:grid;grid-template-columns:1fr 1fr;gap:12px}'
    + '.ttd-g label{display:block;font-size:12px;font-weight:600;color:#6e6e73;margin-bottom:4px}'
    + '.ttd-g input{width:100%;font:inherit;font-size:14px;color:#1d1d1f;padding:9px 12px;border-radius:10px;border:.5px solid rgba(0,0,0,.14);background:#fff;outline:0}'
    + '.ttd-g input:focus{border-color:#0a7aff;box-shadow:0 0 0 3px rgba(10,122,255,.2)}'
    + '.ttd-st{font-size:13px;color:#6e6e73;padding:18px 8px;text-align:center}'
    + '.ttd-err{display:none;font-size:12.5px;color:#e0261b;margin-top:10px}.ttd-err.show{display:block}'
    + '.ttd-foot{display:flex;align-items:center;gap:10px;margin-top:18px}'
    + '.ttd-sp{flex:1}'
    + '.ttd-link{font-size:13px;font-weight:600;color:#0a62d1;text-decoration:none}.ttd-link:hover{text-decoration:underline}'
    + '.ttd-btn{font:inherit;font-size:14px;font-weight:600;padding:9px 18px;min-height:40px;border-radius:10px;border:0;cursor:pointer;background:rgba(120,120,128,.16);color:#1d1d1f}'
    + '.ttd-btn:hover{background:rgba(120,120,128,.28)}'
    + '.ttd-btn.pri{background:#0a7aff;color:#fff}.ttd-btn.pri:hover{background:#0062d6}'
    + '.ttd-btn:disabled{opacity:.5;cursor:not-allowed}'
    + '@media (max-width:480px){.ttd-g{grid-template-columns:1fr}}';

  var HTML = ''
    + '<div class="ttd-ov" id="ttdModal" role="dialog" aria-modal="true" aria-labelledby="ttdT" aria-hidden="true">'
    + '<div class="ttd-card">'
    + '<h3 id="ttdT">Pilih Penanda Tangan</h3>'
    + '<p class="ttd-p">Penanda tangan dicetak di bagian bawah laporan. Pilih hingga ' + MAKS + ' orang; urutannya mengikuti Id.</p>'
    + '<div class="ttd-list" id="ttdList" aria-live="polite"></div>'
    + '<div class="ttd-g"><div><label for="ttdTmp">Tempat</label><input id="ttdTmp" type="text" autocomplete="off" placeholder="mis. Kecamatan"></div>'
    + '<div><label for="ttdTgl">Tanggal</label><input id="ttdTgl" type="date"></div></div>'
    + '<div class="ttd-err" id="ttdErr" role="alert"></div>'
    + '<div class="ttd-foot"><a class="ttd-link" href="penanda-tangan.html">Kelola penanda tangan</a><span class="ttd-sp"></span>'
    + '<button class="ttd-btn" type="button" id="ttdNo">Batal</button><button class="ttd-btn pri" type="button" id="ttdYes">Cetak</button></div>'
    + '</div></div>';

  var dibangun = false, daftar = [], sedangMuat = false, callback = null;
  function $(i) { return document.getElementById(i); }

  function bangun() {
    if (dibangun) return;
    var st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    var wrap = document.createElement('div'); wrap.innerHTML = HTML; document.body.appendChild(wrap.firstChild);
    $('ttdNo').addEventListener('click', tutup);
    $('ttdModal').addEventListener('click', function (e) { if (e.target === this) tutup(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && $('ttdModal').classList.contains('open')) tutup(); });
    $('ttdList').addEventListener('change', segarkanPilihan);
    $('ttdYes').addEventListener('click', cetak);
    dibangun = true;
  }

  function tutup() { var m = $('ttdModal'); m.classList.remove('open'); m.setAttribute('aria-hidden', 'true'); callback = null; }
  function showErr(m) { var e = $('ttdErr'); e.textContent = m || ''; e.classList.toggle('show', !!m); }
  function terpilih() { return [].slice.call($('ttdList').querySelectorAll('input:checked')).map(function (c) { return c.value; }); }

  function segarkanPilihan() {
    var n = terpilih().length;
    [].slice.call($('ttdList').querySelectorAll('label.ttd-it')).forEach(function (l) {
      var c = l.querySelector('input');
      l.classList.toggle('on', c.checked);
      var off = !c.checked && n >= MAKS;
      c.disabled = off; l.classList.toggle('off', off);
    });
    $('ttdYes').disabled = !n;
    showErr('');
  }

  function isiDaftar(pesan) {
    var el = $('ttdList');
    if (pesan) { el.innerHTML = '<div class="ttd-st">' + esc(pesan) + '</div>'; $('ttdYes').disabled = true; return; }
    if (!daftar.length) {
      el.innerHTML = '<div class="ttd-st">Belum ada data penanda tangan.<br>Tambahkan dulu lewat <b>Kelola penanda tangan</b>.</div>';
      $('ttdYes').disabled = true; return;
    }
    var p = pref(), pil = Array.isArray(p.ids) ? p.ids : [];
    el.innerHTML = daftar.map(function (d) {
      var info = esc(d.jabatan) + (d.nip ? ' · NIP. ' + esc(d.nip) : '');
      return '<label class="ttd-it"><input type="checkbox" value="' + esc(d.id) + '"' + (pil.indexOf(String(d.id)) > -1 ? ' checked' : '') + '>'
        + '<span class="ttd-id">' + esc(d.id) + '</span><span><b>' + esc(d.nama) + '</b><small>' + info + '</small></span></label>';
    }).join('');
    segarkanPilihan();
  }

  async function muatDaftar() {
    if (!window.sb) {                      /* mode contoh (belum tersambung database) */
      daftar = [{ id: '01', nama: 'Nama Kepala Sekolah', nip: '196501011990031001', jabatan: 'Kepala Sekolah' },
                { id: '02', nama: 'Nama Bendahara', nip: null, jabatan: 'Bendahara' }];
      isiDaftar(); return;
    }
    sedangMuat = true; isiDaftar('Memuat data…');
    var r = await window.sb.from(T_TTD).select('id,nama,nip,jabatan').order('id', { ascending: true });
    sedangMuat = false;
    if (r.error) {
      daftar = [];
      isiDaftar(r.status === 404 || r.error.code === 'PGRST205' ? 'Tabel penanda_tangan belum ada. Jalankan skrip SQL lengkap di Supabase.' : 'Gagal memuat: ' + r.error.message);
      return;
    }
    daftar = r.data || [];
    isiDaftar();
  }

  /* ---------- Blok tanda tangan (HTML untuk dicetak) ---------- */
  function blok(sel, tempat, tanggal) {
    var n = sel.length; if (!n) return '';
    var tg = (tempat ? esc(tempat) + ', ' : '') + tglPanjang(tanggal);
    return '<div class="ttd-wrap"><div class="ttd-row' + (n === 1 ? ' one' : '') + '">' + sel.map(function (p, i) {
      return '<div class="ttd-c"><div class="ttd-tg">' + (i === n - 1 ? tg : '&nbsp;') + '</div><div class="ttd-jb">' + esc(p.jabatan) + ',</div><div class="ttd-sg"></div>'
        + '<div class="ttd-nm">' + esc(p.nama) + '</div>' + (p.nip ? '<div class="ttd-nip">NIP. ' + esc(p.nip) + '</div>' : '') + '</div>';
    }).join('') + '</div></div>';
  }

  function cetak() {
    var ids = terpilih();
    if (!ids.length) { showErr('Pilih minimal satu penanda tangan.'); return; }
    var tgl = $('ttdTgl').value;
    if (!tgl) { showErr('Tanggal wajib diisi.'); return; }
    var tmp = $('ttdTmp').value.trim();
    var sel = daftar.filter(function (d) { return ids.indexOf(String(d.id)) > -1; });   /* urutan mengikuti Id */
    simpanPref({ ids: ids, tempat: tmp });
    var cb = callback, html = blok(sel, tmp, tgl);
    tutup();
    if (cb) cb(html);
  }

  /* ---------- API ---------- */
  window.TTD = {
    /* opt.tempat = tempat bawaan bila belum pernah diisi; cb(blokHTML) dipanggil setelah pengguna menekan Cetak */
    pilih: function (opt, cb) {
      opt = opt || {};
      bangun();
      callback = cb;
      showErr('');
      var p = pref();
      $('ttdTmp').value = (p.tempat != null && p.tempat !== '') ? p.tempat : (opt.tempat || '');
      $('ttdTgl').value = hariIni();
      var m = $('ttdModal'); m.classList.add('open'); m.setAttribute('aria-hidden', 'false');
      muatDaftar();
    },
    blok: blok
  };
})();
