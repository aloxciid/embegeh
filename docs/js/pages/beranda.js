/* Halaman Beranda (dashboard) */
(function () {
  'use strict';
  var App = window.App;
  var esc = App.esc;

  App.pages.beranda = {
    judul: 'Beranda',
    render: function (el) {
      el.innerHTML = '<div class="empty"><div class="spinner" style="margin:0 auto"></div></div>';
      App.api('ringkasan').then(function (d) {
        var h = '';
        if (d.bulanBelumDitutup.length) {
          h += '<div class="alert amber">⚠ Bulan <b>' + d.bulanBelumDitutup.map(App.namaBulan).join(', ') +
               '</b> belum diarsip. Biasanya otomatis tanggal 1. <a href="#/laporan">Buka Laporan & Arsip</a> untuk menutup sekarang.</div>';
        }
        var totBulan = 0, nBulan = 0, totHari = 0, nHari = 0;
        Object.keys(d.perUd).forEach(function (k) { totBulan += d.perUd[k].omzet; nBulan += d.perUd[k].jumlahTrx; });
        Object.keys(d.hariIni).forEach(function (k) { totHari += d.hariIni[k].omzet; nHari += d.hariIni[k].jumlahTrx; });

        h += '<div class="grid c4 mb">' +
          stat('Penjualan hari ini', App.rp(totHari), nHari + ' transaksi') +
          stat('Penjualan ' + App.namaBulan(d.bulan), App.rp(totBulan), nBulan + ' transaksi') +
          stat('Stok masuk bulan ini', d.jenis.MASUK, 'transaksi') +
          stat('Opname bulan ini', d.jenis.OPNAME, 'transaksi') +
          '</div>';

        h += '<div class="card"><h3>Penjualan per UD — ' + esc(App.namaBulan(d.bulan)) + '</h3><div class="tbl-wrap"><table class="t">' +
             '<tr><th>UD</th><th class="right">Trx</th><th class="right sembunyi-hp">Hari ini</th><th class="right">Bulan ini</th></tr>';
        App.state.ud.forEach(function (u) {
          var b = d.perUd[u.id] || { jumlahTrx: 0, omzet: 0 };
          var hi = d.hariIni[u.id] || { omzet: 0 };
          h += '<tr><td><b>' + esc(u.nama.replace(/^UD\.\s*/, '')) + '</b></td><td class="right">' + b.jumlahTrx + '</td><td class="right nowrap sembunyi-hp">' + App.rp(hi.omzet) +
               '</td><td class="right nowrap"><b>' + App.rp(b.omzet) + '</b></td></tr>';
        });
        h += '</table></div></div>';

        h += '<div class="grid c2 stack">';
        h += '<div class="card"><h3>Aksi cepat</h3><div class="menu-grid">' +
          '<a href="#/realisasi"><span class="ic">📋</span>Realisasi</a>' +
          '<a href="#/keluar"><span class="ic">🧾</span>Penjualan</a>' +
          '<a href="#/masuk"><span class="ic">📦</span>Stok Masuk</a>' +
          '<a href="#/opname"><span class="ic">⚖️</span>Opname</a>' +
          '<a href="#/riwayat"><span class="ic">📜</span>Riwayat</a>' +
          '<a href="#/laporan"><span class="ic">📊</span>Laporan</a></div></div>';
        h += '<div class="card"><h3>Stok di bawah minimum</h3>';
        if (!d.stokRendah.length) h += '<div class="empty">Tidak ada 👍</div>';
        else {
          h += '<div class="tbl-wrap"><table class="t"><tr><th>Barang</th><th class="right">Stok</th><th class="right">Min.</th></tr>';
          d.stokRendah.slice(0, 15).forEach(function (b) {
            h += '<tr><td>' + esc(b.nama) + '</td><td class="right" style="color:var(--red)">' + App.qty(b.stok) + '</td><td class="right">' + App.qty(b.stokMin) + '</td></tr>';
          });
          h += '</table></div>';
          if (d.stokRendah.length > 15) h += '<div class="hint mt">dan ' + (d.stokRendah.length - 15) + ' barang lainnya</div>';
        }
        h += '</div></div>';
        el.innerHTML = h;
      }).catch(function (e) {
        el.innerHTML = '<div class="alert red">' + esc(e.message) + '</div>';
      });
    }
  };

  function stat(label, val, sub) {
    return '<div class="stat"><div class="label">' + esc(label) + '</div><div class="val">' + esc(val) + '</div><div class="sub">' + esc(sub) + '</div></div>';
  }
})();
