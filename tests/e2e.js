/* Uji tampilan di browser sungguhan (Playwright) dengan backend tiruan. Jalankan: node tests/e2e.js */
'use strict';
const { chromium, devices } = require('playwright');
const path = require('path');
const fs = require('fs');
const { buatServer } = require('./server');

const OUT = process.env.OUT || path.join(__dirname, 'out');
fs.mkdirSync(OUT, { recursive: true });
const PORT = 8765;
const URL = 'http://localhost:' + PORT + '/';

(async () => {
  const { srv, ctx, gas } = await buatServer(PORT);
  ctx.APP.VERSI_ASLI = ctx.APP.VERSI;
  // ---- data contoh ----
  const api = (a, d, t) => JSON.parse(ctx.doPost({ postData: { contents: JSON.stringify({ action: a, data: d, token: t }) } }).s);
  const tok = api('login', { username: 'admin', password: 'admin123' }).data.token;
  const sat = {};
  ['KG', 'PAPAN', 'POUCH', 'RTG', 'PAK', 'PCS'].forEach((n) => { sat[n] = api('simpanSatuan', { nama: n }, tok).data.id; });
  const kat = api('simpanKategori', { nama: 'SEMBAKO' }, tok).data.id;
  const brg = [
    ['Mentimun', 'KG', 'UD2', 10000], ['Selada', 'KG', 'UD2', 42000], ['Bawang Merah', 'KG', 'UD2', 30000], ['Bawang Putih', 'KG', 'UD2', 31000],
    ['Cabai Besar', 'KG', 'UD2', 60000], ['Cabai Rawit', 'KG', 'UD2', 62000], ['Tomat', 'KG', 'UD2', 12000],
    ['Desaku Bawang Putih Bubuk 6×6×12pcs', 'RTG', 'UD2', 15000], ["Kaldu Jamur Wang's Renceng 10×2×12×6g", 'RTG', 'UD2', 16000],
    ['Tepung Terigu Payung 1KG', 'PAK', 'UD2', 20000], ['Garam Kapal 40×250g', 'PCS', 'UD2', 4000], ['Gulavit 1KG', 'PAK', 'UD2', 25000],
    ['Kacang Kedelai', 'KG', 'UD1', 35000], ['Tahu', 'PAPAN', 'UD3', 82500], ['Minyak Goreng Fortune 12×1L', 'POUCH', 'UD3', 22500],
    ['Beras Putih', 'KG', 'UD4', 14900], ['Jagung', 'KG', 'UD2', 15000]
  ].map(([nama, s, ud, harga]) => api('simpanBarang', { nama, satuanId: sat[s], kategoriId: kat, udId: ud, harga, stok: 100 }, tok).data);
  const tpl = gas.buatDoc({ paras: ['INVOICE {{INV}}'], tables: [[['No', 'Barang'], ['{{No}}', '{{Nama Barang}}']]] });
  const ud4 = ctx.udPublik_(ctx.bacaTabel_('UD').find((u) => u.id === 'UD4'));
  api('simpanUD', Object.assign(ud4, { templateId: tpl }), tok);
  // contoh nota NABILA persis seperti PDF asli (12 barang)
  const qtyNabila = [83, 13, 6, 5, 6, 2, 4, 3, 10, 35, 10, 1];
  const hargaNabila = [10000, 42000, 30000, 31000, 60000, 62000, 12000, 15000, 16000, 20000, 4000, 25000];
  const trxNabila = api('simpanTransaksi', { jenis: 'KELUAR', tanggal: '2026-12-13', pelangganId: 'P1', items: brg.slice(0, 12).map((b, i) => ({
    barangId: b.id, nama: b.nama, qty: qtyNabila[i], satuan: Object.keys(sat).find((k) => sat[k] === b.satuanId), harga: hargaNabila[i], udId: 'UD2' })) }, tok).data.transaksi[0];
  api('simpanTransaksi', { id: trxNabila.id, bulanLama: '2026-12', jenis: 'KELUAR', tanggal: '2026-12-13', jam: '18:50:48', pelangganId: 'P1', noNota: 'NT-', noInv: trxNabila.noInv,
    items: trxNabila.items }, tok);
  const ud1 = ctx.udPublik_(ctx.bacaTabel_('UD').find((u) => u.id === 'UD1'));
  api('simpanNota', { prefix: 'NT-', berikutnya: 189 }, tok);

  const browser = await chromium.launch();
  const hasil = [];
  const errs = [];

  // ================= DESKTOP =================
  const page = await browser.newPage({ viewport: { width: 1280, height: 860 }, deviceScaleFactor: 1 });
  page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/fonts\.g/.test(m.text())) errs.push('console: ' + m.text()); });
  await page.goto(URL);
  await page.fill('#lg-user', 'admin');
  await page.fill('#lg-pass', 'salah');
  await page.click('#btn-login');
  await page.waitForFunction(() => document.getElementById('login-err').textContent.length > 0);
  hasil.push('login salah: ' + await page.textContent('#login-err'));
  await page.fill('#lg-pass', 'admin123');
  await page.click('#btn-login');
  await page.waitForSelector('#app:not(.hidden) .stat');
  await page.screenshot({ path: path.join(OUT, '01-beranda-pc.png') });

  // Mode nota: NAJIYAH otomatis per UD, JANNATUN NAIM isi sendiri
  const udx = (id) => ctx.udPublik_(ctx.bacaTabel_('UD').find((u) => u.id === id));
  api('simpanUD', Object.assign(udx('UD1'), { notaMode: 'OTOMATIS', notaPrefix: 'NoStruk', notaDigit: 0, notaBerikut: 15 }), tok);
  api('simpanUD', Object.assign(udx('UD3'), { notaMode: 'MANUAL' }), tok);
  await page.click('#btn-refresh');
  await page.waitForSelector('.toast:text("Data diperbarui")');

  // Penjualan campuran 3 UD
  await page.goto(URL + '#/keluar');
  await page.waitForSelector('[data-cari]');
  async function tambah(kata, qty, harga) {
    await page.fill('[data-cari]', kata);
    await page.waitForSelector('.saran:not(.hidden) [data-pilih="0"]');
    await page.keyboard.press('Enter');
    const q = page.locator('[data-items] [data-i="qty"]').last();
    await q.fill(String(qty));
    if (harga !== undefined) await page.locator('[data-items] [data-i="harga"]').last().fill(String(harga));
  }
  await tambah('kedelai', 40);
  await tambah('tahu', 15);
  await tambah('minyak fortune', 12);
  await tambah('beras', 132);
  await tambah('bawang merah', '1,5');
  await page.click('[data-aksi="simpan"]');
  await page.waitForSelector('.toast:text("Isi No. nota")');
  hasil.push('validasi nota manual: ' + await page.locator('.toast.err').last().textContent());
  await page.fill('[data-nota-manual="UD3"]', '015');
  await page.screenshot({ path: path.join(OUT, '02-penjualan-pc.png'), fullPage: true });
  const totalTeks = await page.textContent('[data-total] .tot');
  hasil.push('total form: ' + totalTeks);
  await page.click('[data-aksi="simpan"]');
  await page.waitForSelector('.modal h3:text("Penjualan tersimpan ✓")');
  const jumlahKartu = await page.locator('.modal .card').count();
  hasil.push('transaksi terbentuk: ' + jumlahKartu);
  await page.screenshot({ path: path.join(OUT, '03-hasil-simpan.png') });

  // Nota NAJIYAH
  async function nota(nomorKartu, file) {
    await page.locator('.modal .card').nth(nomorKartu).locator('[data-nota]').click();
    await page.waitForSelector('.modal h3:text-matches("^Nota")');
    hasil.push('nota PDF: ' + await page.locator('.modal-bg').last().locator('a[download]').getAttribute('download'));
    await page.locator('.modal-bg').last().locator('[data-tutup]').first().click();
  }
  const kartu = await page.locator('.modal .card').allTextContents();
  hasil.push('kartu: ' + kartu.map((k) => k.replace(/\s+/g, ' ').trim()).join(' | '));
  await nota(kartu.findIndex((k) => k.includes('NAJIYAH')), '04-nota-najiyah.png');
  await nota(kartu.findIndex((k) => k.includes('JANNATUN')), '05-nota-naim.png');
  const adaNotaHikam = await page.locator('.modal .card').nth(kartu.findIndex((k) => k.includes('HIKAM'))).locator('[data-nota]').count();
  hasil.push('tombol nota HIKAM: ' + adaNotaHikam);

  // Invoice HIKAM (template tiruan)
  await page.locator('.modal .card').nth(kartu.findIndex((k) => k.includes('HIKAM'))).locator('[data-inv]').click();
  await page.waitForSelector('.modal h3:text-matches("Invoice")');
  hasil.push('invoice modal: ' + await page.locator('.modal-bg').last().locator('a[download]').getAttribute('download'));
  await page.locator('.modal-bg').last().locator('[data-tutup]').first().click();
  await page.locator('.modal-bg').last().locator('.btn.pri').click();

  // Riwayat + nota NABILA dari riwayat + edit
  await page.goto(URL + '#/riwayat');
  await page.waitForSelector('.list-item');
  await page.screenshot({ path: path.join(OUT, '06-riwayat-pc.png') });
  await page.locator('.list-item', { hasText: 'Mentimun' }).click();
  await page.click('.modal [data-a="nota"]');
  await page.waitForSelector('.modal h3:text-matches("^Nota")');
  hasil.push('nota NABILA dari riwayat: ' + await page.locator('.modal-bg').last().locator('a[download]').getAttribute('download'));
  await page.locator('.modal-bg').last().locator('[data-tutup]').first().click();
  await page.click('.modal [data-a="edit"]');
  await page.waitForSelector('.modal .form-trx');
  const jamEdit = await page.inputValue('.modal [data-f="jam"]');
  hasil.push('jam di form edit: ' + jamEdit);
  await page.locator('.modal [data-i="qty"]').first().fill('80');
  await page.click('.modal [data-aksi="simpan"]');
  await page.waitForSelector('.modal [data-a="nota"]');
  const totalBaru = await page.locator('.modal table.t tr:last-child').textContent();
  hasil.push('total setelah edit: ' + totalBaru.replace(/\s+/g, ' ').trim());
  await page.keyboard.press('Escape');

  // Edit: pindah Minyak Goreng dari JANNATUN NAIM ke NAJIYAH
  await page.goto(URL + '#/riwayat');
  await page.waitForSelector('.list-item');
  await page.locator('.list-item', { hasText: 'Minyak Goreng' }).first().click();
  await page.click('.modal [data-a="edit"]');
  await page.waitForSelector('.modal .form-trx [data-i="udId"]');
  const baris = page.locator('.modal [data-idx]', { hasText: 'Minyak Goreng' });
  const urutSebelum = await page.locator('.modal [data-idx] .nm').evaluateAll((els) => els.map((e) => e.firstChild.textContent));
  await baris.locator('[data-i="udId"]').selectOption('UD1');
  const urutSesudah = await page.locator('.modal [data-idx] .nm').evaluateAll((els) => els.map((e) => e.firstChild.textContent));
  hasil.push('urutan tetap setelah ganti UD: ' + (JSON.stringify(urutSebelum) === JSON.stringify(urutSesudah)) + ' | label: ' + await page.locator('.modal .lbl-pindah').first().textContent());
  hasil.push('info pindah: ' + await page.locator('.modal [data-total] .hint').textContent());
  await page.screenshot({ path: path.join(OUT, '24-edit-pindah-ud.png') });
  await page.click('.modal [data-aksi="simpan"]');
  await page.waitForSelector('.modal-bg [data-ya]');
  hasil.push('konfirmasi: ' + (await page.locator('.modal-bg').last().locator('.modal-body').textContent()).replace(/\s+/g, ' ').slice(0, 90));
  await page.locator('.modal-bg').last().locator('[data-ya]').click();
  await page.waitForSelector('.toast:text-matches("Barang dipindah")');
  hasil.push('pindah UD: ' + await page.locator('.toast', { hasText: 'Barang dipindah' }).textContent());
  await page.waitForSelector('.modal [data-a="edit"]');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  const najiyah = await page.locator('.list-item', { hasText: 'UD. NAJIYAH' }).first().textContent();
  hasil.push('NAJIYAH sekarang: ' + najiyah.replace(/\s+/g, ' ').slice(0, 140));

  // Simpan tanpa UD, lalu pilih UD di Riwayat
  await page.goto(URL + '#/keluar');
  await page.waitForSelector('[data-cari]');
  await tambah('gulavit', 3);
  await page.locator('[data-items] [data-i="udId"]').last().selectOption('');
  await page.click('[data-aksi="simpan"]');
  await page.waitForSelector('.modal h3:text("Penjualan tersimpan ✓")');
  hasil.push('tanpa UD: ' + (await page.locator('.modal .card').first().textContent()).replace(/\s+/g, ' ').slice(0, 120));
  await page.locator('.modal-bg').last().locator('.btn.pri').click();
  await page.goto(URL + '#/riwayat');
  await page.waitForSelector('.list-item');
  await page.locator('.list-item', { hasText: 'pilih UD' }).first().click();
  await page.click('.modal [data-a="edit"]');
  await page.waitForSelector('.modal .form-trx [data-i="udId"]');
  await page.locator('.modal [data-i="udId"]').first().selectOption('UD2');
  await page.click('.modal [data-aksi="simpan"]');
  await page.locator('.modal-bg').last().locator('[data-ya]').click();
  await page.waitForSelector('.toast:text-matches("Transaksi asal kosong")');
  hasil.push('UD dipilih: ' + await page.locator('.toast', { hasText: 'Transaksi asal kosong' }).textContent());
  await page.keyboard.press('Escape');

  // Barang, laporan, pengaturan
  await page.goto(URL + '#/barang');
  await page.waitForSelector('table.t tr.klik');
  await page.screenshot({ path: path.join(OUT, '08-barang-pc.png') });
  await page.goto(URL + '#/laporan');
  await page.waitForSelector('[data-laporan] table');
  await page.screenshot({ path: path.join(OUT, '09-laporan-pc.png') });
  await page.goto(URL + '#/pengaturan');
  await page.waitForSelector('.list-item');
  await page.locator('.list-item').first().click();
  await page.waitForSelector('.modal [data-k="jamMulai"]');
  await page.screenshot({ path: path.join(OUT, '10-pengaturan-ud.png') });
  await page.keyboard.press('Escape');

  // Realisasi: otomatis dari transaksi tanggal PO (18 Des), centang UD, simpan → PDF
  await page.goto(URL + '#/realisasi');
  await page.click('[data-baru]');
  await page.waitForSelector('.modal [data-ud-id]');
  await page.fill('.modal [data-f="tanggalDis"]', '2026-12-19');
  await page.locator('.modal [data-f="tanggalDis"]').dispatchEvent('change');
  const udList = await page.locator('.modal [data-ud-id]').count();
  hasil.push('realisasi: UD tersedia ' + udList);
  await page.locator('.modal [data-ud-id="UD4"]').uncheck();
  await page.waitForTimeout(200);
  hasil.push('pratinjau: ' + (await page.locator('.modal [data-pratinjau] tr').count() - 2) + ' baris tanpa HIKAM | ' + await page.textContent('.modal [data-info-nama]'));
  await page.screenshot({ path: path.join(OUT, '18-realisasi-baru.png') });
  await page.click('.modal [data-simpan]');
  await page.waitForSelector('.modal-bg a[download]');
  hasil.push('realisasi PDF: ' + await page.locator('.modal-bg').last().locator('a[download]').getAttribute('download'));
  await page.screenshot({ path: path.join(OUT, '19-realisasi-pdf.png') });
  await page.locator('.modal-bg').last().locator('[data-tutup]').first().click();
  await page.waitForSelector('.list-item');
  await page.screenshot({ path: path.join(OUT, '20-realisasi-list.png') });
  hasil.push('tombol baris realisasi: ' + (await page.locator('.list-item button').allTextContents()).join(', '));
  hasil.push('banner versi saat versi sama: ' + (await page.locator('#versi-alert .alert').count()));
  ctx.APP.VERSI = 'versi-lama-uji';
  await page.click('#btn-refresh');
  await page.waitForSelector('#versi-alert .alert');
  hasil.push('banner versi saat server lama: ' + (await page.textContent('#versi-alert')).slice(0, 60));
  await page.screenshot({ path: path.join(OUT, '21-banner-versi.png') });
  ctx.APP.VERSI = ctx.APP.VERSI_ASLI;
  await page.click('#btn-refresh');
  await page.waitForFunction(() => !document.querySelector('#versi-alert .alert'));
  await page.locator('.list-item [data-hapus-baris]').first().click();
  await page.locator('.modal-bg').last().locator('.btn.red.solid').click();
  await page.waitForSelector('.toast:text("Realisasi dihapus")');
  await page.waitForSelector('[data-list] .empty:text("Belum ada")', { timeout: 5000 }).catch(() => {});
  hasil.push('hapus dari baris: sisa ' + (await page.locator('.list-item').count()) + ' realisasi');

  // Pagination & pencarian realisasi (23 realisasi)
  const hariIniBrowser = await page.evaluate(() => App.hariIniLokal());
  for (let i = 1; i <= 23; i++) {
    const rr = api('simpanRealisasi', { tanggalPo: hariIniBrowser, tanggalDis: '2026-12-' + String(Math.min(i, 28)).padStart(2, '0'), jenis: 'KELUAR', pelangganId: 'P1', udIds: ['UD1', 'UD2', 'UD3', 'UD4'] }, tok);
  }
  await page.goto(URL + '#/beranda');
  await page.goto(URL + '#/realisasi');
  await page.waitForSelector('[data-hal-wrap] [data-hal]');
  hasil.push('PC halaman 1: ' + await page.locator('[data-list] .list-item').count() + ' baris | ' + (await page.textContent('[data-hal-wrap] .muted')));
  await page.locator('[data-hal-wrap] button', { hasText: 'Berikutnya' }).click();
  hasil.push('PC halaman 2: ' + await page.locator('[data-list] .list-item').count() + ' baris');
  await page.fill('[data-cari-real]', 'distribusi 7 desember');
  hasil.push('cari "distribusi 7 desember": ' + await page.locator('[data-list] .list-item').count() + ' hasil');
  await page.fill('[data-cari-real]', '');
  await page.check('[data-semua]');
  await page.waitForSelector('[data-hal-wrap] [data-hal]');
  hasil.push('semua bulan: ' + (await page.textContent('[data-hal-wrap] .muted')));
  await page.screenshot({ path: path.join(OUT, '22-realisasi-halaman.png') });

  // ================= HP =================
  const hp = await browser.newContext(Object.assign({}, devices['iPhone 13']));
  const p2 = await hp.newPage();
  p2.on('pageerror', (e) => errs.push('hp pageerror: ' + e.message));
  await p2.goto(URL);
  await p2.fill('#lg-user', 'admin');
  await p2.fill('#lg-pass', 'admin123');
  await p2.screenshot({ path: path.join(OUT, '11-login-hp.png') });
  await p2.click('#btn-login');
  await p2.waitForSelector('#app:not(.hidden) .stat');
  await p2.screenshot({ path: path.join(OUT, '12-beranda-hp.png') });
  await p2.goto(URL + '#/keluar');
  await p2.waitForSelector('[data-cari]');
  await p2.fill('[data-cari]', 'cabai');
  await p2.waitForSelector('.saran:not(.hidden) [data-pilih="0"]');
  await p2.screenshot({ path: path.join(OUT, '13-cari-hp.png') });
  await p2.locator('.saran [data-pilih="0"]').dispatchEvent('mousedown');
  await p2.locator('[data-i="qty"]').last().fill('6');
  await p2.fill('[data-cari]', 'beras');
  await p2.waitForSelector('.saran:not(.hidden) [data-pilih="0"]');
  await p2.locator('.saran [data-pilih="0"]').dispatchEvent('mousedown');
  await p2.locator('[data-i="qty"]').last().fill('10');
  await p2.screenshot({ path: path.join(OUT, '14-penjualan-hp.png'), fullPage: true });
  await p2.goto(URL + '#/riwayat');
  await p2.waitForSelector('.list-item');
  await p2.screenshot({ path: path.join(OUT, '15-riwayat-hp.png') });
  await p2.locator('.list-item').first().click();
  await p2.waitForSelector('.modal');
  await p2.screenshot({ path: path.join(OUT, '16-detail-hp.png') });
  await p2.goto(URL + '#/realisasi');
  await p2.waitForSelector('[data-hal-wrap] [data-hal]');
  hasil.push('HP realisasi per halaman: ' + await p2.locator('[data-list] .list-item').count());
  await p2.screenshot({ path: path.join(OUT, '23-realisasi-hp.png') });
  await p2.goto(URL + '#/menu');
  await p2.waitForSelector('.menu-grid');
  await p2.screenshot({ path: path.join(OUT, '17-menu-hp.png') });

  // draft keranjang tersimpan setelah reload
  await p2.goto(URL + '#/keluar');
  await p2.waitForSelector('[data-items] .item-row:not(.item-head)');
  hasil.push('draft HP setelah pindah halaman: ' + await p2.locator('[data-items] .item-row:not(.item-head)').count() + ' barang');

  await browser.close();
  srv.close();
  console.log(hasil.join('\n'));
  if (errs.length) { console.log('ERROR:\n' + errs.join('\n')); process.exitCode = 1; }
})().catch((e) => { console.error(e); process.exit(1); });
