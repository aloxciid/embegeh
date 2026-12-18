/* Uji backend Apps Script dengan layanan Google tiruan.  Jalankan: node tests/backend.test.js */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');
const { buatGas } = require('./mock-gas');

let lulus = 0;
function cek(nama, fn) {
  try { fn(); lulus++; } catch (e) { console.error('❌ ' + nama + '\n   ' + (e.stack || e.message)); process.exitCode = 1; }
}

function muat(opsi) {
  const gas = buatGas(opsi);
  const ctx = vm.createContext(Object.assign({}, gas.global));
  const dir = path.join(__dirname, '..', 'apps-script');
  fs.readdirSync(dir).filter((f) => f.endsWith('.gs')).sort((a, b) => (a === 'Config.gs' ? -1 : b === 'Config.gs' ? 1 : a.localeCompare(b)))
    .forEach((f) => vm.runInContext(fs.readFileSync(path.join(dir, f), 'utf8'), ctx, { filename: f }));
  const api = (action, data, token, reqId) => {
    const out = ctx.doPost({ postData: { contents: JSON.stringify({ action, data, token, reqId }) } });
    return JSON.parse(out.s);
  };
  return { gas, ctx, api };
}

function ok(r) { if (!r.ok) throw new Error('API gagal: ' + r.error); return r.data; }

// =====================================================================
const { gas, ctx, api } = muat({ sekarang: '2026-12-18T10:00:00+08:00' });

cek('setup membuat database, UD, admin, trigger', () => {
  ctx.setup();
  ctx.setup(); // aman diulang
  const ss = ctx.dbUtama_();
  Object.keys(ctx.SKEMA).forEach((n) => assert.ok(ss.getSheetByName(n), 'sheet ' + n));
  assert.strictEqual(ctx.bacaTabel_('UD').length, 6);
  assert.strictEqual(ctx.bacaTabel_('Users').length, 1);
  assert.strictEqual(ctx.bacaTabel_('Pelanggan').length, 1);
  assert.strictEqual(gas.triggers.length, 2);
});

let token;
cek('login salah ditolak, login benar dapat token', () => {
  const r = api('login', { username: 'admin', password: 'salah' });
  assert.strictEqual(r.ok, false);
  token = ok(api('login', { username: 'ADMIN', password: 'admin123' })).token;
  assert.ok(token.length >= 32);
  assert.strictEqual(api('bootstrap', {}, 'tokenpalsu').kode, 'SESI');
});

cek('sesi tidak kedaluwarsa: tetap login walau cache dikosongkan & lewat berhari-hari', () => {
  Object.keys(gas.cacheData).forEach((k) => delete gas.cacheData[k]);
  gas.setSekarang('2026-12-25T10:00:00+08:00');
  assert.ok(api('bootstrap', {}, token).ok);
  gas.setSekarang('2026-12-18T10:00:00+08:00');
  const t2 = ok(api('login', { username: 'admin', password: 'admin123' })).token;
  ok(api('logout', {}, t2));
  assert.strictEqual(api('bootstrap', {}, t2).kode, 'SESI', 'setelah Keluar token tidak berlaku');
  assert.ok(api('bootstrap', {}, token).ok, 'perangkat lain tetap login');
  assert.ok(!Object.values(gas.props).includes(token), 'token asli tidak disimpan');
});

cek('kunci login setelah 5x salah', () => {
  ok(api('simpanUser', { username: 'budi', nama: 'Budi', password: 'rahasia1' }, token));
  for (let i = 0; i < 5; i++) api('login', { username: 'budi', password: 'x' });
  const r = api('login', { username: 'budi', password: 'rahasia1' });
  assert.match(r.error, /Terlalu banyak/);
});

let boot;
cek('bootstrap mengembalikan master', () => {
  boot = ok(api('bootstrap', {}, token));
  assert.strictEqual(boot.ud.length, 6);
  assert.strictEqual(boot.ud[0].nama, 'UD. NAJIYAH');
  assert.strictEqual(boot.bulanIni, '2026-12');
});

