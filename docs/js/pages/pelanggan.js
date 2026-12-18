/* Halaman Pelanggan */
(function () {
  'use strict';
  var App = window.App;
  var esc = App.esc;

  App.pages.pelanggan = {
    judul: 'Pelanggan',
    render: function (el) {
      el.innerHTML = '<div class="row wrap mb"><div class="hint grow" style="margin:0">Nama, alamat, dan telepon pelanggan bisa dipakai di template invoice dengan tag {{PELANGGAN}}, {{ALAMAT_PELANGGAN}}, {{TELP_PELANGGAN}}.</div>' +
        '<button class="btn pri" data-baru>＋ Pelanggan baru</button></div><div class="card" style="padding:0" data-list></div>';
      function tampil() {
        var d = App.state.pelanggan.slice().sort(function (a, b) { return a.nama.localeCompare(b.nama); });
        el.querySelector('[data-list]').innerHTML = d.length ? d.map(function (p) {
          return '<div class="list-item" data-id="' + esc(p.id) + '"><div class="grow"><div class="judul">' + esc(p.nama) +
            (p.aktif ? '' : ' <span class="badge">nonaktif</span>') + '</div><div class="meta">' + esc(p.alamat || '-') + '</div><div class="meta">' + esc(p.telp || '') + '</div></div><span class="muted">›</span></div>';
        }).join('') : '<div class="empty">Belum ada pelanggan.</div>';
      }
      el.querySelector('[data-baru]').onclick = function () { App.pages.pelanggan.formPelanggan(null, tampil); };
      el.querySelector('[data-list]').addEventListener('click', function (e) {
        var r = e.target.closest('[data-id]');
        if (r) App.pages.pelanggan.formPelanggan(App.pelanggan(r.getAttribute('data-id')), tampil);
      });
      tampil();
    },

    formPelanggan: function (p, cb) {
      var baru = !p;
      p = p || {};
      var h =
        '<div class="field"><label class="f">Nama</label><input class="in" data-k="nama" value="' + esc(p.nama || '') + '" autofocus></div>' +
        '<div class="field"><label class="f">Alamat</label><textarea class="in" data-k="alamat">' + esc(p.alamat || '') + '</textarea></div>' +
        '<div class="field"><label class="f">No. telepon</label><input class="in" data-k="telp" inputmode="tel" value="' + esc(p.telp || '') + '"></div>' +
        (baru ? '' : '<label class="row"><input type="checkbox" data-k="aktif"' + (p.aktif !== false ? ' checked' : '') + '> Aktif</label>');
      var m = App.modal({ judul: baru ? 'Pelanggan baru' : 'Edit pelanggan', isi: h,
        foot: '<button class="btn" data-tutup>Batal</button><button class="btn pri" data-simpan>Simpan</button>' });
      m.foot.querySelector('[data-simpan]').onclick = function () {
        var v = function (k) { return m.body.querySelector('[data-k="' + k + '"]').value; };
        var aktifEl = m.body.querySelector('[data-k="aktif"]');
        var data = { id: p.id || '', nama: v('nama'), alamat: v('alamat'), telp: v('telp'), aktif: aktifEl ? aktifEl.checked : true };
        if (!data.nama.trim()) return App.toast('Nama wajib diisi.', 'err');
        App.proses('Menyimpan…', function () { return App.api('simpanPelanggan', data, { reqId: App.reqId() }); }).then(function (hasil) {
          var d = App.state.pelanggan;
          var i = d.findIndex(function (x) { return x.id === hasil.id; });
          if (i >= 0) d[i] = hasil; else d.push(hasil);
          App.terapkanMaster({ pelanggan: d });
          m.tutup();
          App.toast('Pelanggan tersimpan ✓', 'ok');
          if (cb) cb(hasil);
        }).catch(function () {});
      };
    }
  };
})();
