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