let brgA, brgB;
cek('simpan kategori, satuan, barang', () => {
  const k = ok(api('simpanKategori', { nama: 'SAYUR' }, token));
  const s = ok(api('simpanSatuan', { nama: 'KG' }, token));
  brgA = ok(api('simpanBarang', { nama: 'Bawang Merah', kategoriId: k.id, satuanId: s.id, udId: 'UD2', harga: 30000, stok: 10 }, token));
  brgB = ok(api('simpanBarang', { nama: 'Kacang Kedelai', kategoriId: k.id, satuanId: s.id, udId: 'UD1', harga: 35000 }, token));
  assert.strictEqual(brgA.stok, 10);
  assert.strictEqual(api('simpanBarang', { nama: 'bawang merah' }, token).ok, false, 'nama dobel ditolak');
  assert.strictEqual(api('hapusSatuan', { id: s.id }, token).ok, false, 'satuan dipakai tidak bisa dihapus');
});

let hasilKeluar;
cek('penjualan campur 2 UD dipecah per UD dengan nomor & jam', () => {
  ok(api('simpanUD', Object.assign({}, boot.ud[0], { noInvBerikut: 77, jamMulai: '09:00', jamSelesai: '14:00' }), token));
  assert.strictEqual(boot.nota.berikutnya, 1);
  ok(api('simpanNota', { prefix: 'NT-', berikutnya: 189 }, token));
  const r = ok(api('simpanTransaksi', {
    jenis: 'KELUAR', tanggal: '2026-12-18', pelangganId: 'P1', items: [
      { barangId: brgA.id, nama: 'Bawang Merah', qty: 5, satuan: 'KG', harga: 30000, udId: 'UD2' },
      { barangId: brgB.id, nama: 'Kacang Kedelai', qty: 40, satuan: 'KG', harga: 35000, udId: 'UD1' },
      { barangId: brgA.id, nama: 'Bawang Merah', qty: 1.5, satuan: 'KG', harga: 30000, udId: 'UD2' }
    ]
  }, token, 'req-1'));
  hasilKeluar = r.transaksi;
  assert.strictEqual(hasilKeluar.length, 2);
  const naj = hasilKeluar.find((t) => t.udId === 'UD1');
  const nab = hasilKeluar.find((t) => t.udId === 'UD2');
  assert.strictEqual(nab.noNota, 'NT-189', 'urutan bersama: UD pertama di input dapat nomor pertama');
  assert.strictEqual(naj.noNota, 'NT-190');
  assert.strictEqual(naj.noInv, '000077');
  assert.strictEqual(naj.total, 1400000);
  assert.ok(naj.jam >= '09:00:00' && naj.jam < '14:00:00', 'jam dalam rentang: ' + naj.jam);
  assert.strictEqual(naj.tenggat, '2026-12-20');
  assert.strictEqual(nab.totalQty, 6.5);
  assert.strictEqual(nab.total, 195000);
  assert.strictEqual(nab.items.length, 2);
  assert.ok(naj.grup && naj.grup === nab.grup);
  const ud = ctx.bacaTabel_('UD');
  assert.strictEqual(ctx.ambilPengaturan_().notaBerikut, '191');
  assert.strictEqual(ud[0].noInvBerikut, '78');
  assert.strictEqual(ctx.bacaTabel_('Barang').find((b) => b.id === brgA.id).stok, '3.5');
});

cek('kirim ulang reqId yang sama tidak membuat transaksi dobel', () => {
  const r = ok(api('simpanTransaksi', { jenis: 'KELUAR', tanggal: '2026-12-18', pelangganId: 'P1', items: [{ barangId: brgA.id, nama: 'x', qty: 1, harga: 1, udId: 'UD2' }] }, token, 'req-1'));
  assert.deepStrictEqual(r.transaksi.map((t) => t.id).sort(), hasilKeluar.map((t) => t.id).sort());
  assert.strictEqual(ctx.bacaTabel_('Transaksi').length, 2);
});

cek('validasi: UD wajib, qty > 0', () => {
  assert.match(api('simpanTransaksi', { jenis: 'KELUAR', tanggal: '2026-12-18', items: [{ nama: 'Tanpa master', qty: 1, harga: 1 }] }, token).error, /Pilih UD/);
  assert.match(api('simpanTransaksi', { jenis: 'KELUAR', tanggal: '2026-12-18', items: [{ nama: 'A', qty: 0, udId: 'UD1' }] }, token).error, /tidak valid/);
});

