# Sonoaksa (prototipe)
Cara menjalankan: ekstrak ZIP, buka index.html (perlu internet untuk memuat font Google, termasuk Noto Sans Javanese).
Akun demo: admin / admin123 (back office dan ruang filolog), filolog / filolog123 (ruang filolog).

## Dua bahasa
Tombol ID/EN di pojok kanan atas mengganti seluruh antarmuka, termasuk terjemahan naskah (default mengikuti bahasa antarmuka).

## Sampul
Ubah sampul lewat tombol Edit sampul di halaman naskah (perlu login admin), atau di Back office > Daftar koleksi > Edit sampul. Gambar dipotong tengah rasio 3:4 dan disimpan di browser. Ada tombol untuk kembali ke motif.

## Museum Sonobudoyo
Beranda punya carousel foto museum. Menu Profil Museum berisi ringkasan dan galeri 12 foto di folder `foto/`.

## Belajar aksara
Menu Belajar aksara berisi asal-usul (Brahmi, Pallawa, Kawi, Jawa Baru, legenda Aji Saka), carakan, sandangan, pasangan, murda, swara, angka, tanda baca, alat tulis nama, dan latihan. Alat alih aksara memakai aturan sederhana dan perlu diperiksa ahli untuk naskah sungguhan.

## Alur
Pindai → draf AI (bagian ragu ditandai) → Simpan PDF / kirim → filolog setujui atau kembalikan → terjemahan Inggris + metadata → terbit di koleksi (OPAC).

## Masih simulasi
- Tanpa server AI, pemindaian memakai teks contoh tetap (bukan hasil baca gambar). Dengan server AI dan kunci API (lihat bagian di bawah), gambar dibaca sungguhan, tapi hasilnya hanya draf dan belum diuji pada naskah asli.
- Asisten Aksa memakai AI nyata bila server jalan dengan kunci API (lihat bagian Tanya Aksa). Tanpa server, ia kembali ke kamus kecil.
- Data tersimpan di satu browser saja; login demo bukan keamanan asli.
- Data naskah adalah contoh, bukan koleksi Museum Sonobudoyo.

## Menuju versi nyata dan APK
1. Backend + database (misal Supabase): akun, peran, penyimpanan gambar.
2. Model OCR aksara Jawa (dilatih dengan data berlabel dari filolog), lalu AI penerjemah lewat server; kunci API jangan ditaruh di aplikasi.
3. Asisten AI yang menjawab berdasarkan naskah terverifikasi.
4. Hosting HTTPS, tambah service worker dan ikon, bungkus jadi APK dengan Capacitor atau PWABuilder.
5. Perjanjian resmi dengan museum untuk hak pindai dan publikasi.

## Memindai naskah dengan AI (nyata)

Situs ini butuh server kecil untuk membaca foto aksara Jawa. Server memanggil model Claude yang bisa membaca gambar, lalu mengembalikan aksara Jawa, alih aksara Latin, terjemahan Indonesia dan Inggris. Bagian yang tidak pasti ditandai `[[ ]]` dan tampil kuning untuk diperiksa filolog.

1. Pasang Node.js 18 atau lebih baru.
2. Buka terminal di folder `sonoaksa`.
3. Atur kunci API lalu jalankan:
   - Mac/Linux: `ANTHROPIC_API_KEY=kunci_kamu node server.js`
   - Windows PowerShell: `$env:ANTHROPIC_API_KEY="kunci_kamu"; node server.js`
4. Buka `http://localhost:3000` (bukan membuka index.html langsung). Kamera juga hanya bisa dipakai lewat alamat ini.

Coba tanpa kunci: `MOCK=1 node server.js` memberi hasil contoh tetap, bukan hasil AI.
Model bisa diganti lewat `ANTHROPIC_MODEL`. Hasil AI tetap draf: wajib diverifikasi filolog sebelum terbit.

## Tanya Aksa (asisten AI)
Tombol Tanya Aksa di pojok kanan bawah punya kolom pertanyaan dengan tombol kirim (atau tekan Enter). Pertanyaan dikirim ke server (`/api/tanya`) yang memanggil Claude dengan kunci API yang sama seperti pemindaian, jadi jalankan lewat `node server.js` dan buka `http://localhost:3000`. Tanpa server atau kunci, asisten memakai kamus kecil tanpa penanda. Batas pertanyaan per alamat IP: `BATAS_TANYA_PER_JAM` (default 60). Tanya Aksa tidak tampil di halaman login, back office, dan ruang filolog.
