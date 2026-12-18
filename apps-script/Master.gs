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
