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
