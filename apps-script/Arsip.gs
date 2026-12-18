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