cek('stok boleh minus', () => {
  ok(api('simpanTransaksi', { jenis: 'KELUAR', tanggal: '2026-12-18', pelangganId: 'P1', items: [{ barangId: brgA.id, nama: 'Bawang Merah', qty: 10, satuan: 'KG', harga: 30000, udId: 'UD2' }] }, token));
  assert.strictEqual(ctx.bacaTabel_('Barang').find((b) => b.id === brgA.id).stok, '-6.5');
});

cek('stok masuk & opname', () => {
  ok(api('simpanTransaksi', { jenis: 'MASUK', tanggal: '2026-12-18', items: [{ barangId: brgA.id, nama: 'Bawang Merah', qty: 20, satuan: 'KG' }] }, token));
  ok(api('simpanTransaksi', { jenis: 'OPNAME', tanggal: '2026-12-18', catatan: 'rusak', items: [{ barangId: brgA.id, nama: 'Bawang Merah', qty: -2.5, satuan: 'KG' }] }, token));
  assert.strictEqual(ctx.bacaTabel_('Barang').find((b) => b.id === brgA.id).stok, '11');
});

cek('edit transaksi: stok disesuaikan, nomor tetap, jam bisa diubah', () => {
  const naj = hasilKeluar.find((t) => t.udId === 'UD1');
  const r = ok(api('simpanTransaksi', {
    id: naj.id, bulanLama: '2026-12', jenis: 'KELUAR', tanggal: '2026-12-18', jam: '10:59:01', pelangganId: 'P1',
    noNota: naj.noNota, noInv: naj.noInv,
    items: [{ barangId: brgB.id, nama: 'Kacang Kedelai', qty: 30, satuan: 'KG', harga: 35000 }]
  }, token));
  const t = r.transaksi[0];
  assert.strictEqual(t.id, naj.id);
  assert.strictEqual(t.noNota, 'NT-190');
  assert.strictEqual(t.jam, '10:59:01');
  assert.strictEqual(t.total, 1050000);
  assert.strictEqual(ctx.bacaTabel_('Barang').find((b) => b.id === brgB.id).stok, '-30');
  assert.strictEqual(ctx.bacaTabel_('Detail').filter((d) => d.trxId === naj.id).length, 1);
});

cek('daftar transaksi bulan berjalan', () => {
  const d = ok(api('daftarTransaksi', { bulan: '2026-12' }, token));
  assert.strictEqual(d.arsip, false);
  assert.strictEqual(d.transaksi.length, 5);
});

let trxLama;
cek('transaksi bulan lalu → tutup bulan → arsip', () => {
  trxLama = ok(api('simpanTransaksi', { jenis: 'KELUAR', tanggal: '2026-11-30', pelangganId: 'P1', items: [{ barangId: brgB.id, nama: 'Kacang Kedelai', qty: 40, satuan: 'KG', harga: 35000, udId: 'UD1' }] }, token)).transaksi[0];
  const ring = ok(api('ringkasan', {}, token));
  assert.deepStrictEqual(ring.bulanBelumDitutup, ['2026-11']);
  const hasil = ok(api('tutupBulan', {}, token));
  assert.strictEqual(hasil[0].bulan, '2026-11');
  assert.strictEqual(hasil[0].jumlah, 1);
  assert.strictEqual(ctx.bacaTabel_('Transaksi').filter((t) => t.tanggal.startsWith('2026-11')).length, 0, 'DB utama bersih');
  assert.strictEqual(ctx.bacaTabel_('Arsip_Index').length, 1);
  const rekap = ctx.bacaTabel_('Rekap');
  assert.strictEqual(rekap.length, 1);
  assert.strictEqual(rekap[0].omzet, '1400000');
  const d = ok(api('daftarTransaksi', { bulan: '2026-11' }, token));
  assert.strictEqual(d.arsip, true);
  assert.strictEqual(d.transaksi.length, 1);
  assert.strictEqual(d.transaksi[0].items[0].nama, 'Kacang Kedelai');
});

