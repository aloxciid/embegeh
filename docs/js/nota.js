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

  /** Tampilkan PDF (base64) dengan tombol unduh & cetak. */
  App.tampilPdf = function (judul, d, tambahanFoot) {
    var url = URL.createObjectURL(App.blobPdf(d.base64));
    var lebar = window.innerWidth > 760;
    return App.modal({
      judul: judul, lebar: true,
      isi: (lebar ? '<iframe class="pdf-frame" src="' + url + '"></iframe>' :
        '<div class="empty">📄<br><b>' + esc(d.nama) + '</b><br>PDF siap. Buka untuk mencetak, atau unduh.</div>') +
        (d.url ? '<p class="hint">Tersimpan di Google Drive: <a href="' + esc(d.url) + '" target="_blank" rel="noopener">' + esc(d.nama) + '</a></p>' : ''),
      foot: '<button class="btn" data-tutup>Tutup</button>' + (tambahanFoot || '') +
            '<a class="btn" href="' + url + '" download="' + esc(d.nama) + '">⬇ Unduh PDF</a>' +
            '<a class="btn pri" href="' + url + '" target="_blank" rel="noopener">🖨 Buka & Cetak</a>',
      onTutup: function () { setTimeout(function () { URL.revokeObjectURL(url); }, 60000); }
    });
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
