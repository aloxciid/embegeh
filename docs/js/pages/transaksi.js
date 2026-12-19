/* Halaman input: Penjualan (keluar), Stok Masuk, Opname */
(function () {
  'use strict';
  var App = window.App;
  var esc = App.esc;

  function halaman(jenis, judul, keterangan) {
    return {
      judul: judul,
      render: function (el) {
        el.innerHTML = '<div class="card">' + (keterangan ? '<p class="hint" style="margin-top:0">' + keterangan + '</p>' : '') + '</div>';
        var card = el.querySelector('.card');
        card.appendChild(App.FormTrx({
          jenis: jenis,
          onSelesai: function (daftar) {
            if (jenis === 'KELUAR') App.hasilSimpan(daftar);
          }
        }));
      }
    };
  }

  App.pages.keluar = halaman('KELUAR', 'Penjualan',
    'Barang dari beberapa UD boleh digabung dalam satu input. Setelah disimpan, transaksi otomatis dipecah per UD dengan nomor INV/nota masing-masing.');
  App.pages.masuk = halaman('MASUK', 'Stok Masuk', 'Catat barang yang masuk ke gudang. Stok bertambah.');
  App.pages.opname = halaman('OPNAME', 'Opname / Penyesuaian Stok',
    'Isi selisih: angka positif menambah stok, negatif (misal -2) mengurangi stok (rusak, hilang, dipakai, dll).');

  /** Modal setelah penjualan tersimpan: daftar transaksi per UD + tombol cetak */
  App.hasilSimpan = function (daftar) {
    var h = '<p style="margin-top:0">' + daftar.length + ' transaksi tersimpan:</p>';
    daftar.forEach(function (t, i) {
      var ud = App.ud(t.udId);
      h += '<div class="card" style="box-shadow:none;border:1px solid var(--line)"><div class="row between wrap">' +
        '<div><b>' + esc(App.namaUd(t.udId)) + '</b><div class="small muted">INV ' + esc(t.noInv || '-') +
        (t.noNota ? ' · Nota ' + esc(t.noNota) + ' · ' + esc(t.jam) : '') + ' · ' + t.items.length + ' barang</div></div>' +
        '<div class="right"><b>' + App.rp(t.total) + '</b></div></div><div class="row wrap mt">' +
        (!t.udId ? '<span class="small" style="color:var(--amber)">⚠ Belum ada UD. Pilih UD lewat Riwayat → Edit, lalu nota & invoice bisa dicetak.</span>' :
          (App.punyaNota(ud) ? '<button class="btn sm" data-nota="' + i + '">🧾 Nota</button>' : '') +
          '<button class="btn sm" data-inv="' + i + '">📄 Invoice</button>') + '</div></div>';
    });
    var m = App.modal({ judul: 'Penjualan tersimpan ✓', isi: h, foot: '<a class="btn" href="#/riwayat" data-tutup>Lihat riwayat</a><button class="btn pri" data-tutup>Selesai</button>' });
    m.body.addEventListener('click', function (e) {
      var n = e.target.closest('[data-nota]');
      if (n) App.lihatNota(daftar[Number(n.getAttribute('data-nota'))]);
      var v = e.target.closest('[data-inv]');
      if (v) App.lihatInvoice(daftar[Number(v.getAttribute('data-inv'))]);
    });
  };
})();
