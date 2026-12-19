/**
 * EMBEGEH — SEMUA KODE SERVER DALAM SATU FILE
 * File ini dibuat otomatis dari folder apps-script/. Salin seluruh isinya ke Code.gs di Apps Script.
 */

// ======================================================================
// Config.gs
// ======================================================================
/**
 * EMBEGEH — Aplikasi pengelola 6 UD
 * Konfigurasi & skema database
 */

var APP = {
  NAMA: 'EMBEGEH',
  VERSI: '2026-12-19.9',          // naikkan bersama App.VERSI_SERVER di docs/js/core.js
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

// ======================================================================
// Db.gs
// ======================================================================
/**
 * Lapisan akses database (Google Sheets)
 * Semua nilai disimpan sebagai TEKS supaya Sheets tidak mengubah
 * tanggal, jam, atau nomor seperti "000077".
 */

var _ssCache = {};

function props_() {
  return PropertiesService.getScriptProperties();
}

function bukaSS_(id) {
  if (!_ssCache[id]) _ssCache[id] = SpreadsheetApp.openById(id);
  return _ssCache[id];
}

function dbUtama_() {
  var id = props_().getProperty('DB_ID');
  if (!id) throw new Error('Database belum di-setup. Jalankan fungsi setup di editor Apps Script.');
  return bukaSS_(id);
}

function tz_() {
  return Session.getScriptTimeZone() || 'Asia/Makassar';
}

/** Ubah nilai Date dari Sheets kembali ke teks sesuai jenis kolomnya. */
function normalNilai_(v, kolom) {
  if (v instanceof Date) {
    if (kolom === 'jam') return Utilities.formatDate(v, tz_(), 'HH:mm:ss');
    if (kolom === 'tanggal' || kolom === 'tenggat') return Utilities.formatDate(v, tz_(), 'yyyy-MM-dd');
    return Utilities.formatDate(v, tz_(), "yyyy-MM-dd'T'HH:mm:ss");
  }
  return v === null || v === undefined ? '' : v;
}

/** Baca seluruh sheet menjadi array objek. Setiap objek punya _row (nomor baris di sheet). */
function bacaTabel_(nama, ss) {
  ss = ss || dbUtama_();
  var sh = ss.getSheetByName(nama);
  if (!sh) throw new Error('Sheet "' + nama + '" tidak ditemukan. Jalankan setup.');
  var kolom = SKEMA[nama];
  var n = sh.getLastRow();
  var hasil = [];
  if (n < 2) return hasil;
  var vals = sh.getRange(2, 1, n - 1, kolom.length).getValues();
  for (var i = 0; i < vals.length; i++) {
    var o = { _row: i + 2 };
    var kosong = true;
    for (var j = 0; j < kolom.length; j++) {
      var v = normalNilai_(vals[i][j], kolom[j]);
      if (v !== '') kosong = false;
      o[kolom[j]] = typeof v === 'string' ? v : String(v);
    }
    if (!kosong) hasil.push(o);
  }
  return hasil;
}

function keBaris_(nama, o) {
  return SKEMA[nama].map(function (k) {
    var v = o[k];
    return v === undefined || v === null ? '' : String(v);
  });
}

function pastikanBaris_(sh, barisTerakhir) {
  var maks = sh.getMaxRows();
  if (barisTerakhir > maks) sh.insertRowsAfter(maks, barisTerakhir - maks);
}

/** Tambahkan banyak baris sekaligus (satu kali tulis). */
function tambahBaris_(nama, objs, ss) {
  if (!objs || !objs.length) return;
  ss = ss || dbUtama_();
  var sh = ss.getSheetByName(nama);
  var kol = SKEMA[nama].length;
  var mulai = sh.getLastRow() + 1;
  pastikanBaris_(sh, mulai + objs.length - 1);
  sh.getRange(mulai, 1, objs.length, kol)
    .setNumberFormat('@')
    .setValues(objs.map(function (o) { return keBaris_(nama, o); }));
}

function ubahBaris_(nama, row, o, ss) {
  ss = ss || dbUtama_();
  var sh = ss.getSheetByName(nama);
  sh.getRange(row, 1, 1, SKEMA[nama].length)
    .setNumberFormat('@')
    .setValues([keBaris_(nama, o)]);
}

/** Hapus beberapa baris (nomor baris sheet). Baris berurutan dihapus sekaligus. */
function hapusBaris_(nama, rows, ss) {
  if (!rows || !rows.length) return;
  ss = ss || dbUtama_();
  var sh = ss.getSheetByName(nama);
  // Google Sheets menolak menghapus SEMUA baris tak-beku: pastikan ada baris cadangan
  if (sh.getMaxRows() - rows.length < 2) sh.insertRowsAfter(sh.getMaxRows(), 5);
  var urut = rows.slice().sort(function (a, b) { return b - a; });
  var i = 0;
  while (i < urut.length) {
    var akhir = urut[i];
    var awal = akhir;
    while (i + 1 < urut.length && urut[i + 1] === awal - 1) { awal--; i++; }
    sh.deleteRows(awal, akhir - awal + 1);
    i++;
  }
}

/** Tulis ulang seluruh isi sheet (di bawah header) dengan objek yang diberikan. */
function tulisUlangTabel_(nama, objs, ss) {
  ss = ss || dbUtama_();
  var sh = ss.getSheetByName(nama);
  var kol = SKEMA[nama].length;
  var n = sh.getLastRow();
  if (n >= 2) sh.getRange(2, 1, n - 1, Math.max(kol, sh.getLastColumn())).clearContent();
  if (objs.length) {
    pastikanBaris_(sh, objs.length + 1);
    sh.getRange(2, 1, objs.length, kol)
      .setNumberFormat('@')
      .setValues(objs.map(function (o) { return keBaris_(nama, o); }));
  }
}

/**
 * Buat sheet dengan header bila belum ada.
 * Bila sheet dibuat oleh versi lama (urutan/nama kolom berbeda), data dipindahkan
 * otomatis ke urutan kolom baru berdasarkan NAMA kolom, tanpa kehilangan data.
 */
function siapkanSheet_(ss, nama) {
  var sh = ss.getSheetByName(nama);
  if (!sh) sh = ss.insertSheet(nama);
  var kolom = SKEMA[nama];
  var lastRow = sh.getLastRow(), lastCol = sh.getLastColumn();
  if (lastRow >= 2 && lastCol >= 1) {
    var lama = sh.getRange(1, 1, 1, lastCol).getValues()[0].map(function (x) { return String(x); });
    if (!headerSama_(lama, kolom) && lama.some(function (x) { return x; })) {
      var data = sh.getRange(2, 1, lastRow - 1, lastCol).getValues();
      var posisi = kolom.map(function (k) { return lama.indexOf(k); });
      var baru = data.map(function (r) {
        return posisi.map(function (p, i) { return p === -1 ? '' : String(normalNilai_(r[p], kolom[i])); });
      });
      sh.getRange(1, 1, lastRow, lastCol).clearContent();
      sh.getRange(2, 1, baru.length, kolom.length).setNumberFormat('@').setValues(baru);
      console.log('Struktur sheet ' + nama + ' diperbarui ke versi baru (' + baru.length + ' baris).');
    }
  }
  var header = sh.getRange(1, 1, 1, kolom.length);
  header.setValues([kolom]).setFontWeight('bold').setBackground('#e8eef7');
  sh.setFrozenRows(1);
  sh.getRange(1, 1, sh.getMaxRows(), kolom.length).setNumberFormat('@');
  return sh;
}

function headerSama_(lama, kolom) {
  for (var i = 0; i < Math.max(lama.length, kolom.length); i++) {
    if ((lama[i] || '') !== (kolom[i] || '')) return false;
  }
  return true;
}

/** Daftar sheet di DB utama yang strukturnya belum sesuai versi ini (perlu menjalankan setup). */
function skemaBeda_() {
  var cache = CacheService.getScriptCache();
  var kunci = 'skemaOk_' + APP.VERSI;
  if (cache.get(kunci)) return [];
  var ss = dbUtama_();
  var beda = [];
  Object.keys(SKEMA).forEach(function (nama) {
    var sh = ss.getSheetByName(nama);
    if (!sh) { beda.push(nama); return; }
    var lastCol = Math.max(sh.getLastColumn(), 1);
    var lama = sh.getRange(1, 1, 1, lastCol).getValues()[0].map(function (x) { return String(x); });
    if (!headerSama_(lama, SKEMA[nama])) beda.push(nama);
  });
  if (!beda.length) cache.put(kunci, '1', 21600);
  return beda;
}

// ---------- Pengaturan (key-value) ----------

function ambilPengaturan_() {
  var hasil = {};
  bacaTabel_('Pengaturan').forEach(function (r) { hasil[r.kunci] = r.nilai; });
  return hasil;
}

function setPengaturan_(kunci, nilai) {
  var rows = bacaTabel_('Pengaturan');
  for (var i = 0; i < rows.length; i++) {
    if (rows[i].kunci === kunci) {
      ubahBaris_('Pengaturan', rows[i]._row, { kunci: kunci, nilai: nilai });
      return;
    }
  }
  tambahBaris_('Pengaturan', [{ kunci: kunci, nilai: nilai }]);
}

// ---------- Utilitas umum ----------

function num_(v) {
  if (v === '' || v === null || v === undefined) return 0;
  var n = Number(String(v).replace(',', '.'));
  return isNaN(n) ? 0 : n;
}

function bulat_(n) {
  return Math.round(n * 100) / 100;
}

function idBaru_(rows, prefix) {
  var maks = 0;
  rows.forEach(function (r) {
    var m = String(r.id || '').match(new RegExp('^' + prefix + '(\\d+)$'));
    if (m) maks = Math.max(maks, Number(m[1]));
  });
  return prefix + (maks + 1);
}

function acak_(n) {
  var s = '';
  var huruf = 'abcdefghijklmnopqrstuvwxyz0123456789';
  for (var i = 0; i < n; i++) s += huruf.charAt(Math.floor(Math.random() * huruf.length));
  return s;
}

function sekarangIso_() {
  return Utilities.formatDate(new Date(), tz_(), "yyyy-MM-dd'T'HH:mm:ss");
}

function hariIni_() {
  return Utilities.formatDate(new Date(), tz_(), 'yyyy-MM-dd');
}

function bulanIni_() {
  return Utilities.formatDate(new Date(), tz_(), 'yyyy-MM');
}

function tambahHari_(tgl, n) {
  var p = String(tgl).split('-');
  var d = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]) + Number(n || 0), 12);
  return Utilities.formatDate(d, tz_(), 'yyyy-MM-dd');
}

function cekTanggal_(t, label) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(t || ''))) throw new Error((label || 'Tanggal') + ' tidak valid.');
  return String(t);
}

function benar_(v) {
  return String(v).toUpperCase() === 'TRUE';
}

// ======================================================================
// Auth.gs
// ======================================================================
/**
 * Login berbasis token. Satu role: Admin (akses penuh).
 */

function hashPassword_(password, salt) {
  var teks = salt + '|' + password;
  var hasil = '';
  for (var i = 0; i < 300; i++) {
    var bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, teks + hasil);
    hasil = bytes.map(function (b) { return ('0' + (b & 0xff).toString(16)).slice(-2); }).join('');
  }
  return hasil;
}

function buatToken_() {
  return (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '');
}

function cariUser_(pred) {
  var rows = bacaTabel_('Users');
  for (var i = 0; i < rows.length; i++) if (pred(rows[i])) return rows[i];
  return null;
}

function userPublik_(u) {
  return { id: u.id, username: u.username, nama: u.nama, aktif: benar_(u.aktif), dibuat: u.dibuat };
}

function aksiLogin_(data) {
  var username = String(data.username || '').trim().toLowerCase();
  var password = String(data.password || '');
  if (!username || !password) throw new Error('Username dan password wajib diisi.');

  var cache = CacheService.getScriptCache();
  var kunciGagal = 'gagal_' + username;
  var gagal = Number(cache.get(kunciGagal) || 0);
  if (gagal >= APP.MAKS_GAGAL_LOGIN) {
    throw new Error('Terlalu banyak percobaan. Coba lagi 5 menit lagi.');
  }

  var u = cariUser_(function (r) { return r.username.toLowerCase() === username; });
  if (!u || hashPassword_(password, u.salt) !== u.hash) {
    cache.put(kunciGagal, String(gagal + 1), APP.KUNCI_LOGIN_DETIK);
    throw new Error('Username atau password salah.');
  }
  if (!benar_(u.aktif)) throw new Error('Akun ini dinonaktifkan.');

  cache.remove(kunciGagal);
  var token = buatToken_();
  simpanSesi_(token, u.id);
  return { token: token, user: userPublik_(u) };
}

// ---------- Sesi permanen ----------
// Sesi disimpan di Script Properties (tidak kedaluwarsa). Login berlaku terus
// sampai tombol Keluar ditekan, atau akun dinonaktifkan admin.
// Yang disimpan hanya hash token, bukan token aslinya.

function kunciSesi_(token) {
  var b = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(token));
  return 'sesi_' + b.map(function (x) { return ('0' + (x & 0xff).toString(16)).slice(-2); }).join('').slice(0, 40);
}

function simpanSesi_(token, userId) {
  var p = props_();
  p.setProperty(kunciSesi_(token), JSON.stringify({ u: userId, t: Date.now() }));
  // Batasi jumlah sesi tersimpan: buang yang paling lama tidak dipakai
  var semua = p.getProperties();
  var sesi = Object.keys(semua).filter(function (k) { return k.indexOf('sesi_') === 0; });
  if (sesi.length > APP.MAKS_SESI) {
    sesi.map(function (k) { var v = {}; try { v = JSON.parse(semua[k]); } catch (e) { /* rusak */ } return { k: k, t: v.t || 0 }; })
      .sort(function (a, b) { return a.t - b.t; })
      .slice(0, sesi.length - APP.MAKS_SESI)
      .forEach(function (x) { p.deleteProperty(x.k); });
  }
}

/** Periksa token. Sesi tidak kedaluwarsa. */
function cekSesi_(token) {
  if (!token) throw kesalahanSesi_();
  var kunci = kunciSesi_(token);
  var p = props_();
  var isi = p.getProperty(kunci);
  if (!isi) throw kesalahanSesi_();
  var s;
  try { s = JSON.parse(isi); } catch (e) { throw kesalahanSesi_(); }
  var u = cariUser_(function (r) { return r.id === s.u; });
  if (!u || !benar_(u.aktif)) {
    p.deleteProperty(kunci);
    throw kesalahanSesi_();
  }
  // catat waktu terakhir dipakai (paling sering sekali sehari, supaya ringan)
  if (Date.now() - (s.t || 0) > 24 * 60 * 60 * 1000) p.setProperty(kunci, JSON.stringify({ u: s.u, t: Date.now() }));
  return u;
}

function kesalahanSesi_() {
  var e = new Error('Anda sudah keluar. Silakan login lagi.');
  e.kode = 'SESI';
  return e;
}

function aksiLogout_(data, user, token) {
  props_().deleteProperty(kunciSesi_(token));
  return { ok: true };
}

function aksiGantiPassword_(data, user) {
  var lama = String(data.passwordLama || '');
  var baru = String(data.passwordBaru || '');
  if (hashPassword_(lama, user.salt) !== user.hash) throw new Error('Password lama salah.');
  if (baru.length < 6) throw new Error('Password baru minimal 6 karakter.');
  user.salt = buatToken_().slice(0, 16);
  user.hash = hashPassword_(baru, user.salt);
  ubahBaris_('Users', user._row, user);
  return { ok: true };
}

function aksiDaftarUser_() {
  return bacaTabel_('Users').map(userPublik_);
}

