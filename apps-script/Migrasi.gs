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
