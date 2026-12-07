/* =====================================================================
   configpesan.js — Koneksi Supabase KHUSUS tabel pesan_sekolah
   (pesan dari Dinas ke sekolah). Terpisah dari config.js.
   Muat SETELAH library supabase-js:

     <script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.js"></script>
     <script src="configpesan.js"></script>

   Hasil:
     window.PESAN_CONFIG -> { SUPABASE_URL, SUPABASE_KEY, TABEL }
     window.sbPesan      -> client Supabase khusus pesan (null bila gagal dibuat)
   ===================================================================== */
(function () {
  'use strict';

  var RAW_URL  = 'https://fqdqujqxikchsoupirno.supabase.co/rest/v1/';
  var ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZxZHF1anF4aWtjaHNvdXBpcm5vIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYzNDcwMDAsImV4cCI6MjExMTkyMzAwMH0.AUyYILoImStr9Lj1LVyQ4iOFczO7XFsqkdVmet_7D8I';

  /* supabase-js butuh URL dasar proyek, tanpa akhiran /rest/v1/ */
  var BASE_URL = RAW_URL.replace(/\/rest\/v1\/?$/, '').replace(/\/+$/, '');

  window.PESAN_CONFIG = {
    SUPABASE_URL: BASE_URL,
    SUPABASE_KEY: ANON_KEY,
    TABEL: 'pesan_sekolah'
  };

  window.sbPesan = null;
  if (window.supabase && typeof window.supabase.createClient === 'function') {
    /* tanpa sesi login: tidak bentrok dengan klien Supabase lain di halaman yang sama */
    window.sbPesan = window.supabase.createClient(BASE_URL, ANON_KEY, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }
    });
  } else {
    console.error('[configpesan.js] Library supabase-js belum dimuat. Pasang script supabase-js sebelum configpesan.js.');
  }
})();