function aksiSimpanUser_(data, user) {
  var rows = bacaTabel_('Users');
  var username = String(data.username || '').trim().toLowerCase();
  var nama = String(data.nama || '').trim();
  if (!/^[a-z0-9._-]{3,30}$/.test(username)) throw new Error('Username 3–30 karakter: huruf kecil, angka, titik, strip.');
  if (!nama) throw new Error('Nama wajib diisi.');

  var sama = rows.filter(function (r) { return r.username.toLowerCase() === username && r.id !== data.id; });
  if (sama.length) throw new Error('Username sudah dipakai.');

  if (data.id) {
    var u = rows.filter(function (r) { return r.id === data.id; })[0];
    if (!u) throw new Error('Pengguna tidak ditemukan.');
    var aktif = data.aktif === false ? 'FALSE' : 'TRUE';
    if (aktif === 'FALSE') {
      if (u.id === user.id) throw new Error('Anda tidak bisa menonaktifkan akun sendiri.');
      var aktifLain = rows.filter(function (r) { return r.id !== u.id && benar_(r.aktif); });
      if (!aktifLain.length) throw new Error('Minimal harus ada satu admin aktif.');
    }
    u.username = username;
    u.nama = nama;
    u.aktif = aktif;
    if (data.password) {
      if (String(data.password).length < 6) throw new Error('Password minimal 6 karakter.');
      u.salt = buatToken_().slice(0, 16);
      u.hash = hashPassword_(String(data.password), u.salt);
    }
    ubahBaris_('Users', u._row, u);
    return userPublik_(u);
  }

  if (String(data.password || '').length < 6) throw new Error('Password minimal 6 karakter.');
  var salt = buatToken_().slice(0, 16);
  var baru = {
    id: idBaru_(rows, 'U'), username: username, nama: nama, salt: salt,
    hash: hashPassword_(String(data.password), salt), aktif: 'TRUE', dibuat: sekarangIso_()
  };
  tambahBaris_('Users', [baru]);
  return userPublik_(baru);
}

// ======================================================================
// Code.gs
// ======================================================================
/**
 * Pintu masuk API. Frontend (GitHub Pages) mengirim:
 *   POST { action, token, data, reqId }
 * dengan Content-Type text/plain (tanpa preflight CORS).
 */

// aksi: [fungsi, perluLogin, perluKunci(tulis)]
// Dibuat di dalam fungsi karena Apps Script memuat file satu per satu:
// fungsi dari file lain belum tentu ada saat file ini dimuat.
function rute_() {
  return {
    ping:            [function () { return { ok: true, app: APP.NAMA, versi: APP.VERSI, waktu: sekarangIso_() }; }, false, false],
    login:           [aksiLogin_, false, false],
    logout:          [aksiLogout_, true, false],
    bootstrap:       [aksiBootstrap_, true, false],
    gantiPassword:   [aksiGantiPassword_, true, true],
    daftarUser:      [aksiDaftarUser_, true, false],
    simpanUser:      [aksiSimpanUser_, true, true],

    simpanUD:        [aksiSimpanUD_, true, true],
    simpanNota:      [aksiSimpanNota_, true, true],
    acakInv:         [aksiAcakInv_, true, true],
    simpanBarang:    [aksiSimpanBarang_, true, true],
    simpanKategori:  [aksiSimpanKategori_, true, true],
    hapusKategori:   [aksiHapusKategori_, true, true],
    simpanSatuan:    [aksiSimpanSatuan_, true, true],
    hapusSatuan:     [aksiHapusSatuan_, true, true],
    simpanPelanggan: [aksiSimpanPelanggan_, true, true],

    daftarTransaksi: [aksiDaftarTransaksi_, true, false],
    simpanTransaksi: [aksiSimpanTransaksi_, true, true],
    hapusTransaksi:  [aksiHapusTransaksi_, true, true],
    invoicePdf:      [aksiInvoicePdf_, true, false],
    notaPdf:         [aksiNotaPdf_, true, false],

    daftarRealisasi: [aksiDaftarRealisasi_, true, false],
    pratinjauRealisasi: [aksiPratinjauRealisasi_, true, false],
    simpanRealisasi: [aksiSimpanRealisasi_, true, true],
    hapusRealisasi:  [aksiHapusRealisasi_, true, true],
    realisasiPdf:    [aksiRealisasiPdf_, true, false],

    ringkasan:       [aksiRingkasan_, true, false],
    laporan:         [aksiLaporan_, true, false],
    daftarArsip:     [aksiDaftarArsip_, true, false],
    tutupBulan:      [aksiTutupBulan_, true, true],
    backupSekarang:  [aksiBackupSekarang_, true, true]
  };
}

function doGet() {
  return jsonOut_({ ok: true, data: { app: APP.NAMA, pesan: 'API aktif. Gunakan aplikasi di GitHub Pages.' } });
}

function doPost(e) {
  var req;
  try {
    req = JSON.parse((e && e.postData && e.postData.contents) || '{}');
  } catch (err) {
    return jsonOut_({ ok: false, error: 'Permintaan tidak valid.' });
  }
  return jsonOut_(jalankan_(req));
}

function jalankan_(req) {
  var rute = rute_()[req.action];
  if (!rute) return { ok: false, error: 'Aksi tidak dikenal: ' + req.action };

  var cache = CacheService.getScriptCache();
  var kunciReq = req.reqId ? 'req_' + req.reqId : null;
  var lock = null;
  try {
    var user = null;
    if (rute[1]) user = cekSesi_(req.token);

    if (rute[2]) {
      // Anti-dobel: permintaan yang sama (reqId) dalam 15 menit mengembalikan hasil sebelumnya
      if (kunciReq) {
        var lama = cache.get(kunciReq);
        if (lama) return JSON.parse(lama);
      }
      lock = LockService.getScriptLock();
      if (!lock.tryLock(30000)) throw new Error('Server sedang sibuk, coba lagi sebentar.');
      if (kunciReq) {
        var lama2 = cache.get(kunciReq);
        if (lama2) return JSON.parse(lama2);
      }
    }

    var data = rute[0](req.data || {}, user, req.token);
    var hasil = { ok: true, data: data };
    if (rute[2] && kunciReq) {
      var teks = JSON.stringify(hasil);
      if (teks.length < 90000) cache.put(kunciReq, teks, 900);
    }
    return hasil;
  } catch (err) {
    return { ok: false, error: err.message || String(err), kode: err.kode || '' };
  } finally {
    if (lock) lock.releaseLock();
  }
}

function jsonOut_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

// ======================================================================
// Master.gs
// ======================================================================
/**
 * Data master: UD, barang, kategori, satuan, pelanggan.
 */

function udPublik_(r) {
  return {
    id: r.id, nama: r.nama, kode: r.kode, baris1: r.baris1, baris2: r.baris2,
    desainNota: r.desainNota, templateId: r.templateId, logoId: r.logoId,
    jamMulai: r.jamMulai, jamSelesai: r.jamSelesai,
    notaMode: MODE_NOTA[r.notaMode] ? r.notaMode : MODE_NOTA.BERSAMA, notaPrefix: r.notaPrefix,
    notaDigit: num_(r.notaDigit), notaBerikut: Math.max(1, Math.floor(num_(r.notaBerikut || 1))),
    prefixInv: r.prefixInv, noInvBerikut: num_(r.noInvBerikut), digitInv: num_(r.digitInv),
    tenggatHari: num_(r.tenggatHari), urut: num_(r.urut), aktif: benar_(r.aktif)
  };
}

function barangPublik_(r) {
  return {
    id: r.id, nama: r.nama, kategoriId: r.kategoriId, satuanId: r.satuanId, udId: r.udId,
    harga: num_(r.harga), stok: num_(r.stok), stokMin: r.stokMin === '' ? '' : num_(r.stokMin),
    aktif: r.aktif === '' ? true : benar_(r.aktif)
  };
}

function pelangganPublik_(r) {
  return { id: r.id, nama: r.nama, alamat: r.alamat, telp: r.telp, aktif: r.aktif === '' ? true : benar_(r.aktif) };
}

function aksiBootstrap_(data, user) {
  var p = ambilPengaturan_();
  return {
    user: userPublik_(user),
    ud: bacaTabel_('UD').map(udPublik_).sort(function (a, b) { return a.urut - b.urut; }),
    kategori: bacaTabel_('Kategori').map(function (r) { return { id: r.id, nama: r.nama }; }),
    satuan: bacaTabel_('Satuan').map(function (r) { return { id: r.id, nama: r.nama }; }),
    barang: bacaTabel_('Barang').map(barangPublik_),
    pelanggan: bacaTabel_('Pelanggan').map(pelangganPublik_),
    nota: pengaturanNota_(p),
    versiServer: APP.VERSI,
    skemaBeda: skemaBeda_(),
    bulanBelumDitutup: bulanBelumDitutup_(),
    bulanIni: bulanIni_(),
    hariIni: hariIni_(),
    migrasi: p.migrasiSelesai || ''
  };
}

function pengaturanNota_(p) {
  p = p || ambilPengaturan_();
  return {
    prefix: p.notaPrefix !== undefined ? p.notaPrefix : NOTA_AWAL.prefix,
    berikutnya: Math.floor(num_(p.notaBerikut || NOTA_AWAL.berikutnya))
  };
}

function aksiSimpanNota_(data) {
  var n = Math.floor(num_(data.berikutnya));
  if (n < 1) throw new Error('Nomor nota berikutnya minimal 1.');
  setPengaturan_('notaPrefix', String(data.prefix || ''));
  setPengaturan_('notaBerikut', String(n));
  return pengaturanNota_();
}

function aksiSimpanUD_(data) {
  var rows = bacaTabel_('UD');
  var nama = String(data.nama || '').trim();
  if (!nama) throw new Error('Nama UD wajib diisi.');
  var jamOk = /^\d{2}:\d{2}$/;
  if (!jamOk.test(data.jamMulai || '') || !jamOk.test(data.jamSelesai || '')) throw new Error('Format jam harus JJ:MM, contoh 09:00.');
  if (data.jamMulai >= data.jamSelesai) throw new Error('Jam mulai harus lebih awal dari jam selesai.');
  if (num_(data.noInvBerikut) < 1) throw new Error('No. INV berikutnya minimal 1.');
  var mode = MODE_NOTA[data.notaMode] ? data.notaMode : MODE_NOTA.BERSAMA;
  if (mode === MODE_NOTA.OTOMATIS && num_(data.notaBerikut) < 1) throw new Error('Nomor nota "dimulai dari" minimal 1.');
  // Nomor INV tidak boleh bertabrakan dengan urutan UD lain (jarak minimal 10.000)
  rows.forEach(function (x) {
    if (x.id === data.id || String(x.prefixInv || '') !== String(data.prefixInv || '')) return;
    if (Math.abs(num_(x.noInvBerikut) - num_(data.noInvBerikut)) < 10000) {
      throw new Error('No. INV terlalu dekat dengan nomor ' + x.nama + ' (' + x.noInvBerikut + '). Pilih nomor yang berjauhan supaya tidak pernah sama.');
    }
  });

  var r = data.id ? rows.filter(function (x) { return x.id === data.id; })[0] : null;
  if (data.id && !r) throw new Error('UD tidak ditemukan.');
  var o = r || { id: idBaru_(rows, 'UD'), urut: String(rows.length + 1) };
  o.nama = nama;
  o.kode = String(data.kode || '').trim();
  o.baris1 = String(data.baris1 || '').trim();
  o.baris2 = String(data.baris2 || '').trim();
  o.desainNota = String(data.desainNota || '');
  o.templateId = ekstrakIdDrive_(data.templateId);
  o.logoId = ekstrakIdDrive_(data.logoId);
  o.jamMulai = data.jamMulai;
  o.jamSelesai = data.jamSelesai;
  o.notaMode = mode;
  o.notaPrefix = String(data.notaPrefix || '');
  o.notaDigit = String(Math.max(0, Math.min(10, Math.floor(num_(data.notaDigit)))));
  o.notaBerikut = String(Math.max(1, Math.floor(num_(data.notaBerikut || 1))));
  o.prefixInv = String(data.prefixInv || '');
  o.noInvBerikut = String(Math.floor(num_(data.noInvBerikut)));
  o.digitInv = String(Math.max(0, Math.min(10, Math.floor(num_(data.digitInv)))));
  o.tenggatHari = String(Math.max(0, Math.floor(num_(data.tenggatHari))));
  o.aktif = data.aktif === false ? 'FALSE' : 'TRUE';
  if (r) ubahBaris_('UD', r._row, o); else tambahBaris_('UD', [o]);
  return udPublik_(o);
}

/** Terima ID atau link Google Docs, simpan ID-nya saja. */
function ekstrakIdDrive_(v) {
  v = String(v || '').trim();
  var m = v.match(/\/d\/([a-zA-Z0-9_-]{20,})/);
  return m ? m[1] : v;
}

function aksiSimpanBarang_(data) {
  var rows = bacaTabel_('Barang');
  var nama = String(data.nama || '').trim();
  if (!nama) throw new Error('Nama barang wajib diisi.');
  var dobel = rows.filter(function (r) { return r.nama.toLowerCase() === nama.toLowerCase() && r.id !== data.id; });
  if (dobel.length) throw new Error('Barang "' + nama + '" sudah ada.');

  var r = data.id ? rows.filter(function (x) { return x.id === data.id; })[0] : null;
  if (data.id && !r) throw new Error('Barang tidak ditemukan.');
  var o = r || { id: idBaru_(rows, 'BRG'), stok: String(num_(data.stok)) };
  o.nama = nama;
  o.kategoriId = String(data.kategoriId || '');
  o.satuanId = String(data.satuanId || '');
  o.udId = String(data.udId || '');
  o.harga = String(num_(data.harga));
  o.stokMin = data.stokMin === '' || data.stokMin === null || data.stokMin === undefined ? '' : String(num_(data.stokMin));
  o.aktif = data.aktif === false ? 'FALSE' : 'TRUE';
  if (r) ubahBaris_('Barang', r._row, o); else tambahBaris_('Barang', [o]);
  return barangPublik_(o);
}

function simpanSederhana_(sheet, prefix, data, label) {
  var rows = bacaTabel_(sheet);
  var nama = String(data.nama || '').trim();
  if (!nama) throw new Error('Nama ' + label + ' wajib diisi.');
  var dobel = rows.filter(function (r) { return r.nama.toLowerCase() === nama.toLowerCase() && r.id !== data.id; });
  if (dobel.length) throw new Error(label + ' "' + nama + '" sudah ada.');
  var r = data.id ? rows.filter(function (x) { return x.id === data.id; })[0] : null;
  if (data.id && !r) throw new Error(label + ' tidak ditemukan.');
  var o = r || { id: idBaru_(rows, prefix) };
  o.nama = nama;
  if (r) ubahBaris_(sheet, r._row, o); else tambahBaris_(sheet, [o]);
  return { id: o.id, nama: o.nama };
}

function hapusSederhana_(sheet, kolomBarang, id, label) {
  var dipakai = bacaTabel_('Barang').filter(function (b) { return b[kolomBarang] === id; });
  if (dipakai.length) throw new Error(label + ' masih dipakai oleh ' + dipakai.length + ' barang.');
  var r = bacaTabel_(sheet).filter(function (x) { return x.id === id; })[0];
  if (!r) throw new Error(label + ' tidak ditemukan.');
  hapusBaris_(sheet, [r._row]);
  return { ok: true };
}

function aksiSimpanKategori_(data) { return simpanSederhana_('Kategori', 'K', data, 'Kategori'); }
function aksiHapusKategori_(data) { return hapusSederhana_('Kategori', 'kategoriId', data.id, 'Kategori'); }
function aksiSimpanSatuan_(data) { return simpanSederhana_('Satuan', 'S', data, 'Satuan'); }
function aksiHapusSatuan_(data) { return hapusSederhana_('Satuan', 'satuanId', data.id, 'Satuan'); }

