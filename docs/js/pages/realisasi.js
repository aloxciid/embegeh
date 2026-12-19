/* Halaman Realisasi: rekap otomatis dari transaksi pada tanggal PO.
 * Pilih jenis, pelanggan, centang UD → Simpan → langsung jadi PDF di Drive (terkunci).
 * Untuk mengubah: hapus lalu buat baru. */
(function () {
  'use strict';
  var App = window.App;
  var esc = App.esc;
  var bulan = '';
  var semuaBulan = false;
  var kata = '';
  var hal = 1;
  var data = [];
  var cachePdf = {}; // id → PDF yang sudah diambil (supaya Bagikan langsung jalan)

  App.pages.realisasi = {
    judul: 'Realisasi',
    render: function (el) {
      if (!bulan) bulan = App.state.bulanIni || App.hariIniLokal().slice(0, 7);
      el.innerHTML =
        '<div class="row wrap mb"><input class="in" style="max-width:200px" type="month" data-bulan value="' + esc(bulan) + '"' + (semuaBulan ? ' disabled' : '') + '>' +
        '<label class="row small" style="gap:6px"><input type="checkbox" data-semua' + (semuaBulan ? ' checked' : '') + '> Semua bulan</label>' +
        '<div class="grow"></div><button class="btn pri" data-baru>＋ Realisasi baru</button></div>' +
        '<input class="in mb" data-cari-real placeholder="🔍 Cari: tanggal (PO 26), nama file, pelanggan, UD, barang…" value="' + esc(kata) + '">' +
        '<p class="hint" style="margin-top:0">Realisasi diambil otomatis dari transaksi pada <b>tanggal PO</b>. Setelah disimpan langsung menjadi PDF di Google Drive dan tidak bisa diubah. Untuk mengubah: hapus lalu buat baru. Bulan mengikuti tanggal distribusi.</p>' +
        '<div class="card" style="padding:0"><div data-list></div><div data-hal-wrap></div></div>';
      el.querySelector('[data-bulan]').onchange = function (e) { bulan = e.target.value; hal = 1; muat(el); };
      el.querySelector('[data-semua]').onchange = function (e) {
        semuaBulan = e.target.checked;
        el.querySelector('[data-bulan]').disabled = semuaBulan;
        hal = 1;
        muat(el);
      };
      el.querySelector('[data-cari-real]').oninput = function (e) { kata = e.target.value; hal = 1; tampil(el); };
      el.querySelector('[data-baru]').onclick = function () { formBaru(el); };
      el.querySelector('[data-list]').addEventListener('click', function (e) {
        var r = e.target.closest('[data-id]');
        if (!r) return;
        var x = data.filter(function (y) { return y.id === r.getAttribute('data-id'); })[0];
        if (!x) return;
        if (e.target.closest('[data-bagikan-real]')) { e.stopPropagation(); bagikan(x, el); return; }
        if (e.target.closest('[data-hapus-baris]')) { e.stopPropagation(); hapus(x, el, null); return; }
        detail(x, el);
      });
      muat(el);
    }
  };

  function namaUdPendek(id) { return App.namaUd(id).replace(/^UD\.\s*/, ''); }

  function muat(el) {
    var list = el.querySelector('[data-list]');
    list.innerHTML = '<div class="empty"><div class="spinner" style="margin:0 auto"></div></div>';
    el.querySelector('[data-hal-wrap]').innerHTML = '';
    App.api('daftarRealisasi', { bulan: semuaBulan ? 'SEMUA' : bulan }).then(function (d) {
      data = d.realisasi;
      tampil(el);
    }).catch(function (e) { list.innerHTML = '<div class="alert red" style="margin:12px">' + esc(e.message) + '</div>'; });
  }

  function cocok(r) {
    var k = kata.trim().toLowerCase();
    if (!k) return true;
    var pel = App.pelanggan(r.pelangganId);
    var teks = [r.judul, r.namaFile, r.catatan, r.jenis === 'MASUK' ? 'masuk' : 'keluar', pel ? pel.nama : '',
      App.tglPanjang(r.tanggalPo), App.tglPanjang(r.tanggalDis)]
      .concat(r.udIds.map(App.namaUd)).concat(r.items.map(function (i) { return i.nama; })).join(' ').toLowerCase();
    return k.split(/\s+/).every(function (x) { return teks.indexOf(x) !== -1; });
  }

  function tampil(el) {
    var list = el.querySelector('[data-list]');
    var daftar = data.filter(cocok);
    var perHal = App.perHalaman();
    var jmlHal = Math.max(1, Math.ceil(daftar.length / perHal));
    if (hal > jmlHal) hal = jmlHal;
    if (!daftar.length) {
      list.innerHTML = '<div class="empty">' + (data.length ? 'Tidak ada realisasi yang cocok dengan pencarian.' : semuaBulan ? 'Belum ada realisasi.' : 'Belum ada realisasi di bulan ini.') + '</div>';
      el.querySelector('[data-hal-wrap]').innerHTML = '';
      return;
    }
    list.innerHTML = daftar.slice((hal - 1) * perHal, hal * perHal).map(function (r) {
        var pel = App.pelanggan(r.pelangganId);
        var keluar = r.jenis !== 'MASUK';
        return '<div class="list-item" data-id="' + esc(r.id) + '"><div class="grow"><div class="judul">' + esc(r.judul) + ' ' +
          (keluar ? '<span class="badge pri">Keluar</span>' : '<span class="badge blue">Masuk</span>') +
          (r.berubah ? ' <span class="badge amber">⚠ transaksi berubah</span>' : '') + '</div>' +
          '<div class="meta">' + (keluar ? esc(pel ? pel.nama : 'Semua pelanggan') + ' · ' + esc(r.udIds.map(namaUdPendek).join(', ')) : 'Barang masuk') +
          ' · ' + r.items.length + ' barang</div>' +
          '<div class="meta small">📄 ' + esc(r.namaFile) + '</div>' +
          '<div class="row wrap" style="margin-top:8px"><button class="btn sm">👁 Lihat PDF</button>' +
          (App.bisaBagikan() ? '<button class="btn sm pri" data-bagikan-real>📤 Bagikan</button>' : '') +
          '<button class="btn sm red" data-hapus-baris>🗑 Hapus</button></div></div>' +
          '<div class="right nowrap"><b>' + App.rp(r.total) + '</b></div></div>';
      }).join('');
    App.paginasi(el.querySelector('[data-hal-wrap]'), daftar.length, hal, perHal, function (h) {
      hal = h;
      tampil(el);
      el.querySelector('[data-list]').scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }

  /** Gabungkan barang yang sama (UD, barang, satuan, harga) — sama dengan server. */
  function gabung(trx) {
    var urutUd = {};
    App.state.ud.forEach(function (u, i) { urutUd[u.id] = u.urut || i + 1; });
    var peta = {}, hasil = [];
    trx.forEach(function (t) {
      t.items.forEach(function (it) {
        var k = [t.udId, it.barangId || it.nama.toLowerCase(), it.satuan, it.harga].join('|');
        if (!peta[k]) { peta[k] = { nama: it.nama, qty: 0, satuan: it.satuan, harga: it.harga, subtotal: 0, udId: t.udId, i: hasil.length }; hasil.push(peta[k]); }
        peta[k].qty = Math.round((peta[k].qty + it.qty) * 100) / 100;
        peta[k].subtotal = Math.round((peta[k].subtotal + it.subtotal) * 100) / 100;
      });
    });
    return hasil.sort(function (a, b) { return ((urutUd[a.udId] || 99) - (urutUd[b.udId] || 99)) || (a.i - b.i); });
  }

  function formBaru(el) {
    var hari = App.hariIniLokal();
    var pelAktif = App.state.pelanggan.filter(function (p) { return p.aktif; });
    var f = { tanggalPo: hari, tanggalDis: hari, jenis: 'KELUAR', pelangganId: pelAktif.length ? pelAktif[0].id : '', catatan: '', udIds: null };
    var trx = [];

    var w = document.createElement('div');
    w.innerHTML =
      '<div class="grid c2 stack">' +
        '<div class="field"><label class="f">Tanggal PO</label><input class="in" type="date" data-f="tanggalPo" value="' + esc(f.tanggalPo) + '"><div class="hint">Transaksi pada tanggal ini yang diambil</div></div>' +
        '<div class="field"><label class="f">Tanggal distribusi</label><input class="in" type="date" data-f="tanggalDis" value="' + esc(f.tanggalDis) + '"></div>' +
        '<div class="field"><label class="f">Jenis</label><select class="in" data-f="jenis"><option value="KELUAR">Keluar (penjualan)</option><option value="MASUK">Masuk (stok masuk)</option></select></div>' +
        '<div class="field" data-wrap-pel><label class="f">Pelanggan</label><select class="in" data-f="pelangganId">' +
          App.opsi(App.state.pelanggan, f.pelangganId, 'Semua pelanggan') + '</select></div>' +
        '<div class="field" style="grid-column:1/-1"><label class="f">Catatan</label><input class="in" data-f="catatan" placeholder="opsional"></div>' +
      '</div>' +
      '<div data-ud></div><div data-pratinjau></div>';

    var m = App.modal({ judul: 'Realisasi baru', isi: w, lebar: true, tetap: true,
      foot: '<div class="grow small muted" data-info-nama></div><button class="btn" data-tutup>Batal</button><button class="btn pri" data-simpan>💾 Simpan & buat PDF</button>' });

    function infoNama() {
      var po = f.tanggalPo.split('-'), dis = f.tanggalDis.split('-');
      m.foot.querySelector('[data-info-nama]').textContent = po.length === 3 && dis.length === 3
        ? 'Realisasi_PO' + po[2] + 'DIS' + dis[2] + '_' + dis[1] + '_' + dis[0].slice(2) + (f.jenis === 'MASUK' ? '_MASUK' : '') + '.pdf' : '';
    }

    function ambil() {
      w.querySelector('[data-wrap-pel]').classList.toggle('hidden', f.jenis === 'MASUK');
      infoNama();
      if (!f.tanggalPo) return;
      w.querySelector('[data-pratinjau]').innerHTML = '<div class="empty"><div class="spinner" style="margin:0 auto"></div>Mengambil transaksi…</div>';
      w.querySelector('[data-ud]').innerHTML = '';
      App.api('pratinjauRealisasi', { tanggalPo: f.tanggalPo, jenis: f.jenis, pelangganId: f.pelangganId }).then(function (d) {
        trx = d.transaksi;
        f.udIds = null; // default: semua UD tercentang
        tampil();
      }).catch(function (e) { w.querySelector('[data-pratinjau]').innerHTML = '<div class="alert red">' + esc(e.message) + '</div>'; });
    }

    function tampil() {
      var keluar = f.jenis === 'KELUAR';
      var perUd = {}, urut = [];
      trx.forEach(function (t) {
        if (!perUd[t.udId]) { perUd[t.udId] = { n: 0, tot: 0, trx: 0 }; urut.push(t.udId); }
        perUd[t.udId].trx++;
        perUd[t.udId].n += t.items.length;
        perUd[t.udId].tot += t.total;
      });
      if (keluar && f.udIds === null) f.udIds = urut.slice();
      var udW = w.querySelector('[data-ud]');
      if (keluar && urut.length) {
        urut.sort(function (a, b) { return (App.ud(a) || {}).urut - (App.ud(b) || {}).urut; });
        udW.innerHTML = '<label class="f">UD yang dimasukkan</label><div class="grid c3 mb">' + urut.map(function (u) {
          var on = f.udIds.indexOf(u) !== -1;
          return '<label class="card row" style="margin:0;padding:10px;cursor:pointer;box-shadow:none;border:1px solid ' + (on ? 'var(--pri)' : 'var(--line)') + (u ? '' : ';background:#fff2cc') + '">' +
            '<input type="checkbox" data-ud-id="' + esc(u) + '"' + (on ? ' checked' : '') + '>' +
            '<div class="grow"><b>' + esc(namaUdPendek(u)) + '</b><div class="small muted">' + perUd[u].trx + ' transaksi · ' + App.rp(perUd[u].tot) + '</div></div></label>';
        }).join('') + '</div>';
      } else udW.innerHTML = '';

      var dipilih = keluar ? trx.filter(function (t) { return f.udIds.indexOf(t.udId) !== -1; }) : trx;
      var baris = gabung(dipilih);
      var pw = w.querySelector('[data-pratinjau]');
      if (!trx.length) {
        pw.innerHTML = '<div class="empty">Tidak ada transaksi ' + (keluar ? 'penjualan' : 'barang masuk') + ' pada ' + esc(App.tglPanjang(f.tanggalPo)) + (keluar && f.pelangganId ? ' untuk pelanggan ini' : '') + '.</div>';
        return;
      }
      if (!baris.length) { pw.innerHTML = '<div class="empty">Centang minimal satu UD.</div>'; return; }
      var tot = 0;
      var h = '<label class="f">Pratinjau (' + baris.length + ' baris, barang yang sama digabung)</label><div class="tbl-wrap"><table class="t"><tr><th>Barang</th><th class="right">Qty</th><th>Satuan</th><th class="right">Harga</th><th class="right">Jumlah</th>' + (keluar ? '<th>UD</th>' : '') + '</tr>';
      baris.forEach(function (b) {
        tot += b.subtotal;
        h += '<tr' + (keluar && !b.udId ? ' style="background:#fff2cc"' : '') + '><td>' + esc(b.nama) + '</td><td class="right">' + App.qty(b.qty) + '</td><td>' + esc(b.satuan) + '</td><td class="right nowrap">' + App.rp(b.harga) +
          '</td><td class="right nowrap">' + App.rp(b.subtotal) + '</td>' + (keluar ? '<td class="small nowrap">' + esc(namaUdPendek(b.udId)) + '</td>' : '') + '</tr>';
      });
      h += '<tr><td colspan="4" class="right"><b>Total</b></td><td class="right nowrap"><b>' + App.rp(tot) + '</b></td>' + (keluar ? '<td></td>' : '') + '</tr></table></div>';
      pw.innerHTML = h;
    }

    w.addEventListener('change', function (e) {
      var k = e.target.getAttribute('data-f');
      if (k) {
        f[k] = e.target.value;
        if (k === 'tanggalPo' || k === 'jenis' || k === 'pelangganId') ambil(); else infoNama();
        return;
      }
      var u = e.target.getAttribute('data-ud-id');
      if (u !== null) { // "" = Tanpa UD, juga bisa dicentang/dihapus centangnya
        f.udIds = f.udIds.filter(function (x) { return x !== u; });
        if (e.target.checked) f.udIds.push(u);
        tampil();
      }
    });
    w.addEventListener('input', function (e) { if (e.target.getAttribute('data-f') === 'catatan') f.catatan = e.target.value; });

    m.foot.querySelector('[data-simpan]').onclick = function () {
      if (!f.tanggalPo || !f.tanggalDis) return App.toast('Isi tanggal PO dan tanggal distribusi.', 'err');
      if (f.jenis === 'KELUAR' && (!f.udIds || !f.udIds.length)) return App.toast('Centang minimal satu UD.', 'err');
      if (!trx.length) return App.toast('Tidak ada transaksi pada tanggal PO ini.', 'err');
      var kirim = { tanggalPo: f.tanggalPo, tanggalDis: f.tanggalDis, jenis: f.jenis, pelangganId: f.pelangganId, udIds: f.udIds || [], catatan: f.catatan };
      App.proses('Menyimpan & membuat PDF…', function () { return App.api('simpanRealisasi', kirim, { reqId: App.reqId() }); }).then(function (hasil) {
        m.tutup();
        bulan = hasil.realisasi.tanggalDis.slice(0, 7);
        App.pages.realisasi.render(el);
        App.toast('Realisasi tersimpan sebagai PDF ✓', 'ok');
        cachePdf[hasil.realisasi.id] = hasil.pdf;
        bukaPdf(hasil.realisasi, hasil.pdf, el);
      }).catch(function () {});
    };

    ambil();
  }

  function bukaPdf(r, pdf, el) {
    var m = App.tampilPdf('Realisasi ' + r.judul, pdf, '<button class="btn red" data-hapus-real>🗑 Hapus</button>');
    m.foot.querySelector('[data-hapus-real]').onclick = function () { hapus(r, el, m); };
  }

  function ambilPdf(r) {
    if (cachePdf[r.id]) return Promise.resolve(cachePdf[r.id]);
    return App.proses('Mengambil PDF…', function () { return App.api('realisasiPdf', { id: r.id }); })
      .then(function (pdf) { cachePdf[r.id] = pdf; return pdf; });
  }

  /** Bagikan file PDF langsung (tanpa mengunduh). */
  function bagikan(r, el) {
    var sudahAda = !!cachePdf[r.id];
    ambilPdf(r).then(function (pdf) {
      var blob = App.blobPdf(pdf.base64);
      if (sudahAda) return App.bagikanPdf(blob, pdf.nama);
      // PDF baru diambil dari server: browser butuh ketukan baru untuk membuka menu share
      var m = App.modal({ judul: 'PDF siap dibagikan', isi: '<div class="empty">📄<br><b>' + esc(pdf.nama) + '</b></div>',
        foot: '<button class="btn" data-tutup>Batal</button><button class="btn pri" data-share>📤 Bagikan sekarang</button>' });
      m.foot.querySelector('[data-share]').onclick = function () { m.tutup(); App.bagikanPdf(blob, pdf.nama); };
    }).catch(function () {});
  }

  function detail(r, el) {
    ambilPdf(r).then(function (pdf) {
      bukaPdf(r, pdf, el);
      if (r.berubah) App.toast('Transaksi sumber sudah berubah sejak realisasi ini dibuat. Hapus lalu buat baru bila perlu diperbarui.', 'err');
    }).catch(function () {});
  }

  function hapus(r, el, m) {
    App.konfirmasi('Hapus realisasi?', 'Realisasi <b>' + esc(r.judul) + '</b> dan file PDF-nya di Drive akan dihapus. Transaksi penjualan tidak ikut terhapus.', 'Hapus', true).then(function (ya) {
      if (!ya) return;
      App.proses('Menghapus…', function () { return App.api('hapusRealisasi', { id: r.id }, { reqId: App.reqId() }); }).then(function () {
        if (m) m.tutup();
        delete cachePdf[r.id];
        App.toast('Realisasi dihapus', 'ok');
        muat(el);
      }).catch(function () {});
    });
  }
})();
