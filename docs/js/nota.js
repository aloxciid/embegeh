/* EMBEGEH — Nota, invoice & realisasi dalam bentuk PDF dari server
 * Nota dibuat lewat Google Docs persis seperti script nota lama, sehingga
 * huruf Courier New, Arial, Verdana, dan Comic Sans MS sama persis di semua perangkat.
 */
(function () {
  'use strict';
  var App = window.App;
  var esc = App.esc;

  App.DESAIN_NOTA = {
    NAJIYAH: { label: 'NAJIYAH' },
    NABILA: { label: 'NABILA' },
    JANNATUNNAIM: { label: 'JANNATUN NAIM' }
  };

  App.punyaNota = function (ud) { return !!(ud && App.DESAIN_NOTA[ud.desainNota]); };

  /** Bagikan file PDF lewat menu share HP (WhatsApp, dll). Kembali false bila browser tidak mendukung. */
  App.bisaBagikan = function () {
    try {
      return !!(navigator.canShare && navigator.canShare({ files: [new File([new Blob(['x'], { type: 'application/pdf' })], 'a.pdf', { type: 'application/pdf' })] }));
    } catch (e) { return false; }
  };
  App.bagikanPdf = function (blob, nama) {
    var file = new File([blob], nama, { type: 'application/pdf' });
    return navigator.share({ files: [file], title: nama.replace(/\.pdf$/, '') }).catch(function (e) {
      if (e && e.name !== 'AbortError') App.toast('Gagal membagikan: ' + e.message, 'err');
    });
  };

  /** Tampilkan PDF (base64) dengan tombol bagikan, unduh & cetak.
   *  d.fileId (file di Drive) → di HP ditampilkan lewat pratinjau Google Drive. */
  App.tampilPdf = function (judul, d, tambahanFoot) {
    var blob = App.blobPdf(d.base64);
    var url = URL.createObjectURL(blob);
    var lebar = window.innerWidth > 760;
    var isi;
    if (lebar) isi = '<iframe class="pdf-frame" src="' + url + '"></iframe>';
    else if (d.fileId) isi = '<iframe class="pdf-frame" src="https://drive.google.com/file/d/' + esc(d.fileId) + '/preview"></iframe>';
    else isi = '<div class="empty">📄<br><b>' + esc(d.nama) + '</b><br>PDF siap. Bagikan, buka untuk mencetak, atau unduh.</div>';
    var m = App.modal({
      judul: judul, lebar: true,
      isi: isi + (d.url ? '<p class="hint">Tersimpan di Google Drive: <a href="' + esc(d.url) + '" target="_blank" rel="noopener">' + esc(d.nama) + '</a></p>' : ''),
      foot: '<button class="btn" data-tutup>Tutup</button>' + (tambahanFoot || '') +
            '<a class="btn" href="' + url + '" download="' + esc(d.nama) + '">⬇ Unduh</a>' +
            (App.bisaBagikan() ? '<button class="btn" data-bagikan>📤 Bagikan</button>' : '') +
            '<a class="btn pri" href="' + url + '" target="_blank" rel="noopener">🖨 Buka & Cetak</a>',
      onTutup: function () { setTimeout(function () { URL.revokeObjectURL(url); }, 60000); }
    });
    var tb = m.foot.querySelector('[data-bagikan]');
    if (tb) tb.onclick = function () { App.bagikanPdf(blob, d.nama); };
    return m;
  };

  /** Nota struk 7,2 cm (PDF dari Google Docs, tidak disimpan di Drive) */
  App.lihatNota = function (t) {
    var ud = App.ud(t.udId);
    if (!App.punyaNota(ud)) { App.toast('UD ini tidak memiliki desain nota.', 'err'); return; }
    App.proses('Membuat nota…', function () {
      return App.api('notaPdf', { id: t.id, bulan: t.tanggal.slice(0, 7) });
    }).then(function (d) {
      App.tampilPdf('Nota ' + (t.noNota || '') + ' — ' + ud.nama, d);
    }).catch(function () {});
  };

  /** Invoice dari template Google Docs UD (tidak disimpan di Drive) */
  App.lihatInvoice = function (t) {
    var ud = App.ud(t.udId);
    App.proses('Membuat invoice PDF…', function () {
      return App.api('invoicePdf', { id: t.id, bulan: t.tanggal.slice(0, 7) });
    }).then(function (d) {
      App.tampilPdf('Invoice ' + (t.noInv || '') + ' — ' + (ud ? ud.nama : ''), d);
    }).catch(function () {});
  };
})();
