# Backend Google Apps Script — Portal Internal

Arsitektur backend dipisah per komponen agar rapi dan mudah dikelola di Google Apps Script:

| File | Tanggung Jawab |
| --- | --- |
| `Code.gs` | Router utama `doGet` & `doPost` |
| `Config.gs` | Skema kolom 9 sheet, helper CRUD Sheets, upload Drive Base64, dan `setupDatabase()` |
| `Auth.gs` | Login (`username`/`nip` + `password`), ambil & update profil |
| `Layanan.gs` | Dashboard, Riwayat, ATK, Peminjaman/Pengembalian Barang, Mobil Kantor, Perjalanan & Laporan Dinas |
| `Admin.gs` | Monitoring Admin, Approval Dinas (+ template WA), Master Data (`mobil`/`barang`/`users`), Konfigurasi |

## Struktur Kolom Google Sheets (`SCHEMA` di `Config.gs`)

1. **`Users`**: `id`, `username`, `nip`, `nama`, `email`, `jabatan`, `divisi`, `no_hp`, `password`, `role`, `status`, `created_at`
2. **`Master_Barang`**: `id`, `kode`, `nama_barang`, `kategori`, `stok`, `satuan`, `status`, `updated_at`
3. **`Master_Mobil`**: `id`, `plat_nomor`, `nama_mobil`, `tahun`, `km_terakhir`, `status`, `updated_at`
4. **`Penerimaan_ATK`**: `id`, `user_id`, `nama_user`, `barang`, `jumlah`, `satuan`, `pemberi`, `catatan`, `foto_url`, `tanggal`, `status`, `created_at`
5. **`Peminjaman_Barang`**: `id`, `user_id`, `nama_user`, `barang`, `jumlah`, `tgl_pinjam`, `tgl_kembali`, `keperluan`, `foto_awal_url`, `kondisi_kembali`, `penerima_kembali`, `catatan_kembali`, `foto_kembali_url`, `tgl_dikembalikan`, `status`, `created_at`
6. **`Mobil_Kantor`**: `id`, `user_id`, `nama_user`, `mobil`, `plat_nomor`, `tgl_pinjam`, `jam_pinjam`, `tujuan`, `keperluan`, `km_awal`, `foto_awal_url`, `km_akhir`, `bbm_akhir`, `kondisi_akhir`, `catatan_kembali`, `foto_akhir_url`, `tgl_kembali`, `status`, `created_at`
7. **`Perjalanan_Dinas`**: `id`, `user_id`, `nama_user`, `no_surat`, `jenis`, `tujuan`, `tgl_berangkat`, `tgl_pulang`, `keperluan`, `estimasi_biaya`, `status`, `approved_by`, `approved_at`, `catatan_admin`, `created_at`
8. **`Laporan_Dinas`**: `id`, `dinas_id`, `user_id`, `nama_user`, `dasar_surat_tugas`, `dasar_undangan`, `laporan_tanggal`, `laporan_tujuan`, `anggota_tim`, `kegiatan`, `tindak_lanjut`, `lampiran_url`, `status`, `created_at`
9. **`Konfigurasi`**: `key`, `value`, `deskripsi`, `updated_at`

## Cara Setup & Deploy

1. Buat Google Spreadsheet baru, lalu buka **Extensions → Apps Script**.
2. Buat file `.gs` sesuai daftar di atas (`Code.gs`, `Config.gs`, `Auth.gs`, `Layanan.gs`, `Admin.gs`) dan salin isinya.
3. Pilih fungsi **`setupDatabase`** di `Config.gs`, lalu klik **Run** (izinkan akses Sheets & Drive). Ini otomatis membuat 9 sheet + header + data awal (`pahriady` / `123456` dan `admin` / `admin123`).
4. Klik **Deploy → New deployment → Web app**:
   - **Execute as**: `Me`
   - **Who has access**: `Anyone`
5. Salin URL `/exec` untuk dihubungkan ke frontend GitHub Pages.
