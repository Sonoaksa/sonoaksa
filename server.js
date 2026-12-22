// Sonoaksa: server kecil untuk menyajikan situs dan memindai foto aksara Jawa dengan AI (Claude).
// Jalankan:  ANTHROPIC_API_KEY=kunci_kamu node server.js   lalu buka http://localhost:3000
// Windows PowerShell:  $env:ANTHROPIC_API_KEY="kunci_kamu"; node server.js
// Saat online: isi juga KODE_AKSES (kode rahasia untuk admin) dan, jika perlu, BATAS_PER_JAM.
// Coba tanpa kunci (hasil contoh, bukan AI):  MOCK=1 node server.js
// Butuh Node.js 18 ke atas. Tidak ada paket tambahan.
const http = require('http'), fs = require('fs'), path = require('path');
const PORT = process.env.PORT || 3000;
const KEY = process.env.ANTHROPIC_API_KEY;
const MODEL = process.env.ANTHROPIC_MODEL || 'claude-sonnet-5-5';
const MOCK = !!process.env.MOCK;
const KODE = process.env.KODE_AKSES || '';           // jika diisi, pemindaian hanya untuk yang tahu kode ini
const BATAS = +process.env.BATAS_PER_JAM || 30;      // maksimal pemindaian per alamat IP per jam
const pakai = new Map();
function kena(ip){const n=Date.now(),a=(pakai.get(ip)||[]).filter(x=>n-x<36e5);a.push(n);pakai.set(ip,a);return a.length>BATAS}
const TIPE = {'.html':'text/html;charset=utf-8','.js':'text/javascript;charset=utf-8','.css':'text/css;charset=utf-8','.svg':'image/svg+xml','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg'};

const PROMPT = `Kamu membantu filolog membaca naskah beraksara Jawa (Hanacaraka) dari foto atau pindaian.
Tugas: baca SEMUA teks aksara Jawa pada gambar, urut dari atas ke bawah, lalu bagi menjadi potongan pendek (satu frasa atau satu klausa, sekitar 2 sampai 8 kata).
Untuk setiap potongan beri:
- "aksara": teks aksara Jawa dalam Unicode (blok Javanese, U+A980 sampai U+A9DF), persis seperti tertulis.
- "latin": alih aksara ke huruf Latin.
- "id": terjemahan bahasa Indonesia.
- "en": terjemahan bahasa Inggris.
- "ragu": true jika kamu tidak yakin (tulisan buram atau rusak, tulisan tangan sulit dibaca, ejaan ambigu, kata arkais atau nama yang bisa dibaca lebih dari satu cara, atau terjemahan yang kamu terka). Lebih baik menandai ragu daripada menebak diam-diam.
Jangan mengarang teks yang tidak ada di gambar. Bagian yang sama sekali tidak terbaca: isi "aksara" dengan "…", "latin" dengan "…", dan "ragu": true.
Jika gambar bukan naskah beraksara Jawa, kembalikan {"halaman":[],"catatan":"alasan singkat"}.
Balas HANYA dengan JSON valid, tanpa markdown, bentuknya:
{"halaman":[{"aksara":"","latin":"","id":"","en":"","ragu":false}],"catatan":"opsional, kondisi naskah atau hal yang perlu dicek filolog"}`;

