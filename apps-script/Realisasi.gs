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
