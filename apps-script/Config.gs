/**
 * EMBEGEH — Aplikasi pengelola 6 UD
 * Konfigurasi & skema database
 */

var APP = {
  NAMA: 'EMBEGEH',
  VERSI: '2026-12-19.8',          // naikkan bersama App.VERSI_SERVER di docs/js/core.js
  FOLDER: 'EMBEGEH',          // folder utama di Google Drive
  DB_NAMA: 'DB_Utama',
  MAKS_SESI: 100,             // jumlah perangkat login yang diingat (sesi tidak kedaluwarsa)
  MAKS_GAGAL_LOGIN: 5,
  KUNCI_LOGIN_DETIK: 5 * 60,
  SIMPAN_BACKUP: 8,           // jumlah backup mingguan yang disimpan
  SUMBER_LAMA: '1GacmaaE5DfdLljYYlJClM8Ed3VqacplvHe59NU_V9TU' // spreadsheet INVENTORY lama
};

// Urutan kolom setiap sheet. Semua sel disimpan sebagai teks biasa.
var SKEMA = {
  Users: ['id', 'username', 'nama', 'salt', 'hash', 'aktif', 'dibuat'],
  UD: ['id', 'nama', 'kode', 'baris1', 'baris2', 'desainNota', 'templateId', 'logoId',
       'jamMulai', 'jamSelesai', 'notaMode', 'notaPrefix', 'notaDigit', 'notaBerikut',
       'prefixInv', 'noInvBerikut', 'digitInv', 'tenggatHari', 'urut', 'aktif'],
  Kategori: ['id', 'nama'],
  Satuan: ['id', 'nama'],
  Barang: ['id', 'nama', 'kategoriId', 'satuanId', 'udId', 'harga', 'stok', 'stokMin', 'aktif'],
  Pelanggan: ['id', 'nama', 'alamat', 'telp', 'aktif'],
  Transaksi: ['id', 'jenis', 'grup', 'udId', 'pelangganId', 'tanggal', 'jam', 'tenggat',
              'noNota', 'noInv', 'totalQty', 'total', 'catatan', 'oleh', 'dibuat', 'diubah'],
  Detail: ['id', 'trxId', 'urut', 'barangId', 'nama', 'qty', 'satuan', 'harga', 'subtotal'],
  Realisasi: ['id', 'jenis', 'tanggalPo', 'tanggalDis', 'pelangganId', 'udIds', 'catatan', 'totalQty', 'total',
              'trxIds', 'sidik', 'fileId', 'namaFile', 'oleh', 'dibuat'],
  RealisasiDetail: ['id', 'realId', 'urut', 'barangId', 'nama', 'qty', 'satuan', 'harga', 'subtotal', 'udId'],
  Arsip_Index: ['bulan', 'fileId', 'jumlahTrx', 'dibuat'],
  Rekap: ['bulan', 'udId', 'jumlahTrx', 'totalQty', 'omzet', 'diubah'],
  Pengaturan: ['kunci', 'nilai']
};

// Sheet yang ikut ke file arsip bulanan
var SHEET_ARSIP = ['Transaksi', 'Detail'];

// Jenis transaksi
var JENIS = { KELUAR: 'KELUAR', MASUK: 'MASUK', OPNAME: 'OPNAME' };

// Data awal 6 UD (bisa diubah di aplikasi: Pengaturan → UD)
var UD_AWAL = [
  { id: 'UD1', nama: 'UD. NAJIYAH', kode: 'NAJIYAH',
    baris1: 'JUAL AYAM DAN TELUR AYAM, DSB',
    baris2: 'Jl. Guru Halimah No. 48 Sukaraja-Praya Timur',
    desainNota: 'NAJIYAH', templateId: '1zQmZ74gwChlLGybxmPtMmM3jjvBjbLJawq-3F0Kf02s' },
  { id: 'UD2', nama: 'UD. NABILA', kode: 'NABILA',
    baris1: 'Montong kirik, Des.Montong Beter, Kec.Sakra Barat, Kab.Lombok Timur',
    baris2: 'Selamat Datang Di Toko Kami',
    desainNota: 'NABILA', templateId: '1k8zihUYqKdgUIYDinWoEW0LYsO9OFLfsQErXqVGDbYQ',
    logoId: '1PjDWcy4Z8CEA8fhdOHcnzPscMn_N0HZ2' },
  { id: 'UD3', nama: 'UD. JANNATUN NAIM', kode: 'JANNATUNNAIM',
    baris1: 'Montong Kirik-Desa Montong Beter-Sakra Barat-Lombok Timur',
    baris2: 'ADMIN-JANNATUNNAIM',
    desainNota: 'JANNATUNNAIM', templateId: '1d0bn-UnP4N89tgf_sytv4QFYq1uC20t02946qCqiFoA' },
  { id: 'UD4', nama: 'UD. HIKAM', kode: 'HIKAM', baris1: '', baris2: '',
    desainNota: '', templateId: '1_OvS3XCe3cvAkuVj5a4DYIUJZTEss6NHbflwVHFR-Vc' },
  { id: 'UD5', nama: 'UD. DIMPIL FARM', kode: 'DIMPIL', baris1: '', baris2: '',
    desainNota: '', templateId: '1pCk6So5c8l6M9wD5dmhEXuRGHyS93nb-eERD2rF3FJc' },
  { id: 'UD6', nama: 'UD. PADIMAS FARM MUJUR', kode: 'PADIMAS', baris1: '', baris2: '',
    desainNota: '', templateId: '1GZB0kRWcDbbbB2HaMMAZPrzkU9sVvPY0ey5LmtVIHkQ' }
];

var UD_DEFAULT = {
  jamMulai: '09:00', jamSelesai: '21:00',
  prefixInv: '', noInvBerikut: '1', digitInv: '6',
  tenggatHari: '2', aktif: 'TRUE'
};

// Mode nomor nota per UD:
//  BERSAMA  : ikut satu urutan bersama (NT-194, NT-195, ... dipakai bergantian antar UD)
//  OTOMATIS : urutan sendiri per UD (awalan + nomor, naik +1 per nota)
//  MANUAL   : diisi sendiri saat input penjualan
var MODE_NOTA = { BERSAMA: 'BERSAMA', OTOMATIS: 'OTOMATIS', MANUAL: 'MANUAL' };

// Urutan bersama (dipakai UD dengan mode BERSAMA)
var NOTA_AWAL = { prefix: 'NT-', berikutnya: '1' };

// Folder nota lama di Drive (dibaca saat migrasi untuk mencocokkan nomor nota)
var FOLDER_NOTA_LAMA = {
  UD1: '1HllkhA3U_qEvbkiCdsa2xg1s0fJgC9HV', // UD. NAJIYAH
  UD2: '1qGNzSKPG3jwlo8zY729_83Q1RTqnofdY', // UD. NABILA
  UD3: '1dH_nYy4D6M5GkRAoanQsv44XwL2KFe99'  // UD. JANNATUN NAIM
};

var PELANGGAN_AWAL = [
  { id: 'P1', nama: 'SPPG SUKARAJA 3',
    alamat: 'Darul Hijrah, Desa Sukaraja 3, Kec. Praya Timur, Lombok Tengah',
    telp: '+62 853 3888 5873', aktif: 'TRUE' }
];