function aksiSimpanPelanggan_(data) {
  var rows = bacaTabel_('Pelanggan');
  var nama = String(data.nama || '').trim();
  if (!nama) throw new Error('Nama pelanggan wajib diisi.');
  var dobel = rows.filter(function (r) { return r.nama.toLowerCase() === nama.toLowerCase() && r.id !== data.id; });
  if (dobel.length) throw new Error('Pelanggan "' + nama + '" sudah ada.');
  var r = data.id ? rows.filter(function (x) { return x.id === data.id; })[0] : null;
  if (data.id && !r) throw new Error('Pelanggan tidak ditemukan.');
  var o = r || { id: idBaru_(rows, 'P') };
  o.nama = nama;
  o.alamat = String(data.alamat || '').trim();
  o.telp = String(data.telp || '').trim();
  o.aktif = data.aktif === false ? 'FALSE' : 'TRUE';
  if (r) ubahBaris_('Pelanggan', r._row, o); else tambahBaris_('Pelanggan', [o]);
  return pelangganPublik_(o);
}

/** Beri setiap UD nomor INV awal acak 6 digit dari blok berbeda (tidak akan pernah sama antar UD). */
function aksiAcakInv_() {
  var rows = bacaTabel_('UD');
  var acak = nomorInvAcak_(rows.length);
  rows.forEach(function (u, i) {
    u.noInvBerikut = String(acak[i]);
    if (!u.digitInv || num_(u.digitInv) < 6) u.digitInv = '6';
    ubahBaris_('UD', u._row, u);
  });
  return bacaTabel_('UD').map(udPublik_);
}

// ======================================================================
// Transaksi.gs
// ======================================================================
/**
 * Transaksi:
 *  - KELUAR : penjualan. Satu input boleh berisi barang dari beberapa UD,
 *             server memecahnya menjadi satu transaksi per UD (nomor INV/nota sendiri-sendiri).
 *  - MASUK  : stok masuk ke gudang bersama.
 *  - OPNAME : penyesuaian stok (qty boleh plus/minus).
 * Stok boleh minus.
 */

/** Di file mana data bulan ini berada (DB utama atau file arsip). */
function lokasiBulan_(bulan) {
  var idx = bacaTabel_('Arsip_Index').filter(function (r) { return r.bulan === bulan; })[0];
  if (idx) return { ss: bukaSS_(idx.fileId), arsip: true, fileId: idx.fileId };
  return { ss: dbUtama_(), arsip: false };
}

function trxPublik_(t, items) {
  return {
    id: t.id, jenis: t.jenis, grup: t.grup, udId: t.udId, pelangganId: t.pelangganId,
    tanggal: t.tanggal, jam: t.jam, tenggat: t.tenggat, noNota: t.noNota, noInv: t.noInv,
    totalQty: num_(t.totalQty), total: num_(t.total), catatan: t.catatan, oleh: t.oleh,
    dibuat: t.dibuat, diubah: t.diubah,
    items: (items || []).sort(function (a, b) { return num_(a.urut) - num_(b.urut); }).map(function (d) {
      return { barangId: d.barangId, nama: d.nama, qty: num_(d.qty), satuan: d.satuan, harga: num_(d.harga), subtotal: num_(d.subtotal) };
    })
  };
}

/** Semua transaksi pada bulan tertentu, lengkap dengan detailnya. */
function bacaBulan_(bulan) {
  var lok = lokasiBulan_(bulan);
  var trx = bacaTabel_('Transaksi', lok.ss).filter(function (t) { return String(t.tanggal).slice(0, 7) === bulan; });
  var ids = {};
  trx.forEach(function (t) { ids[t.id] = []; });
  bacaTabel_('Detail', lok.ss).forEach(function (d) { if (ids[d.trxId]) ids[d.trxId].push(d); });
  return { lok: lok, trx: trx, detail: ids };
}

function aksiDaftarTransaksi_(data) {
  var bulan = String(data.bulan || bulanIni_());
  if (!/^\d{4}-\d{2}$/.test(bulan)) throw new Error('Bulan tidak valid.');
  var b = bacaBulan_(bulan);
  var hasil = b.trx.map(function (t) { return trxPublik_(t, b.detail[t.id]); });
  hasil.sort(function (a, b2) {
    return (b2.tanggal + b2.jam + b2.dibuat).localeCompare(a.tanggal + a.jam + a.dibuat);
  });
  return { bulan: bulan, arsip: b.lok.arsip, transaksi: hasil };
}

// ---------- Simpan ----------

function aksiSimpanTransaksi_(data, user) {
  var jenis = String(data.jenis || '');
  if (!JENIS[jenis]) throw new Error('Jenis transaksi tidak valid.');
  var tanggal = cekTanggal_(data.tanggal);
  var items = normalItems_(data.items, jenis);

  if (data.id) {
    var u = ubahTransaksi_(data, jenis, tanggal, items, user);
    return { transaksi: u.utama ? [u.utama] : [], pindahan: u.pindahan, dihapus: !u.utama };
  }

  if (jenis === JENIS.KELUAR) return { transaksi: buatKeluar_(data, tanggal, items, user) };

  var t2 = {
    id: idTrx_(tanggal), jenis: jenis, grup: '', udId: String(data.udId || ''),
    pelangganId: '', tanggal: tanggal, jam: Utilities.formatDate(new Date(), tz_(), 'HH:mm:ss'),
    tenggat: '', noNota: '', noInv: '', catatan: String(data.catatan || ''),
    oleh: user.nama, dibuat: sekarangIso_(), diubah: ''
  };
  return { transaksi: [tulisTrxBaru_(t2, items)] };
}

/** Nomor nota untuk transaksi baru sesuai mode UD. nota = urutan bersama (diubah di tempat). */
function nomorNotaBaru_(ud, nota, notaManual) {
  var mode = MODE_NOTA[ud.notaMode] ? ud.notaMode : MODE_NOTA.BERSAMA;
  if (mode === MODE_NOTA.MANUAL) return String((notaManual || {})[ud.id] || '').trim();
  if (mode === MODE_NOTA.OTOMATIS) return String(ud.notaPrefix || '') + pad_(Math.max(1, Math.floor(num_(ud.notaBerikut || 1))), num_(ud.notaDigit));
  return nota.prefix + (nota.berikutnya++);
}

/** Buat transaksi penjualan baru, dipecah per UD. Dipakai juga oleh Realisasi. */
function buatKeluar_(data, tanggal, items, user) {
  var grupUd = {};
  var urutanUd = [];
  items.forEach(function (it) {
    // UD mengikuti pilihan di form (kosong = Tanpa UD, dipilih nanti lewat Edit)
    var udId = it.udId || '';
    // UD boleh kosong: disimpan sebagai transaksi "Tanpa UD", UD dipilih nanti lewat Edit di Riwayat
    if (!grupUd[udId]) { grupUd[udId] = []; urutanUd.push(udId); }
    grupUd[udId].push(it);
  });
  var udRows = bacaTabel_('UD');
  var nota = pengaturanNota_();
  var notaAwal = nota.berikutnya;
  var grup = data.grup || (urutanUd.length > 1 ? 'G' + Utilities.formatDate(new Date(), tz_(), 'yyMMddHHmmss') + acak_(3) : '');
  var dibuat = [];
  urutanUd.forEach(function (udId) {
    if (!udId) {
      // Tanpa UD: belum ada nomor INV & nota (diberikan saat dipindah ke UD lewat Edit)
      dibuat.push(tulisTrxBaru_({
        id: idTrx_(tanggal), jenis: JENIS.KELUAR, grup: grup, udId: '',
        pelangganId: String(data.pelangganId || ''), tanggal: tanggal, jam: jamAcak_('09:00', '21:00'),
        tenggat: data.tenggat ? cekTanggal_(data.tenggat, 'Tenggat') : tambahHari_(tanggal, 2),
        noNota: '', noInv: '', catatan: String(data.catatan || ''), oleh: user.nama, dibuat: sekarangIso_(), diubah: ''
      }, grupUd[udId]));
      return;
    }
    var ud = udRows.filter(function (u) { return u.id === udId; })[0];
    if (!ud) throw new Error('UD ' + udId + ' tidak ditemukan.');
    var t = {
      id: idTrx_(tanggal), jenis: JENIS.KELUAR, grup: grup, udId: udId,
      pelangganId: String(data.pelangganId || ''), tanggal: tanggal,
      jam: jamAcak_(ud.jamMulai, ud.jamSelesai),
      tenggat: data.tenggat ? cekTanggal_(data.tenggat, 'Tenggat') : tambahHari_(tanggal, ud.tenggatHari),
      noNota: nomorNotaBaru_(ud, nota, data.notaManual),
      noInv: ud.prefixInv + pad_(Math.floor(num_(ud.noInvBerikut)), num_(ud.digitInv)),
      catatan: String(data.catatan || ''), oleh: user.nama, dibuat: sekarangIso_(), diubah: ''
    };
    ud.noInvBerikut = String(Math.floor(num_(ud.noInvBerikut)) + 1);
    if (ud.notaMode === MODE_NOTA.OTOMATIS) ud.notaBerikut = String(Math.max(1, Math.floor(num_(ud.notaBerikut || 1))) + 1);
    ubahBaris_('UD', ud._row, ud);
    dibuat.push(tulisTrxBaru_(t, grupUd[udId]));
  });
  if (nota.berikutnya !== notaAwal) setPengaturan_('notaBerikut', String(nota.berikutnya));
  return dibuat;
}

function normalItems_(items, jenis) {
  if (!items || !items.length) throw new Error('Belum ada barang.');
  return items.map(function (it, i) {
    var qty = bulat_(num_(it.qty));
    var nama = String(it.nama || '').trim();
    if (!nama) throw new Error('Nama barang baris ' + (i + 1) + ' kosong.');
    if (jenis === JENIS.OPNAME ? qty === 0 : qty <= 0) throw new Error('Jumlah "' + nama + '" tidak valid.');
    var harga = num_(it.harga);
    return {
      barangId: String(it.barangId || ''), nama: nama, qty: qty, satuan: String(it.satuan || ''),
      harga: harga, subtotal: bulat_(qty * harga), udId: String(it.udId || '')
    };
  });
}

function tulisTrxBaru_(t, items) {
  var bulan = t.tanggal.slice(0, 7);
  var lok = lokasiBulan_(bulan);
  hitungTotal_(t, items);
  var detail = items.map(function (it, i) {
    return { id: t.id + '-' + (i + 1), trxId: t.id, urut: i + 1, barangId: it.barangId, nama: it.nama,
             qty: it.qty, satuan: it.satuan, harga: it.harga, subtotal: it.subtotal };
  });
  tambahBaris_('Transaksi', [t], lok.ss);
  tambahBaris_('Detail', detail, lok.ss);
  terapkanStok_(t.jenis, detail, 1);
  if (lok.arsip) hitungRekap_(bulan);
  return trxPublik_(t, detail);
}

function hitungTotal_(t, items) {
  var q = 0, tot = 0;
  items.forEach(function (it) { q += it.qty; tot += it.subtotal; });
  t.totalQty = bulat_(q);
  t.total = bulat_(tot);
}

/**
 * Edit transaksi. Untuk penjualan, barang boleh dipindah ke UD lain (pilih UD per barang):
 *  - barang dikeluarkan dari transaksi ini,
 *  - dimasukkan ke transaksi UD tujuan pada tanggal yang sama (yang dibuat bersamaan / grup sama,
 *    kalau tidak ada: transaksi terakhir UD itu untuk pelanggan yang sama), barang yang sama digabung,
 *  - kalau UD tujuan belum punya transaksi di tanggal itu → dibuat transaksi baru (nomor INV & nota baru),
 *  - kalau transaksi ini jadi kosong → dihapus.
 * Stok total tidak berubah karena barang tetap terjual.
 */
function ubahTransaksi_(data, jenis, tanggal, items, user) {
  var bulanLama = String(data.bulanLama || tanggal.slice(0, 7));
  var lama = cariTrx_(data.id, bulanLama);
  if (!lama) throw new Error('Transaksi tidak ditemukan (mungkin sudah dihapus).');
  if (lama.trx.jenis !== jenis) throw new Error('Jenis transaksi tidak boleh diubah.');

  var jam = String(data.jam || lama.trx.jam || '');
  if (jam && !/^\d{2}:\d{2}(:\d{2})?$/.test(jam)) throw new Error('Format jam harus JJ:MM:DD.');
  if (jam.length === 5) jam += ':00';

  // Pisahkan barang yang tetap & yang dipindah ke UD lain
  var asalUd = lama.trx.udId;
  var tetap = items, pindah = {}, urutTujuan = [];
  if (jenis === JENIS.KELUAR) {
    var udAda = {};
    bacaTabel_('UD').forEach(function (u) { udAda[u.id] = true; });
    tetap = [];
    items.forEach(function (it) {
      var u = it.udId || asalUd;
      if (u === asalUd) { tetap.push(it); return; }
      if (!udAda[u]) throw new Error('UD tujuan untuk "' + it.nama + '" tidak ditemukan.');
      if (!pindah[u]) { pindah[u] = []; urutTujuan.push(u); }
      pindah[u].push(it);
    });
  }

  // 1. kembalikan stok & hapus data lama
  terapkanStok_(jenis, lama.detail, -1);
  hapusBaris_('Detail', lama.detail.map(function (d) { return d._row; }), lama.lok.ss);
  hapusBaris_('Transaksi', [lama.trx._row], lama.lok.ss);

  // 2. tulis data baru dengan ID & nomor yang sama (atau yang diubah admin), kalau masih ada barangnya
  var pelangganId = jenis === JENIS.KELUAR ? String(data.pelangganId || '') : '';
  var tenggat = jenis === JENIS.KELUAR ? (data.tenggat ? cekTanggal_(data.tenggat, 'Tenggat') : lama.trx.tenggat) : '';
  var utama = null;
  if (tetap.length) {
    var t = {
      id: lama.trx.id, jenis: jenis, grup: lama.trx.grup,
      udId: jenis === JENIS.KELUAR ? asalUd : String(data.udId || lama.trx.udId || ''),
      pelangganId: pelangganId, tanggal: tanggal, jam: jam, tenggat: tenggat,
      noNota: data.noNota !== undefined ? String(data.noNota) : lama.trx.noNota,
      noInv: data.noInv !== undefined ? String(data.noInv) : lama.trx.noInv,
      catatan: String(data.catatan || ''), oleh: lama.trx.oleh,
      dibuat: lama.trx.dibuat, diubah: sekarangIso_() + ' oleh ' + user.nama
    };
    utama = tulisTrxBaru_(t, tetap);
  }
  if (lama.lok.arsip && (bulanLama !== tanggal.slice(0, 7) || !utama)) hitungRekap_(bulanLama);

  // 3. pindahkan barang ke transaksi UD tujuan
  var pindahan = urutTujuan.map(function (u) {
    var tujuan = cariTujuanPindah_(u, tanggal, lama.trx.grup, pelangganId, lama.trx.id);
    if (tujuan) {
      var gabung = gabungItem_(tujuan.detail.map(function (d) {
        return { barangId: d.barangId, nama: d.nama, qty: num_(d.qty), satuan: d.satuan, harga: num_(d.harga), subtotal: num_(d.subtotal), urut: num_(d.urut) };
      }).sort(function (a, b) { return a.urut - b.urut; }), pindah[u]);
      terapkanStok_(JENIS.KELUAR, tujuan.detail, -1);
      hapusBaris_('Detail', tujuan.detail.map(function (d) { return d._row; }), tujuan.lok.ss);
      hapusBaris_('Transaksi', [tujuan.trx._row], tujuan.lok.ss);
      var t2 = {};
      SKEMA.Transaksi.forEach(function (k) { t2[k] = tujuan.trx[k]; });
      t2.diubah = sekarangIso_() + ' oleh ' + user.nama + ' (barang pindahan)';
      return { udId: u, baru: false, transaksi: tulisTrxBaru_(t2, gabung) };
    }
    var baru = buatKeluar_({ pelangganId: pelangganId, tenggat: tenggat, grup: lama.trx.grup || lama.trx.id, catatan: String(data.catatan || '') },
      tanggal, pindah[u].map(function (it) { var x = {}; Object.keys(it).forEach(function (k) { x[k] = it[k]; }); x.udId = u; return x; }), user);
    return { udId: u, baru: true, transaksi: baru[0] };
  });

  return { utama: utama, pindahan: pindahan };
}

