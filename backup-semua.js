/* Backup semua tabel Supabase ke satu file ZIP (JSON + CSV per tabel + manifest).
   Butuh: supabase-js (window.sb dari config.js) dan JSZip.
   Pakai:  BackupSemua.jalankan(function(p){ ... })  -> mengunduh ZIP, mengembalikan ringkasan. */
(function(){
  var CFG=window.APP_CONFIG||{},TB=CFG.TABEL||{};

  /* Tabel yang dikenal aplikasi. Tabel lain yang terdaftar di config.js (APP_CONFIG.TABEL) ikut otomatis.
     Tabel yang tidak ada di Supabase dilewati dan dicatat di manifest. */
  var BAWAAN=['identitas_program','admin_bendahara','penanda_tangan','daftar_pajak','jenis_biaya',
    'buku_bank','buku_tunai','negosiasi','negosiasi_item','pesanan','pajak_pesanan','pembayaran_pajak',
    'pemeriksaan','pemeriksaan_item','transaksibelanja','bast','kwitansi','nota','bukti_pajak','foto_barang',
    'rab_pekerjaan','rab_item_material','buku_material','buku_penerimaan_barang'];
  /* Sengaja tidak dibackup: admin_totp menyimpan kunci rahasia Google Authenticator dan memang
     ditutup dari anon key (hanya Edge Function yang boleh membacanya). */
  var KECUALI=['admin_totp'];
  var HALAMAN=1000;

  function adaZip(){return typeof window.JSZip!=='undefined'}
  function p2(n){return ('0'+n).slice(-2)}
  function cap(d){return d.getFullYear()+'-'+p2(d.getMonth()+1)+'-'+p2(d.getDate())+'_'+p2(d.getHours())+p2(d.getMinutes())}
  function hilang(e){return e&&(e.status===404||/42P01|PGRST205|does not exist|schema cache|Could not find the table/.test((e.code||'')+' '+(e.message||'')))}

  /* Coba menemukan semua tabel lewat spesifikasi OpenAPI PostgREST; bila ditolak, pakai daftar yang dikenal */
  async function temukan(){
    var s={};
    BAWAAN.forEach(function(t){s[t]=1});
    Object.keys(TB).forEach(function(k){if(typeof TB[k]==='string'&&TB[k])s[TB[k]]=1});
    KECUALI.forEach(function(t){delete s[t]});
    var sb=window.sb,otomatis=0;
    try{
      if(sb&&sb.supabaseUrl&&sb.supabaseKey){
        var r=await fetch(sb.supabaseUrl.replace(/\/$/,'')+'/rest/v1/',{headers:{apikey:sb.supabaseKey,Authorization:'Bearer '+sb.supabaseKey,Accept:'application/openapi+json'}});
        if(r.ok){var j=await r.json(),n=Object.keys(j.definitions||{});
          if(!n.length)n=Object.keys(j.paths||{}).map(function(x){return x.replace(/^\//,'')}).filter(function(x){return x&&x.indexOf('/')<0&&x.indexOf('rpc')!==0});
          n.forEach(function(t){if(!s[t]&&KECUALI.indexOf(t)<0){s[t]=1;otomatis++}})}}
    }catch(e){}
    return {tabel:Object.keys(s).sort(),otomatis:otomatis};
  }

  /* Ambil seluruh baris satu tabel, per halaman 1000 baris */
  async function ambil(t){
    var sb=window.sb,rows=[],from=0,urut=true;
    for(;;){
      var q=sb.from(t).select('*');
      if(urut)q=q.order('id',{ascending:true});
      var r=await q.range(from,from+HALAMAN-1);
      if(r.error){
        if(urut&&/42703|column .*id.* does not exist/i.test((r.error.code||'')+' '+(r.error.message||''))){urut=false;rows=[];from=0;continue}
        throw r.error}
      rows=rows.concat(r.data||[]);
      if(!r.data||r.data.length<HALAMAN)break;
      from+=HALAMAN;
    }
    return rows;
  }

  function csv(rows){
    var cols=[],seen={};
    rows.forEach(function(r){Object.keys(r).forEach(function(k){if(!seen[k]){seen[k]=1;cols.push(k)}})});
    function sel(v){
      if(v==null)return '';
      if(typeof v==='object')v=JSON.stringify(v);
      v=String(v);
      return /[",\r\n;]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v}
    return '\ufeff'+[cols.map(sel).join(',')].concat(rows.map(function(r){return cols.map(function(c){return sel(r[c])}).join(',')})).join('\r\n');
  }

  async function jalankan(onProgress){
    var lapor=typeof onProgress==='function'?onProgress:function(){};
    if(!window.sb)throw new Error('Koneksi Supabase belum aktif. Periksa config.js.');
    if(!adaZip())throw new Error('Library ZIP gagal dimuat. Periksa koneksi internet.');
    var mulai=new Date(),zip=new JSZip();
    lapor({tahap:'cari',pesan:'Mencari daftar tabel…'});
    var d=await temukan(),T=d.tabel,hasil=[],totalBaris=0;
    for(var i=0;i<T.length;i++){
      var t=T[i],h={tabel:t,baris:0,status:'ok'};
      lapor({tahap:'ambil',i:i,n:T.length,tabel:t,pesan:'Mengambil '+t+'…'});
      try{
        var rows=await ambil(t);
        h.baris=rows.length;totalBaris+=rows.length;
        zip.file('json/'+t+'.json',JSON.stringify(rows,null,2));
        zip.file('csv/'+t+'.csv',csv(rows));
      }catch(e){
        if(hilang(e)){h.status='tidak ada';h.pesan='Tabel tidak ditemukan di Supabase, dilewati.'}
        else{h.status='gagal';h.pesan=(e&&e.message)||String(e)}
      }
      hasil.push(h);
      lapor({tahap:'selesai-tabel',i:i+1,n:T.length,tabel:t,hasil:h});
    }
    var ok=hasil.filter(function(x){return x.status==='ok'}),gagal=hasil.filter(function(x){return x.status==='gagal'});
    if(!ok.length)throw new Error('Tidak ada tabel yang berhasil diambil.'+(gagal[0]?' '+gagal[0].tabel+': '+gagal[0].pesan:''));
    var ringkas={aplikasi:'RevitBook',dibuat:mulai.toISOString(),jumlah_tabel_ok:ok.length,total_baris:totalBaris,
      ditemukan_otomatis:d.otomatis,tabel:hasil,
      catatan:'Data yang terbaca mengikuti hak akses (RLS) akun yang dipakai halaman ini. Tabel berstatus "gagal" atau "tidak ada" tidak ikut tersimpan.'};
    zip.file('manifest.json',JSON.stringify(ringkas,null,2));
    lapor({tahap:'zip',pesan:'Membuat file ZIP…'});
    var blob=await zip.generateAsync({type:'blob',compression:'DEFLATE',compressionOptions:{level:6}});
    var nama='backup-revitbook-'+cap(mulai)+'.zip',a=document.createElement('a');
    a.href=URL.createObjectURL(blob);a.download=nama;document.body.appendChild(a);a.click();a.remove();
    setTimeout(function(){URL.revokeObjectURL(a.href)},4000);
    ringkas.nama_file=nama;ringkas.ukuran=blob.size;
    lapor({tahap:'selesai',pesan:'Backup selesai.',ringkasan:ringkas});
    return ringkas;
  }

  /* ===== Dipakai halaman Restore ===== */

  /* Urutan pemulihan: tabel induk dulu, tabel anak sesudahnya. Tabel tak dikenal diurutkan paling akhir. */
  var URUTAN=['identitas_program','admin_bendahara','penanda_tangan','daftar_pajak','jenis_biaya',
    'buku_bank','buku_tunai','rab_pekerjaan','rab_item_material','negosiasi','negosiasi_item',
    'pesanan','pajak_pesanan','pemeriksaan','pemeriksaan_item','transaksibelanja','pembayaran_pajak',
    'bast','kwitansi','nota','bukti_pajak','foto_barang','buku_material','buku_penerimaan_barang'];

  /* Tabel yang TIDAK PERNAH dikosongkan oleh reset: identitas_program agar tetap bisa login
     (admin_totp tidak terbaca anon key, jadi memang tidak tersentuh). */
  var TETAP=['identitas_program','admin_totp'];

  function idx(t){var i=URUTAN.indexOf(t);return i<0?999:i}
  function fk(e){return e&&/23503|foreign key/i.test((e.code||'')+' '+(e.message||''))}

  async function hitung(t){
    var r=await window.sb.from(t).select('*',{count:'exact',head:true});
    if(r.error)throw r.error;
    return r.count||0;
  }

  /* Kosongkan tabel. opsi.hanya = daftar tabel yang boleh dikosongkan (bawaan: semua tabel yang ditemukan).
     Urutan: anak dulu, induk belakangan. Tabel yang masih terikat foreign key diulang di putaran berikutnya.
     Setiap tabel diperiksa ulang: bila masih ada baris (misal ditolak RLS), dilaporkan sebagai bermasalah. */
  async function reset(onProgress,opsi){
    var lapor=typeof onProgress==='function'?onProgress:function(){};
    var sb=window.sb;
    if(!sb)throw new Error('Koneksi Supabase belum aktif. Periksa config.js.');
    var daftar=opsi&&opsi.hanya?opsi.hanya.slice():(await temukan()).tabel;
    daftar=daftar.filter(function(t){return TETAP.indexOf(t)<0});
    daftar.sort(function(a,b){return idx(b)-idx(a)||(a<b?-1:1)});
    var hasil={},tunda=daftar.slice();
    for(var putaran=0;putaran<6&&tunda.length;putaran++){
      var lagi=[];
      for(var i=0;i<tunda.length;i++){
        var t=tunda[i];
        lapor({tahap:'reset',tabel:t,pesan:'Mengosongkan '+t+'…'});
        try{
          var d=await sb.from(t).delete().not('id','is',null);
          if(d.error)throw d.error;
          var sisa=await hitung(t);
          if(sisa>0){hasil[t]={tabel:t,status:'gagal',pesan:'Masih ada '+sisa+' baris (kemungkinan ditolak hak akses RLS)'}}
          else hasil[t]={tabel:t,status:'ok'};
        }catch(e){
          if(hilang(e))hasil[t]={tabel:t,status:'tidak ada'};
          else if(fk(e)&&putaran<5){lagi.push(t);hasil[t]={tabel:t,status:'gagal',pesan:(e&&e.message)||String(e)}}
          else hasil[t]={tabel:t,status:'gagal',pesan:(e&&e.message)||String(e)};
        }
      }
      tunda=lagi;
    }
    var list=daftar.map(function(t){return hasil[t]});
    return {tabel:list,bermasalah:list.filter(function(x){return x.status==='gagal'}).length};
  }

  window.BackupSemua={jalankan:jalankan,reset:reset,hilang:hilang,urutanRestore:URUTAN,tetap:TETAP};
})();