/* Halaman Realisasi: dibuat sebelum nota & invoice, bisa diekspor ke PDF (disimpan di Drive),
 * lalu diproses menjadi penjualan per UD. */
(function () {
  'use strict';
  var App = window.App;
  var esc = App.esc;
  var bulan = '';
  var data = [];

  App.pages.realisasi = {
    judul: 'Realisasi',
    render: function (el) {
      if (!bulan) bulan = App.state.bulanIni || App.hariIniLokal().slice(0, 7);
      el.innerHTML =
        '<div class="row wrap mb"><input class="in" style="max-width:200px" type="month" data-bulan value="' + esc(bulan) + '">' +
        '<div class="grow"></div><button class="btn pri" data-baru>＋ Realisasi baru</button></div>' +
        '<p class="hint" style="margin-top:0">Buat realisasi dulu (tanggal PO & distribusi), export ke PDF bila perlu, lalu tekan <b>Proses jadi Penjualan</b> untuk membuat transaksi per UD beserta nota & invoice. Bulan mengikuti tanggal distribusi.</p>' +
        '<div class="card" style="padding:0" data-list></div>';
      el.querySelector('[data-bulan]').onchange = function (e) { bulan = e.target.value; muat(el); };
      el.querySelector('[data-baru]').onclick = function () { form(null, el); };
      el.querySelector('[data-list]').addEventListener('click', function (e) {
        var r = e.target.closest('[data-id]');
        if (!r) return;
        var x = data.filter(function (y) { return y.id === r.getAttribute('data-id'); })[0];
        if (x) detail(x, el);
      });
      muat(el);
    }
  };

  function muat(el) {
    var list = el.querySelector('[data-list]');
    list.innerHTML = '<div class="empty"><div class="spinner" style="margin:0 auto"></div></div>';
    App.api('daftarRealisasi', { bulan: bulan }).then(function (d) {
      data = d.realisasi;
      if (!data.length) { list.innerHTML = '<div class="empty">Belum ada realisasi di bulan ini.</div>'; return; }
      list.innerHTML = data.map(function (r) {
        var pel = App.pelanggan(r.pelangganId);
        var uds = {};
        r.items.forEach(function (i) { uds[i.udId] = 1; });
        return '<div class="list-item" data-id="' + esc(r.id) + '"><div class="grow"><div class="judul">' + esc(r.judul) + ' ' +
          (r.status === 'DIPROSES' ? '<span class="badge pri">Sudah jadi penjualan</span>' : '<span class="badge amber">Draft</span>') +
          (r.fileId ? ' <span class="badge blue">PDF</span>' : '') + '</div>' +
          '<div class="meta">' + (pel ? esc(pel.nama) + ' · ' : '') + r.items.length + ' barang · ' + Object.keys(uds).length + ' UD</div>' +
          '<div class="meta small">📄 ' + esc(r.namaFile) + '</div></div>' +
          '<div class="right nowrap"><b>' + App.rp(r.total) + '</b></div></div>';
      }).join('');
    }).catch(function (e) { list.innerHTML = '<div class="alert red" style="margin:12px">' + esc(e.message) + '</div>'; });
  }

  function form(r, el) {
    var wadah = document.createElement('div');
    var m = App.modal({ judul: r ? 'Edit Realisasi ' + r.judul : 'Realisasi baru', isi: wadah, foot: false, lebar: true, tetap: true });
    wadah.appendChild(App.FormTrx({
      jenis: 'REALISASI', trx: r || undefined,
      onSelesai: function (hasil) {
        m.tutup();
        if (hasil && hasil.pdfDiperbarui) App.toast('PDF di Drive ikut diperbarui: ' + hasil.pdfDiperbarui, 'ok');
        if (hasil && hasil.tanggalDis) bulan = hasil.tanggalDis.slice(0, 7);
        App.pages.realisasi.render(el);
        if (hasil) setTimeout(function () { detail(hasil, el); }, 300);
      }
    }));
  }

  function detail(r, el) {
    var pel = App.pelanggan(r.pelangganId);
    var diproses = r.status === 'DIPROSES';
    var h = '<div class="grid c2 small mb">' +
      info('Tanggal PO', App.tglPanjang(r.tanggalPo)) + info('Tanggal distribusi', App.tglPanjang(r.tanggalDis)) +
      info('Pelanggan', pel ? pel.nama : '-') + info('Status', diproses ? 'Sudah jadi penjualan (' + r.trxIds.length + ' transaksi)' : 'Draft') +
      info('Nama file PDF', r.namaFile + (r.fileId ? ' (tersimpan di Drive)' : ' (belum diekspor)')) +
      (r.catatan ? info('Catatan', r.catatan) : '') + info('Dibuat oleh', r.oleh || '-') + '</div>';
    h += '<div class="tbl-wrap"><table class="t"><tr><th>Barang</th><th class="right">Qty</th><th>Satuan</th><th class="right">Harga</th><th class="right">Jumlah</th><th>UD</th></tr>';
    r.items.forEach(function (it) {
      h += '<tr><td>' + esc(it.nama) + '</td><td class="right">' + App.qty(it.qty) + '</td><td>' + esc(it.satuan) + '</td><td class="right nowrap">' + App.rp(it.harga) +
        '</td><td class="right nowrap">' + App.rp(it.subtotal) + '</td><td class="small nowrap">' + esc(App.namaUd(it.udId)) + '</td></tr>';
    });
    h += '<tr><td colspan="4" class="right"><b>Total</b></td><td class="right nowrap"><b>' + App.rp(r.total) + '</b></td><td></td></tr></table></div>';
    if (diproses) h += '<div class="alert blue mt">Realisasi ini sudah menjadi penjualan. Untuk mengubah barang/harga, edit transaksinya di <a href="#/riwayat" data-tutup>Riwayat</a>.</div>';

    var foot = '<button class="btn red" data-a="hapus">🗑 Hapus</button>' +
      (diproses ? '' : '<button class="btn" data-a="edit">✏️ Edit</button>') +
      '<button class="btn" data-a="pdf">📄 Export PDF</button>' +
      (diproses ? '' : '<button class="btn pri" data-a="proses">✅ Proses jadi Penjualan</button>');
    var m = App.modal({ judul: 'Realisasi ' + r.judul, isi: h, foot: foot, lebar: true });
    m.foot.addEventListener('click', function (e) {
      var a = e.target.closest('[data-a]');
      if (!a) return;
      var aksi = a.getAttribute('data-a');
      if (aksi === 'edit') { m.tutup(); form(r, el); }
      if (aksi === 'pdf') {
        App.proses('Membuat PDF realisasi…', function () { return App.api('realisasiPdf', { id: r.id }, { reqId: App.reqId() }); })
          .then(function (d) { r.fileId = d.fileId; App.tampilPdf('Realisasi ' + r.judul, d); muat(el); }).catch(function () {});
      }
      if (aksi === 'proses') {
        var uds = {};
        r.items.forEach(function (i) { uds[i.udId] = 1; });
        App.konfirmasi('Proses jadi penjualan?', 'Akan dibuat <b>' + Object.keys(uds).length + ' transaksi penjualan</b> (per UD) bertanggal distribusi <b>' +
          esc(App.tglPanjang(r.tanggalDis)) + '</b>, lengkap dengan nomor INV & nota. Stok berkurang. Setelah itu realisasi tidak bisa diedit lagi.', 'Proses').then(function (ya) {
          if (!ya) return;
          App.proses('Memproses…', function () { return App.api('prosesRealisasi', { id: r.id }, { reqId: 'proses-' + r.id }); }).then(function (hasil) {
            m.tutup();
            App.muatUlangMaster().catch(function () {});
            muat(el);
            App.hasilSimpan(hasil.transaksi);
          }).catch(function () {});
        });
      }
      if (aksi === 'hapus') {
        App.konfirmasi('Hapus realisasi?', (r.fileId ? 'File PDF-nya di Drive ikut dihapus. ' : '') + (diproses ? 'Transaksi penjualan yang sudah dibuat <b>tidak ikut terhapus</b>.' : ''), 'Hapus', true).then(function (ya) {
          if (!ya) return;
          App.proses('Menghapus…', function () { return App.api('hapusRealisasi', { id: r.id }, { reqId: App.reqId() }); })
            .then(function () { m.tutup(); App.toast('Realisasi dihapus', 'ok'); muat(el); }).catch(function () {});
        });
      }
    });
  }

  function info(label, val) {
    return '<div><div class="muted">' + esc(label) + '</div><div><b>' + esc(val) + '</b></div></div>';
  }
})();