/** Transaksi UD tujuan untuk barang pindahan: grup sama dulu, lalu transaksi terakhir untuk pelanggan yang sama. */
function cariTujuanPindah_(udId, tanggal, grup, pelangganId, kecualiId) {
  var lok = lokasiBulan_(tanggal.slice(0, 7));
  var calon = bacaTabel_('Transaksi', lok.ss).filter(function (t) {
    return t.jenis === JENIS.KELUAR && t.udId === udId && t.tanggal === tanggal && t.id !== kecualiId;
  });
  var pilih = (grup ? calon.filter(function (t) { return t.grup === grup; }) : [])[0];
  if (!pilih) {
    pilih = calon.filter(function (t) { return t.pelangganId === pelangganId; })
      .sort(function (a, b) { return String(b.dibuat).localeCompare(String(a.dibuat)); })[0];
  }
  if (!pilih) return null;
  return cariTrx_(pilih.id, tanggal.slice(0, 7));
}

/** Gabungkan barang pindahan ke daftar barang tujuan (barang, satuan, harga sama → qty dijumlah). */
function gabungItem_(lama, tambahan) {
  var hasil = lama.map(function (x) { return { barangId: x.barangId, nama: x.nama, qty: x.qty, satuan: x.satuan, harga: x.harga, subtotal: x.subtotal }; });
  tambahan.forEach(function (it) {
    var sama = hasil.filter(function (x) {
      return (x.barangId || x.nama.toLowerCase()) === (it.barangId || it.nama.toLowerCase()) && x.satuan === it.satuan && num_(x.harga) === num_(it.harga);
    })[0];
    if (sama) {
      sama.qty = bulat_(sama.qty + it.qty);
      sama.subtotal = bulat_(sama.qty * sama.harga);
    } else {
      hasil.push({ barangId: it.barangId, nama: it.nama, qty: it.qty, satuan: it.satuan, harga: it.harga, subtotal: bulat_(it.qty * it.harga) });
    }
  });
  return hasil;
}

function cariTrx_(id, bulan) {
  var lok = lokasiBulan_(bulan);
  var trx = bacaTabel_('Transaksi', lok.ss).filter(function (t) { return t.id === id; })[0];
  if (!trx) return null;
  var detail = bacaTabel_('Detail', lok.ss).filter(function (d) { return d.trxId === id; });
  return { lok: lok, trx: trx, detail: detail };
}

function aksiHapusTransaksi_(data) {
  var bulan = String(data.bulan || '');
  var lama = cariTrx_(String(data.id || ''), bulan);
  if (!lama) throw new Error('Transaksi tidak ditemukan (mungkin sudah dihapus).');
  terapkanStok_(lama.trx.jenis, lama.detail, -1);
  hapusBaris_('Detail', lama.detail.map(function (d) { return d._row; }), lama.lok.ss);
  hapusBaris_('Transaksi', [lama.trx._row], lama.lok.ss);
  if (lama.lok.arsip) hitungRekap_(bulan);
  return { ok: true };
}

// ---------- Stok ----------

function petaBarang_() {
  var m = {};
  bacaTabel_('Barang').forEach(function (b) { m[b.id] = b; });
  return m;
}

/** arah = 1 untuk menerapkan transaksi, -1 untuk membatalkannya. */
function terapkanStok_(jenis, detail, arah) {
  var delta = {};
  var ada = false;
  detail.forEach(function (d) {
    if (!d.barangId) return;
    var q = num_(d.qty);
    var tanda = jenis === JENIS.KELUAR ? -1 : 1;
    delta[d.barangId] = (delta[d.barangId] || 0) + tanda * q * arah;
    ada = true;
  });
  if (!ada) return;
  var ss = dbUtama_();
  var sh = ss.getSheetByName('Barang');
  var n = sh.getLastRow();
  if (n < 2) return;
  var kolId = SKEMA.Barang.indexOf('id') + 1;
  var kolStok = SKEMA.Barang.indexOf('stok') + 1;
  var ids = sh.getRange(2, kolId, n - 1, 1).getValues();
  var rStok = sh.getRange(2, kolStok, n - 1, 1);
  var stok = rStok.getValues();
  var berubah = false;
  for (var i = 0; i < ids.length; i++) {
    var id = String(ids[i][0]);
    if (delta[id]) {
      stok[i][0] = String(bulat_(num_(stok[i][0]) + delta[id]));
      berubah = true;
    }
  }
  if (berubah) rStok.setNumberFormat('@').setValues(stok);
}

// ---------- Utilitas ----------

function idTrx_(tanggal) {
  return 'T' + tanggal.replace(/-/g, '').slice(2) + '-' + acak_(5);
}

function pad_(n, digit) {
  var s = String(n);
  while (s.length < digit) s = '0' + s;
  return s;
}

/** Jam acak (JJ:MM:DD) di antara jamMulai dan jamSelesai. */
function jamAcak_(mulai, selesai) {
  var a = keMenit_(mulai || '09:00');
  var b = keMenit_(selesai || '21:00');
  if (b <= a) b = a + 60;
  var detik = a * 60 + Math.floor(Math.random() * ((b - a) * 60));
  var j = Math.floor(detik / 3600), m = Math.floor((detik % 3600) / 60), d = detik % 60;
  return pad_(j, 2) + ':' + pad_(m, 2) + ':' + pad_(d, 2);
}

function keMenit_(hhmm) {
  var p = String(hhmm).split(':');
  return Number(p[0]) * 60 + Number(p[1] || 0);
}

// ======================================================================
// Realisasi.gs
// ======================================================================
/**
 * Realisasi: rekap transaksi pada TANGGAL PO, dibuat otomatis dari data transaksi.
 *  - Pilih jenis (KELUAR/MASUK), pelanggan (khusus KELUAR), dan UD yang dicentang (khusus KELUAR).
 *  - Barang yang sama (UD, barang, satuan, harga sama) digabung jadi satu baris.
 *  - Saat disimpan langsung jadi PDF di folder Drive EMBEGEH/Realisasi dengan nama
 *    Realisasi_PO{tglPO}DIS{tglDis}_{bulan}_{tahun}, lalu TERKUNCI (tidak bisa diedit).
 *    Untuk mengubah: hapus lalu buat baru.
 *  - Kalau transaksi sumbernya berubah/dihapus setelah realisasi dibuat, realisasi diberi tanda.
 */

function realPublik_(r, detail) {
  return {
    id: r.id, jenis: r.jenis || JENIS.KELUAR, tanggalPo: r.tanggalPo, tanggalDis: r.tanggalDis,
    pelangganId: r.pelangganId, udIds: r.udIds ? String(r.udIds).split(',') : [],
    catatan: r.catatan, totalQty: num_(r.totalQty), total: num_(r.total),
    trxIds: r.trxIds ? String(r.trxIds).split(',') : [], fileId: r.fileId,
    namaFile: r.namaFile || namaRealisasi_(r), judul: judulRealisasi_(r),
    oleh: r.oleh, dibuat: r.dibuat,
    items: (detail || []).sort(function (a, b) { return num_(a.urut) - num_(b.urut); }).map(function (d) {
      return { barangId: d.barangId, nama: d.nama, qty: num_(d.qty), satuan: d.satuan, harga: num_(d.harga),
               subtotal: num_(d.subtotal), udId: d.udId };
    })
  };
}

/** Realisasi_PO26DIS27_09_26 → tanggal PO 26, distribusi 27 September 2026 (barang masuk: akhiran _MASUK) */
function namaRealisasi_(r) {
  var po = String(r.tanggalPo || '').split('-');
  var dis = String(r.tanggalDis || '').split('-');
  if (po.length !== 3 || dis.length !== 3) return 'Realisasi';
  return 'Realisasi_PO' + po[2] + 'DIS' + dis[2] + '_' + dis[1] + '_' + dis[0].slice(2) + (r.jenis === JENIS.MASUK ? '_MASUK' : '');
}

/** Judul mudah dibaca: "PO 26 – Distribusi 27 September 2026" */
function judulRealisasi_(r) {
  var po = String(r.tanggalPo || '').split('-');
  var dis = String(r.tanggalDis || '').split('-');
  if (po.length !== 3 || dis.length !== 3) return 'Realisasi';
  var bln = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  var sama = po[0] === dis[0] && po[1] === dis[1];
  var tPo = Number(po[2]) + (sama ? '' : ' ' + bln[Number(po[1]) - 1] + (po[0] !== dis[0] ? ' ' + po[0] : ''));
  return 'PO ' + tPo + ' – Distribusi ' + Number(dis[2]) + ' ' + bln[Number(dis[1]) - 1] + ' ' + dis[0];
}

function bacaRealisasi_(id) {
  var r = bacaTabel_('Realisasi').filter(function (x) { return x.id === id; })[0];
  if (!r) return null;
  var d = bacaTabel_('RealisasiDetail').filter(function (x) { return x.realId === id; });
  return { r: r, d: d };
}

/** Sidik jari transaksi sumber: berubah bila ada transaksi yang diedit, ditambah, atau dihapus. */
function sidikTrx_(trx) {
  return trx.map(function (t) { return t.id + '@' + (t.diubah || t.dibuat); }).sort().join('|');
}

/** Transaksi sumber realisasi: tanggal PO, jenis, pelanggan, UD tercentang. */
function trxSumber_(tanggalPo, jenis, pelangganId, udIds, cacheBulan) {
  var bulan = tanggalPo.slice(0, 7);
  var b = cacheBulan && cacheBulan[bulan] ? cacheBulan[bulan] : bacaBulan_(bulan);
  if (cacheBulan) cacheBulan[bulan] = b;
  return b.trx.filter(function (t) {
    if (t.tanggal !== tanggalPo || t.jenis !== jenis) return false;
    if (jenis === JENIS.KELUAR) {
      if (pelangganId && t.pelangganId !== pelangganId) return false;
      if (udIds && udIds.indexOf(t.udId) === -1) return false;
    }
    return true;
  }).map(function (t) { return trxPublik_(t, b.detail[t.id]); });
}

/** Gabungkan barang yang sama (UD, barang, satuan, harga) jadi satu baris. */
function gabungBaris_(trx) {
  var urutUd = {};
  bacaTabel_('UD').forEach(function (u) { urutUd[u.id] = num_(u.urut); });
  var peta = {}, hasil = [];
  trx.forEach(function (t) {
    t.items.forEach(function (it) {
      var k = [t.udId, it.barangId || it.nama.toLowerCase(), it.satuan, it.harga].join('|');
      if (!peta[k]) {
        peta[k] = { barangId: it.barangId, nama: it.nama, qty: 0, satuan: it.satuan, harga: it.harga, subtotal: 0, udId: t.udId };
        hasil.push(peta[k]);
      }
      peta[k].qty = bulat_(peta[k].qty + it.qty);
      peta[k].subtotal = bulat_(peta[k].subtotal + it.subtotal);
    });
  });
  // urutkan per UD (urutan UD di pengaturan), lalu sesuai urutan masuk
  return hasil.map(function (x, i) { x._i = i; return x; }).sort(function (a, b) {
    return ((urutUd[a.udId] || 99) - (urutUd[b.udId] || 99)) || (a._i - b._i);
  });
}

/** Pratinjau sebelum disimpan: daftar transaksi pada tanggal PO (semua UD) untuk dicentang. */
function aksiPratinjauRealisasi_(data) {
  var tPo = cekTanggal_(data.tanggalPo, 'Tanggal PO');
  var jenis = data.jenis === JENIS.MASUK ? JENIS.MASUK : JENIS.KELUAR;
  var trx = trxSumber_(tPo, jenis, String(data.pelangganId || ''), null);
  return { tanggalPo: tPo, jenis: jenis, transaksi: trx };
}

function aksiDaftarRealisasi_(data) {
  var bulan = String(data.bulan || bulanIni_());
  var semua = bulan === 'SEMUA';
  var rows = bacaTabel_('Realisasi').filter(function (r) { return semua || String(r.tanggalDis).slice(0, 7) === bulan; });
  var ids = {};
  rows.forEach(function (r) { ids[r.id] = []; });
  bacaTabel_('RealisasiDetail').forEach(function (d) { if (ids[d.realId]) ids[d.realId].push(d); });
  var cache = {};
  var hasil = rows.map(function (r) {
    var o = realPublik_(r, ids[r.id]);
    // Tanda "transaksi berubah" hanya dihitung per bulan (membuka arsip semua bulan terlalu lambat)
    if (semua) { o.berubah = null; return o; }
    var sekarang = trxSumber_(r.tanggalPo, o.jenis, r.pelangganId, o.jenis === JENIS.KELUAR ? o.udIds : null, cache);
    o.berubah = sidikTrx_(sekarang) !== r.sidik;
    return o;
  });
  hasil.sort(function (a, b) { return (b.tanggalDis + b.dibuat).localeCompare(a.tanggalDis + a.dibuat); });
  return { bulan: bulan, realisasi: hasil };
}

/** Simpan realisasi baru → langsung jadi PDF di Drive, lalu terkunci. */
function aksiSimpanRealisasi_(data, user) {
  var tPo = cekTanggal_(data.tanggalPo, 'Tanggal PO');
  var tDis = cekTanggal_(data.tanggalDis, 'Tanggal distribusi');
  var jenis = data.jenis === JENIS.MASUK ? JENIS.MASUK : JENIS.KELUAR;
  var pelangganId = jenis === JENIS.KELUAR ? String(data.pelangganId || '') : '';
  var udIds = jenis === JENIS.KELUAR ? (data.udIds || []).map(String) : [];
  if (jenis === JENIS.KELUAR && !udIds.length) throw new Error('Centang minimal satu UD.');

  var trx = trxSumber_(tPo, jenis, pelangganId, jenis === JENIS.KELUAR ? udIds : null);
  if (!trx.length) throw new Error('Tidak ada transaksi ' + (jenis === JENIS.MASUK ? 'barang masuk' : 'penjualan') + ' pada tanggal PO ini untuk pilihan tersebut.');
  var baris = gabungBaris_(trx);

  var r = {
    id: 'R' + tDis.replace(/-/g, '').slice(2) + '-' + acak_(4), jenis: jenis,
    tanggalPo: tPo, tanggalDis: tDis, pelangganId: pelangganId, udIds: udIds.join(','),
    catatan: String(data.catatan || ''), trxIds: trx.map(function (t) { return t.id; }).join(','),
    sidik: sidikTrx_(trx), fileId: '', oleh: user.nama, dibuat: sekarangIso_()
  };
  r.namaFile = namaRealisasi_(r);
  var q = 0, tot = 0;
  baris.forEach(function (it) { q += it.qty; tot += it.subtotal; });
  r.totalQty = bulat_(q);
  r.total = bulat_(tot);
  var detail = baris.map(function (it, i) {
    return { id: r.id + '-' + (i + 1), realId: r.id, urut: i + 1, barangId: it.barangId, nama: it.nama,
             qty: it.qty, satuan: it.satuan, harga: it.harga, subtotal: it.subtotal, udId: it.udId };
  });
  tambahBaris_('Realisasi', [r]);
  tambahBaris_('RealisasiDetail', detail);

  var simpanan = bacaRealisasi_(r.id);
  var pdf;
  try {
    pdf = eksporRealisasi_(simpanan);
  } catch (e) {
    // PDF gagal dibuat: batalkan simpanan supaya tidak ada realisasi tanpa PDF
    hapusBaris_('RealisasiDetail', simpanan.d.map(function (x) { return x._row; }));
    hapusBaris_('Realisasi', [simpanan.r._row]);
    throw new Error('PDF realisasi gagal dibuat: ' + e.message);
  }
  var o = realPublik_(simpanan.r, simpanan.d);
  o.berubah = false;
  return { realisasi: o, pdf: pdf };
}

