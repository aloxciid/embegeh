/* Halaman Pengaturan: UD, Kategori & Satuan, Pengguna, Akun */
(function () {
  'use strict';
  var App = window.App;
  var esc = App.esc;
  var tab = 'ud';

  App.pages.pengaturan = {
    judul: 'Pengaturan',
    render: function (el) {
      el.innerHTML = '<div class="tabs">' +
        [['ud', 'UD'], ['master', 'Kategori & Satuan'], ['user', 'Pengguna'], ['akun', 'Akun Saya']].map(function (t) {
          return '<button data-tab="' + t[0] + '" class="' + (tab === t[0] ? 'aktif' : '') + '">' + t[1] + '</button>';
        }).join('') + '</div><div data-isi></div>';
      el.querySelector('.tabs').onclick = function (e) {
        var b = e.target.closest('[data-tab]');
        if (!b) return;
        tab = b.getAttribute('data-tab');
        App.pages.pengaturan.render(el);
      };
      var isi = el.querySelector('[data-isi]');
      ({ ud: tabUd, master: tabMaster, user: tabUser, akun: tabAkun })[tab](isi);
    }
  };

  // ---------- UD ----------
  function ketNota(u) {
    var mode = u.notaMode || 'BERSAMA';
    if (mode === 'OTOMATIS') return 'nota berikutnya ' + (u.notaPrefix || '') + String(u.notaBerikut || 1).padStart(u.notaDigit || 0, '0');
    if (mode === 'MANUAL') return 'nota diisi sendiri';
    return 'urutan bersama';
  }

  function tabUd(w) {
    var nota = App.state.nota || { prefix: 'NT-', berikutnya: 1 };
    var namaNota = App.state.ud.filter(App.punyaNota).map(function (u) { return u.nama.replace(/^UD\.\s*/, ''); }).join(', ');
    var pakaiBersama = App.state.ud.filter(function (u) { return (u.notaMode || 'BERSAMA') === 'BERSAMA'; })
      .map(function (u) { return u.nama.replace(/^UD\.\s*/, ''); }).join(', ');
    w.innerHTML = '<div class="card"><h3>Urutan nota bersama</h3>' +
      '<p class="hint" style="margin-top:0">Dipakai bergantian oleh UD yang memilih <b>Urutan bersama</b> (sekarang: ' + esc(pakaiBersama || 'tidak ada') +
      '), misalnya NT-194 JANNATUN NAIM, NT-195 NABILA, NT-196 NAJIYAH. Nomor nota per UD diatur dengan mengetuk UD di bawah.</p>' +
      '<div class="row wrap"><div class="field" style="flex:0 0 120px"><label class="f">Awalan</label><input class="in" data-nota="prefix" value="' + esc(nota.prefix) + '"></div>' +
      '<div class="field" style="flex:0 0 160px"><label class="f">Nomor berikutnya</label><input class="in" inputmode="numeric" data-nota="berikutnya" value="' + esc(nota.berikutnya) + '"></div>' +
      '<button class="btn pri" data-simpan-nota style="margin-top:8px">Simpan</button></div>' +
      '<div class="hint">Nota berikutnya: <b data-contoh>' + esc(nota.prefix + nota.berikutnya) + '</b></div></div>' +
      '<div class="row wrap mb"><div class="hint grow" style="margin:0">Nomor INV setiap UD dibuat acak & berbeda, lalu naik +1 per invoice.</div>' +
      '<button class="btn sm" data-acak-inv>🎲 Acak nomor INV semua UD</button></div>' +
      '<div class="card" style="padding:0">' + App.state.ud.map(function (u) {
      return '<div class="list-item" data-id="' + esc(u.id) + '"><div class="grow"><div class="judul">' + esc(u.nama) +
        (u.aktif ? '' : ' <span class="badge">nonaktif</span>') + '</div><div class="meta">' +
        (App.punyaNota(u) ? 'Desain nota ' + esc(App.DESAIN_NOTA[u.desainNota].label) : 'Tanpa desain nota') + ' · ' + esc(ketNota(u)) +
        (App.punyaNota(u) ? ' · jam ' + esc(u.jamMulai + '–' + u.jamSelesai) : '') +
        ' · INV berikutnya ' + esc(u.prefixInv + String(u.noInvBerikut).padStart(u.digitInv, '0')) + '</div></div><span class="muted">›</span></div>';
    }).join('') + '</div>';
    w.oninput = function (e) {
      if (!e.target.getAttribute('data-nota')) return;
      w.querySelector('[data-contoh]').textContent = w.querySelector('[data-nota="prefix"]').value + w.querySelector('[data-nota="berikutnya"]').value;
    };
    w.onclick = function (e) {
      if (e.target.closest('[data-acak-inv]')) {
        App.konfirmasi('Acak nomor INV?', 'Setiap UD mendapat nomor INV awal acak 6 digit yang berbeda (misal 318274, 604911). Nomor INV invoice yang sudah dibuat tidak berubah.', 'Acak').then(function (ya) {
          if (!ya) return;
          App.proses('Menyimpan…', function () { return App.api('acakInv', {}, { reqId: App.reqId() }); }).then(function (ud) {
            App.terapkanMaster({ ud: ud });
            App.toast('Nomor INV diacak ✓', 'ok');
            tabUd(w);
          }).catch(function () {});
        });
        return;
      }
      if (e.target.closest('[data-simpan-nota]')) {
        var data = { prefix: w.querySelector('[data-nota="prefix"]').value, berikutnya: w.querySelector('[data-nota="berikutnya"]').value };
        App.proses('Menyimpan…', function () { return App.api('simpanNota', data, { reqId: App.reqId() }); }).then(function (hasil) {
          App.terapkanMaster({ nota: hasil });
          App.toast('Nomor nota tersimpan ✓', 'ok');
          tabUd(w);
        }).catch(function () {});
        return;
      }
      var r = e.target.closest('[data-id]');
      if (r) formUd(App.ud(r.getAttribute('data-id')), function () { tabUd(w); });
    };
  }

  function formUd(u, cb) {
    var desain = '<option value="">Tanpa desain nota (hanya invoice, nomor nota tetap ada)</option>' + Object.keys(App.DESAIN_NOTA).map(function (k) {
      return '<option value="' + k + '"' + (u.desainNota === k ? ' selected' : '') + '>Desain ' + App.DESAIN_NOTA[k].label + '</option>';
    }).join('');
    var h =
      '<div class="field"><label class="f">Nama UD</label><input class="in" data-k="nama" value="' + esc(u.nama) + '"></div>' +
      '<div class="field"><label class="f">Template invoice (ID atau link Google Docs)</label><input class="in" data-k="templateId" value="' + esc(u.templateId) + '">' +
      (u.templateId ? '<div class="hint"><a href="https://docs.google.com/document/d/' + esc(u.templateId) + '/edit" target="_blank" rel="noopener">Buka template</a></div>' : '') + '</div>' +
      '<div class="grid c3">' +
        '<div class="field"><label class="f">Awalan No. INV</label><input class="in" data-k="prefixInv" value="' + esc(u.prefixInv) + '" placeholder="kosong"></div>' +
        '<div class="field"><label class="f">No. INV berikutnya</label><input class="in" inputmode="numeric" data-k="noInvBerikut" value="' + esc(u.noInvBerikut) + '"></div>' +
        '<div class="field"><label class="f">Jumlah digit</label><input class="in" inputmode="numeric" data-k="digitInv" value="' + esc(u.digitInv) + '"><div class="hint">6 → 000077</div></div>' +
      '</div>' +
      '<div class="field"><label class="f">Tenggat invoice (hari setelah tanggal)</label><input class="in" inputmode="numeric" data-k="tenggatHari" value="' + esc(u.tenggatHari) + '"></div>' +
      '<hr style="border:0;border-top:1px solid var(--line);margin:16px 0">' +
      '<div class="card" style="box-shadow:none;border:1px solid var(--line);margin:4px 0 12px">' +
          '<div class="field"><label class="f">Nomor nota</label><select class="in" data-k="notaMode">' +
            [['BERSAMA', 'Ikut urutan bersama (NT-…)'], ['OTOMATIS', 'Otomatis per UD (dimulai dari)'], ['MANUAL', 'Isi sendiri saat penjualan']].map(function (o) {
              return '<option value="' + o[0] + '"' + ((u.notaMode || 'BERSAMA') === o[0] ? ' selected' : '') + '>' + o[1] + '</option>';
            }).join('') + '</select></div>' +
          '<div class="grid c3" data-nota-oto>' +
            '<div class="field"><label class="f">Awalan (nama)</label><input class="in" data-k="notaPrefix" value="' + esc(u.notaPrefix || '') + '" placeholder="NT-, NO, NoStruk"></div>' +
            '<div class="field"><label class="f">Dimulai dari</label><input class="in" inputmode="numeric" data-k="notaBerikut" value="' + esc(u.notaBerikut || 1) + '"></div>' +
            '<div class="field"><label class="f">Jumlah digit</label><input class="in" inputmode="numeric" data-k="notaDigit" value="' + esc(u.notaDigit || 0) + '"><div class="hint">3 → 001 · 0 → 1</div></div>' +
          '</div>' +
          '<div class="hint" data-nota-contoh></div>' +
        '</div>' +
      '<div class="field"><label class="f">Desain nota</label><select class="in" data-k="desainNota">' + desain + '</select></div>' +
      '<div data-nota-set>' +
        '<div class="field"><label class="f" data-lbl1>Baris 1</label><input class="in" data-k="baris1" value="' + esc(u.baris1) + '"></div>' +
        '<div class="field"><label class="f" data-lbl2>Baris 2</label><input class="in" data-k="baris2" value="' + esc(u.baris2) + '"></div>' +
        '<div class="field"><label class="f">Logo nota (ID atau link file gambar di Drive)</label><input class="in" data-k="logoId" value="' + esc(u.logoId || '') + '" placeholder="kosong = tanpa logo"></div>' +
        '<div class="grid c2">' +
          '<div class="field"><label class="f">Jam nota acak dari</label><input class="in" type="time" data-k="jamMulai" value="' + esc(u.jamMulai) + '"></div>' +
          '<div class="field"><label class="f">sampai</label><input class="in" type="time" data-k="jamSelesai" value="' + esc(u.jamSelesai) + '"></div>' +
        '</div><div class="hint">Jam diacak saat transaksi dibuat, disimpan, dan tetap bisa diedit per transaksi.</div>' +
      '</div>' +
      '<input type="hidden" data-k="kode" value="' + esc(u.kode) + '">' +
      '<label class="row mt"><input type="checkbox" data-k="aktif"' + (u.aktif ? ' checked' : '') + '> UD aktif</label>';
    var m = App.modal({ judul: 'Pengaturan ' + u.nama, isi: h, lebar: true,
      foot: '<button class="btn" data-tutup>Batal</button><button class="btn pri" data-simpan>Simpan</button>' });

    var LABEL = {
      NAJIYAH: ['Baris 1 (di bawah nama)', 'Baris 2 (alamat)'],
      NABILA: ['Alamat', 'Salam pembuka'],
      JANNATUNNAIM: ['Alamat', 'Awalan baris tanggal (contoh: ADMIN-JANNATUNNAIM)']
    };
    function sesuaikan() {
      var d = m.body.querySelector('[data-k="desainNota"]').value;
      m.body.querySelector('[data-nota-set]').classList.toggle('hidden', !d);
      if (LABEL[d]) {
        m.body.querySelector('[data-lbl1]').textContent = LABEL[d][0];
        m.body.querySelector('[data-lbl2]').textContent = LABEL[d][1];
      }
    }
    m.body.querySelector('[data-k="desainNota"]').onchange = sesuaikan;
    sesuaikan();

    function contohNota() {
      var mode = m.body.querySelector('[data-k="notaMode"]').value;
      m.body.querySelector('[data-nota-oto]').classList.toggle('hidden', mode !== 'OTOMATIS');
      var v = function (k) { return m.body.querySelector('[data-k="' + k + '"]').value; };
      var nota = App.state.nota || { prefix: 'NT-', berikutnya: 1 };
      m.body.querySelector('[data-nota-contoh]').innerHTML =
        mode === 'OTOMATIS' ? 'Nota berikutnya: <b>' + esc(v('notaPrefix') + String(Math.max(1, parseInt(v('notaBerikut'), 10) || 1)).padStart(parseInt(v('notaDigit'), 10) || 0, '0')) + '</b>, lalu naik +1 setiap nota UD ini.'
        : mode === 'MANUAL' ? 'Saat input penjualan akan muncul kolom <b>No. nota</b> untuk UD ini.'
        : 'Ikut urutan bersama. Nota berikutnya: <b>' + esc(nota.prefix + nota.berikutnya) + '</b> (bergantian dengan UD lain).';
    }
    m.body.addEventListener('input', function (e) { if (/^nota/.test(e.target.getAttribute('data-k') || '')) contohNota(); });
    m.body.addEventListener('change', function (e) { if (e.target.getAttribute('data-k') === 'notaMode') contohNota(); });
    contohNota();

    m.foot.querySelector('[data-simpan]').onclick = function () {
      var data = { id: u.id };
      m.body.querySelectorAll('[data-k]').forEach(function (x) {
        data[x.getAttribute('data-k')] = x.type === 'checkbox' ? x.checked : x.value;
      });
      ['jamMulai', 'jamSelesai'].forEach(function (k) { data[k] = String(data[k] || '').slice(0, 5); });
      App.proses('Menyimpan…', function () { return App.api('simpanUD', data, { reqId: App.reqId() }); }).then(function (hasil) {
        var d = App.state.ud;
        d[d.findIndex(function (x) { return x.id === hasil.id; })] = hasil;
        App.terapkanMaster({ ud: d });
        m.tutup();
        App.toast('Pengaturan UD tersimpan ✓', 'ok');
        cb();
      }).catch(function () {});
    };
  }

  // ---------- Kategori & Satuan ----------
  function tabMaster(w) {
    w.innerHTML = '<div class="grid c2 stack"><div class="card" data-jenis="kategori"></div><div class="card" data-jenis="satuan"></div></div>';
    daftarSederhana(w.querySelector('[data-jenis="kategori"]'), 'kategori', 'Kategori', 'simpanKategori', 'hapusKategori');
    daftarSederhana(w.querySelector('[data-jenis="satuan"]'), 'satuan', 'Satuan', 'simpanSatuan', 'hapusSatuan');
  }

  function daftarSederhana(w, kunci, label, aksiSimpan, aksiHapus) {
    function render() {
      var d = App.state[kunci].slice().sort(function (a, b) { return a.nama.localeCompare(b.nama); });
      w.innerHTML = '<div class="row between mb"><h3 style="margin:0">' + label + ' (' + d.length + ')</h3><button class="btn sm pri" data-baru>＋ Tambah</button></div>' +
        '<div class="tbl-wrap"><table class="t">' + d.map(function (x) {
          return '<tr><td>' + esc(x.nama) + '</td><td class="right nowrap"><button class="btn sm" data-edit="' + esc(x.id) + '">Ubah</button> ' +
            '<button class="btn sm red" data-hapus="' + esc(x.id) + '">Hapus</button></td></tr>';
        }).join('') + '</table></div>';
    }
    function form(x) {
      var m = App.modal({ judul: (x ? 'Ubah ' : 'Tambah ') + label.toLowerCase(),
        isi: '<div class="field"><label class="f">Nama</label><input class="in" data-nama value="' + esc(x ? x.nama : '') + '" autofocus></div>',
        foot: '<button class="btn" data-tutup>Batal</button><button class="btn pri" data-simpan>Simpan</button>' });
      m.foot.querySelector('[data-simpan]').onclick = function () {
        var nama = m.body.querySelector('[data-nama]').value;
        App.proses('Menyimpan…', function () { return App.api(aksiSimpan, { id: x ? x.id : '', nama: nama }, { reqId: App.reqId() }); }).then(function (hasil) {
          var d = App.state[kunci];
          var i = d.findIndex(function (y) { return y.id === hasil.id; });
          if (i >= 0) d[i] = hasil; else d.push(hasil);
          var o = {}; o[kunci] = d; App.terapkanMaster(o);
          m.tutup();
          render();
        }).catch(function () {});
      };
    }
    w.onclick = function (e) {
      if (e.target.closest('[data-baru]')) return form(null);
      var ed = e.target.closest('[data-edit]');
      if (ed) return form(App.cari(App.state[kunci], ed.getAttribute('data-edit')));
      var hp = e.target.closest('[data-hapus]');
      if (hp) {
        var id = hp.getAttribute('data-hapus');
        App.konfirmasi('Hapus ' + label.toLowerCase() + '?', 'Hanya bisa dihapus jika tidak dipakai barang mana pun.', 'Hapus', true).then(function (ya) {
          if (!ya) return;
          App.proses('Menghapus…', function () { return App.api(aksiHapus, { id: id }, { reqId: App.reqId() }); }).then(function () {
            var o = {}; o[kunci] = App.state[kunci].filter(function (y) { return y.id !== id; }); App.terapkanMaster(o);
            render();
          }).catch(function () {});
        });
      }
    };
    render();
  }

  // ---------- Pengguna ----------
  function tabUser(w) {
    w.innerHTML = '<div class="row wrap mb"><div class="hint grow" style="margin:0">Semua pengguna adalah Admin dengan akses penuh.</div><button class="btn pri" data-baru>＋ Pengguna baru</button></div><div class="card" style="padding:0" data-list><div class="empty"><div class="spinner" style="margin:0 auto"></div></div></div>';
    var daftar = [];
    function muat() {
      App.api('daftarUser').then(function (d) {
        daftar = d;
        w.querySelector('[data-list]').innerHTML = d.map(function (u) {
          return '<div class="list-item" data-id="' + esc(u.id) + '"><div class="grow"><div class="judul">' + esc(u.nama) +
            (u.aktif ? '' : ' <span class="badge">nonaktif</span>') + '</div><div class="meta">@' + esc(u.username) + '</div></div><span class="muted">›</span></div>';
        }).join('');
      }).catch(function (e) { w.querySelector('[data-list]').innerHTML = '<div class="alert red">' + esc(e.message) + '</div>'; });
    }
    function form(u) {
      var h = '<div class="field"><label class="f">Nama</label><input class="in" data-k="nama" value="' + esc(u ? u.nama : '') + '" autofocus></div>' +
        '<div class="field"><label class="f">Username</label><input class="in" data-k="username" autocapitalize="none" value="' + esc(u ? u.username : '') + '"></div>' +
        '<div class="field"><label class="f">' + (u ? 'Password baru (kosongkan jika tidak diubah)' : 'Password') + '</label><div class="pw-wrap"><input class="in" id="pw-user" type="password" data-k="password" autocomplete="new-password"><button type="button" data-pw="pw-user">👁</button></div></div>' +
        (u ? '<label class="row"><input type="checkbox" data-k="aktif"' + (u.aktif ? ' checked' : '') + '> Aktif</label>' : '');
      var m = App.modal({ judul: u ? 'Edit pengguna' : 'Pengguna baru', isi: h,
        foot: '<button class="btn" data-tutup>Batal</button><button class="btn pri" data-simpan>Simpan</button>' });
      m.foot.querySelector('[data-simpan]').onclick = function () {
        var data = { id: u ? u.id : '' };
        m.body.querySelectorAll('[data-k]').forEach(function (x) { data[x.getAttribute('data-k')] = x.type === 'checkbox' ? x.checked : x.value; });
        App.proses('Menyimpan…', function () { return App.api('simpanUser', data, { reqId: App.reqId() }); })
          .then(function () { m.tutup(); App.toast('Pengguna tersimpan ✓', 'ok'); muat(); }).catch(function () {});
      };
    }
    w.querySelector('[data-baru]').onclick = function () { form(null); };
    w.querySelector('[data-list]').onclick = function (e) {
      var r = e.target.closest('[data-id]');
      if (r) form(daftar.filter(function (u) { return u.id === r.getAttribute('data-id'); })[0]);
    };
    muat();
  }

  // ---------- Akun saya ----------
  function tabAkun(w) {
    var u = App.state.user || {};
    w.innerHTML = '<div class="card"><h3>' + esc(u.nama) + ' <span class="muted small">@' + esc(u.username) + '</span></h3>' +
      '<div class="field"><label class="f">Password lama</label><div class="pw-wrap"><input class="in" id="pw-lama" type="password" autocomplete="current-password"><button type="button" data-pw="pw-lama">👁</button></div></div>' +
      '<div class="field"><label class="f">Password baru</label><div class="pw-wrap"><input class="in" id="pw-baru" type="password" autocomplete="new-password"><button type="button" data-pw="pw-baru">👁</button></div><div class="hint">Minimal 6 karakter</div></div>' +
      '<button class="btn pri" data-ganti>Ganti password</button></div>' +
      '<div class="card"><button class="btn red block" data-keluar>⎋ Keluar dari aplikasi</button></div>';
    w.querySelector('[data-ganti]').onclick = function () {
      var lama = w.querySelector('#pw-lama').value, baru = w.querySelector('#pw-baru').value;
      App.proses('Menyimpan…', function () { return App.api('gantiPassword', { passwordLama: lama, passwordBaru: baru }); }).then(function () {
        App.toast('Password diganti ✓', 'ok');
        w.querySelector('#pw-lama').value = '';
        w.querySelector('#pw-baru').value = '';
      }).catch(function () {});
    };
    w.querySelector('[data-keluar]').onclick = function () { App.keluar(false); };
  }
})();
