/* =====================================================================
   config.js — Koneksi Supabase RevitBook
   Muat SETELAH library supabase-js dan SEBELUM script halaman:

     <script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.js"></script>
     <script src="config.js"></script>

   Hasil:
     window.APP_CONFIG  -> { SUPABASE_URL, SUPABASE_KEY, BUCKET, TABEL }
     window.sb          -> client Supabase siap pakai (null bila gagal dibuat)
   ===================================================================== */
(function () {
  'use strict';

  var RAW_URL = 'https://zfwvkkgkkywgaqwoggtp.supabase.co/rest/v1/';
  var ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inpmd3Zra2dra3l3Z2Fxd29nZ3RwIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU1MTczMTksImV4cCI6MjExMTA5MzMxOX0.YI86UUf0NsIMoX2dn_yPdYglfqIs1xIxB4FkSIE1kwA';

  /* supabase-js butuh URL dasar proyek, tanpa akhiran /rest/v1/ */
  var BASE_URL = RAW_URL.replace(/\/rest\/v1\/?$/, '').replace(/\/+$/, '');

  window.APP_CONFIG = {
    SUPABASE_URL: BASE_URL,
    SUPABASE_KEY: ANON_KEY,
    BUCKET: 'aset',
    TABEL: {
      identitas_program: 'identitas_program',
      daftar_pajak: 'daftar_pajak',
      buku_bank: 'buku_bank',
      buku_tunai: 'buku_tunai',
      jenis_biaya: 'jenis_biaya',
      negosiasi: 'negosiasi',
      negosiasi_item: 'negosiasi_item',
      pesanan: 'pesanan',
      pajak_pesanan: 'pajak_pesanan'
    }
  };

  window.sb = null;
  if (window.supabase && typeof window.supabase.createClient === 'function') {
    window.sb = window.supabase.createClient(BASE_URL, ANON_KEY);
  } else {
    console.error('[config.js] Library supabase-js belum dimuat. Pasang script supabase-js sebelum config.js.');
  }
})();