/**
 * Pintu masuk API. Frontend (GitHub Pages) mengirim:
 *   POST { action, token, data, reqId }
 * dengan Content-Type text/plain (tanpa preflight CORS).
 */

// aksi: [fungsi, perluLogin, perluKunci(tulis)]
// Dibuat di dalam fungsi karena Apps Script memuat file satu per satu:
// fungsi dari file lain belum tentu ada saat file ini dimuat.
function rute_() {
  return {
    ping:            [function () { return { ok: true, app: APP.NAMA, versi: APP.VERSI, waktu: sekarangIso_() }; }, false, false],
    login:           [aksiLogin_, false, false],
    logout:          [aksiLogout_, true, false],
    bootstrap:       [aksiBootstrap_, true, false],
    gantiPassword:   [aksiGantiPassword_, true, true],
    daftarUser:      [aksiDaftarUser_, true, false],
    simpanUser:      [aksiSimpanUser_, true, true],

    simpanUD:        [aksiSimpanUD_, true, true],
    simpanNota:      [aksiSimpanNota_, true, true],
    acakInv:         [aksiAcakInv_, true, true],
    simpanBarang:    [aksiSimpanBarang_, true, true],
    simpanKategori:  [aksiSimpanKategori_, true, true],
    hapusKategori:   [aksiHapusKategori_, true, true],
    simpanSatuan:    [aksiSimpanSatuan_, true, true],
    hapusSatuan:     [aksiHapusSatuan_, true, true],
    simpanPelanggan: [aksiSimpanPelanggan_, true, true],

    daftarTransaksi: [aksiDaftarTransaksi_, true, false],
    simpanTransaksi: [aksiSimpanTransaksi_, true, true],
    hapusTransaksi:  [aksiHapusTransaksi_, true, true],
    invoicePdf:      [aksiInvoicePdf_, true, false],
    notaPdf:         [aksiNotaPdf_, true, false],

    daftarRealisasi: [aksiDaftarRealisasi_, true, false],
    pratinjauRealisasi: [aksiPratinjauRealisasi_, true, false],
    simpanRealisasi: [aksiSimpanRealisasi_, true, true],
    hapusRealisasi:  [aksiHapusRealisasi_, true, true],
    realisasiPdf:    [aksiRealisasiPdf_, true, false],

    ringkasan:       [aksiRingkasan_, true, false],
    laporan:         [aksiLaporan_, true, false],
    daftarArsip:     [aksiDaftarArsip_, true, false],
    tutupBulan:      [aksiTutupBulan_, true, true],
    backupSekarang:  [aksiBackupSekarang_, true, true]
  };
}

function doGet() {
  return jsonOut_({ ok: true, data: { app: APP.NAMA, pesan: 'API aktif. Gunakan aplikasi di GitHub Pages.' } });
}

function doPost(e) {
  var req;
  try {
    req = JSON.parse((e && e.postData && e.postData.contents) || '{}');
  } catch (err) {
    return jsonOut_({ ok: false, error: 'Permintaan tidak valid.' });
  }
  return jsonOut_(jalankan_(req));
}

function jalankan_(req) {
  var rute = rute_()[req.action];
  if (!rute) return { ok: false, error: 'Aksi tidak dikenal: ' + req.action };

  var cache = CacheService.getScriptCache();
  var kunciReq = req.reqId ? 'req_' + req.reqId : null;
  var lock = null;
  try {
    var user = null;
    if (rute[1]) user = cekSesi_(req.token);

    if (rute[2]) {
      // Anti-dobel: permintaan yang sama (reqId) dalam 15 menit mengembalikan hasil sebelumnya
      if (kunciReq) {
        var lama = cache.get(kunciReq);
        if (lama) return JSON.parse(lama);
      }
      lock = LockService.getScriptLock();
      if (!lock.tryLock(30000)) throw new Error('Server sedang sibuk, coba lagi sebentar.');
      if (kunciReq) {
        var lama2 = cache.get(kunciReq);
        if (lama2) return JSON.parse(lama2);
      }
    }

    var data = rute[0](req.data || {}, user, req.token);
    var hasil = { ok: true, data: data };
    if (rute[2] && kunciReq) {
      var teks = JSON.stringify(hasil);
      if (teks.length < 90000) cache.put(kunciReq, teks, 900);
    }
    return hasil;
  } catch (err) {
    return { ok: false, error: err.message || String(err), kode: err.kode || '' };
  } finally {
    if (lock) lock.releaseLock();
  }
}

function jsonOut_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
