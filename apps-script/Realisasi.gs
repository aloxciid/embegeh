/**
 * Realisasi: daftar barang satu kali distribusi (boleh campur UD),
 * dibuat SEBELUM nota & invoice.
 *  - Bisa diedit selama belum diproses.
 *  - Export PDF → disimpan di folder Drive EMBEGEH/Realisasi
 *    dengan nama Realisasi_PO{tglPO}DIS{tglDis}_{bulan}_{tahun}, contoh Realisasi_PO26DIS27_09_26.
 *  - "Proses jadi penjualan" → membuat transaksi KELUAR per UD (bertanggal distribusi),
 *    lengkap dengan nomor INV & nota.
 */

function realPublik_(r, detail) {
  return {
    id: r.id, tanggalPo: r.tanggalPo, tanggalDis: r.tanggalDis, pelangganId: r.pelangganId,
    catatan: r.catatan, totalQty: num_(r.totalQty), total: num_(r.total), status: r.status || 'DRAFT',
    trxIds: r.trxIds ? String(r.trxIds).split(',') : [], fileId: r.fileId, namaFile: r.namaFile || namaRealisasi_(r),
    judul: judulRealisasi_(r),
    oleh: r.oleh, dibuat: r.dibuat, diubah: r.diubah,
    items: (detail || []).sort(function (a, b) { return num_(a.urut) - num_(b.urut); }).map(function (d) {
      return { barangId: d.barangId, nama: d.nama, qty: num_(d.qty), satuan: d.satuan, harga: num_(d.harga),
               subtotal: num_(d.subtotal), udId: d.udId };
    })
  };
}

