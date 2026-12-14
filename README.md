# Situs unduh KasKita

Landing page publik berbahasa Indonesia untuk KasKita: fitur lengkap, empat screenshot aplikasi versi 1.4.6 dan satu contoh PDF versi 1.4.7, galeri dengan zoom, panduan pemasangan, FAQ, dan unduhan APK asli. Disajikan di [https://kaskita.sookeystore.com](https://kaskita.sookeystore.com) lewat Cloudflare Workers (Static Assets). Kode aplikasi Android tetap privat.

## Menjalankan lokal

Gunakan Node.js 20+ dan Python 3.

```sh
npm test
npm run build
npm run dev
```

Buka `http://localhost:8788`.

## APK

APK berada di [GitHub Releases](https://github.com/halluboys/kaskita-web/releases/tag/v1.4.10), bukan di riwayat Git. GitHub menormalkan spasi nama aset menjadi titik (`KasKita.1.4.10.apk`); isi berkas sama persis dengan `KasKita 1.4.10.apk` yang ditandatangani.

`release.json` adalah sumber versi, URL unduh, ukuran, persyaratan Android, dan SHA-256. Kedua tombol unduh dan checksum dibuat dari metadata yang sama. Untuk memeriksa berkas APK lokal:

```sh
npm run verify-apk -- "/path/to/KasKita 1.4.10.apk"
```

Situs tidak membangun ulang atau menandatangani APK dan tidak menyimpan data pembukuan pengguna. Font Plus Jakarta Sans disertakan sesuai lisensi OFL di `public/fonts/OFL.txt`.

## Publikasi ke Cloudflare Workers

Konfigurasi ada di `wrangler.jsonc` dengan static assets (`./dist`) dan dua Custom Domain: `kaskita.sookeystore.com` untuk situs dan `kaskita.haluboy.org` untuk pengalihan permanen (301). Pengalihan mempertahankan path dan query URL. Cloudflare menyiapkan DNS dan sertifikat HTTPS untuk Custom Domain; tidak perlu membuat record DNS manual.

```sh
CLOUDFLARE_ACCOUNT_ID=... CLOUDFLARE_API_TOKEN=... npm run deploy
```

Perlu izin token: **Workers Scripts: Edit** pada akun Worker dan **Zone: Read** untuk kedua zona (`sookeystore.com` dan `haluboy.org`). Untuk menambahkan domain lewat dasbor, buka **Workers & Pages → kaskita-web → Settings → Domains & Routes → Add → Custom Domain**.