function aksiHapusRealisasi_(data) {
  var lama = bacaRealisasi_(String(data.id || ''));
  if (!lama) throw new Error('Realisasi tidak ditemukan.');
  if (lama.r.fileId) hapusPermanen_(lama.r.fileId);
  hapusBaris_('RealisasiDetail', lama.d.map(function (x) { return x._row; }));
  hapusBaris_('Realisasi', [lama.r._row]);
  return { ok: true };
}

/** Ambil PDF realisasi yang tersimpan di Drive (untuk dilihat, dibagikan, diunduh). */
function aksiRealisasiPdf_(data) {
  var lama = bacaRealisasi_(String(data.id || ''));
  if (!lama) throw new Error('Realisasi tidak ditemukan.');
  if (lama.r.fileId) {
    try {
      var f = DriveApp.getFileById(lama.r.fileId);
      if (!f.isTrashed()) {
        return { nama: f.getName(), url: f.getUrl(), fileId: lama.r.fileId, base64: Utilities.base64Encode(f.getBlob().getBytes()) };
      }
    } catch (e) { /* file hilang: buat ulang dari data yang tersimpan */ }
  }
  return eksporRealisasi_(lama);
}

/** Buat PDF dari data realisasi yang tersimpan, simpan di folder Realisasi. */
function eksporRealisasi_(lama) {
  var r = realPublik_(lama.r, lama.d);
  var nama = namaRealisasi_(lama.r);
  var dipakai = {};
  bacaTabel_('Realisasi').forEach(function (x) { if (x.id !== lama.r.id && x.fileId) dipakai[x.namaFile] = true; });
  var dasar = nama, n = 2;
  while (dipakai[nama]) nama = dasar + '_' + (n++);

  var folder = subfolder_(folderUtama_(), 'Realisasi');
  var doc = DocumentApp.create('TEMP_' + nama);
  var blob;
  try {
    susunDokRealisasi_(doc.getBody(), r, nama);
    doc.saveAndClose();
    blob = doc.getAs('application/pdf').setName(nama + '.pdf');
  } finally {
    hapusPermanen_(doc.getId());
  }
  var file = folder.createFile(blob);
  if (lama.r.fileId && lama.r.fileId !== file.getId()) hapusPermanen_(lama.r.fileId);
  lama.r.fileId = file.getId();
  lama.r.namaFile = nama;
  ubahBaris_('Realisasi', lama.r._row, lama.r);
  return { nama: nama + '.pdf', url: file.getUrl(), fileId: file.getId(), base64: Utilities.base64Encode(blob.getBytes()) };
}

function susunDokRealisasi_(body, r, nama) {
  var A = DocumentApp.Attribute;
  var H = DocumentApp.HorizontalAlignment;
  var BIRU = '#a4c2f4', GARIS = '#c9d3df', ABU = '#f3f6fa', KUNING = '#fff2cc';
  var pel = bacaTabel_('Pelanggan').filter(function (p) { return p.id === r.pelangganId; })[0] || {};
  var udNama = {};
  bacaTabel_('UD').forEach(function (u) { udNama[u.id] = u.nama; });
  var namaUd = function (id) { return id ? (udNama[id] || id) : 'Tanpa UD'; };
  var adaTanpaUd = r.items.some(function (it) { return !it.udId; });

  body.setPageWidth(595.28).setPageHeight(841.89); // A4
  body.setMarginTop(36).setMarginBottom(36).setMarginLeft(36).setMarginRight(36);
  body.clear();

  var gaya = function (el, size, bold, warna) {
    var s = {};
    s[A.FONT_FAMILY] = 'Arial'; s[A.FONT_SIZE] = size; s[A.BOLD] = !!bold;
    s[A.FOREGROUND_COLOR] = warna || '#000000';
    el.setAttributes(s);
    return el;
  };

  // Catatan: Paragraph.setText() di Google Docs tidak mengembalikan paragraf (void), jadi jangan dirangkai
  var judul = body.getChild(0).asParagraph();
  judul.setText(r.jenis === JENIS.MASUK ? 'REALISASI BARANG MASUK' : 'REALISASI');
  gaya(judul, 16, true, '#1f3864');
  judul.setAlignment(H.CENTER).setSpacingAfter(2);
  gaya(body.appendParagraph(r.judul.toUpperCase()), 11, true, '#1f3864').setAlignment(H.CENTER).setSpacingAfter(2);
  gaya(body.appendParagraph(nama), 8, false, '#777777').setAlignment(H.CENTER).setSpacingAfter(10);

  var info = body.appendTable([
    [r.jenis === JENIS.MASUK ? 'Jenis' : 'Pelanggan', ': ' + (r.jenis === JENIS.MASUK ? 'Barang masuk' : (pel.nama || 'Semua pelanggan')), 'Tanggal PO', ': ' + tglPanjangId_(r.tanggalPo)],
    [r.jenis === JENIS.MASUK ? '' : 'Alamat', r.jenis === JENIS.MASUK ? '' : ': ' + (pel.alamat || '-'), 'Tanggal Distribusi', ': ' + tglPanjangId_(r.tanggalDis)]
  ]);
  info.setBorderWidth(0);
  [70, 190, 95, 160].forEach(function (w, i) { info.setColumnWidth(i, w); });
  for (var i = 0; i < info.getNumRows(); i++) {
    for (var j = 0; j < 4; j++) {
      var c = info.getRow(i).getCell(j);
      c.setPaddingTop(1).setPaddingBottom(1).setPaddingLeft(0);
      gaya(c.getChild(0).asParagraph(), 9, j % 2 === 0);
    }
  }
  body.appendParagraph('').setSpacingAfter(4);

  // Tabel barang
  var head = ['NO', 'NAMA BARANG', 'JMLH/QTY', 'SATUAN', 'HARGA BM/KG', 'JUMLAH', 'UD'];
  var isi = [head];
  r.items.forEach(function (it, k) {
    isi.push([String(k + 1), it.nama, fmtQty_(it.qty), it.satuan, rpInv_(it.harga), rpInv_(it.subtotal), namaUd(it.udId)]);
  });
  isi.push(['', 'TOTAL', fmtQty_(r.totalQty), '', '', rpInv_(r.total), '']);
  var tbl = body.appendTable(isi);
  tbl.setBorderColor(GARIS).setBorderWidth(0.5);
  [24, 158, 48, 48, 68, 76, 101].forEach(function (w, i) { tbl.setColumnWidth(i, w); });
  var kanan = { 0: true, 2: true, 4: true, 5: true };
  for (var b = 0; b < tbl.getNumRows(); b++) {
    var row = tbl.getRow(b);
    var akhir = b === tbl.getNumRows() - 1;
    for (var k = 0; k < head.length; k++) {
      var cell = row.getCell(k);
      cell.setPaddingTop(2).setPaddingBottom(2).setPaddingLeft(4).setPaddingRight(4);
      var tanpaUd = b > 0 && !akhir && !r.items[b - 1].udId;
      if (b === 0) cell.setBackgroundColor(BIRU);
      else if (akhir) cell.setBackgroundColor(ABU);
      else if (tanpaUd) cell.setBackgroundColor(KUNING); // barang tanpa UD: kuning supaya mudah terlihat
      else if (b % 2 === 0) cell.setBackgroundColor('#fafbfd');
      gaya(cell.getChild(0).asParagraph(), b === 0 ? 8 : 8.5, b === 0 || akhir);
      cell.getChild(0).asParagraph().setAlignment(b === 0 || k === 6 ? H.CENTER : kanan[k] ? H.RIGHT : H.LEFT);
    }
  }

  // Rekap per UD
  var per = {}, urut = [];
  r.items.forEach(function (it) {
    if (!per[it.udId]) { per[it.udId] = { n: 0, tot: 0 }; urut.push(it.udId); }
    per[it.udId].n++;
    per[it.udId].tot = bulat_(per[it.udId].tot + it.subtotal);
  });
  gaya(body.appendParagraph('Rekap per UD'), 10, true, '#1f3864').setSpacingBefore(14).setSpacingAfter(4);
  var rekap = [['UD', 'JUMLAH BARANG', 'TOTAL']];
  urut.forEach(function (u) { rekap.push([namaUd(u), String(per[u].n), rpInv_(per[u].tot)]); });
  rekap.push(['TOTAL', String(r.items.length), rpInv_(r.total)]);
  var tr = body.appendTable(rekap);
  tr.setBorderColor(GARIS).setBorderWidth(0.5);
  [200, 100, 120].forEach(function (w, i) { tr.setColumnWidth(i, w); });
  for (var x = 0; x < tr.getNumRows(); x++) {
    var akhir2 = x === tr.getNumRows() - 1;
    for (var y = 0; y < 3; y++) {
      var c2 = tr.getRow(x).getCell(y);
      c2.setPaddingTop(2).setPaddingBottom(2).setPaddingLeft(4).setPaddingRight(4);
      if (x === 0) c2.setBackgroundColor(BIRU); else if (akhir2) c2.setBackgroundColor(ABU);
      else if (!urut[x - 1]) c2.setBackgroundColor(KUNING);
      gaya(c2.getChild(0).asParagraph(), x === 0 ? 8 : 8.5, x === 0 || akhir2);
      c2.getChild(0).asParagraph().setAlignment(x === 0 ? H.CENTER : y === 0 ? H.LEFT : H.RIGHT);
    }
  }

  if (adaTanpaUd) {
    var ket = gaya(body.appendParagraph('■ Baris kuning = barang yang belum punya UD. Pilih UD-nya lewat Riwayat → Edit.'), 8, false, '#7a5313');
    ket.setSpacingBefore(8);
  }
  if (r.catatan) gaya(body.appendParagraph('Catatan: ' + r.catatan), 9, false).setSpacingBefore(12);
  gaya(body.appendParagraph('Dicetak ' + Utilities.formatDate(new Date(), tz_(), 'dd/MM/yyyy HH:mm')), 7.5, false, '#888888')
    .setSpacingBefore(16).setAlignment(H.RIGHT);
}

function tglPanjangId_(t) {
  if (!t) return '-';
  var p = String(t).split('-');
  var bln = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  return Number(p[2]) + ' ' + bln[Number(p[1]) - 1] + ' ' + p[0];
}

// ======================================================================
// Nota.gs
// ======================================================================
/**
 * Nota struk 7,2 cm — dibuat lewat Google Docs PERSIS seperti script nota lama
 * (UdNajiyah, UdNabila, UdJannatunNaim), sehingga huruf (Courier New, Arial,
 * Verdana, Comic Sans MS) dan ukurannya sama persis.
 * PDF dikirim ke browser, tidak disimpan di Drive.
 *
 * Perbedaan dengan script lama (sesuai permintaan):
 *  - Kolom harga kanan dirapikan (selalu rata kanan).
 *  - Nomor nota diisi otomatis.
 */

var LEBAR_KARAKTER_ITEM = 36; // Courier New 8pt pada lebar isi 7,2 cm − 30pt ≈ 36 karakter

