/* EMBEGEH — router, navigasi, login */
(function () {
  'use strict';
  var App = window.App;
  var esc = App.esc;

  var MENU = [
    { r: 'beranda', ic: '🏠', t: 'Beranda' },
    { r: 'realisasi', ic: '📋', t: 'Realisasi' },
    { r: 'keluar', ic: '🧾', t: 'Penjualan' },
    { r: 'masuk', ic: '📦', t: 'Stok Masuk' },
    { r: 'opname', ic: '⚖️', t: 'Opname' },
    { r: 'riwayat', ic: '📜', t: 'Riwayat' },
    { r: 'barang', ic: '🏷️', t: 'Barang' },
    { r: 'pelanggan', ic: '👥', t: 'Pelanggan' },
    { r: 'laporan', ic: '📊', t: 'Laporan & Arsip' },
    { r: 'pengaturan', ic: '⚙️', t: 'Pengaturan' }
  ];
  var NAV_HP = ['beranda', 'realisasi', 'keluar', 'riwayat', 'menu'];

  App.pages.menu = {
    judul: 'Menu',
    render: function (el) {
      el.innerHTML = '<div class="card"><div class="menu-grid">' + MENU.map(function (m) {
        return '<a href="#/' + m.r + '"><span class="ic">' + m.ic + '</span>' + esc(m.t) + '</a>';
      }).join('') + '</div></div><div class="card small muted">Masuk sebagai <b>' + esc((App.state.user || {}).nama || '') + '</b></div>';
    }
  };

  function navHtml() {
    var u = App.state.user || {};
    document.getElementById('sidebar').innerHTML =
      '<div class="brand">EMBEGEH<small>6 UD · satu aplikasi</small></div>' +
      MENU.map(function (m) { return '<a href="#/' + m.r + '" data-r="' + m.r + '"><span>' + m.ic + '</span>' + esc(m.t) + '</a>'; }).join('') +
      '<div class="spacer"></div><div class="user-box">' + esc(u.nama || '') + '<br><a href="#/pengaturan" style="padding:0;display:inline;color:#8fb3ad">Akun & keluar</a></div>';
    document.getElementById('bottomnav').innerHTML = NAV_HP.map(function (r) {
      var m = r === 'menu' ? { ic: '☰', t: 'Menu' } : MENU.filter(function (x) { return x.r === r; })[0];
      return '<a href="#/' + r + '" data-r="' + r + '"><span class="ic">' + m.ic + '</span>' + esc(m.t) + '</a>';
    }).join('');
  }

  function rute() {
    var r = (location.hash.replace(/^#\/?/, '') || 'beranda').split('?')[0];
    if (!App.pages[r]) r = 'beranda';
    return r;
  }

  App.tampilkan = function () {
    var r = rute();
    var page = App.pages[r];
    document.getElementById('judul').textContent = page.judul;
    document.title = page.judul + ' · EMBEGEH';
    document.querySelectorAll('[data-r]').forEach(function (a) {
      var aktif = a.getAttribute('data-r') === r || (r !== 'menu' && a.getAttribute('data-r') === 'menu' && NAV_HP.indexOf(r) === -1 && a.closest('#bottomnav'));
      a.classList.toggle('aktif', !!aktif);
    });
    // tutup jendela (modal) yang masih terbuka dari halaman sebelumnya
    document.querySelectorAll('.modal-bg').forEach(function (m) { m.remove(); });
    var wadah = document.getElementById('page');
    wadah.innerHTML = '';
    var el = document.createElement('div');
    wadah.appendChild(el);
    page.render(el);
    window.scrollTo(0, 0);
  };

  App.bukaRiwayatBulan = function (bulan) {
    App.filterRiwayatBulan = bulan;
  };

  function masukAplikasi() {
    document.getElementById('login').classList.add('hidden');
    document.getElementById('app').classList.remove('hidden');
    navHtml();
    App.tampilkan();
  }

  window.addEventListener('hashchange', function () {
    if (App.state.token) App.tampilkan();
  });

  // Tombol ⟳: muat ulang master data + halaman aktif
  document.getElementById('btn-refresh').addEventListener('click', function () {
    var b = this;
    if (b.disabled) return;
    b.disabled = true;
    b.innerHTML = '<span class="spin">⟳</span>';
    App.proses('Memuat data…', App.muatUlangMaster).then(function () {
      navHtml();
      App.tampilkan();
      App.toast('Data diperbarui ✓', 'ok');
    }).catch(function () {}).then(function () {
      b.disabled = false;
      b.textContent = '⟳';
    });
  });

  // Login
  document.getElementById('form-login').addEventListener('submit', function (e) {
    e.preventDefault();
    var btn = document.getElementById('btn-login');
    var err = document.getElementById('login-err');
    err.textContent = '';
    btn.disabled = true;
    btn.textContent = 'Memeriksa…';
    var pw = document.getElementById('lg-pass');
    App.api('login', { username: document.getElementById('lg-user').value, password: pw.value }).then(function (d) {
      App.simpanToken(d.token);
      pw.value = '';
      pw.type = 'password';
      return App.proses('Memuat data…', App.muatUlangMaster);
    }).then(function () {
      masukAplikasi();
    }).catch(function (e2) {
      err.textContent = e2.message;
    }).then(function () {
      btn.disabled = false;
      btn.textContent = 'Masuk';
    });
  });

  // Mulai
  if (App.state.token) {
    if (App.muatMasterLokal()) {
      masukAplikasi();
      // segarkan di latar belakang
      App.muatUlangMaster().then(function () { navHtml(); }).catch(function () {});
    } else {
      App.proses('Memuat data…', App.muatUlangMaster).then(masukAplikasi).catch(function () {
        if (!App.state.token) return;
        document.getElementById('login').classList.remove('hidden');
      });
    }
  } else {
    document.getElementById('login').classList.remove('hidden');
  }
})();
