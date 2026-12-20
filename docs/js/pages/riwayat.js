/* Halaman Riwayat transaksi: lihat, cetak nota/invoice, edit, hapus */
(function () {
  'use strict';
  var App = window.App;
  var esc = App.esc;

  var filter = { bulan: '', jenis: 'KELUAR', udId: '', kata: '' };
  var data = null; // { bulan, arsip, transaksi }

  var LABEL_JENIS = { KELUAR: 'Penjualan', MASUK: 'Stok Masuk', OPNAME: 'Opname' };

  App.pages.riwayat = {
    judul: 'Riwayat',
    render: function (el) {
      if (App.filterRiwayatBulan) { filter.bulan = App.filterRiwayatBulan; App.filterRiwayatBulan = ''; }
      if (!filter.bulan) filter.bulan = App.state.bulanIni || App.hariIniLokal().slice(0, 7);
      el.innerHTML =
        '<div class="filters">' +
          '<input class="in" type="month" data-fl="bulan" value="' + esc(filter.bulan) + '">' +
          '<select class="in" data-fl="jenis"><option value="">Semua jenis</option>' +
            Object.keys(LABEL_JENIS).map(function (k) { return '<option value="' + k + '"' + (filter.jenis === k ? ' selected' : '') + '>' + LABEL_JENIS[k] + '</option>'; }).join('') +
          '</select>' +
          '<select class="in" data-fl="udId">' + App.opsi(App.state.ud, filter.udId, 'Semua UD') + '</select>' +
          '<input class="in" data-fl="kata" placeholder="Cari barang / no. INV / nota…" value="' + esc(filter.kata) + '">' +
        '</div><div data-info></div><div class="card" style="padding:0" data-list></div>';

      el.addEventListener('change', function (e) {
        var k = e.target.getAttribute('data-fl');
        if (!k) return;
        filter[k] = e.target.value;
        if (k === 'bulan') muat(el); else tampil(el);
      });
      el.addEventListener('input', function (e) {
        if (e.target.getAttribute('data-fl') === 'kata') { filter.kata = e.target.value; tampil(el); }
      });
      el.querySelector('[data-list]').addEventListener('click', function (e) {
        var it = e.target.closest('[data-id]');
        if (!it) return;
        var t = data.transaksi.filter(function (x) { return x.id === it.getAttribute('data-id'); })[0];
        if (t) detail(t, el);
      });
      muat(el);
    },
    segarkan: function () { data = null; }
  };

  function muat(el) {
    var list = el.querySelector('[data-list]');
    list.innerHTML = '<div class="empty"><div class="spinner" style="margin:0 auto"></div></div>';
    App.api('daftarTransaksi', { bulan: filter.bulan }).then(function (d) {
      data = d;
      tampil(el);
    }).catch(function (e) {
      list.innerHTML = '<div class="alert red" style="margin:12px">' + esc(e.message) + '</div>';
    });
  }

  function cocok(t) {
    if (filter.jenis && t.jenis !== filter.jenis) return false;
    if (filter.udId && t.udId !== filter.udId) return false;
    var k = filter.kata.trim().toLowerCase();
    if (!k) return true;
    var teks = [t.noInv, t.noNota, t.catatan, t.id, App.namaUd(t.udId), (App.pelanggan(t.pelangganId) || {}).nama]
      .concat(t.items.map(function (i) { return i.nama; })).join(' ').toLowerCase();
    return teks.indexOf(k) !== -1;
  }

  function tampil(el) {
    if (!data) return;
    var list = el.querySelector('[data-list]');
    var daftar = data.transaksi.filter(cocok);
    var total = 0;
    daftar.forEach(function (t) { if (t.jenis === 'KELUAR') total += t.total; });
    el.querySelector('[data-info]').innerHTML =
      '<div class="row between wrap mb small"><div>' + daftar.length + ' transaksi' +
      (data.arsip ? ' · <span class="badge blue">dari arsip</span>' : '') + '</div>' +
      '<div>Total penjualan: <b>' + App.rp(total) + '</b></div></div>';
    if (!daftar.length) { list.innerHTML = '<div class="empty">Tidak ada transaksi.</div>'; return; }

    var h = '', tglTerakhir = '';
    daftar.forEach(function (t) {
      if (t.tanggal !== tglTerakhir) {
        tglTerakhir = t.tanggal;
        var hariIni = daftar.filter(function (x) { return x.tanggal === t.tanggal; });
        var totHari = hariIni.reduce(function (a, x) { return a + (x.jenis === 'KELUAR' ? x.total : 0); }, 0);
        h += '<div class="judul-tanggal"><span>📅 ' + esc(App.tglPanjang(t.tanggal)) + '</span>' +
          '<span class="jml">' + hariIni.length + ' transaksi' + (totHari ? ' · ' + App.rp(totHari) : '') + '</span></div>';
      }
      var pel = App.pelanggan(t.pelangganId);
      var judul = t.jenis === 'KELUAR' ? App.namaUd(t.udId) : LABEL_JENIS[t.jenis];
      var meta = t.jenis === 'KELUAR'
        ? 'INV ' + (t.noInv || '-') + (t.noNota ? ' · ' + t.noNota : '') + (pel ? ' · ' + pel.nama : '')
        : (t.catatan || '');
      h += '<div class="list-item" data-id="' + esc(t.id) + '"><div class="grow"><div class="judul">' + esc(judul) +
        ' <span class="badge ' + (t.jenis === 'KELUAR' ? 'pri' : t.jenis === 'MASUK' ? 'blue' : 'amber') + '">' + LABEL_JENIS[t.jenis] + '</span>' +
        (t.jenis === 'KELUAR' && !t.udId ? ' <span class="badge amber">⚠ pilih UD</span>' : '') + '</div>' +
        '<div class="meta">' + esc(meta) + '</div><div class="meta">' + t.items.length + ' barang: ' +
        esc(t.items.slice(0, 3).map(function (i) { return i.nama; }).join(', ') + (t.items.length > 3 ? ', …' : '')) + '</div></div>' +
        '<div class="right nowrap"><b>' + (t.jenis === 'KELUAR' ? App.rp(t.total) : App.qty(t.totalQty)) + '</b></div></div>';
    });
    list.innerHTML = h;
  }

  function detail(t, el) {
    var ud = App.ud(t.udId);
    var pel = App.pelanggan(t.pelangganId);
    var keluar = t.jenis === 'KELUAR';
    var h = '<div class="grid c2 small mb">' +
      info('Jenis', LABEL_JENIS[t.jenis]) + info('Tanggal', App.tglPanjang(t.tanggal) + (t.jam ? ' · ' + t.jam : '')) +
      (keluar ? info('UD', App.namaUd(t.udId)) + info('Pelanggan', pel ? pel.nama : '-') +
        info('No. Invoice', t.noInv || '-') + info('Tenggat', App.tglPendek(t.tenggat)) +
        info('No. Nota', t.noNota || '-') : '') +
      (t.catatan ? info('Catatan', t.catatan) : '') + info('Dibuat oleh', t.oleh || '-') +
      (t.diubah ? info('Diubah', t.diubah) : '') + '</div>';
    h += '<div class="tbl-wrap"><table class="t"><tr><th>Barang</th><th class="right">Jumlah</th>' +
      (keluar || t.jenis === 'MASUK' ? '<th class="right">Harga</th><th class="right">Subtotal</th>' : '') + '</tr>';
    t.items.forEach(function (it) {
      h += '<tr><td>' + esc(it.nama) + '</td><td class="right nowrap">' + App.qty(it.qty) + ' ' + esc(it.satuan) + '</td>' +
        (keluar || t.jenis === 'MASUK' ? '<td class="right">' + App.rp(it.harga) + '</td><td class="right">' + App.rp(it.subtotal) + '</td>' : '') + '</tr>';
    });
    if (keluar || t.jenis === 'MASUK') h += '<tr><td colspan="3" class="right"><b>Total</b></td><td class="right"><b>' + App.rp(t.total) + '</b></td></tr>';
    h += '</table></div>';

    var foot = '<button class="btn red" data-a="hapus">🗑 Hapus</button><button class="btn" data-a="edit">✏️ Edit</button>';
    if (keluar && !t.udId) h += '<div class="alert amber mt">⚠ Transaksi ini belum punya UD. Tekan <b>✏️ Edit</b>, pilih UD untuk setiap barang, lalu Simpan. Barang akan masuk ke transaksi UD itu (dengan nomor INV & nota), lalu nota & invoice bisa dicetak.</div>';
    if (keluar && App.punyaNota(ud)) foot += '<button class="btn" data-a="nota">🧾 Nota</button>';
    if (keluar && t.udId) foot += '<button class="btn pri" data-a="invoice">📄 Invoice</button>';
    var m = App.modal({ judul: keluar ? App.namaUd(t.udId) + ' — ' + (t.noInv || '') : LABEL_JENIS[t.jenis], isi: h, foot: foot, lebar: true });
    m.foot.addEventListener('click', function (e) {
      var a = e.target.closest('[data-a]');
      if (!a) return;
      var aksi = a.getAttribute('data-a');
      if (aksi === 'nota') App.lihatNota(t);
      if (aksi === 'invoice') App.lihatInvoice(t);
      if (aksi === 'edit') { m.tutup(); formEdit(t, el); }
      if (aksi === 'hapus') {
        App.konfirmasi('Hapus transaksi?', 'Transaksi ini akan dihapus dan stok barang dikembalikan. Tindakan ini tidak bisa dibatalkan.', 'Hapus', true).then(function (ya) {
          if (!ya) return;
          App.proses('Menghapus…', function () {
            return App.api('hapusTransaksi', { id: t.id, bulan: t.tanggal.slice(0, 7) }, { reqId: App.reqId() });
          }).then(function () {
            m.tutup();
            App.toast('Transaksi dihapus', 'ok');
            App.muatUlangMaster().catch(function () {});
            muat(el);
          }).catch(function () {});
        });
      }
    });
  }

  function formEdit(t, el) {
    var wadah = document.createElement('div');
    var m = App.modal({ judul: 'Edit ' + (t.jenis === 'KELUAR' ? App.namaUd(t.udId) + ' — ' + (t.noInv || '') : LABEL_JENIS[t.jenis]), isi: wadah, foot: false, lebar: true, tetap: true });
    wadah.appendChild(App.FormTrx({
      jenis: t.jenis, trx: t,
      onSelesai: function (daftar, hasil) {
        m.tutup();
        muat(el);
        var pindahan = (hasil && hasil.pindahan) || [];
        if (pindahan.length) {
          var teks = pindahan.map(function (p) {
            return (p.baru ? 'transaksi baru ' : '') + App.namaUd(p.udId) + ' (INV ' + (p.transaksi.noInv || '-') + ')';
          }).join(', ');
          App.toast('Barang dipindah ke ' + teks + (hasil.dihapus ? '. Transaksi asal kosong dan dihapus.' : ''), 'ok');
        }
        if (daftar && daftar[0]) setTimeout(function () { detail(daftar[0], el); }, 50);
        else if (pindahan[0]) setTimeout(function () { detail(pindahan[0].transaksi, el); }, 50);
      }
    }));
  }

  function info(label, val) {
    return '<div><div class="muted">' + esc(label) + '</div><div><b>' + esc(val) + '</b></div></div>';
  }
})();