function aksiNotaPdf_(data) {
  var cari = cariTrx_(String(data.id || ''), String(data.bulan || ''));
  if (!cari) throw new Error('Transaksi tidak ditemukan.');
  var t = cari.trx;
  var ud = bacaTabel_('UD').filter(function (u) { return u.id === t.udId; })[0];
  if (!ud || !ud.desainNota) throw new Error('UD ini tidak memiliki desain nota.');
  var items = cari.detail.sort(function (a, b) { return num_(a.urut) - num_(b.urut); });
  var nota = {
    tgl: tglIndo_(t.tanggal), jam: t.jam || '', no: t.noNota || '',
    namaUD: ud.nama, baris1: ud.baris1, baris2: ud.baris2, logoId: ud.logoId,
    items: items.map(function (d) { return { nama: d.nama, qty: num_(d.qty), satuan: d.satuan, harga: num_(d.harga) }; })
  };
  var fileName = 'NOTA_' + nota.no.replace(/[^a-zA-Z0-9]/g, '') + '_' + nota.tgl.replace(/\//g, '');
  var pembuat = { NAJIYAH: notaNajiyah_, NABILA: notaNabila_, JANNATUNNAIM: notaJannatunNaim_ }[ud.desainNota];
  if (!pembuat) throw new Error('Desain nota "' + ud.desainNota + '" tidak dikenal.');

  var doc = DocumentApp.create('Temp_' + fileName);
  try {
    var body = doc.getBody();
    body.setPageWidth(7.2 * 28.3465).setPageHeight(60 * 28.3465);
    body.setMarginLeft(15).setMarginRight(15).setMarginTop(10).setMarginBottom(10);
    body.clear();
    pembuat(body, nota);
    doc.saveAndClose();
    var blob = doc.getAs('application/pdf');
    return { nama: fileName + '.pdf', base64: Utilities.base64Encode(blob.getBytes()) };
  } finally {
    hapusPermanen_(doc.getId());
  }
}

// ---------- Format angka seperti nota lama (toLocaleString id-ID) ----------
function rpNota_(n) { return ribuan_(num_(n), '.', ','); }

function sisipLogo_(body, logoId) {
  if (!logoId) return;
  try {
    var img = body.insertImage(0, DriveApp.getFileById(logoId).getBlob());
    img.setWidth(120).setHeight(120 * (img.getHeight() / img.getWidth()));
    var pLogo = img.getParent().asParagraph();
    pLogo.setAlignment(DocumentApp.HorizontalAlignment.CENTER);
    pLogo.setSpacingAfter(0).setSpacingBefore(0).setLineSpacing(1);
  } catch (e) { /* logo tidak bisa dibuka: lanjut tanpa logo */ }
}

/** Baris harga Courier: kiri + spasi + kanan, rata kanan. Kalau terlalu panjang, harga turun ke baris berikutnya. */
function barisHargaMono_(body, kiri, kanan, style) {
  var sisa = LEBAR_KARAKTER_ITEM - kiri.length - kanan.length;
  if (sisa >= 1) {
    addParaNota_(body, kiri + new Array(sisa + 1).join(' ') + kanan, style, 'LEFT');
  } else {
    addParaNota_(body, kiri, style, 'LEFT');
    addParaNota_(body, kanan, style, 'RIGHT');
  }
}

function notaNajiyah_(body, n) {
  var styleHeader = {}; styleHeader[DocumentApp.Attribute.FONT_FAMILY] = 'Arial'; styleHeader[DocumentApp.Attribute.FONT_SIZE] = 11; styleHeader[DocumentApp.Attribute.BOLD] = true;
  var styleNormal = {}; styleNormal[DocumentApp.Attribute.FONT_FAMILY] = 'Courier New'; styleNormal[DocumentApp.Attribute.FONT_SIZE] = 8.5;
  var styleItem = {}; styleItem[DocumentApp.Attribute.FONT_FAMILY] = 'Courier New'; styleItem[DocumentApp.Attribute.FONT_SIZE] = 8;

  sisipLogo_(body, n.logoId);
  addParaNota_(body, n.namaUD, styleHeader, 'CENTER').setSpacingBefore(2);
  addParaNota_(body, '', styleNormal, 'CENTER');
  addParaNota_(body, n.baris1, styleNormal, 'CENTER');
  addParaNota_(body, n.baris2, styleNormal, 'CENTER');
  addParaNota_(body, '----------------------------------', styleNormal, 'CENTER');
  addParaNota_(body, n.no + '   ' + n.tgl + ' ' + n.jam, styleNormal, 'RIGHT');
  addParaNota_(body, '', styleNormal, 'CENTER');

  var grandTotal = 0;
  n.items.forEach(function (it) {
    var subtotal = bulat_(it.qty * it.harga);
    grandTotal += subtotal;
    addParaNota_(body, it.nama, styleItem, 'LEFT');
    barisHargaMono_(body, fmtQty_(it.qty) + it.satuan + ' x Rp.' + rpNota_(it.harga), 'Rp.' + rpNota_(subtotal), styleItem);
  });

  addParaNota_(body, '----------------------------------', styleNormal, 'CENTER');
  var tot = 'Rp.' + rpNota_(grandTotal);
  addParaNota_(body, 'Sub Total       : ' + tot, styleNormal, 'LEFT');
  addParaNota_(body, 'Bayar           : ' + tot, styleNormal, 'LEFT');
  addParaNota_(body, 'Kembali         : Rp.0', styleNormal, 'LEFT');
  addParaNota_(body, '', styleNormal, 'CENTER');
  addParaNota_(body, 'TERIMAKASIH ATAS KUNJUNGAN ANDA', styleNormal, 'CENTER');
  addParaNota_(body, '\n', styleNormal, 'CENTER');
}

function notaJannatunNaim_(body, n) {
  var styleHeader = {}; styleHeader[DocumentApp.Attribute.FONT_FAMILY] = 'Verdana'; styleHeader[DocumentApp.Attribute.FONT_SIZE] = 11; styleHeader[DocumentApp.Attribute.BOLD] = true;
  var styleNormal = {}; styleNormal[DocumentApp.Attribute.FONT_FAMILY] = 'Courier New'; styleNormal[DocumentApp.Attribute.FONT_SIZE] = 8.5;
  var styleItem = {}; styleItem[DocumentApp.Attribute.FONT_FAMILY] = 'Courier New'; styleItem[DocumentApp.Attribute.FONT_SIZE] = 8;

  sisipLogo_(body, n.logoId);
  addParaNota_(body, n.namaUD, styleHeader, 'CENTER').setSpacingBefore(2);
  addParaNota_(body, '', styleNormal, 'CENTER');
  addParaNota_(body, n.baris1, styleNormal, 'CENTER');
  addParaNota_(body, n.baris2 + '-' + n.tgl + '-' + n.no, styleNormal, 'CENTER');
  addParaNota_(body, '', styleNormal, 'CENTER');
  addParaNota_(body, '----------------------------------', styleNormal, 'CENTER');

  var totalQTY = 0, grandTotal = 0;
  n.items.forEach(function (it, i) {
    var subtotal = bulat_(it.qty * it.harga);
    totalQTY += it.qty;
    grandTotal += subtotal;
    addParaNota_(body, (i + 1) + '.' + it.nama, styleItem, 'LEFT');
    barisHargaMono_(body, '  ' + fmtQty_(it.qty) + it.satuan + ' xRp.' + rpNota_(it.harga), 'Rp.' + rpNota_(subtotal), styleItem);
  });

  var tot = 'Rp.' + rpNota_(grandTotal);
  addParaNota_(body, '----------------------------------', styleNormal, 'CENTER');
  addParaNota_(body, 'Jumlah Barang : ' + fmtQty_(totalQTY), styleNormal, 'LEFT');
  addParaNota_(body, '----------------------------------', styleNormal, 'CENTER');
  addParaNota_(body, 'Subtotal           : ' + tot, styleNormal, 'LEFT');
  addParaNota_(body, '----------------------------------', styleNormal, 'CENTER');
  addParaNota_(body, 'Total              : ' + tot, styleNormal, 'LEFT');
  addParaNota_(body, '----------------------------------', styleNormal, 'CENTER');
  addParaNota_(body, 'Tunai              : ' + tot, styleNormal, 'LEFT');
  addParaNota_(body, '----------------------------------', styleNormal, 'CENTER');
  addParaNota_(body, '', styleNormal, 'CENTER');
  addParaNota_(body, 'TERIMAKASIH', styleNormal, 'CENTER');
  addParaNota_(body, '\n', styleNormal, 'CENTER');
}

function notaNabila_(body, n) {
  var styleHeader = {}; styleHeader[DocumentApp.Attribute.FONT_FAMILY] = 'Comic Sans MS'; styleHeader[DocumentApp.Attribute.FONT_SIZE] = 11; styleHeader[DocumentApp.Attribute.BOLD] = true;
  var styleNormal = {}; styleNormal[DocumentApp.Attribute.FONT_FAMILY] = 'Arial'; styleNormal[DocumentApp.Attribute.FONT_SIZE] = 8.5;
  var styleItem = {}; styleItem[DocumentApp.Attribute.FONT_FAMILY] = 'Arial'; styleItem[DocumentApp.Attribute.FONT_SIZE] = 8;
  var garis = '-------------------------------------------------------------';

  sisipLogo_(body, n.logoId);
  addParaNota_(body, n.namaUD, styleHeader, 'CENTER').setSpacingBefore(2);
  addParaNota_(body, '', styleNormal, 'CENTER');
  addParaNota_(body, n.baris1, styleNormal, 'CENTER');
  addParaNota_(body, n.baris2, styleNormal, 'CENTER');
  addParaNota_(body, garis, styleNormal, 'CENTER');
  addParaNota_(body, n.tgl, styleNormal, 'CENTER');
  addParaNota_(body, n.jam, styleNormal, 'CENTER');
  addParaNota_(body, n.no, styleNormal, 'CENTER');
  addParaNota_(body, garis, styleNormal, 'CENTER');

  var totalQTY = 0, grandTotal = 0;
  n.items.forEach(function (it, i) {
    var subtotal = bulat_(it.qty * it.harga);
    totalQTY += it.qty;
    grandTotal += subtotal;
    addParaNota_(body, (i + 1) + '.' + it.nama, styleItem, 'LEFT');
    addTable2ColNota_(body, '  ' + fmtQty_(it.qty) + it.satuan + ' xRp.' + rpNota_(it.harga), 'Rp.' + rpNota_(subtotal), styleItem);
  });

  addParaNota_(body, garis, styleNormal, 'CENTER');
  addParaNota_(body, 'Total QTY : ' + fmtQty_(totalQTY), styleNormal, 'LEFT');
  addParaNota_(body, garis, styleNormal, 'CENTER');
  var tot = 'Rp.' + rpNota_(grandTotal);
  addTable3ColNota_(body, 'Sub Total', ':', tot, styleNormal);
  addTable3ColNota_(body, 'Total', ':', tot, styleNormal);
  addTable3ColNota_(body, 'Transfer', ':', tot, styleNormal);
  addParaNota_(body, garis, styleNormal, 'CENTER');
  addParaNota_(body, '', styleNormal, 'CENTER');
  addParaNota_(body, 'Terimakasih telah berbelanja', styleNormal, 'CENTER');
  addParaNota_(body, 'di tempat kami :)', styleNormal, 'CENTER');
  addParaNota_(body, '\n', styleNormal, 'CENTER');
  addParaNota_(body, 'KASIR', styleHeader, 'CENTER');
}

// ---------- Fungsi bantu (sama dengan script lama) ----------

function addParaNota_(body, text, style, align) {
  var p = body.appendParagraph(text);
  p.setAttributes(style).setSpacingAfter(0).setSpacingBefore(0).setLineSpacing(1);
  if (align === 'CENTER') p.setAlignment(DocumentApp.HorizontalAlignment.CENTER);
  if (align === 'RIGHT') p.setAlignment(DocumentApp.HorizontalAlignment.RIGHT);
  return p;
}

function addTable2ColNota_(body, textKiri, textKanan, style) {
  var table = body.appendTable();
  table.setBorderWidth(0);
  var tr = table.appendTableRow();
  var td1 = tr.appendTableCell(textKiri);
  var td2 = tr.appendTableCell(textKanan);
  td1.setPaddingTop(0).setPaddingBottom(0).setPaddingLeft(0).setPaddingRight(0);
  td2.setPaddingTop(0).setPaddingBottom(0).setPaddingLeft(0).setPaddingRight(0);
  td1.getChild(0).asParagraph().setAttributes(style).setAlignment(DocumentApp.HorizontalAlignment.LEFT).setSpacingAfter(0).setSpacingBefore(0).setLineSpacing(1);
  td2.getChild(0).asParagraph().setAttributes(style).setAlignment(DocumentApp.HorizontalAlignment.RIGHT).setSpacingAfter(0).setSpacingBefore(0).setLineSpacing(1);
}

function addTable3ColNota_(body, label, tanda, nilai, style) {
  var table = body.appendTable();
  table.setBorderWidth(0);
  var tr = table.appendTableRow();
  var td1 = tr.appendTableCell(label);
  var td2 = tr.appendTableCell(tanda);
  var td3 = tr.appendTableCell(nilai);
  td1.setWidth(65);
  td2.setWidth(10);
  td1.setPaddingTop(0).setPaddingBottom(0).setPaddingLeft(0).setPaddingRight(0);
  td2.setPaddingTop(0).setPaddingBottom(0).setPaddingLeft(0).setPaddingRight(0);
  td3.setPaddingTop(0).setPaddingBottom(0).setPaddingLeft(0).setPaddingRight(0);
  td1.getChild(0).asParagraph().setAttributes(style).setAlignment(DocumentApp.HorizontalAlignment.LEFT).setSpacingAfter(0).setSpacingBefore(0).setLineSpacing(1);
  td2.getChild(0).asParagraph().setAttributes(style).setAlignment(DocumentApp.HorizontalAlignment.CENTER).setSpacingAfter(0).setSpacingBefore(0).setLineSpacing(1);
  td3.getChild(0).asParagraph().setAttributes(style).setAlignment(DocumentApp.HorizontalAlignment.RIGHT).setSpacingAfter(0).setSpacingBefore(0).setLineSpacing(1);
}

// ======================================================================
// Invoice.gs
// ======================================================================
/**
 * Invoice PDF dari template Google Docs milik masing-masing UD.
 * PDF dikirim langsung ke browser (base64), TIDAK disimpan di Drive.
 * Salinan sementara template langsung dihapus permanen.
 *
 * Tag yang didukung di template:
 *  Baris barang (baris tabel yang memuat {{Nama Barang}}):
 *    {{No}} {{Nama Barang}} {{QtySat}} {{Jumlah}} {{Satuan}} {{Harga}} {{Total}}
 *  Di mana saja:
 *    {{INV}} {{TANGGAL}} {{TENGGAT}} {{SUBTOTAL}} {{TERBILANG}} {{NOTA}} {{JAM}}
 *    {{PELANGGAN}} {{ALAMAT_PELANGGAN}} {{TELP_PELANGGAN}} {{CATATAN}}
 */

function aksiInvoicePdf_(data) {
  var cari = cariTrx_(String(data.id || ''), String(data.bulan || ''));
  if (!cari) throw new Error('Transaksi tidak ditemukan.');
  var t = cari.trx;
  if (t.jenis !== JENIS.KELUAR) throw new Error('Invoice hanya untuk transaksi penjualan (keluar).');
  var ud = bacaTabel_('UD').filter(function (u) { return u.id === t.udId; })[0];
  if (!ud) throw new Error('UD transaksi ini tidak ditemukan.');
  if (!ud.templateId) throw new Error('Template invoice ' + ud.nama + ' belum diatur (Pengaturan → UD).');
  var pel = bacaTabel_('Pelanggan').filter(function (p) { return p.id === t.pelangganId; })[0] || {};

  var items = cari.detail.sort(function (a, b) { return num_(a.urut) - num_(b.urut); }).map(function (d, i) {
    return {
      'No': String(i + 1),
      'Nama Barang': d.nama,
      'QtySat': fmtQty_(d.qty) + ' ' + d.satuan,
      'Jumlah': fmtQty_(d.qty),
      'Satuan': d.satuan,
      'Harga': rpInv_(d.harga),
      'Total': rpInv_(d.subtotal)
    };
  });
  if (!items.length) throw new Error('Transaksi tidak memiliki barang.');

  var meta = {
    'INV': t.noInv,
    'TANGGAL': tglIndo_(t.tanggal),
    'TENGGAT': tglIndo_(t.tenggat),
    'SUBTOTAL': rpInv_(t.total),
    'TERBILANG': terbilang_(Math.round(num_(t.total))) + ' Rupiah',
    'NOTA': t.noNota,
    'JAM': t.jam,
    'PELANGGAN': pel.nama || '',
    'ALAMAT_PELANGGAN': pel.alamat || '',
    'TELP_PELANGGAN': pel.telp || '',
    'CATATAN': t.catatan || ''
  };

  var namaFile = ud.nama + '_' + (t.noInv || t.id) + '_' + t.tanggal.split('-').reverse().join('-');
  var temp;
  try {
    temp = DriveApp.getFileById(ud.templateId).makeCopy('TEMP_' + namaFile, subfolder_(folderUtama_(), 'Temp'));
  } catch (e) {
    throw new Error('Template invoice ' + ud.nama + ' tidak bisa dibuka. Periksa ID template di Pengaturan → UD.');
  }

  try {
    var doc = DocumentApp.openById(temp.getId());
    var body = doc.getBody();
    var baris = cariBarisTemplate_(body);
    if (!baris) throw new Error('Template ' + ud.nama + ' tidak punya baris tabel dengan tag {{Nama Barang}}.');

    var tabel = baris.table;
    var idx = baris.index;
    var salinan = [];
    for (var i = 1; i < items.length; i++) salinan.push(tabel.getRow(idx).copy());
    for (var j = 0; j < salinan.length; j++) tabel.insertTableRow(idx + 1 + j, salinan[j]);

    items.forEach(function (item, k) {
      var row = tabel.getRow(idx + k);
      Object.keys(item).forEach(function (tag) { gantiTag_(row, tag, item[tag]); });
    });

    var bagian = [body, doc.getHeader(), doc.getFooter()];
    bagian.forEach(function (el) {
      if (!el) return;
      Object.keys(meta).forEach(function (tag) { gantiTag_(el, tag, meta[tag]); });
    });

    doc.saveAndClose();
    var blob = temp.getAs(MimeType.PDF);
    return { nama: namaFile + '.pdf', base64: Utilities.base64Encode(blob.getBytes()) };
  } finally {
    hapusPermanen_(temp.getId());
  }
}

function cariBarisTemplate_(body) {
  var tables = body.getTables();
  for (var i = 0; i < tables.length; i++) {
    var t = tables[i];
    for (var r = 0; r < t.getNumRows(); r++) {
      if (t.getRow(r).getText().indexOf('{{Nama Barang}}') !== -1) return { table: t, index: r };
    }
  }
  return null;
}

function gantiTag_(el, tag, nilai) {
  var pola = '\\{\\{' + tag.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\}\\}';
  var teks = String(nilai === null || nilai === undefined ? '' : nilai);
  el.replaceText(pola, teks);
}

/** Hapus permanen (tidak masuk Sampah). Kalau gagal, pindahkan ke Sampah. */
function hapusPermanen_(id) {
  try {
    var res = UrlFetchApp.fetch('https://www.googleapis.com/drive/v3/files/' + id, {
      method: 'delete',
      headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() },
      muteHttpExceptions: true
    });
    if (res.getResponseCode() < 300) return;
  } catch (e) { /* lanjut ke fallback */ }
  try { DriveApp.getFileById(id).setTrashed(true); } catch (e2) { /* abaikan */ }
}

// ---------- Format ----------

/** Format seperti sheet lama: Rp1,966,800 */
function rpInv_(n) {
  return 'Rp' + ribuan_(num_(n), ',', '.');
}

function ribuan_(n, sepRibu, sepDes) {
  var neg = n < 0;
  n = Math.abs(bulat_(n));
  var bulatBag = Math.floor(n);
  var des = Math.round((n - bulatBag) * 100);
  var s = String(bulatBag).replace(/\B(?=(\d{3})+(?!\d))/g, sepRibu);
  if (des) s += sepDes + (des < 10 ? '0' + des : String(des)).replace(/0$/, '');
  return (neg ? '-' : '') + s;
}

function fmtQty_(q) {
  var n = bulat_(num_(q));
  return String(n);
}

function tglIndo_(t) {
  if (!t) return '';
  var p = String(t).split('-');
  return p.length === 3 ? p[2] + '/' + p[1] + '/' + p[0] : String(t);
}

