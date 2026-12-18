/* Halaman Laporan & Arsip */
(function () {
  'use strict';
  var App = window.App;
  var esc = App.esc;
  var tahun = '';

  App.pages.laporan = {
    judul: 'Laporan & Arsip',
    render: function (el) {
      if (!tahun) tahun = (App.state.bulanIni || App.hariIniLokal()).slice(0, 4);
      var th = Number(tahun), pilihan = '';
      for (var y = th + 1; y >= th - 4; y--) pilihan += '<option' + (String(y) === tahun ? ' selected' : '') + '>' + y + '</option>';
      el.innerHTML =
        '<div data-peringatan></div>' +
        '<div class="card"><div class="row between wrap mb"><h3 style="margin:0">Penjualan per bulan</h3>' +
        '<select class="in" style="width:auto" data-tahun>' + pilihan + '</select></div><div class="tbl-wrap" data-laporan></div></div>' +
        '<div class="card"><div class="row between wrap mb"><h3 style="margin:0">Arsip bulanan</h3>' +
        '<button class="btn sm" data-backup>💾 Backup sekarang</button></div>' +
        '<p class="hint" style="margin-top:0">Setiap tanggal 1 pukul 01.00, transaksi bulan lalu otomatis dipindah ke file arsip supaya aplikasi tetap cepat. ' +
        'Transaksi arsip tetap bisa dilihat, dicetak, dan diedit dari halaman Riwayat. Backup database dibuat otomatis setiap Minggu.</p>' +
        '<div data-arsip></div></div>';

      el.querySelector('[data-tahun]').onchange = function (e) { tahun = e.target.value; muatLaporan(el); };
      el.querySelector('[data-backup]').onclick = function () {
        App.proses('Membuat backup…', function () { return App.api('backupSekarang', {}, { reqId: App.reqId() }); })
          .then(function (d) { App.toast('Backup dibuat: ' + d.nama, 'ok'); }).catch(function () {});
      };
      muatLaporan(el);
      muatArsip(el);
      peringatan(el);
    }
  };

  function peringatan(el) {
    var b = App.state.bulanBelumDitutup || [];
    var w = el.querySelector('[data-peringatan]');
    if (!b.length) { w.innerHTML = ''; return; }
    w.innerHTML = '<div class="alert amber row wrap between"><div>⚠ Bulan <b>' + b.map(App.namaBulan).join(', ') + '</b> belum diarsip.</div>' +
      '<button class="btn sm pri" data-tutup-bulan>Arsipkan sekarang</button></div>';
    w.querySelector('[data-tutup-bulan]').onclick = function () {
      App.proses('Mengarsipkan… (bisa sampai 1 menit)', function () { return App.api('tutupBulan', {}, { reqId: App.reqId() }); })
        .then(function (hasil) {
          App.toast('Arsip selesai: ' + hasil.map(function (x) { return x.bulan + ' (' + x.jumlah + ')'; }).join(', '), 'ok');
          return App.muatUlangMaster();
        }).then(function () { App.pages.laporan.render(el); }).catch(function () {});
    };
  }

  function muatLaporan(el) {
    var w = el.querySelector('[data-laporan]');
    w.innerHTML = '<div class="empty"><div class="spinner" style="margin:0 auto"></div></div>';
    App.api('laporan', { tahun: tahun }).then(function (d) {
      var uds = App.state.ud;
      var h = '<table class="t"><tr><th>Bulan</th>' + uds.map(function (u) { return '<th class="right">' + esc(u.nama.replace(/^UD\.\s*/, '')) + '</th>'; }).join('') +
        '<th class="right">Total</th></tr>';
      var totUd = {}, grand = 0;
      d.bulan.forEach(function (b) {
        h += '<tr><td class="nowrap">' + esc(App.BULAN[Number(b.bulan.slice(5)) - 1]) + (b.arsip ? ' <span class="badge blue">arsip</span>' : '') + '</td>';
        uds.forEach(function (u) {
          var v = b.perUd[u.id] ? b.perUd[u.id].omzet : 0;
          totUd[u.id] = (totUd[u.id] || 0) + v;
          h += '<td class="right nowrap">' + (v ? App.angka(v, 0) : '<span class="muted">-</span>') + '</td>';
        });
        grand += b.total;
        h += '<td class="right nowrap"><b>' + (b.total ? App.angka(b.total, 0) : '-') + '</b></td></tr>';
      });
      h += '<tr><td><b>Total ' + esc(tahun) + '</b></td>' + uds.map(function (u) { return '<td class="right nowrap"><b>' + App.angka(totUd[u.id] || 0, 0) + '</b></td>'; }).join('') +
        '<td class="right nowrap"><b>' + App.rp(grand) + '</b></td></tr></table>';
      w.innerHTML = h;
    }).catch(function (e) { w.innerHTML = '<div class="alert red">' + esc(e.message) + '</div>'; });
  }

  function muatArsip(el) {
    var w = el.querySelector('[data-arsip]');
    App.api('daftarArsip').then(function (d) {
      if (!d.length) { w.innerHTML = '<div class="empty">Belum ada arsip.</div>'; return; }
      w.innerHTML = '<div class="tbl-wrap"><table class="t"><tr><th>Bulan</th><th class="right">Transaksi</th><th></th></tr>' +
        d.map(function (a) {
          return '<tr><td>' + esc(App.namaBulan(a.bulan)) + '</td><td class="right">' + a.jumlahTrx + '</td>' +
            '<td class="right"><a href="#/riwayat" data-bulan="' + esc(a.bulan) + '">Lihat</a> · <a href="' + esc(a.url) + '" target="_blank" rel="noopener">Buka file</a></td></tr>';
        }).join('') + '</table></div>';
      w.addEventListener('click', function (e) {
        var a = e.target.closest('[data-bulan]');
        if (a) App.bukaRiwayatBulan(a.getAttribute('data-bulan'));
      });
    }).catch(function (e) { w.innerHTML = '<div class="alert red">' + esc(e.message) + '</div>'; });
  }
})();
