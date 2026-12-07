/* Navbar kanan: nama, NIP, dan foto Bendahara.
   Sumber data: tabel profil bendahara di Supabase (yang sama dengan halaman profil-bendahara.html).
   Pasang di setiap halaman SETELAH config.js:  <script src="navbar-bendahara.js"></script>
   Bila NIP kosong, bagian NIP dikosongkan. Bila foto kosong / gagal dimuat, tampil inisial nama. */
(function(){
  /* ===== KONFIGURASI (sesuaikan bila perlu) ===== */
  var CFG=window.APP_CONFIG||{},TB=CFG.TABEL||{};
  var TABEL=TB.profil_bendahara||'profil_bendahara';   /* nama tabel profil bendahara */
  var BUCKET=CFG.BUCKET_ASET||CFG.BUCKET||'';          /* isi bila foto disimpan sebagai path di Supabase Storage; kosong = foto sudah URL penuh */
  var KOLOM={                                          /* nama kolom, dicoba berurutan */
    nama:['nama','nama_bendahara','name'],
    nip:['nip','nip_bendahara'],
    foto:['foto','foto_url','photo','avatar']
  };
  var KUNCI='bendahara_profil_navbar';

  function pilih(r,ks){for(var i=0;i<ks.length;i++){var v=r[ks[i]];if(v!==undefined&&v!==null&&String(v).trim()!=='')return String(v).trim()}return ''}
  function inisial(n){var p=String(n||'').replace(/,.*$/,'').trim().split(/\s+/).filter(Boolean);return ((p[0]||'B')[0]+(p.length>1?p[1][0]:'')).toUpperCase()}
  function urlFoto(v){
    if(!v)return '';
    if(/^(https?:|data:|blob:)/i.test(v))return v;
    if(BUCKET&&window.sb){try{return window.sb.storage.from(BUCKET).getPublicUrl(v.replace(/^\/+/,'')).data.publicUrl}catch(e){}}
    return v;
  }

  /* Gaya: sama dengan .acct/.avatar yang sudah ada; ditambahkan agar halaman yang belum punya (mis. Buku Material) ikut rapi */
  var st=document.createElement('style');
  st.textContent=
    '.nav .acct{display:flex;align-items:center;gap:10px;padding:4px 6px 4px 12px;border-radius:99px;background:var(--track);margin-left:auto}'+
    '.acct>div{text-align:right;line-height:1.2}'+
    '.acct b{display:block;font-size:13px;max-width:200px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'+
    '.acct small{display:block;font-size:11px;color:var(--muted);max-width:200px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'+
    '.acct small:empty{display:none}'+
    '.acct .avatar{flex:none;width:32px;height:32px;border-radius:50%;display:grid;place-items:center;font-size:13px;font-weight:700;color:#fff;background:linear-gradient(160deg,#4da3ff,#7c3aed);overflow:hidden}'+
    '.acct .avatar img{width:100%;height:100%;object-fit:cover}'+
    '@media (max-width:520px){.acct>div{display:none}.acct{padding:3px}}';
  document.head.appendChild(st);

  function wadah(){
    var a=document.querySelector('.nav .acct');
    if(a)return a;
    var nav=document.querySelector('header.nav');if(!nav)return null;
    a=document.createElement('div');a.className='acct';a.setAttribute('aria-label','Akun masuk');
    a.innerHTML='<div><b></b><small></small></div><span class="avatar">B</span>';
    nav.appendChild(a);return a;
  }

  function tampil(p){
    var a=wadah();if(!a)return;
    var b=a.querySelector('b'),s=a.querySelector('small'),av=a.querySelector('.avatar');
    if(!s&&b){s=document.createElement('small');b.parentNode.appendChild(s)}
    var nama=p.nama||'Bendahara';
    if(b)b.textContent=nama;
    if(s)s.textContent=p.nip?'NIP '+p.nip:'';          /* NIP kosong -> bagian NIP dikosongkan */
    if(!av)return;
    av.textContent=inisial(nama);
    var u=urlFoto(p.foto);
    if(u){var img=new Image();img.alt='';img.onload=function(){av.textContent='';av.appendChild(img)};img.src=u}
  }

  async function muat(){
    var S=null,C=null;
    try{S=JSON.parse(sessionStorage.getItem('simpelpay_session')||'null')}catch(e){}
    try{C=JSON.parse(sessionStorage.getItem(KUNCI)||'null')}catch(e){}
    var awal=C||(S&&S.role==='bendahara'?{nama:S.nama||S.user||'',nip:'',foto:S.foto||''}:null);
    if(awal)tampil(awal);
    if(!window.sb)return;
    try{
      var r=await window.sb.from(TABEL).select('*').limit(1).maybeSingle();
      if(r.error){console.warn('navbar-bendahara: gagal membaca tabel '+TABEL+' — '+r.error.message);return}
      if(!r.data)return;
      var p={nama:pilih(r.data,KOLOM.nama),nip:pilih(r.data,KOLOM.nip),foto:pilih(r.data,KOLOM.foto)};
      try{sessionStorage.setItem(KUNCI,JSON.stringify(p))}catch(e){}
      tampil(p);
    }catch(e){console.warn('navbar-bendahara:',e)}
  }

  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',muat);else muat();
})();