function terbilang_(n) {
  var satuan = ['', 'Satu', 'Dua', 'Tiga', 'Empat', 'Lima', 'Enam', 'Tujuh', 'Delapan', 'Sembilan', 'Sepuluh', 'Sebelas'];
  n = Math.floor(Math.abs(n));
  if (n === 0) return 'Nol';
  function ucap(x) {
    if (x < 12) return satuan[x];
    if (x < 20) return ucap(x - 10) + ' Belas';
    if (x < 100) return ucap(Math.floor(x / 10)) + ' Puluh' + (x % 10 ? ' ' + ucap(x % 10) : '');
    if (x < 200) return 'Seratus' + (x - 100 ? ' ' + ucap(x - 100) : '');
    if (x < 1000) return ucap(Math.floor(x / 100)) + ' Ratus' + (x % 100 ? ' ' + ucap(x % 100) : '');
    if (x < 2000) return 'Seribu' + (x - 1000 ? ' ' + ucap(x - 1000) : '');
    if (x < 1e6) return ucap(Math.floor(x / 1000)) + ' Ribu' + (x % 1000 ? ' ' + ucap(x % 1000) : '');
    if (x < 1e9) return ucap(Math.floor(x / 1e6)) + ' Juta' + (x % 1e6 ? ' ' + ucap(x % 1e6) : '');
    if (x < 1e12) return ucap(Math.floor(x / 1e9)) + ' Miliar' + (x % 1e9 ? ' ' + ucap(x % 1e9) : '');
    return ucap(Math.floor(x / 1e12)) + ' Triliun' + (x % 1e12 ? ' ' + ucap(x % 1e12) : '');
  }
  return ucap(n);
}

// ======================================================================
// Arsip.gs
// ======================================================================
/**
 * Arsip bulanan, rekap, laporan, dan backup.
 *
 * Setiap tanggal 1 pukul 01.00 (trigger tutupBulanOtomatis):
 *  1. Semua transaksi bulan-bulan sebelum bulan berjalan dipindah ke file
 *     Arsip_YYYY-MM di folder EMBEGEH/Arsip/YYYY/.
 *  2. Jumlah baris dicek ulang, lalu dihapus dari DB_Utama (DB tetap ringan).
 *  3. ID file dicatat di Arsip_Index, rekap per UD disimpan di sheet Rekap.
 * Transaksi yang sudah diarsip tetap bisa dilihat, dicetak, diedit, dan dihapus.
 */

// ---------- Folder ----------

function folderUtama_() {
  var id = props_().getProperty('FOLDER_ID');
  if (!id) throw new Error('Folder belum di-setup. Jalankan setup.');
  return DriveApp.getFolderById(id);
}

function subfolder_(induk, nama) {
  var it = induk.getFoldersByName(nama);
  return it.hasNext() ? it.next() : induk.createFolder(nama);
}

// ---------- Tutup bulan ----------

function bulanBelumDitutup_() {
  var ini = bulanIni_();
  var set = {};
  bacaTabel_('Transaksi').forEach(function (t) {
    var b = String(t.tanggal).slice(0, 7);
    if (b && b < ini) set[b] = true;
  });
  return Object.keys(set).sort();
}

/** Dipanggil trigger setiap tanggal 1. */
function tutupBulanOtomatis() {
  var lock = LockService.getScriptLock();
  lock.waitLock(120000);
  try {
    var hasil = bulanBelumDitutup_().map(function (b) { return tutupBulan_(b); });
    console.log('Tutup bulan: ' + JSON.stringify(hasil));
    return hasil;
  } finally {
    lock.releaseLock();
  }
}

function aksiTutupBulan_() {
  var daftar = bulanBelumDitutup_();
  if (!daftar.length) throw new Error('Tidak ada bulan yang perlu ditutup.');
  return daftar.map(function (b) { return tutupBulan_(b); });
}

function tutupBulan_(bulan) {
  if (bulan >= bulanIni_()) throw new Error('Bulan berjalan belum bisa ditutup.');
  var utama = dbUtama_();
  var semuaT = bacaTabel_('Transaksi', utama);
  var semuaD = bacaTabel_('Detail', utama);
  var pilihT = semuaT.filter(function (t) { return String(t.tanggal).slice(0, 7) === bulan; });
  if (!pilihT.length) return { bulan: bulan, jumlah: 0 };

  var ids = {};
  pilihT.forEach(function (t) { ids[t.id] = true; });
  var pilihD = semuaD.filter(function (d) { return ids[d.trxId]; });

  var index = bacaTabel_('Arsip_Index');
  var idx = index.filter(function (r) { return r.bulan === bulan; })[0];
  var arsip = idx ? bukaSS_(idx.fileId) : buatFileArsip_(bulan);

  tambahBaris_('Transaksi', pilihT, arsip);
  tambahBaris_('Detail', pilihD, arsip);
  SpreadsheetApp.flush();

  // Verifikasi sebelum menghapus dari DB utama
  var cekT = bacaTabel_('Transaksi', arsip).filter(function (t) { return ids[t.id]; }).length;
  var cekD = bacaTabel_('Detail', arsip).filter(function (d) { return ids[d.trxId]; }).length;
  if (cekT !== pilihT.length || cekD !== pilihD.length) {
    throw new Error('Verifikasi arsip ' + bulan + ' gagal. Data utama tidak dihapus.');
  }

  tulisUlangTabel_('Transaksi', semuaT.filter(function (t) { return !ids[t.id]; }), utama);
  tulisUlangTabel_('Detail', semuaD.filter(function (d) { return !ids[d.trxId]; }), utama);

  var total = bacaTabel_('Transaksi', arsip).filter(function (t) { return String(t.tanggal).slice(0, 7) === bulan; }).length;
  if (idx) {
    idx.jumlahTrx = String(total);
    ubahBaris_('Arsip_Index', idx._row, idx);
  } else {
    tambahBaris_('Arsip_Index', [{ bulan: bulan, fileId: arsip.getId(), jumlahTrx: total, dibuat: sekarangIso_() }]);
  }
  hitungRekap_(bulan);
  return { bulan: bulan, jumlah: pilihT.length, fileId: arsip.getId() };
}

function buatFileArsip_(bulan) {
  var folder = subfolder_(subfolder_(folderUtama_(), 'Arsip'), bulan.slice(0, 4));
  var ss = SpreadsheetApp.create('Arsip_' + bulan);
  DriveApp.getFileById(ss.getId()).moveTo(folder);
  ss.getSheets()[0].setName('Transaksi');
  siapkanSheet_(ss, 'Transaksi');
  siapkanSheet_(ss, 'Detail');
  _ssCache[ss.getId()] = ss;
  return ss;
}

// ---------- Rekap & laporan ----------

function rekapDariTrx_(trx) {
  var per = {};
  trx.forEach(function (t) {
    if (t.jenis !== JENIS.KELUAR) return;
    var k = t.udId || '-';
    if (!per[k]) per[k] = { jumlahTrx: 0, totalQty: 0, omzet: 0 };
    per[k].jumlahTrx++;
    per[k].totalQty = bulat_(per[k].totalQty + num_(t.totalQty));
    per[k].omzet = bulat_(per[k].omzet + num_(t.total));
  });
  return per;
}

/** Hitung ulang rekap bulan yang sudah diarsip (dipanggil juga setelah edit transaksi arsip). */
function hitungRekap_(bulan) {
  var lok = lokasiBulan_(bulan);
  if (!lok.arsip) return;
  var trx = bacaTabel_('Transaksi', lok.ss).filter(function (t) { return String(t.tanggal).slice(0, 7) === bulan; });
  var per = rekapDariTrx_(trx);
  var lama = bacaTabel_('Rekap').filter(function (r) { return r.bulan === bulan; }).map(function (r) { return r._row; });
  hapusBaris_('Rekap', lama);
  var baru = Object.keys(per).map(function (udId) {
    return { bulan: bulan, udId: udId, jumlahTrx: per[udId].jumlahTrx, totalQty: per[udId].totalQty,
             omzet: per[udId].omzet, diubah: sekarangIso_() };
  });
  tambahBaris_('Rekap', baru);
  var idx = bacaTabel_('Arsip_Index').filter(function (r) { return r.bulan === bulan; })[0];
  if (idx) { idx.jumlahTrx = String(trx.length); ubahBaris_('Arsip_Index', idx._row, idx); }
}

function aksiLaporan_(data) {
  var tahun = String(data.tahun || bulanIni_().slice(0, 4));
  if (!/^\d{4}$/.test(tahun)) throw new Error('Tahun tidak valid.');
  var diarsip = {};
  bacaTabel_('Arsip_Index').forEach(function (r) { diarsip[r.bulan] = true; });
  var rekap = {};
  bacaTabel_('Rekap').forEach(function (r) {
    if (r.bulan.slice(0, 4) !== tahun) return;
    if (!rekap[r.bulan]) rekap[r.bulan] = {};
    rekap[r.bulan][r.udId] = { jumlahTrx: num_(r.jumlahTrx), totalQty: num_(r.totalQty), omzet: num_(r.omzet) };
  });
  var utama = bacaTabel_('Transaksi');
  var hasil = [];
  for (var m = 1; m <= 12; m++) {
    var bulan = tahun + '-' + pad_(m, 2);
    var per = diarsip[bulan]
      ? (rekap[bulan] || {})
      : rekapDariTrx_(utama.filter(function (t) { return String(t.tanggal).slice(0, 7) === bulan; }));
    var total = 0;
    Object.keys(per).forEach(function (k) { total += per[k].omzet; });
    hasil.push({ bulan: bulan, arsip: !!diarsip[bulan], perUd: per, total: bulat_(total) });
  }
  return { tahun: tahun, bulan: hasil };
}

function aksiRingkasan_() {
  var bulan = bulanIni_();
  var hari = hariIni_();
  var trx = bacaTabel_('Transaksi').filter(function (t) { return String(t.tanggal).slice(0, 7) === bulan; });
  var perUd = rekapDariTrx_(trx);
  var hariIni = rekapDariTrx_(trx.filter(function (t) { return t.tanggal === hari; }));
  var jenis = { KELUAR: 0, MASUK: 0, OPNAME: 0 };
  trx.forEach(function (t) { if (jenis[t.jenis] !== undefined) jenis[t.jenis]++; });
  var stokRendah = bacaTabel_('Barang').filter(function (b) {
    return b.stokMin !== '' && (b.aktif === '' || benar_(b.aktif)) && num_(b.stok) < num_(b.stokMin);
  }).map(function (b) { return { id: b.id, nama: b.nama, stok: num_(b.stok), stokMin: num_(b.stokMin) }; });
  return { bulan: bulan, hari: hari, perUd: perUd, hariIni: hariIni, jenis: jenis,
           stokRendah: stokRendah, bulanBelumDitutup: bulanBelumDitutup_() };
}

function aksiDaftarArsip_() {
  return bacaTabel_('Arsip_Index').map(function (r) {
    return { bulan: r.bulan, fileId: r.fileId, jumlahTrx: num_(r.jumlahTrx), dibuat: r.dibuat,
             url: 'https://docs.google.com/spreadsheets/d/' + r.fileId + '/edit' };
  }).sort(function (a, b) { return b.bulan.localeCompare(a.bulan); });
}

// ---------- Backup ----------

/** Dipanggil trigger setiap hari Minggu. */
function backupMingguan() {
  return buatBackup_('Backup_');
}

function aksiBackupSekarang_() {
  return buatBackup_('Backup_Manual_');
}

function buatBackup_(awalan) {
  var folder = subfolder_(folderUtama_(), 'Backup');
  var nama = awalan + Utilities.formatDate(new Date(), tz_(), 'yyyy-MM-dd_HHmm');
  var file = DriveApp.getFileById(props_().getProperty('DB_ID')).makeCopy(nama, folder);

  // Simpan hanya beberapa backup terbaru
  var semua = [];
  var it = folder.getFiles();
  while (it.hasNext()) semua.push(it.next());
  semua.sort(function (a, b) { return b.getDateCreated() - a.getDateCreated(); });
  semua.slice(APP.SIMPAN_BACKUP).forEach(function (f) { f.setTrashed(true); });
  return { nama: nama, url: file.getUrl() };
}

// ======================================================================
// Setup.gs
// ======================================================================
/**
 * Jalankan fungsi `setup` SEKALI dari editor Apps Script.
 * Aman dijalankan ulang: tidak menghapus data yang sudah ada.
 *
 * Membuat:
 *  - Folder Drive "EMBEGEH" (+ Arsip, Backup, Temp, Realisasi)
 *  - Spreadsheet DB_Utama dengan semua sheet
 *  - Data awal 6 UD, pelanggan SPPG Sukaraja 3, akun admin / admin123
 *  - Trigger arsip bulanan (tanggal 1, 01.00) & backup mingguan (Minggu)
 */
function setup() {
  var p = props_();

  // 1. Folder
  var folder = null;
  var folderId = p.getProperty('FOLDER_ID');
  if (folderId) {
    try { folder = DriveApp.getFolderById(folderId); } catch (e) { folder = null; }
  }
  if (!folder) {
    var it = DriveApp.getRootFolder().getFoldersByName(APP.FOLDER);
    while (it.hasNext()) {
      var f = it.next();
      if (!f.isTrashed()) { folder = f; break; }
    }
    if (!folder) folder = DriveApp.getRootFolder().createFolder(APP.FOLDER);
    p.setProperty('FOLDER_ID', folder.getId());
  }
  ['Arsip', 'Backup', 'Temp', 'Realisasi'].forEach(function (n) { subfolder_(folder, n); });

  // 2. Database
  var ss = null;
  var dbId = p.getProperty('DB_ID');
  if (dbId) {
    try { ss = SpreadsheetApp.openById(dbId); } catch (e) { ss = null; }
  }
  if (!ss) {
    ss = SpreadsheetApp.create(APP.DB_NAMA);
    DriveApp.getFileById(ss.getId()).moveTo(folder);
    p.setProperty('DB_ID', ss.getId());
  }
  _ssCache[ss.getId()] = ss;

  Object.keys(SKEMA).forEach(function (nama) { siapkanSheet_(ss, nama); });
  ss.getSheets().forEach(function (sh) {
    if (!SKEMA[sh.getName()] && sh.getLastRow() === 0 && ss.getSheets().length > 1) ss.deleteSheet(sh);
  });

  // 3. Data awal
  if (!bacaTabel_('UD').length) {
    var awalInv = nomorInvAcak_(UD_AWAL.length);
    tambahBaris_('UD', UD_AWAL.map(function (u, i) {
      var o = {};
      Object.keys(UD_DEFAULT).forEach(function (k) { o[k] = UD_DEFAULT[k]; });
      Object.keys(u).forEach(function (k) { o[k] = u[k]; });
      o.urut = String(i + 1);
      o.noInvBerikut = String(awalInv[i]);
      return o;
    }));
  }
  if (!bacaTabel_('Pelanggan').length) tambahBaris_('Pelanggan', PELANGGAN_AWAL);
  // Nomor INV semua UD sama (misal masih 000001)? beri nomor acak berbeda per UD
  var udAda = bacaTabel_('UD');
  var invUnik = {};
  udAda.forEach(function (u) { invUnik[u.prefixInv + '|' + u.noInvBerikut] = true; });
  if (udAda.length > 1 && Object.keys(invUnik).length === 1) {
    aksiAcakInv_();
    console.log('Nomor INV semua UD sama → diberi nomor acak berbeda per UD.');
  }

  var peng = ambilPengaturan_();
  if (peng.notaBerikut === undefined) {
    setPengaturan_('notaPrefix', NOTA_AWAL.prefix);
    setPengaturan_('notaBerikut', NOTA_AWAL.berikutnya);
  }
  if (!bacaTabel_('Users').length) {
    var salt = buatToken_().slice(0, 16);
    tambahBaris_('Users', [{
      id: 'U1', username: 'admin', nama: 'Admin', salt: salt,
      hash: hashPassword_('admin123', salt), aktif: 'TRUE', dibuat: sekarangIso_()
    }]);
  }

  // 4. Trigger
  var nama = ['tutupBulanOtomatis', 'backupMingguan'];
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (nama.indexOf(t.getHandlerFunction()) !== -1) ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('tutupBulanOtomatis').timeBased().onMonthDay(1).atHour(1).create();
  ScriptApp.newTrigger('backupMingguan').timeBased().onWeekDay(ScriptApp.WeekDay.SUNDAY).atHour(2).create();

  console.log('✅ Setup selesai.');
  console.log('Folder  : ' + folder.getUrl());
  console.log('Database: ' + ss.getUrl());
  console.log('Login awal: admin / admin123 (segera ganti password di aplikasi).');
  console.log('Langkah berikutnya: jalankan fungsi migrasi untuk memindahkan data lama.');
}

