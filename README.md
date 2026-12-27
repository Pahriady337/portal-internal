# Portal Internal

Aplikasi layanan internal karyawan berbasis web mobile-first (**Frontend di GitHub Pages** + **Backend di Google Apps Script & Google Sheets**).

## Struktur Folder

- `index.html` — Preview Hub (bingkai mobile `390px` + navigasi antar layar)
- `login.html`, `dashboard.html`, `layanan.html`, `riwayat.html`, `pengaturan.html` — Halaman utama karyawan
- `bukti-penerimaan-atk.html`, `form-peminjaman-barang.html`, `form-pengembalian-barang.html`, `form-peminjaman-mobil-kantor.html`, `form-pengembalian-mobil-kantor.html`, `perjalanan-dinas.html`, `laporan-dinas.html` — Form & operasional
- `portal-admin-*.html` — Halaman Portal Admin (Monitoring, Approval Dinas, Master Data, Konfigurasi)
- `backend/` — Komponen Google Apps Script (`Code.gs`, `Config.gs`, `Auth.gs`, `Layanan.gs`, `Admin.gs`)

## Cara Menjalankan Lokal

```bash
python -m http.server 8080
```

Buka `http://localhost:8080` di browser.

## Setup Backend

Lihat panduan lengkap di [backend/README.md](backend/README.md).
