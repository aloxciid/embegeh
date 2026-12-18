# EMBEGEH

Aplikasi pengelola **6 UD dalam satu aplikasi**: penjualan, stok gudang bersama, nota struk, invoice PDF, riwayat, laporan, arsip bulanan otomatis.

- **Server:** Google Apps Script (folder `apps-script/`)
- **Database:** Google Sheets di Google Drive (folder `EMBEGEH`)
- **Tampilan:** GitHub Pages (folder `docs/`), bisa dibuka di HP dan PC

## Fitur

| Fitur | Keterangan |
|---|---|
| Login | Satu role **Admin** (akses penuh). Tetap login sampai tombol **Keluar** ditekan (tidak ada batas waktu). Kunci 5 menit setelah 5x salah password |
| Penjualan | Barang dari beberapa UD boleh dicampur dalam satu input. Saat disimpan, otomatis **dipecah per UD**, masing-masing dengan nomor INV dan nota sendiri |
| Stok | Satu gudang bersama. Stok boleh minus. Ada **Stok Masuk** dan **Opname** (+/−) |
| Realisasi | Diambil **otomatis dari transaksi pada tanggal PO**: pilih jenis (keluar/masuk), pelanggan, dan centang UD. Barang yang sama digabung. Saat disimpan langsung menjadi PDF di folder Drive `EMBEGEH/Realisasi` (contoh `Realisasi_PO26DIS27_09_26.pdf`) dan **terkunci**. Bisa dilihat, dibagikan (WhatsApp, dll), dan diunduh. Untuk mengubah: hapus lalu buat baru. Bila transaksi sumber berubah, realisasi diberi tanda ⚠ |
| Nota struk 7,2 cm | Desain **NAJIYAH**, **NABILA**, **JANNATUN NAIM**, dibuat lewat Google Docs dengan kode nota lama, jadi huruf dan ukurannya sama persis. PDF tidak disimpan di Drive. UD lain tidak punya nota |
| Jam nota | Diacak dalam rentang jam per UD (misal 09:00–14:00), disimpan, dan bisa diedit |
| Invoice PDF | Memakai **template Google Docs** masing-masing UD. PDF dikirim langsung ke browser dan **tidak disimpan di Drive** |
| Riwayat | Lihat per bulan, cetak ulang nota/invoice, edit, hapus, termasuk transaksi yang sudah diarsip |
| Arsip | Setiap tanggal 1 pukul 01.00, transaksi bulan lalu dipindah ke `Arsip_YYYY-MM`, jadi aplikasi tetap cepat |
| Backup | Salinan database otomatis setiap Minggu (disimpan 8 terakhir) |
| Migrasi | Data lama dari spreadsheet INVENTORY dipindahkan sekali jalan, tanpa mengubah file lama |

## Cara memasang

### 1. Apps Script (server)

1. Buka <https://script.google.com>, lalu klik **New project** dan beri nama `EMBEGEH`.
2. Klik ⚙️ **Project Settings** dan centang **Show "appsscript.json" manifest file in editor**.
3. Kembali ke **Editor**, lalu buat file-file berikut. Salin isinya dari folder `apps-script/`:
   `Config.gs`, `Db.gs`, `Auth.gs`, `Code.gs`, `Master.gs`, `Transaksi.gs`, `Realisasi.gs`, `Nota.gs`, `Invoice.gs`, `Arsip.gs`, `Setup.gs`, `Migrasi.gs`.
   Ganti juga isi `appsscript.json`. File `Code.gs` bawaan boleh ditimpa.
4. Di dropdown fungsi, pilih **`setup`** lalu klik **▶ Run**. Izinkan akses saat diminta (Review permissions → pilih akun → Advanced → Go to EMBEGEH → Allow).
   Fungsi ini membuat folder `EMBEGEH` di Drive, database, 6 UD, pelanggan SPPG Sukaraja 3, akun **admin / admin123**, dan jadwal otomatis.
