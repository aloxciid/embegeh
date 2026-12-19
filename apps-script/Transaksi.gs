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
