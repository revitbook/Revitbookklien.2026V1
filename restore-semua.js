/* Restore data dari file ZIP hasil Backup (folder json/ di dalam ZIP).
   Butuh: supabase-js (window.sb), JSZip, dan backup-semua.js (urutan tabel + fungsi reset).
   Pakai:
     var paket = await RestoreSemua.baca(file);                    // file = File ZIP
     var hasil = await RestoreSemua.jalankan(paket, {ganti:false}, function(p){...}); */
(function(){
  var BATCH=500;

  /* Kolom yang dihitung database (GENERATED): tidak boleh ikut di-insert */
  var GENERATED={
    negosiasi_item:['sub_kode','total'],
    buku_bank:['tahun'],
    buku_tunai:['tahun'],
    transaksibelanja:['tahun'],
    pajak_pesanan:['kode_id'],
    rab_item_material:['total_biaya']
  };

  function perluSetup(e){
    var t=((e&&e.code)||'')+' '+((e&&e.message)||'');
    return /428C9|non-DEFAULT value|GENERATED ALWAYS/i.test(t)}

  /* Baca ZIP, kembalikan daftar tabel + isinya */
  async function baca(file){
    if(typeof window.JSZip==='undefined')throw new Error('Library ZIP gagal dimuat. Periksa koneksi internet.');
    var zip;
    try{zip=await JSZip.loadAsync(file)}catch(e){throw new Error('File bukan ZIP yang valid.')}
    var manifest=null,mf=zip.file('manifest.json');
    if(mf){try{manifest=JSON.parse(await mf.async('string'))}catch(e){}}
    var tabel=[],bad=[];
    var files=zip.file(/^json\/[^\/]+\.json$/);
    if(!files.length)throw new Error('Tidak ada folder json/ di dalam ZIP. Pastikan memakai file hasil tombol Backup.');
    for(var i=0;i<files.length;i++){
      var nama=files[i].name.replace(/^json\//,'').replace(/\.json$/,'');
      try{
        var rows=JSON.parse(await files[i].async('string'));
        if(!Array.isArray(rows))throw new Error('bukan array');
        tabel.push({nama:nama,rows:rows})
      }catch(e){bad.push(nama)}
    }
    if(!tabel.length)throw new Error('Semua file JSON di dalam ZIP rusak.');
    /* urut sesuai ketergantungan antar tabel; tabel tak dikenal di belakang */
    var U=(window.BackupSemua&&BackupSemua.urutanRestore)||[];
    tabel.sort(function(a,b){
      var x=U.indexOf(a.nama),y=U.indexOf(b.nama);
      if(x<0)x=999;if(y<0)y=999;
      return x-y||(a.nama<b.nama?-1:1)});
    return {tabel:tabel,rusak:bad,manifest:manifest,total:tabel.reduce(function(a,t){return a+t.rows.length},0)};
  }

  function bersih(nama,r){
    var g=GENERATED[nama];
    if(!g)return r;
    var o={};Object.keys(r).forEach(function(k){if(g.indexOf(k)<0)o[k]=r[k]});return o}

  async function jalankan(paket,opsi,onProgress){
    var lapor=typeof onProgress==='function'?onProgress:function(){};
    if(!window.sb)throw new Error('Koneksi Supabase belum aktif. Periksa config.js.');
    var sb=window.sb,T=paket.tabel,hasil=[],butuhSetup=false;

    /* Opsi: ganti total -> kosongkan dulu tabel yang ada di ZIP (kecuali identitas_program) */
    if(opsi&&opsi.ganti){
      lapor({tahap:'ganti',pesan:'Mengosongkan data lama…'});
      var ada=T.map(function(t){return t.nama});
      var rs=await BackupSemua.reset(function(p){lapor({tahap:'ganti',pesan:p.pesan})},{hanya:ada});
      if(rs.bermasalah)throw new Error('Pengosongan data lama belum bersih ('+rs.bermasalah+' tabel). Restore dibatalkan agar data tidak tercampur.');
    }

    function fk(e){return e&&/23503|foreign key/i.test(((e.code)||'')+' '+((e.message)||''))}

    /* Pulihkan satu tabel; kembalikan ringkasan hasilnya */
    async function impor(t){
      var h={tabel:t.nama,baris:t.rows.length,masuk:0,status:'ok'};
      try{
        /* pesanan membuat rincian pajak sendiri lewat trigger; rincian bawaan itu dihapus dulu agar tidak
           bentrok dengan rincian dari backup. Ganti total: kosongkan semua. Gabung: hanya milik pesanan di backup. */
        if(t.nama==='pajak_pesanan'){
          if(opsi&&opsi.ganti){
            var d=await sb.from('pajak_pesanan').delete().not('id','is',null);
            if(d.error)throw d.error}
          else if(t.rows.length&&('pesanan_id' in t.rows[0])){
            var ids=[];t.rows.forEach(function(r){if(r.pesanan_id!=null&&ids.indexOf(r.pesanan_id)<0)ids.push(r.pesanan_id)});
            for(var a=0;a<ids.length;a+=200){
              var d2=await sb.from('pajak_pesanan').delete().in('pesanan_id',ids.slice(a,a+200));
              if(d2.error)throw d2.error}}}
        for(var k=0;k<t.rows.length;k+=BATCH){
          var chunk=t.rows.slice(k,k+BATCH).map(function(r){return bersih(t.nama,r)});
          var r=await sb.from(t.nama).upsert(chunk,{onConflict:'id'});
          if(r.error)throw r.error;
          h.masuk+=chunk.length;
          lapor({tahap:'impor',i:idxT(t),n:T.length,tabel:t.nama,pesan:'Memulihkan '+t.nama+' ('+h.masuk+'/'+t.rows.length+')…'})}
      }catch(e){
        if(window.BackupSemua&&BackupSemua.hilang&&BackupSemua.hilang(e)){h.status='tidak ada';h.pesan='Tabel tidak ada di database, dilewati.'}
        else if(perluSetup(e)){h.status='gagal';h.pesan='Kolom id bersifat GENERATED ALWAYS. Jalankan restore-setup.sql di Supabase, lalu ulangi restore.';butuhSetup=true}
        else{h.status='gagal';h.pesan=(e&&e.message)||String(e);h.fk=fk(e)}
      }
      return h;
    }
    function idxT(t){return T.indexOf(t)}

    for(var i=0;i<T.length;i++){
      lapor({tahap:'impor',i:i,n:T.length,tabel:T[i].nama,pesan:'Memulihkan '+T[i].nama+'…'});
      var h=await impor(T[i]);
      hasil.push(h);
      lapor({tahap:'selesai-impor',i:i+1,n:T.length,tabel:T[i].nama,hasil:h});
    }

    /* Tabel yang gagal karena foreign key (induknya belum masuk) dicoba lagi, maksimal 3 putaran */
    for(var putaran=0;putaran<3;putaran++){
      var ulang=[];
      hasil.forEach(function(h,x){if(h.status==='gagal'&&h.fk)ulang.push(x)});
      if(!ulang.length)break;
      for(var u=0;u<ulang.length;u++){
        var ix=ulang[u];
        lapor({tahap:'impor',i:T.length,n:T.length,tabel:T[ix].nama,pesan:'Mencoba ulang '+T[ix].nama+'…'});
        hasil[ix]=await impor(T[ix]);
        lapor({tahap:'selesai-impor',i:T.length,n:T.length,tabel:T[ix].nama,hasil:hasil[ix]});
      }
    }

    /* Majukan urutan id otomatis agar data baru tidak bentrok dengan id hasil restore */
    var seq='ok';
    lapor({tahap:'seq',pesan:'Menyelaraskan penomoran id…'});
    try{var q=await sb.rpc('restore_sync_sequences');if(q.error)throw q.error}
    catch(e){seq='gagal'}

    return {tabel:hasil,total_masuk:hasil.reduce(function(a,x){return a+x.masuk},0),
      gagal:hasil.filter(function(x){return x.status==='gagal'}).length,sequence:seq,butuh_setup:butuhSetup};
  }

  window.RestoreSemua={baca:baca,jalankan:jalankan};
})();