/** Realisasi_PO26DIS27_09_26 → tanggal PO 26, distribusi 27 September 2026 */
function namaRealisasi_(r) {
  var po = String(r.tanggalPo || '').split('-');
  var dis = String(r.tanggalDis || '').split('-');
  if (po.length !== 3 || dis.length !== 3) return 'Realisasi';
  return 'Realisasi_PO' + po[2] + 'DIS' + dis[2] + '_' + dis[1] + '_' + dis[0].slice(2);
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

function aksiDaftarRealisasi_(data) {
  var bulan = String(data.bulan || bulanIni_());
  var rows = bacaTabel_('Realisasi').filter(function (r) { return String(r.tanggalDis).slice(0, 7) === bulan; });
  var ids = {};
  rows.forEach(function (r) { ids[r.id] = []; });
  bacaTabel_('RealisasiDetail').forEach(function (d) { if (ids[d.realId]) ids[d.realId].push(d); });
  var hasil = rows.map(function (r) { return realPublik_(r, ids[r.id]); });
  hasil.sort(function (a, b) { return (b.tanggalDis + b.dibuat).localeCompare(a.tanggalDis + a.dibuat); });
  return { bulan: bulan, realisasi: hasil };
}

function aksiSimpanRealisasi_(data, user) {
  var tPo = cekTanggal_(data.tanggalPo, 'Tanggal PO');
  var tDis = cekTanggal_(data.tanggalDis, 'Tanggal distribusi');
  var items = normalItems_(data.items, JENIS.KELUAR);
  var barangMap = petaBarang_();
  items.forEach(function (it) {
    if (!it.udId) it.udId = (barangMap[it.barangId] || {}).udId || '';
    if (!it.udId) throw new Error('Pilih UD untuk barang "' + it.nama + '".');
  });

  var lama = data.id ? bacaRealisasi_(String(data.id)) : null;
  if (data.id && !lama) throw new Error('Realisasi tidak ditemukan.');
  if (lama && lama.r.status === 'DIPROSES') throw new Error('Realisasi sudah diproses jadi penjualan. Ubah transaksinya lewat Riwayat.');

  var r = lama ? lama.r : { id: 'R' + tDis.replace(/-/g, '').slice(2) + '-' + acak_(4), status: 'DRAFT', trxIds: '', fileId: '', oleh: user.nama, dibuat: sekarangIso_() };
  r.tanggalPo = tPo;
  r.tanggalDis = tDis;
  r.pelangganId = String(data.pelangganId || '');
  r.catatan = String(data.catatan || '');
  r.namaFile = namaRealisasi_(r);
  var q = 0, tot = 0;
  items.forEach(function (it) { q += it.qty; tot += it.subtotal; });
  r.totalQty = bulat_(q);
  r.total = bulat_(tot);
  if (lama) r.diubah = sekarangIso_() + ' oleh ' + user.nama;

  var detail = items.map(function (it, i) {
    return { id: r.id + '-' + (i + 1), realId: r.id, urut: i + 1, barangId: it.barangId, nama: it.nama,
             qty: it.qty, satuan: it.satuan, harga: it.harga, subtotal: it.subtotal, udId: it.udId };
  });
  if (lama) {
    hapusBaris_('RealisasiDetail', lama.d.map(function (x) { return x._row; }));
    ubahBaris_('Realisasi', lama.r._row, r);
  } else {
    tambahBaris_('Realisasi', [r]);
  }
  tambahBaris_('RealisasiDetail', detail);

  // Sudah pernah diekspor? Buat ulang PDF supaya di Drive tidak tersisa versi yang salah.
  var hasil = realPublik_(r, detail);
  if (lama && r.fileId) {
    var baru = bacaRealisasi_(r.id);
    var pdf = eksporRealisasi_(baru);
    hasil = realPublik_(baru.r, baru.d);
    hasil.pdfDiperbarui = pdf.nama;
  }
  return hasil;
}

function aksiHapusRealisasi_(data) {
  var lama = bacaRealisasi_(String(data.id || ''));
  if (!lama) throw new Error('Realisasi tidak ditemukan.');
  if (lama.r.fileId) hapusPermanen_(lama.r.fileId);
  hapusBaris_('RealisasiDetail', lama.d.map(function (x) { return x._row; }));
  hapusBaris_('Realisasi', [lama.r._row]);
  return { ok: true };
}

/** Ubah realisasi menjadi transaksi penjualan per UD. */
function aksiProsesRealisasi_(data, user) {
  var lama = bacaRealisasi_(String(data.id || ''));
  if (!lama) throw new Error('Realisasi tidak ditemukan.');
  if (lama.r.status === 'DIPROSES') throw new Error('Realisasi ini sudah diproses.');
  var items = lama.d.sort(function (a, b) { return num_(a.urut) - num_(b.urut); }).map(function (d) {
    return { barangId: d.barangId, nama: d.nama, qty: num_(d.qty), satuan: d.satuan, harga: num_(d.harga),
             subtotal: num_(d.subtotal), udId: d.udId };
  });
  var trx = buatKeluar_({
    pelangganId: lama.r.pelangganId, grup: lama.r.id,
    catatan: 'Realisasi ' + judulRealisasi_(lama.r) + (lama.r.catatan ? ' — ' + lama.r.catatan : '')
  }, lama.r.tanggalDis, items, user);
  lama.r.status = 'DIPROSES';
  lama.r.trxIds = trx.map(function (t) { return t.id; }).join(',');
  lama.r.diubah = sekarangIso_() + ' oleh ' + user.nama;
  ubahBaris_('Realisasi', lama.r._row, lama.r);
  return { transaksi: trx, realisasi: realPublik_(lama.r, lama.d) };
}

// ---------- PDF ----------

function aksiRealisasiPdf_(data) {
  var lama = bacaRealisasi_(String(data.id || ''));
  if (!lama) throw new Error('Realisasi tidak ditemukan.');
  return eksporRealisasi_(lama);
}

/** Buat PDF, simpan di folder Realisasi, hapus permanen PDF versi sebelumnya milik realisasi ini. */
function eksporRealisasi_(lama) {
  var r = realPublik_(lama.r, lama.d);
  var nama = namaRealisasi_(lama.r);
  // Nama bentrok dengan PDF realisasi lain (tanggal sama)? beri akhiran _2, _3, ...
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
  var BIRU = '#a4c2f4', GARIS = '#c9d3df', ABU = '#f3f6fa';
  var pel = bacaTabel_('Pelanggan').filter(function (p) { return p.id === r.pelangganId; })[0] || {};
  var udNama = {};
  bacaTabel_('UD').forEach(function (u) { udNama[u.id] = u.nama; });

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

  var judul = gaya(body.getChild(0).asParagraph().setText('REALISASI'), 16, true, '#1f3864');
  judul.setAlignment(H.CENTER).setSpacingAfter(2);
  gaya(body.appendParagraph(r.judul.toUpperCase()), 11, true, '#1f3864').setAlignment(H.CENTER).setSpacingAfter(2);
  gaya(body.appendParagraph(nama), 8, false, '#777777').setAlignment(H.CENTER).setSpacingAfter(10);

  var info = body.appendTable([
    ['Pelanggan', ': ' + (pel.nama || '-'), 'Tanggal PO', ': ' + tglPanjangId_(r.tanggalPo)],
    ['Alamat', ': ' + (pel.alamat || '-'), 'Tanggal Distribusi', ': ' + tglPanjangId_(r.tanggalDis)]
  ]);
  info.setBorderWidth(0);
  [70, 190, 95, 160].forEach(function (w, i) { info.setColumnWidth(i, w); });
  for (var i = 0; i < info.getNumRows(); i++) {
    for (var j = 0; j < 4; j++) {
      var c = info.getRow(i).getCell(j);
      c.setPaddingTop(1).setPaddingBottom(1).setPaddingLeft(0);
      gaya(c.editAsText(), 9, j % 2 === 0);
    }
  }
  body.appendParagraph('').setSpacingAfter(4);

  // Tabel barang
  var head = ['NO', 'NAMA BARANG', 'JMLH/QTY', 'SATUAN', 'HARGA BM/KG', 'JUMLAH', 'UD'];
  var isi = [head];
  r.items.forEach(function (it, k) {
    isi.push([String(k + 1), it.nama, fmtQty_(it.qty), it.satuan, rpInv_(it.harga), rpInv_(it.subtotal), udNama[it.udId] || it.udId || '-']);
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
      if (b === 0) cell.setBackgroundColor(BIRU);
      else if (akhir) cell.setBackgroundColor(ABU);
      else if (b % 2 === 0) cell.setBackgroundColor('#fafbfd');
      gaya(cell.editAsText(), b === 0 ? 8 : 8.5, b === 0 || akhir);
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
  urut.forEach(function (u) { rekap.push([udNama[u] || u, String(per[u].n), rpInv_(per[u].tot)]); });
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
      gaya(c2.editAsText(), x === 0 ? 8 : 8.5, x === 0 || akhir2);
      c2.getChild(0).asParagraph().setAlignment(x === 0 ? H.CENTER : y === 0 ? H.LEFT : H.RIGHT);
    }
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