cek('edit transaksi arsip → rekap dihitung ulang', () => {
  ok(api('simpanTransaksi', { id: trxLama.id, bulanLama: '2026-11', jenis: 'KELUAR', tanggal: '2026-11-30', pelangganId: 'P1',
    items: [{ barangId: brgB.id, nama: 'Kacang Kedelai', qty: 50, satuan: 'KG', harga: 35000 }] }, token));
  assert.strictEqual(ctx.bacaTabel_('Rekap')[0].omzet, '1750000');
  const lap = ok(api('laporan', { tahun: '2026' }, token));
  assert.strictEqual(lap.bulan[10].total, 1750000);
  assert.strictEqual(lap.bulan[10].arsip, true);
  assert.ok(lap.bulan[11].total > 0, 'Desember dihitung langsung');
});

cek('transaksi baru bertanggal bulan arsip masuk ke file arsip', () => {
  ok(api('simpanTransaksi', { jenis: 'KELUAR', tanggal: '2026-11-15', pelangganId: 'P1', items: [{ barangId: brgB.id, nama: 'Kacang Kedelai', qty: 1, satuan: 'KG', harga: 35000, udId: 'UD1' }] }, token));
  assert.strictEqual(ok(api('daftarTransaksi', { bulan: '2026-11' }, token)).transaksi.length, 2);
  assert.strictEqual(ctx.bacaTabel_('Transaksi').filter((t) => t.tanggal.startsWith('2026-11')).length, 0);
  assert.strictEqual(ctx.bacaTabel_('Rekap')[0].jumlahTrx, '2');
});

cek('hapus transaksi arsip mengembalikan stok', () => {
  const stokSebelum = Number(ctx.bacaTabel_('Barang').find((b) => b.id === brgB.id).stok);
  ok(api('hapusTransaksi', { id: trxLama.id, bulan: '2026-11' }, token));
  const stokSesudah = Number(ctx.bacaTabel_('Barang').find((b) => b.id === brgB.id).stok);
  assert.strictEqual(stokSesudah, stokSebelum + 50);
  assert.strictEqual(ctx.bacaTabel_('Rekap')[0].omzet, '35000');
});

cek('invoice PDF: baris barang digandakan, tag diisi, file sementara dihapus', () => {
  const tplId = gas.buatDoc({
    paras: ['No. Invoice : {{INV}}', 'Tanggal : {{TANGGAL}}', 'Tempo {{TENGGAT}}', 'Total {{SUBTOTAL}}', '{{TERBILANG}}', 'Kepada {{PELANGGAN}}'],
    tables: [[['No.', 'Barang', 'Qty', 'Harga', 'Total'], ['{{No}}', '{{Nama Barang}}', '{{QtySat}}', '{{Harga}}', '{{Total}}'], ['', '', '', 'TOTAL', '{{SUBTOTAL}}']]]
  });
  const ud2 = ctx.bacaTabel_('UD').find((u) => u.id === 'UD2');
  ok(api('simpanUD', Object.assign(ctx.udPublik_(ud2), { templateId: 'https://docs.google.com/document/d/' + tplId + '/edit' }), token));
  const nab = hasilKeluar.find((t) => t.udId === 'UD2');
  const n = Object.keys(gas.files).length;
  const r = ok(api('invoicePdf', { id: nab.id, bulan: '2026-12' }, token));
  const isi = Buffer.from(r.base64, 'base64').toString();
  assert.ok(isi.startsWith('%PDF'));
  const doc = JSON.parse(isi.slice('%PDF-mock '.length));
  assert.strictEqual(doc.tables[0].length, 4, 'header + 2 barang + total');
  assert.deepStrictEqual(doc.tables[0][1], ['1', 'Bawang Merah', '5 KG', 'Rp30,000', 'Rp150,000']);
  assert.deepStrictEqual(doc.tables[0][2], ['2', 'Bawang Merah', '1.5 KG', 'Rp30,000', 'Rp45,000']);
  assert.strictEqual(doc.tables[0][3][4], 'Rp195,000');
  assert.ok(doc.paras.includes('Tanggal : 18/12/2026'));
  assert.ok(doc.paras.includes('Seratus Sembilan Puluh Lima Ribu Rupiah'));
  assert.ok(doc.paras.includes('Kepada SPPG SUKARAJA 3'));
  assert.strictEqual(Object.keys(gas.files).length, n, 'salinan sementara terhapus');
  assert.ok(r.nama.endsWith('.pdf'));
});

