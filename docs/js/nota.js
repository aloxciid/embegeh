/* EMBEGEH — Nota struk 7,2 cm (desain NAJIYAH, NABILA, JANNATUN NAIM)
 * Dibuat persis meniru nota lama dari Google Docs:
 *  - lebar kertas 7,2 cm, margin kiri/kanan 15pt, atas 10pt
 *  - semua teks tebal
 *  - kolom harga kanan dirapikan (rata kanan)
 */
(function () {
  'use strict';
  var App = window.App;
  var esc = App.esc;

  var DESAIN = {
    NAJIYAH: { label: 'NAJIYAH', jam: true },
    NABILA: { label: 'NABILA', jam: true },
    JANNATUNNAIM: { label: 'JANNATUN NAIM', jam: false }
  };
  App.DESAIN_NOTA = DESAIN;

  // Format angka gaya nota lama: 1.400.000
  function idr(n) { return (Number(n) || 0).toLocaleString('id-ID', { maximumFractionDigits: 2 }); }
  function q(n) { return App.qty(n); }
  function p(cls, teks) { return '<p class="' + cls + '">' + (teks === '' ? '&nbsp;' : esc(teks)) + '</p>'; }
  function dash(n) { return new Array(n + 1).join('-'); }

  var CSS = [
    '.nota{width:72mm;box-sizing:border-box;padding:10pt 15pt 10pt;background:#fff;color:#000;font-weight:700;-webkit-print-color-adjust:exact;print-color-adjust:exact}',
    '.nota p{margin:0;line-height:1.15;white-space:pre-wrap;word-wrap:break-word}',
    '.nota .c{text-align:center}.nota .r{text-align:right}',
    '.nota .baris{display:flex;justify-content:space-between;align-items:baseline;gap:4pt;line-height:1.15}',
    '.nota .baris span{white-space:pre}.nota .baris span:last-child{white-space:nowrap;text-align:right}',
    '.nota .dash{white-space:nowrap;overflow:hidden}',
    '.f-arial11{font:700 11pt Arial,Arimo,"Liberation Sans",sans-serif}',
    '.f-verdana11{font:700 11pt Verdana,"DejaVu Sans","Noto Sans",sans-serif}',
    '.f-comic11{font:700 11pt "Comic Sans MS","Comic Neue","Comic Sans",cursive}',
    '.f-cn85{font:700 8.5pt "Courier New",Cousine,"Liberation Mono",monospace}',
    '.f-cn8{font:700 8pt "Courier New",Cousine,"Liberation Mono",monospace}',
    '.f-a85{font:700 8.5pt Arial,Arimo,"Liberation Sans",sans-serif}',
    '.f-a8{font:700 8pt Arial,Arimo,"Liberation Sans",sans-serif}',
    '.nota .celah{height:11pt}',
    '.nota .logo{display:block;margin:0 auto;width:120px;height:auto}',
    '.nota .p11{height:15pt}', /* paragraf kosong bawaan Google Docs (Arial 11) */
    '.nota .t3{display:grid;grid-template-columns:65pt 10pt 1fr;line-height:1.15}',
    '.nota .t3 span:nth-child(2){text-align:center}.nota .t3 span:nth-child(3){text-align:right}'
  ].join('\n');
  App.CSS_NOTA = CSS;

  function najiyah(t, ud) {
    var h = '<div class="p11"></div>';
    h += '<p class="c f-arial11" style="margin-top:2pt">' + esc(ud.nama) + '</p>';
    h += p('c f-cn85', '');
    h += p('c f-cn85', ud.baris1);
    h += p('c f-cn85', ud.baris2);
    h += p('c f-cn85 dash', dash(34));
    h += p('r f-cn85', t.noNota + '   ' + App.tglNota(t.tanggal) + ' ' + (t.jam || ''));
    h += p('f-cn85', '');
    t.items.forEach(function (it) {
      h += p('f-cn8', it.nama);
      h += '<div class="baris f-cn8"><span>' + esc(q(it.qty) + it.satuan + ' x Rp.' + idr(it.harga)) +
           '</span><span>' + esc('Rp.' + idr(it.subtotal)) + '</span></div>';
    });
    var tot = 'Rp.' + idr(t.total);
    h += p('c f-cn85 dash', dash(34));
    h += p('f-cn85', 'Sub Total       : ' + tot);
    h += p('f-cn85', 'Bayar           : ' + tot);
    h += p('f-cn85', 'Kembali         : Rp.0');
    h += p('c f-cn85', '');
    h += p('c f-cn85', 'TERIMAKASIH ATAS KUNJUNGAN ANDA');
    h += p('c f-cn85', '\n');
    return h;
  }

  function jannatunNaim(t, ud) {
    var h = '<div class="p11"></div>';
    h += '<p class="c f-verdana11" style="margin-top:2pt">' + esc(ud.nama) + '</p>';
    h += p('c f-cn85', '');
    h += p('c f-cn85', ud.baris1);
    h += p('c f-cn85', ud.baris2 + '-' + App.tglNota(t.tanggal) + '-' + t.noNota);
    h += p('c f-cn85', '');
    h += p('c f-cn85 dash', dash(34));
    t.items.forEach(function (it, i) {
      h += p('f-cn8', (i + 1) + '.' + it.nama);
      h += '<div class="baris f-cn8"><span>' + esc('  ' + q(it.qty) + it.satuan + ' xRp.' + idr(it.harga)) +
           '</span><span>' + esc('Rp.' + idr(it.subtotal)) + '</span></div>';
    });
    var tot = 'Rp.' + idr(t.total);
    h += p('c f-cn85 dash', dash(34));
    h += p('f-cn85', 'Jumlah Barang : ' + q(t.totalQty));
    h += p('c f-cn85 dash', dash(34));
    h += p('f-cn85', 'Subtotal           : ' + tot);
    h += p('c f-cn85 dash', dash(34));
    h += p('f-cn85', 'Total              : ' + tot);
    h += p('c f-cn85 dash', dash(34));
    h += p('f-cn85', 'Tunai              : ' + tot);
    h += p('c f-cn85 dash', dash(34));
    h += p('c f-cn85', '');
    h += p('c f-cn85', 'TERIMAKASIH');
    h += p('c f-cn85', '\n');
    return h;
  }

  function nabila(t, ud) {
    var h = '';
    h += '<p class="c" style="line-height:0"><img class="logo" src="' + window.LOGO_NABILA + '" alt=""></p><div class="p11"></div>';
    h += '<p class="c f-comic11" style="margin-top:2pt">' + esc(ud.nama) + '</p>';
    h += p('c f-a85', '');
    h += p('c f-a85', ud.baris1);
    h += p('c f-a85', ud.baris2);
    h += p('c f-a85 dash', dash(61));
    h += p('c f-a85', App.tglNota(t.tanggal));
    h += p('c f-a85', t.jam || '');
    h += p('c f-a85', t.noNota);
    h += p('c f-a85 dash', dash(61));
    t.items.forEach(function (it, i) {
      h += p('f-a8', (i + 1) + '.' + it.nama);
      h += '<div class="baris f-a8"><span>' + esc('  ' + q(it.qty) + it.satuan + ' xRp.' + idr(it.harga)) +
           '</span><span>' + esc('Rp.' + idr(it.subtotal)) + '</span></div>';
      h += '<div class="celah"></div>';
    });
    var tot = 'Rp.' + idr(t.total);
    h += p('c f-a85 dash', dash(61));
    h += p('f-a85', 'Total QTY : ' + q(t.totalQty));
    h += p('c f-a85 dash', dash(61));
    ['Sub Total', 'Total', 'Transfer'].forEach(function (lbl) {
      h += '<div class="t3 f-a85"><span>' + lbl + '</span><span>:</span><span>' + esc(tot) + '</span></div>';
      h += '<div class="celah"></div>';
    });
    h += p('c f-a85 dash', dash(61));
    h += p('c f-a85', '');
    h += p('c f-a85', 'Terimakasih telah berbelanja');
    h += p('c f-a85', 'di tempat kami :)');
    h += p('c f-a85', '\n');
    h += p('c f-comic11', 'KASIR');
    return h;
  }

  var RENDER = { NAJIYAH: najiyah, NABILA: nabila, JANNATUNNAIM: jannatunNaim };

  App.punyaNota = function (ud) { return !!(ud && RENDER[ud.desainNota]); };

  /** HTML nota (tanpa <html>) */
  App.htmlNota = function (t, ud) {
    var fn = RENDER[ud.desainNota];
    if (!fn) return '';
    return '<div class="nota">' + fn(t, ud) + '</div>';
  };

  /** Cetak nota lewat iframe tersembunyi. Tinggi kertas mengikuti isi. */
  App.cetakNota = function (t, ud) {
    var isi = App.htmlNota(t, ud);
    var fr = document.createElement('iframe');
    fr.style.cssText = 'position:fixed;right:0;bottom:0;width:80mm;height:10px;border:0;opacity:0;pointer-events:none';
    document.body.appendChild(fr);
    var judul = 'NOTA_' + (t.noNota || t.id).replace(/[^a-zA-Z0-9]/g, '') + '_' + App.tglNota(t.tanggal).replace(/\//g, '');
    var doc = fr.contentWindow.document;
    doc.open();
    doc.write('<!DOCTYPE html><html><head><meta charset="utf-8"><title>' + esc(judul) + '</title>' +
      '<link href="https://fonts.googleapis.com/css2?family=Arimo:wght@400;700&family=Comic+Neue:wght@700&family=Cousine:wght@400;700&display=swap" rel="stylesheet">' +
      '<style>html,body{margin:0;padding:0;background:#fff}' + CSS + '</style><style id="pg"></style></head><body>' + isi + '</body></html>');
    doc.close();

    var tunggu = new Promise(function (res) { fr.onload = res; setTimeout(res, 2500); });
    return tunggu.then(function () {
      return doc.fonts && doc.fonts.ready ? doc.fonts.ready : null;
    }).then(function () {
      var nota = doc.querySelector('.nota');
      var tinggiMm = Math.ceil(nota.getBoundingClientRect().height * 25.4 / 96) + 2;
      doc.getElementById('pg').textContent = '@page{size:72mm ' + tinggiMm + 'mm;margin:0}';
      var judulLama = document.title;
      document.title = judul; // dipakai sebagai nama file saat "Simpan sebagai PDF"
      fr.contentWindow.focus();
      fr.contentWindow.print();
      setTimeout(function () { document.title = judulLama; fr.remove(); }, 1500);
    });
  };

  /** Modal pratinjau nota + tombol cetak */
  App.lihatNota = function (t) {
    var ud = App.ud(t.udId);
    if (!App.punyaNota(ud)) { App.toast('UD ini tidak memiliki desain nota.', 'err'); return; }
    var wadah = document.createElement('div');
    wadah.innerHTML = '<style>' + CSS + '</style><div class="nota-preview">' + App.htmlNota(t, ud) + '</div>' +
      '<p class="hint">Untuk menyimpan sebagai PDF, tekan Cetak lalu pilih "Simpan sebagai PDF". Ukuran kertas otomatis 7,2 cm.</p>';
    var m = App.modal({
      judul: 'Nota ' + (t.noNota || ''), isi: wadah,
      foot: '<button class="btn" data-tutup>Tutup</button><button class="btn pri" data-cetak>🖨 Cetak Nota</button>'
    });
    m.foot.querySelector('[data-cetak]').onclick = function () { App.cetakNota(t, ud); };
  };

  /** Ambil invoice PDF dari server (template Google Docs) lalu tampilkan */
  App.lihatInvoice = function (t) {
    var ud = App.ud(t.udId);
    App.proses('Membuat invoice PDF…', function () {
      return App.api('invoicePdf', { id: t.id, bulan: t.tanggal.slice(0, 7) });
    }).then(function (d) {
      var blob = App.blobPdf(d.base64);
      var url = URL.createObjectURL(blob);
      var lebar = window.innerWidth > 760;
      var m = App.modal({
        judul: 'Invoice ' + (t.noInv || '') + ' — ' + (ud ? ud.nama : ''), lebar: true,
        isi: (lebar ? '<iframe class="pdf-frame" src="' + url + '"></iframe>' :
          '<div class="empty">📄<br><b>' + App.esc(d.nama) + '</b><br>Invoice siap. Buka untuk mencetak, atau unduh.</div>'),
        foot: '<button class="btn" data-tutup>Tutup</button>' +
              '<a class="btn" href="' + url + '" download="' + App.esc(d.nama) + '">⬇ Unduh PDF</a>' +
              '<a class="btn pri" href="' + url + '" target="_blank" rel="noopener">🖨 Buka & Cetak</a>',
        onTutup: function () { setTimeout(function () { URL.revokeObjectURL(url); }, 60000); }
      });
      return m;
    }).catch(function () {});
  };
})();