5. Pilih **`migrasi`** lalu klik **▶ Run** **sekali saja** untuk memindahkan data lama. Hasilnya bisa dilihat di *Execution log*.
6. Klik **Deploy → New deployment → ⚙️ Web app**:
   - *Execute as*: **Me**
   - *Who has access*: **Anyone**
   - Klik **Deploy**, lalu salin **Web app URL** (berakhiran `/exec`).

### Mengulang setup & migrasi dari awal

Kalau ingin memulai lagi dari nol (misalnya setelah kode diperbarui), jalankan berurutan di editor Apps Script:
1. **`mulaiUlangDariNol`**: folder `EMBEGEH` lama (database, arsip, PDF realisasi) dipindah ke Sampah Drive. Spreadsheet INVENTORY lama dan template invoice tidak disentuh.
2. **`setup`**
3. **`migrasi`**: nomor nota lama dicocokkan otomatis dari folder nota di Drive, dan nomor nota berikutnya melanjutkan nomor NT terakhir.
4. Login ulang di aplikasi.

### 2. GitHub Pages (tampilan)

1. Di repo ini, ubah `docs/js/config.js` dan isi `API_URL` dengan URL Web App tadi.
2. Buka **Settings → Pages**, lalu atur *Source*: **Deploy from a branch**, *Branch*: **main**, folder **/docs**, dan klik **Save**.
3. Setelah 1–2 menit, buka `https://<username>.github.io/embegeh/`.

### 3. Setelah login pertama

1. **Pengaturan → Akun Saya:** ganti password admin.
2. **Pengaturan → UD:**
   - **Nomor nota** per UD, pilih salah satu: **ikut urutan bersama** (NT-…, melanjutkan dari migrasi), **otomatis per UD** (awalan, mulai dari, jumlah digit), atau **isi sendiri saat penjualan**.
   - **No. INV**: acak 6 digit dan berbeda per UD, lalu naik satu per invoice. Ada tombol **🎲 Acak nomor INV semua UD**.
   - Atur **rentang jam nota**.
3. Periksa **Barang** dan **Riwayat** hasil migrasi.

## Memperbarui aplikasi

- **Kode `.gs` berubah:** salin ulang file yang berubah, lalu buka **Deploy → Manage deployments → ✏️ → Version: New version → Deploy**. URL tidak berubah.
- **Kode `docs/` berubah:** cukup push ke GitHub. **Jangan timpa `docs/js/config.js`** dengan versi berisi URL contoh.

## Template invoice

Template Docs lama tetap dipakai apa adanya. Tag yang dikenali:

- **Baris barang** (baris tabel yang memuat `{{Nama Barang}}`, otomatis digandakan sebanyak jumlah barang):
  `{{No}}` `{{Nama Barang}}` `{{QtySat}}` `{{Jumlah}}` `{{Satuan}}` `{{Harga}}` `{{Total}}`
- **Di mana saja:** `{{INV}}` `{{TANGGAL}}` `{{TENGGAT}}` `{{SUBTOTAL}}` `{{TERBILANG}}` `{{NOTA}}` `{{JAM}}` `{{CATATAN}}`
- **Data pelanggan** (opsional): `{{PELANGGAN}}` `{{ALAMAT_PELANGGAN}}` `{{TELP_PELANGGAN}}`.
  Saat ini nama "SPPG Sukaraja 3" ditulis langsung di template. Kalau ingin invoice untuk pelanggan lain, ganti teks itu dengan tag di atas.

## Struktur data (DB_Utama)

`Users`, `UD`, `Kategori`, `Satuan`, `Barang`, `Pelanggan`, `Transaksi`, `Detail`, `Realisasi`, `RealisasiDetail`, `Arsip_Index`, `Rekap`, `Pengaturan`.
Semua sel disimpan sebagai teks. **Jangan mengedit sheet secara manual** kecuali benar-benar perlu, dan jangan menghapus file `Arsip_…`.

## Pengujian (untuk pengembang)

```bash
node tests/backend.test.js   # backend dengan layanan Google tiruan
node tests/e2e.js            # tampilan di browser (butuh Playwright)
```