cek('terbilang', () => {
  assert.strictEqual(ctx.terbilang_(1400000), 'Satu Juta Empat Ratus Ribu');
  assert.strictEqual(ctx.terbilang_(1011), 'Seribu Sebelas');
  assert.strictEqual(ctx.terbilang_(215000), 'Dua Ratus Lima Belas Ribu');
});

cek('backup & pengguna', () => {
  const b = ok(api('backupSekarang', {}, token));
  assert.match(b.nama, /^Backup_Manual_/);
  const users = ok(api('daftarUser', {}, token));
  assert.strictEqual(users.length, 2);
  assert.strictEqual(users[0].hash, undefined, 'hash tidak bocor');
  assert.match(api('simpanUser', { id: 'U1', username: 'admin', nama: 'Admin', aktif: false }, token).error, /akun sendiri/);
  ok(api('gantiPassword', { passwordLama: 'admin123', passwordBaru: 'barubaru' }, token));
  assert.ok(api('login', { username: 'admin', password: 'barubaru' }).ok);
});

cek('nota PDF lewat Google Docs dengan huruf asli & harga rata kanan', () => {
  const naj = hasilKeluar.find((t) => t.udId === 'UD1');
  const r = ok(api('notaPdf', { id: naj.id, bulan: '2026-12' }, token));
  assert.strictEqual(r.nama, 'NOTA_NT190_18122026.pdf');
  const log = JSON.parse(Buffer.from(r.base64, 'base64').toString().slice('%PDF-mock '.length));
  const teks = log.filter((x) => x[0] === 'appendParagraph').map((x) => x[1]);
  assert.ok(teks.includes('UD. NAJIYAH'));
  assert.ok(teks.includes('NT-190   18/12/2026 10:59:01'));
  const baris = teks.find((x) => x.startsWith('30KG x Rp.35.000'));
  assert.strictEqual(baris.length, 36, 'harga rata kanan 36 karakter: "' + baris + '"');
  assert.ok(baris.endsWith('Rp.1.050.000'));
  assert.ok(teks.includes('Sub Total       : Rp.1.050.000'));
  gas.files['1PjDWcy4Z8CEA8fhdOHcnzPscMn_N0HZ2'] = { kind: 'file', name: 'logo.png', parent: null };
  const nab = hasilKeluar.find((t) => t.udId === 'UD2');
  const r2 = ok(api('notaPdf', { id: nab.id, bulan: '2026-12' }, token));
  const log2 = JSON.parse(Buffer.from(r2.base64, 'base64').toString().slice('%PDF-mock '.length));
  assert.ok(log2.some((x) => x[0] === 'insertImage'), 'logo NABILA');
  assert.ok(log2.some((x) => x[0] === 'appendTableCell' && x[1] === 'Rp.150.000'));
  assert.match(api('notaPdf', { id: 'x', bulan: '2026-12' }, token).error, /tidak ditemukan/);
});

