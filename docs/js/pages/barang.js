/* Halaman Barang (master barang & stok gudang bersama) */
(function () {
  'use strict';
  var App = window.App;
  var esc = App.esc;

  var filter = { kata: '', kategoriId: '', udId: '', urut: 'nama', tampil: 'aktif' };
  try { Object.assign(filter, JSON.parse(localStorage.getItem('embegeh_filter_barang') || '{}')); } catch (e) { /* abaikan */ }

  App.pages.barang = {
    judul: 'Barang',
    render: function (el) {
      var s = App.state;
      el.innerHTML =
        '<div class="row wrap mb"><div class="grow"></div><button class="btn pri" data-baru>＋ Barang baru</button></div>' +
        '<div class="filters">' +
          '<input class="in" data-fl="kata" placeholder="🔍 Cari barang…" value="' + esc(filter.kata) + '">' +
          '<select class="in" data-fl="kategoriId">' + App.opsi(s.kategori.slice().sort(urutNama), filter.kategoriId, 'Semua kategori') + '</select>' +
          '<select class="in" data-fl="udId">' + App.opsi(s.ud, filter.udId, 'Semua UD') + '</select>' +
          '<select class="in" data-fl="urut">' +
            [['nama', 'Nama A–Z'], ['stok', 'Stok paling sedikit'], ['stokDesc', 'Stok paling banyak'], ['harga', 'Harga termurah'], ['hargaDesc', 'Harga termahal']]
              .map(function (o) { return '<option value="' + o[0] + '"' + (filter.urut === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') +
          '</select>' +
          '<select class="in" data-fl="tampil"><option value="aktif">Barang aktif</option><option value="semua"' + (filter.tampil === 'semua' ? ' selected' : '') + '>Termasuk nonaktif</option></select>' +
        '</div><div class="small muted mb" data-info></div><div class="card" style="padding:0"><div class="tbl-wrap" data-list></div></div>';

      function ubah(e) {
        var k = e.target.getAttribute('data-fl');
        if (!k) return;
        filter[k] = e.target.value;
        localStorage.setItem('embegeh_filter_barang', JSON.stringify(filter));
        tampil(el);
      }
      el.addEventListener('input', ubah);
      el.addEventListener('change', ubah);
      el.querySelector('[data-baru]').onclick = function () { App.pages.barang.formBarang(null, function () { tampil(el); }); };
      el.querySelector('[data-list]').addEventListener('click', function (e) {
        var r = e.target.closest('[data-id]');
        if (r) App.pages.barang.formBarang(App.barang(r.getAttribute('data-id')), function () { tampil(el); });
      });
      tampil(el);
    },

    /** Modal tambah/edit barang. cb(barang) dipanggil setelah tersimpan. */
    formBarang: function (b, cb) {
      var s = App.state;
      var baru = !b || !b.id;
      b = b || {};
      var h =
        '<div class="field"><label class="f">Nama barang</label><input class="in" data-k="nama" value="' + esc(b.nama || '') + '" autofocus></div>' +
        '<div class="grid c2">' +
          '<div class="field"><label class="f">Kategori</label><select class="in" data-k="kategoriId">' + App.opsi(s.kategori.slice().sort(urutNama), b.kategoriId, '— tanpa kategori —') + '</select></div>' +
          '<div class="field"><label class="f">Satuan</label><select class="in" data-k="satuanId">' + App.opsi(s.satuan.slice().sort(urutNama), b.satuanId, '— pilih —') + '</select></div>' +
          '<div class="field"><label class="f">UD default</label><select class="in" data-k="udId">' + App.opsi(s.ud, b.udId, '— pilih —') + '</select></div>' +
          '<div class="field"><label class="f">Harga jual default</label><input class="in" inputmode="decimal" data-k="harga" value="' + esc(b.harga || '') + '"></div>' +
          '<div class="field"><label class="f">Stok minimum</label><input class="in" inputmode="decimal" data-k="stokMin" value="' + esc(b.stokMin === undefined ? '' : b.stokMin) + '" placeholder="kosong = tidak dipantau"></div>' +
          (baru ? '<div class="field"><label class="f">Stok awal</label><input class="in" inputmode="decimal" data-k="stok" value="0"></div>'
                : '<div class="field"><label class="f">Stok gudang</label><input class="in" value="' + esc(App.qty(b.stok)) + '" disabled><div class="hint">Ubah stok lewat Stok Masuk / Opname</div></div>') +
        '</div>' +
        (baru ? '' : '<label class="row"><input type="checkbox" data-k="aktif"' + (b.aktif !== false ? ' checked' : '') + '> Barang aktif (tampil di pencarian)</label>');
      var m = App.modal({
        judul: baru ? 'Barang baru' : 'Edit barang', isi: h,
        foot: '<button class="btn" data-tutup>Batal</button><button class="btn pri" data-simpan>Simpan</button>'
      });
      m.foot.querySelector('[data-simpan]').onclick = function () {
        var v = function (k) { var x = m.body.querySelector('[data-k="' + k + '"]'); return x ? x.value : ''; };
        var harga = App.angkaInput(v('harga'));
        var stokMin = App.angkaInput(v('stokMin'));
        var stok = App.angkaInput(v('stok'));
        var aktifEl = m.body.querySelector('[data-k="aktif"]');
        var data = {
          id: b.id || '', nama: v('nama'), kategoriId: v('kategoriId'), satuanId: v('satuanId'), udId: v('udId'),
          harga: isNaN(harga) ? 0 : harga, stokMin: isNaN(stokMin) ? '' : stokMin, stok: isNaN(stok) ? 0 : stok,
          aktif: aktifEl ? aktifEl.checked : true
        };
        if (!data.nama.trim()) return App.toast('Nama barang wajib diisi.', 'err');
        App.proses('Menyimpan…', function () { return App.api('simpanBarang', data, { reqId: App.reqId() }); }).then(function (hasil) {
          var daftar = App.state.barang;
          var i = daftar.findIndex(function (x) { return x.id === hasil.id; });
          if (i >= 0) daftar[i] = hasil; else daftar.push(hasil);
          App.terapkanMaster({ barang: daftar });
          m.tutup();
          App.toast('Barang tersimpan ✓', 'ok');
          if (cb) cb(hasil);
        }).catch(function () {});
      };
    }
  };

  function urutNama(a, b) { return a.nama.localeCompare(b.nama); }

  function tampil(el) {
    var s = App.state;
    var kata = filter.kata.trim().toLowerCase().split(/\s+/).filter(Boolean);
    var daftar = s.barang.filter(function (b) {
      if (filter.tampil !== 'semua' && !b.aktif) return false;
      if (filter.kategoriId && b.kategoriId !== filter.kategoriId) return false;
      if (filter.udId && b.udId !== filter.udId) return false;
      var n = b.nama.toLowerCase();
      return kata.every(function (k) { return n.indexOf(k) !== -1; });
    });
    var u = filter.urut;
    daftar.sort(function (a, b) {
      if (u === 'stok') return a.stok - b.stok;
      if (u === 'stokDesc') return b.stok - a.stok;
      if (u === 'harga') return a.harga - b.harga;
      if (u === 'hargaDesc') return b.harga - a.harga;
      return a.nama.localeCompare(b.nama);
    });
    el.querySelector('[data-info]').textContent = daftar.length + ' barang';
    if (!daftar.length) { el.querySelector('[data-list]').innerHTML = '<div class="empty">Tidak ada barang.</div>'; return; }
    var h = '<table class="t"><tr><th>Barang</th><th>Kategori</th><th>UD</th><th class="right">Harga</th><th class="right">Stok</th></tr>';
    daftar.forEach(function (b) {
      var rendah = b.stokMin !== '' && b.stok < b.stokMin;
      h += '<tr class="klik" data-id="' + esc(b.id) + '"><td><b>' + esc(b.nama) + '</b>' + (b.aktif ? '' : ' <span class="badge">nonaktif</span>') + '</td>' +
        '<td class="small">' + esc(App.namaKategori(b.kategoriId)) + '</td><td class="small">' + esc(App.namaUd(b.udId)) + '</td>' +
        '<td class="right nowrap">' + (b.harga ? App.rp(b.harga) : '-') + '</td>' +
        '<td class="right nowrap" style="' + (b.stok < 0 || rendah ? 'color:var(--red)' : '') + '"><b>' + App.qty(b.stok) + '</b> ' + esc(App.namaSatuan(b.satuanId)) + '</td></tr>';
    });
    el.querySelector('[data-list]').innerHTML = h + '</table>';
  }
})();