function bersih(s){return String(s==null?'':s).replace(/\[\[|\]\]/g,'').replace(/\|/g,'/').trim()}
function rapikan(j){
  const seg=(Array.isArray(j.halaman)?j.halaman:[]).map(x=>({aksara:bersih(x.aksara),latin:bersih(x.latin),id:bersih(x.id),en:bersih(x.en),ragu:!!x.ragu})).filter(x=>x.aksara||x.latin);
  return {segmen:seg,catatan:bersih(j.catatan)};
}
async function pindai(dataUrl){
  if(MOCK) return {mock:true,segmen:[
    {aksara:'ꦱꦼꦫꦠ꧀ ꦥꦶꦮꦸꦭꦁ',latin:'serat piwulang',id:'serat ajaran',en:'a book of teachings',ragu:false},
    {aksara:'ꦲꦭꦺꦴꦤ꧀ꦲꦭꦺꦴꦤ꧀ ꦮꦠꦺꦴꦤ꧀ ꦏꦺꦭꦏꦺꦴꦤ꧀',latin:'alon-alon waton kelakon',id:'pelan-pelan asal terlaksana',en:'slowly, so long as it gets done',ragu:false},
    {aksara:'ꦱꦁ ꦤꦠ',latin:'sang nata',id:'sang raja',en:'the king',ragu:true},
    {aksara:'ꦲꦶꦁ ꦏꦫꦠꦺꦴꦤ꧀',latin:'ing karaton',id:'di keraton',en:'in the palace',ragu:true}],catatan:'Hasil contoh dari mode MOCK, bukan hasil pembacaan AI.'};
  const m=/^data:(image\/(?:jpeg|png|webp|gif));base64,(.+)$/s.exec(dataUrl||'');
  if(!m) throw new Error('Format gambar tidak dikenali.');
  if(!KEY) throw new Error('ANTHROPIC_API_KEY belum diatur di server.');
  const r=await fetch('https://api.anthropic.com/v1/messages',{method:'POST',
    headers:{'content-type':'application/json','x-api-key':KEY,'anthropic-version':'2023-06-01'},
    body:JSON.stringify({model:MODEL,max_tokens:8000,messages:[{role:'user',content:[
      {type:'image',source:{type:'base64',media_type:m[1],data:m[2]}},{type:'text',text:PROMPT}]}]})});
  const body=await r.json();
  if(!r.ok) throw new Error((body.error&&body.error.message)||('API error '+r.status));
  const teks=(body.content||[]).filter(c=>c.type==='text').map(c=>c.text).join('');
  const a=teks.indexOf('{'),b=teks.lastIndexOf('}');
  if(a<0||b<a) throw new Error('Jawaban AI tidak berbentuk JSON.');
  return rapikan(JSON.parse(teks.slice(a,b+1)));
}

// ---------- asisten Aksa (tanya jawab dengan AI) ----------
const pakaiTanya = new Map(), BATAS_TANYA = +process.env.BATAS_TANYA_PER_JAM || 60;
function kenaTanya(ip){const n=Date.now(),a=(pakaiTanya.get(ip)||[]).filter(x=>n-x<36e5);a.push(n);pakaiTanya.set(ip,a);return a.length>BATAS_TANYA}
const SISTEM_TANYA = `Kamu adalah Aksa, asisten di situs Sonoaksa: katalog naskah Jawa dan tempat belajar aksara Jawa (prototipe yang terkait Museum Sonobudoyo, bukan situs resminya).
Kamu menjawab pertanyaan tentang naskah Jawa (serat, babad, primbon, dan sejenisnya), aksara Jawa (hanacaraka, sandangan, pasangan, murda, swara), filologi, budaya Jawa yang berkaitan, dan cara memakai situs ini. Menu situs: Beranda, Profil Museum, Katalog OPAC, Belajar aksara, Pengumuman, Kunjungan. Back office hanya untuk admin dan Ruang filolog hanya untuk filolog, keduanya perlu login.
Aturan: jawab ringkas (sekitar 120 kata atau kurang), ramah, jelas, dalam bahasa yang dipakai penanya (bila tidak jelas pakai bahasa antarmuka). Jangan mengarang fakta; bila tidak yakin, katakan tidak yakin. Untuk isi koleksi, hanya rujuk daftar katalog yang diberikan. Hasil bacaan AI pada naskah hanyalah draf sampai diverifikasi filolog. Di luar cakupan di atas, tolak dengan singkat dan arahkan kembali ke topik naskah dan aksara. Tulis teks biasa tanpa markdown.`;
async function tanya(b){
  const pesan=String(b.pesan||'').trim().slice(0,500);
  if(!pesan) throw new Error('Pertanyaan kosong.');
  if(MOCK) return {mock:true,jawaban:'(Contoh jawaban mode MOCK) Serat adalah karya tulis Jawa yang biasanya berisi ajaran, cerita, atau pengetahuan. Dengan kunci API, Aksa akan menjawab pertanyaanmu sungguhan.'};
  if(!KEY) throw new Error('ANTHROPIC_API_KEY belum diatur di server.');
  const hist=(Array.isArray(b.riwayat)?b.riwayat:[]).slice(-8).map(m=>({role:m&&m.role==='assistant'?'assistant':'user',content:String(m&&m.content||'').slice(0,1000)})).filter(m=>m.content);
  const msgs=[];for(const m of hist){if(msgs.length&&msgs[msgs.length-1].role===m.role)msgs[msgs.length-1].content+='\n'+m.content;else msgs.push(m)}
  while(msgs.length&&msgs[0].role!=='user')msgs.shift();
  if(msgs.length&&msgs[msgs.length-1].role==='user')msgs[msgs.length-1].content+='\n'+pesan;else msgs.push({role:'user',content:pesan});
  const bhs=b.bahasa==='en'?'Inggris':'Indonesia';
  const sistem=SISTEM_TANYA+'\nBahasa antarmuka saat ini: '+bhs+'.\nKatalog saat ini: '+String(b.katalog||'(kosong)').slice(0,2000);
  const r=await fetch('https://api.anthropic.com/v1/messages',{method:'POST',
    headers:{'content-type':'application/json','x-api-key':KEY,'anthropic-version':'2023-06-01'},
    body:JSON.stringify({model:MODEL,max_tokens:600,system:sistem,messages:msgs})});
  const body=await r.json();
  if(!r.ok) throw new Error((body.error&&body.error.message)||('API error '+r.status));
  const jawaban=(body.content||[]).filter(c=>c.type==='text').map(c=>c.text).join('').trim();
  if(!jawaban) throw new Error('Jawaban kosong.');
  return {jawaban};
}