let real;
cek('realisasi: simpan, edit, nama file, PDF ke folder Realisasi', () => {
  real = ok(api('simpanRealisasi', { tanggalPo: '2026-09-26', tanggalDis: '2026-09-27', pelangganId: 'P1', items: [
    { barangId: brgA.id, nama: 'Bawang Merah', qty: 5, satuan: 'KG', harga: 30000 },
    { barangId: brgB.id, nama: 'Kacang Kedelai', qty: 40, satuan: 'KG', harga: 35000, udId: 'UD1' }
  ] }, token));
  assert.strictEqual(real.namaFile, 'Realisasi_PO26DIS27_09_26');
  assert.strictEqual(real.judul, 'PO 26 – Distribusi 27 September 2026');
  assert.strictEqual(ctx.judulRealisasi_({ tanggalPo: '2026-08-31', tanggalDis: '2026-09-01' }), 'PO 31 Agustus – Distribusi 1 September 2026');
  assert.strictEqual(real.items[0].udId, 'UD2', 'UD default dari barang');
  assert.strictEqual(real.total, 1550000);
  real = ok(api('simpanRealisasi', Object.assign({}, real, { items: real.items.concat([{ nama: 'Beras', qty: 2, satuan: 'KG', harga: 15000, udId: 'UD4' }]) }), token));
  assert.strictEqual(real.items.length, 3);
  assert.strictEqual(ctx.bacaTabel_('RealisasiDetail').length, 3);
  const pdf1 = ok(api('realisasiPdf', { id: real.id }, token));
  const pdf2 = ok(api('realisasiPdf', { id: real.id }, token));
  assert.strictEqual(pdf2.nama, 'Realisasi_PO26DIS27_09_26.pdf');
  const folderReal = Object.values(gas.folders).find((f) => f.name === 'Realisasi');
  const diFolder = () => Object.values(gas.files).filter((f) => f.parent === folderReal && !f.trashed);
  assert.strictEqual(diFolder().length, 1, 'ekspor ulang menggantikan file lama');
  assert.ok(!gas.files[pdf1.fileId], 'file lama dihapus permanen (tidak di Sampah)');
  // edit setelah diekspor → PDF dibuat ulang otomatis, nama ikut tanggal baru
  const diedit = ok(api('simpanRealisasi', Object.assign({}, real, { tanggalDis: '2026-09-28' }), token));
  assert.strictEqual(diedit.pdfDiperbarui, 'Realisasi_PO26DIS28_09_26.pdf');
  assert.strictEqual(diFolder().length, 1);
  assert.strictEqual(diFolder()[0].name, 'Realisasi_PO26DIS28_09_26.pdf');
  assert.ok(!gas.files[pdf2.fileId]);
  // realisasi lain dengan tanggal sama tidak menimpa file milik realisasi pertama
  const lain = ok(api('simpanRealisasi', { tanggalPo: '2026-09-26', tanggalDis: '2026-09-28', pelangganId: 'P1', items: [{ nama: 'Telur', qty: 1, harga: 1, udId: 'UD6' }] }, token));
  const pdfLain = ok(api('realisasiPdf', { id: lain.id }, token));
  assert.strictEqual(pdfLain.nama, 'Realisasi_PO26DIS28_09_26_2.pdf');
  assert.strictEqual(diFolder().length, 2);
  ok(api('hapusRealisasi', { id: lain.id }, token));
  assert.strictEqual(diFolder().length, 1, 'hapus realisasi ikut hapus PDF-nya');
  real = diedit;
  const pdf3 = { fileId: diedit.fileId };
  const log = JSON.parse(Buffer.from(pdf2.base64, 'base64').toString().slice('%PDF-mock '.length));
  const tabel = log.find((x) => x[0] === 'appendTable' && x[1].includes('NAMA BARANG'));
  assert.ok(tabel[1].includes('UD. HIKAM') && tabel[1].includes('Rp1,580,000'));
  const d = ok(api('daftarRealisasi', { bulan: '2026-09' }, token));
  assert.strictEqual(d.realisasi.length, 1);
  assert.strictEqual(d.realisasi[0].fileId, pdf3.fileId);
});

cek('realisasi diproses jadi penjualan per UD (tanggal distribusi) lalu terkunci', () => {
  const noInvSebelum = ctx.bacaTabel_('UD').find((u) => u.id === 'UD4').noInvBerikut;
  const h = ok(api('prosesRealisasi', { id: real.id }, token, 'proses-1'));
  assert.strictEqual(h.transaksi.length, 3);
  assert.ok(h.transaksi.every((t) => t.tanggal === '2026-09-28' && t.grup === real.id));
  assert.strictEqual(h.realisasi.status, 'DIPROSES');
  assert.strictEqual(ctx.bacaTabel_('UD').find((u) => u.id === 'UD4').noInvBerikut, String(Number(noInvSebelum) + 1));
  // kirim ulang (sinyal putus) tidak dobel
  ok(api('prosesRealisasi', { id: real.id }, token, 'proses-1'));
  assert.match(api('prosesRealisasi', { id: real.id }, token).error, /sudah diproses/);
  assert.match(api('simpanRealisasi', Object.assign({}, real), token).error, /sudah diproses/);
  const sep = ok(api('daftarTransaksi', { bulan: '2026-09' }, token));
  assert.strictEqual(sep.transaksi.length, 3);
  assert.match(sep.transaksi[0].catatan, /^Realisasi PO 26 – Distribusi 28 September 2026/);
  // bersihkan supaya uji arsip berikutnya tetap sama
  sep.transaksi.forEach((t) => ok(api('hapusTransaksi', { id: t.id, bulan: '2026-09' }, token)));
  ok(api('hapusRealisasi', { id: real.id }, token));
  assert.strictEqual(ctx.bacaTabel_('Realisasi').length, 0);
});