/**
 * Nomor INV awal acak 6 digit, satu "blok" ratusan ribu berbeda per UD
 * (misal 318274, 604911, ...). Nomor lalu naik satu per invoice, sehingga
 * tidak akan pernah sama dengan nomor UD lain.
 */
function nomorInvAcak_(n) {
  var blok = [1, 2, 3, 4, 5, 6, 7, 8, 9];
  for (var i = blok.length - 1; i > 0; i--) {
    var j = Math.floor(Math.random() * (i + 1));
    var t = blok[i]; blok[i] = blok[j]; blok[j] = t;
  }
  var hasil = [];
  for (var k = 0; k < n; k++) hasil.push(blok[k % 9] * 100000 + Math.floor(Math.random() * 50000));
  return hasil;
}

// ======================================================================
// Migrasi.gs
// ======================================================================
/**
 * Jalankan fungsi `migrasi` SEKALI dari editor Apps Script, setelah `setup`.
 * Memindahkan data dari spreadsheet INVENTORY lama (tidak mengubah file lama):
 *  - KATEGORI, SATUAN, BARANG (stok gudang apa adanya)
 *  - TRANSAKSI + DETAIL TRANSAKSI:
 *      KELUAR   → transaksi KELUAR, dipecah per UD
 *      MASUK    → transaksi MASUK
 *      OpMASUK  → OPNAME (+), OpKELUAR → OPNAME (−)
 *  - Bulan-bulan sebelum bulan berjalan langsung ditaruh di file arsip bulanan.
 * Stok barang TIDAK dihitung ulang (memakai STOK GUDANG lama).
 */
function migrasi() {
  // Database belum ada? jalankan setup dulu secara otomatis
  if (!props_().getProperty('DB_ID')) {
    console.log('Database belum ada, menjalankan setup terlebih dahulu…');
    setup();
  }
  var lock = LockService.getScriptLock();
  lock.waitLock(60000);
  try {
    return migrasi_();
  } finally {
    lock.releaseLock();
  }
}

function migrasi_() {
  if (ambilPengaturan_().migrasiSelesai) throw new Error('Migrasi sudah pernah dijalankan (' + ambilPengaturan_().migrasiSelesai + ').');
  if (bacaTabel_('Barang').length || bacaTabel_('Transaksi').length || bacaTabel_('Arsip_Index').length) {
    throw new Error('Database baru sudah berisi data. Migrasi dibatalkan supaya data tidak dobel.');
  }

  var src = SpreadsheetApp.openById(APP.SUMBER_LAMA);
  var baca = function (sheet, kol) {
    var sh = src.getSheetByName(sheet);
    var n = sh.getLastRow();
    return n < 2 ? [] : sh.getRange(2, 1, n - 1, kol).getValues();
  };
  var teks = function (v) { return String(v === null || v === undefined ? '' : v).trim(); };

  // ---------- Master ----------
  var kategori = baca('KATEGORI', 2).filter(function (r) { return teks(r[0]); })
    .map(function (r) { return { id: teks(r[0]), nama: teks(r[1]) }; });
  var satuan = baca('SATUAN', 2).filter(function (r) { return teks(r[0]); })
    .map(function (r) { return { id: teks(r[0]), nama: teks(r[1]) }; });
  var satuanNama = {};
  satuan.forEach(function (s) { satuanNama[s.id] = s.nama; });

  var udRows = bacaTabel_('UD');
  var udByNama = {};
  udRows.forEach(function (u) { udByNama[u.nama.toUpperCase()] = u; });
  var cariUd = function (nama) { var u = udByNama[teks(nama).toUpperCase()]; return u ? u.id : ''; };

  var barang = baca('BARANG', 9).filter(function (r) { return teks(r[0]) && teks(r[2]); }).map(function (r) {
    return {
      id: teks(r[0]), kategoriId: teks(r[1]), nama: teks(r[2]), stok: String(num_(r[3])),
      satuanId: teks(r[4]), stokMin: teks(r[5]) === '' ? '' : String(num_(r[5])),
      harga: String(num_(r[7])), udId: cariUd(r[8]), aktif: 'TRUE'
    };
  });
  var barangById = {}, barangByNama = {};
  barang.forEach(function (b) { barangById[b.id] = b; barangByNama[b.nama.toLowerCase()] = b; });

  tambahBaris_('Kategori', kategori);
  tambahBaris_('Satuan', satuan);
  tambahBaris_('Barang', barang);

  // ---------- Transaksi ----------
  var notaLama = baca('TRANSAKSI', 5).filter(function (r) { return teks(r[0]); });
  var detailLama = baca('DETAIL TRANSAKSI', 8).filter(function (r) { return teks(r[1]); });
  var detailPerNota = {};
  detailLama.forEach(function (r) {
    var k = teks(r[1]);
    (detailPerNota[k] = detailPerNota[k] || []).push(r);
  });

  var udById = {};
  udRows.forEach(function (u) { udById[u.id] = u; });

  var semuaT = [], semuaD = [];
  var lewati = 0;
  notaLama.forEach(function (n) {
    var idLama = teks(n[0]);
    var tanggal = parseTanggalLama_(n[1]);
    var jenisLama = teks(n[3]).toUpperCase();
    var jenis = jenisLama === 'KELUAR' ? JENIS.KELUAR : jenisLama === 'MASUK' ? JENIS.MASUK : JENIS.OPNAME;
    var tanda = jenisLama === 'OPKELUAR' ? -1 : 1;
    var rows = detailPerNota[idLama] || [];
    if (!tanggal || !rows.length) { lewati++; return; }

    var items = [];
    rows.forEach(function (r) {
      var qty = bulat_(num_(r[3]));
      if (!qty) return;
      var ref = teks(r[2]);
      var b = barangById[ref] || barangByNama[ref.toLowerCase()] || null;
      var satId = teks(r[4]) || (b ? b.satuanId : '');
      var harga = num_(r[5]) || num_(r[6]);
      items.push({
        barangId: b ? b.id : '', nama: b ? b.nama : ref, qty: bulat_(qty * tanda),
        satuan: satuanNama[satId] || satId, harga: harga, subtotal: bulat_(qty * tanda * harga),
        udId: cariUd(r[7]) || (b ? b.udId : '')
      });
    });
    if (!items.length) { lewati++; return; }

    var kelompok = {};
    var urutan = [];
    items.forEach(function (it) {
      var k = jenis === JENIS.KELUAR ? it.udId : '_';
      if (!kelompok[k]) { kelompok[k] = []; urutan.push(k); }
      kelompok[k].push(it);
    });

    urutan.forEach(function (k) {
      var ud = udById[k];
      var t = {
        id: 'M' + idLama + (jenis === JENIS.KELUAR ? '-' + (k || 'X') : ''),
        jenis: jenis, grup: urutan.length > 1 ? 'M' + idLama : '',
        udId: jenis === JENIS.KELUAR ? k : '', pelangganId: jenis === JENIS.KELUAR ? 'P1' : '',
        tanggal: tanggal,
        jam: ud ? jamAcak_(ud.jamMulai, ud.jamSelesai) : '',
        tenggat: jenis === JENIS.KELUAR ? tambahHari_(tanggal, ud ? ud.tenggatHari : 2) : '',
        noNota: '', noInv: '', catatan: teks(n[4]), oleh: teks(n[2]),
        dibuat: sekarangIso_(), diubah: ''
      };
      var its = kelompok[k];
      hitungTotal_(t, its);
      semuaT.push(t);
      its.forEach(function (it, i) {
        semuaD.push({ id: t.id + '-' + (i + 1), trxId: t.id, urut: i + 1, barangId: it.barangId, nama: it.nama,
                      qty: it.qty, satuan: it.satuan, harga: it.harga, subtotal: it.subtotal });
      });
    });
  });

  // ---------- Cocokkan nomor nota dari folder nota lama di Drive ----------
  var hasilNota = cocokkanNotaLama_(semuaT);

  // ---------- Bagi per bulan ----------
  var ini = bulanIni_();
  var perBulan = {};
  semuaT.forEach(function (t) {
    var b = t.tanggal.slice(0, 7);
    (perBulan[b] = perBulan[b] || { t: [], ids: {} }).t.push(t);
    perBulan[b].ids[t.id] = true;
  });

  var ringkas = [];
  Object.keys(perBulan).sort().forEach(function (b) {
    var grup = perBulan[b];
    var det = semuaD.filter(function (d) { return grup.ids[d.trxId]; });
    if (b < ini) {
      var arsip = buatFileArsip_(b);
      tambahBaris_('Transaksi', grup.t, arsip);
      tambahBaris_('Detail', det, arsip);
      tambahBaris_('Arsip_Index', [{ bulan: b, fileId: arsip.getId(), jumlahTrx: grup.t.length, dibuat: sekarangIso_() }]);
      SpreadsheetApp.flush();
      hitungRekap_(b);
      ringkas.push(b + ': ' + grup.t.length + ' transaksi → arsip');
    } else {
      tambahBaris_('Transaksi', grup.t);
      tambahBaris_('Detail', det);
      ringkas.push(b + ': ' + grup.t.length + ' transaksi → DB_Utama');
    }
  });

  if (hasilNota.maksNT) setPengaturan_('notaBerikut', String(hasilNota.maksNT + 1));
  setPengaturan_('migrasiSelesai', sekarangIso_());
  console.log('✅ Migrasi selesai.');
  console.log('Kategori ' + kategori.length + ', Satuan ' + satuan.length + ', Barang ' + barang.length);
  console.log('Transaksi baru ' + semuaT.length + ' (dari ' + notaLama.length + ' nota lama, ' + lewati + ' dilewati karena kosong)');
  ringkas.forEach(function (s) { console.log('  ' + s); });
  console.log('Nota lama di Drive: ' + hasilNota.file + ' file, ' + hasilNota.cocok + ' transaksi mendapat nomor nota, ' +
              hasilNota.tanpaNota + ' transaksi NAJIYAH/NABILA/JANNATUN NAIM tanpa nota yang cocok.');
  console.log('Nomor nota berikutnya: ' + pengaturanNota_().prefix + pengaturanNota_().berikutnya);
  return { transaksi: semuaT.length, dilewati: lewati, bulan: ringkas, nota: hasilNota };
}

var BULAN_EN_ = { january: 1, february: 2, march: 3, april: 4, may: 5, june: 6, july: 7, august: 8,
                  september: 9, october: 10, november: 11, december: 12,
                  januari: 1, februari: 2, maret: 3, mei: 5, juni: 6, juli: 7, agustus: 8,
                  oktober: 10, desember: 12 };

function parseTanggalLama_(v) {
  if (v instanceof Date) return Utilities.formatDate(v, tz_(), 'yyyy-MM-dd');
  var s = String(v || '').trim();
  var m = s.match(/(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})/);
  if (m && BULAN_EN_[m[2].toLowerCase()]) {
    return m[3] + '-' + pad_(BULAN_EN_[m[2].toLowerCase()], 2) + '-' + pad_(Number(m[1]), 2);
  }
  m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (m) return m[3] + '-' + pad_(Number(m[2]), 2) + '-' + pad_(Number(m[1]), 2);
  m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return m[1] + '-' + m[2] + '-' + m[3];
  return '';
}

// ---------- Nomor nota lama ----------

/**
 * Baca semua file NOTA_<nomor>_<ddmmyyyy>.pdf di folder nota lama (termasuk subfolder bulan),
 * lalu isi noNota transaksi KELUAR yang UD dan tanggalnya cocok.
 *  - NT189 → "NT-189" (format sejak Oktober 2026, urutan bersama)
 *  - format lama (NO11, NoStruk7, 001) dipakai apa adanya
 *  - satu transaksi pada tanggal itu → pakai file nota yang paling akhir dibuat (cetak ulang terakhir)
 *  - beberapa transaksi → dipasangkan berurutan
 */
function cocokkanNotaLama_(semuaT) {
  var peta = {}, jumlahFile = 0, maksNT = 0;
  Object.keys(FOLDER_NOTA_LAMA).forEach(function (udId) {
    var folder;
    try { folder = DriveApp.getFolderById(FOLDER_NOTA_LAMA[udId]); } catch (e) { console.log('Folder nota ' + udId + ' tidak bisa dibuka, dilewati.'); return; }
    peta[udId] = {};
    jelajahNota_(folder, function (f) {
      var m = String(f.getName()).match(/^NOTA_(.*)_(\d{2})(\d{2})(\d{4})\.pdf$/i);
      if (!m) return;
      jumlahFile++;
      var token = m[1];
      var nt = token.match(/^NT(\d+)$/i);
      if (nt) maksNT = Math.max(maksNT, Number(nt[1]));
      var no = nt ? 'NT-' + Number(nt[1]) : /^NT$/i.test(token) ? '' : token;
      if (!no) return;
      var tgl = m[4] + '-' + m[3] + '-' + m[2];
      (peta[udId][tgl] = peta[udId][tgl] || []).push({ no: no, dibuat: f.getDateCreated().getTime() });
    });
  });

  var grup = {};
  semuaT.forEach(function (t) {
    if (t.jenis !== JENIS.KELUAR || !peta[t.udId]) return;
    var k = t.udId + '|' + t.tanggal;
    (grup[k] = grup[k] || []).push(t);
  });
  var cocok = 0, tanpa = 0;
  Object.keys(grup).forEach(function (k) {
    var p = k.split('|');
    var file = (peta[p[0]][p[1]] || []).slice().sort(function (a, b) { return a.dibuat - b.dibuat; });
    var trx = grup[k];
    if (!file.length) { tanpa += trx.length; return; }
    if (trx.length === 1) {
      trx[0].noNota = file[file.length - 1].no;
      cocok++;
      return;
    }
    var unik = [];
    file.forEach(function (f) { if (unik.indexOf(f.no) === -1) unik.push(f.no); });
    trx.forEach(function (t, i) {
      if (unik[i]) { t.noNota = unik[i]; cocok++; } else tanpa++;
    });
  });
  return { file: jumlahFile, cocok: cocok, tanpaNota: tanpa, maksNT: maksNT };
}

function jelajahNota_(folder, fn) {
  var files = folder.getFiles();
  while (files.hasNext()) fn(files.next());
  var sub = folder.getFolders();
  while (sub.hasNext()) jelajahNota_(sub.next(), fn);
}

// ---------- Mulai ulang dari nol ----------

/**
 * Jalankan `mulaiUlangDariNol` dari editor bila ingin mengulang setup + migrasi.
 * Folder EMBEGEH (database, arsip, backup, PDF realisasi) dipindah ke Sampah Drive
 * (masih bisa dipulihkan 30 hari). Spreadsheet INVENTORY lama & template invoice TIDAK disentuh.
 * Setelah ini jalankan: setup → migrasi.
 */
function mulaiUlangDariNol() {
  var p = props_();
  var folderId = p.getProperty('FOLDER_ID');
  if (folderId) {
    try { DriveApp.getFolderById(folderId).setTrashed(true); } catch (e) { /* sudah tidak ada */ }
  }
  var semua = p.getProperties();
  Object.keys(semua).forEach(function (k) {
    if (k === 'DB_ID' || k === 'FOLDER_ID' || k.indexOf('sesi_') === 0) p.deleteProperty(k);
  });
  ScriptApp.getProjectTriggers().forEach(function (t) { ScriptApp.deleteTrigger(t); });
  console.log('✅ Data EMBEGEH lama dipindah ke Sampah. Sekarang jalankan: setup, lalu migrasi.');
}