http.createServer(async(req,res)=>{
  try{
    if(req.method==='POST'&&req.url==='/api/pindai'){
      if(KODE&&req.headers['x-kode']!==KODE){res.writeHead(401,{'content-type':'application/json'}).end(JSON.stringify({error:'Kode akses salah atau belum diisi.',kode:true}));return}
      const ip=(req.headers['x-forwarded-for']||req.socket.remoteAddress||'').split(',')[0].trim();
      if(kena(ip)){res.writeHead(429,{'content-type':'application/json'}).end(JSON.stringify({error:'Terlalu banyak pemindaian dari alamat ini. Coba lagi nanti.'}));return}
      let n=0,bufs=[];
      for await(const c of req){n+=c.length;if(n>25e6){res.writeHead(413).end();return}bufs.push(c)}
      const {image}=JSON.parse(Buffer.concat(bufs).toString()||'{}');
      const out=await pindai(image);
      res.writeHead(200,{'content-type':'application/json'}).end(JSON.stringify(out));return;
    }
    if(req.method==='POST'&&req.url==='/api/tanya'){
      const ip=(req.headers['x-forwarded-for']||req.socket.remoteAddress||'').split(',')[0].trim();
      if(kenaTanya(ip)){res.writeHead(429,{'content-type':'application/json'}).end(JSON.stringify({error:'Terlalu banyak pertanyaan. Coba lagi nanti.'}));return}
      let n=0,bufs=[];
      for await(const c of req){n+=c.length;if(n>1e5){res.writeHead(413).end();return}bufs.push(c)}
      const out=await tanya(JSON.parse(Buffer.concat(bufs).toString()||'{}'));
      res.writeHead(200,{'content-type':'application/json'}).end(JSON.stringify(out));return;
    }
    if(req.method==='GET'&&req.url==='/api/status'){
      res.writeHead(200,{'content-type':'application/json'}).end(JSON.stringify({ok:true,mock:MOCK,kunci:!!KEY,model:MODEL,perluKode:!!KODE}));return;
    }
    let p=decodeURIComponent(req.url.split('?')[0]);if(p==='/')p='/index.html';
    const f=path.join(__dirname,path.normalize(p));
    if(!f.startsWith(__dirname)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){res.writeHead(404).end('Tidak ditemukan');return}
    res.writeHead(200,{'content-type':TIPE[path.extname(f).toLowerCase()]||'application/octet-stream'});fs.createReadStream(f).pipe(res);
  }catch(e){res.writeHead(500,{'content-type':'application/json'}).end(JSON.stringify({error:String(e.message||e)}))}
}).listen(PORT,()=>console.log(`Sonoaksa berjalan di http://localhost:${PORT}  (${MOCK?'MODE MOCK, bukan AI':KEY?'AI aktif, model '+MODEL:'KUNCI API BELUM DIATUR'})`));