cek('trigger tutupBulanOtomatis di bulan berikutnya', () => {
  gas.setSekarang('2027-01-01T01:05:00+08:00');
  const h = ctx.tutupBulanOtomatis();
  assert.strictEqual(h[0].bulan, '2026-12');
  assert.strictEqual(ctx.bacaTabel_('Transaksi').length, 0);
  assert.strictEqual(ctx.bacaTabel_('Arsip_Index').length, 2);
  const d = ok(api('daftarTransaksi', { bulan: '2026-12' }, token));
  assert.strictEqual(d.arsip, true);
  assert.strictEqual(d.transaksi.length, 5);
});

// =====================================================================
// MIGRASI dari spreadsheet lama tiruan
const m2 = muat({ sekarang: '2026-12-18T10:00:00+08:00' });
cek('migrasi data lama', () => {
  const lama = m2.gas.global.SpreadsheetApp.create('INVENTORY');
  const tulis = (nama, rows) => {
    const sh = lama.insertSheet(nama);
    sh.data = rows.map((r) => r.slice());
  };
  tulis('KATEGORI', [['ID KATEGORI', 'NAMA KATEGORI'], ['K1', 'DAGING'], ['K6', 'RAGI']]);
  tulis('SATUAN', [['ID SATUAN', 'SATUAN'], ['S4', 'KG'], ['S11', 'PAPAN']]);
  tulis('BARANG', [['ID', 'KAT', 'NAMA', 'STOK', 'SAT', 'MIN', 'AWAL', 'HARGA', 'UD'],
    ['BRG12', 'K6', 'Bawang Merah', '-438', 'S4', '10', '15.7', '42000', 'UD. NABILA'],
    ['BRG57', 'K1', 'Tahu', '-407', 'S11', '', '', '100000', 'UD. JANNATUN NAIM']]);
  tulis('TRANSAKSI', [['ID', 'TGL', 'ADMIN', 'JENIS', 'KET'],
    ['aaa', new Date('2026-04-21T00:00:00+08:00'), 'ROSYID', 'KELUAR', 'x'],
    ['bbb', 'Tuesday, 21 April 2026', 'ROSYID', 'MASUK', ''],
    ['ccc', 'Sunday, 26 April 2026', 'ROSYID', 'OpKELUAR', 'Rusak'],
    ['ddd', 'Wednesday, 16 December 2026', 'ROSYID', 'KELUAR', ''],
    ['eee', 'Thursday, 17 December 2026', 'ROSYID', 'KELUAR', '']]);
  tulis('DETAIL TRANSAKSI', [['ID', 'NOTA', 'BRG', 'QTY', 'SAT', 'HARGA', 'HBM', 'UD'],
    ['1', 'aaa', 'Bawang Merah', '5', '', '', '', ''],
    ['2', 'aaa', 'BRG57', '16', 'S11', '', '82500', 'UD. JANNATUN NAIM'],
    ['3', 'aaa', 'BERAS', '159', '', '15000', '', ''],
    ['4', 'bbb', 'BRG12', '4.6', 'S4', '', '0', 'UD. NABILA'],
    ['5', 'ccc', 'BRG12', '2', 'S4', '', '0', ''],
    ['6', 'ddd', 'BRG12', '5', 'S4', '', '30000', 'UD. NABILA']]);
  m2.ctx.APP.SUMBER_LAMA = lama.getId();
  const root = m2.gas.global.DriveApp.getRootFolder();
  const fNaim = root.createFolder('UD. JANNATUN NAIM');
  const fNab = root.createFolder('UD. NABILA');
  const fNaj = root.createFolder('UD. NAJIYAH');
  const sub = fNaim.createFolder('04-26');
  const file = (folder, name, iso) => { m2.gas.files['f' + name + folder.id] = { kind: 'file', name, parent: folder, created: new Date(iso) }; };
  file(sub, 'NOTA_006_21042026.pdf', '2026-04-21T10:00:00Z');
  file(sub, 'NOTA_007_21042026.pdf', '2026-04-21T12:00:00Z'); // cetak ulang terakhir
  file(fNab, 'NOTA_NO11_21042026.pdf', '2026-04-21T10:00:00Z');
  file(fNab, 'NOTA_NT218_08122026.pdf', '2026-12-08T10:00:00Z');
  file(fNab, 'NOTA_NT_16122026.pdf', '2026-12-16T10:00:00Z');
  file(fNaj, 'catatan.txt', '2026-04-21T10:00:00Z');
  m2.ctx.FOLDER_NOTA_LAMA = { UD1: fNaj.id, UD2: fNab.id, UD3: fNaim.id };
  const h = m2.ctx.migrasi(); // tanpa setup: migrasi menjalankan setup sendiri
  assert.strictEqual(h.dilewati, 1, 'nota eee tanpa detail dilewati');
  // aaa → 3 transaksi (NABILA, JANNATUN NAIM, tanpa UD); bbb, ccc, ddd → 1 masing-masing
  assert.strictEqual(h.transaksi, 6);
  assert.strictEqual(m2.ctx.bacaTabel_('Barang').find((b) => b.id === 'BRG12').stok, '-438', 'stok lama dipertahankan');
  assert.strictEqual(m2.ctx.bacaTabel_('Arsip_Index').length, 1, 'April diarsip');
  assert.strictEqual(m2.ctx.bacaTabel_('Transaksi').length, 1, 'Desember di DB utama');
  const tok = ok(m2.api('login', { username: 'admin', password: 'admin123' })).token;
  const apr = ok(m2.api('daftarTransaksi', { bulan: '2026-04' }, tok)).transaksi;
  const tahu = apr.find((t) => t.udId === 'UD3');
  assert.strictEqual(tahu.total, 1320000);
  assert.strictEqual(tahu.items[0].satuan, 'PAPAN');
  const op = apr.find((t) => t.jenis === 'OPNAME');
  assert.strictEqual(op.items[0].qty, -2);
  const bawang = apr.find((t) => t.udId === 'UD2');
  assert.strictEqual(bawang.items[0].barangId, 'BRG12', 'nama lama dicocokkan ke master');
  const tanpaUd = apr.find((t) => t.jenis === 'KELUAR' && !t.udId);
  assert.strictEqual(tanpaUd.items[0].nama, 'BERAS');
  assert.match(m2.api('login', {}).error || '', /wajib/);
  assert.throws(() => m2.ctx.migrasi(), /sudah pernah/);
  assert.strictEqual(tahu.noNota, '007', 'nota JANNATUN NAIM: file cetak terakhir');
  assert.strictEqual(bawang.noNota, 'NO11', 'nota NABILA format lama apa adanya');
  assert.strictEqual(h.nota.maksNT, 218);
  assert.strictEqual(m2.ctx.ambilPengaturan_().notaBerikut, '219', 'lanjut dari NT-218');
  const des = ok(m2.api('daftarTransaksi', { bulan: '2026-12' }, tok)).transaksi;
  assert.strictEqual(des[0].noNota, '', 'tidak ada file nota bernomor tanggal 16 Des');
  // mulai ulang dari nol → setup → migrasi lagi
  m2.ctx.mulaiUlangDariNol();
  assert.strictEqual(m2.gas.props.DB_ID, undefined);
  const h2 = m2.ctx.migrasi();
  assert.strictEqual(h2.transaksi, 6);
  assert.strictEqual(m2.ctx.bacaTabel_('Users').length, 1);
  assert.ok(m2.api('login', { username: 'admin', password: 'admin123' }).ok);
});

console.log((process.exitCode ? '⚠️ ' : '✅ ') + lulus + ' pengujian lulus');
