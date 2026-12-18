/* EMBEGEH — inti aplikasi: state, API, utilitas, komponen UI */
(function () {
  'use strict';

  var KUNCI_TOKEN = 'embegeh_token';
  var KUNCI_MASTER = 'embegeh_master';

  var App = window.App = {
    VERSI_SERVER: '2026-12-19.7', // harus sama dengan APP.VERSI di Apps Script
    state: {
      token: localStorage.getItem(KUNCI_TOKEN) || '',
      user: null, ud: [], kategori: [], satuan: [], barang: [], pelanggan: [],
      bulanIni: '', hariIni: '', bulanBelumDitutup: []
    },
    pages: {}
  };

  // ---------- API ----------
  App.api = function (action, data, opts) {
    opts = opts || {};
    var body = { action: action, token: App.state.token, data: data || {} };
    if (opts.reqId) body.reqId = opts.reqId;
    return fetch(window.CONFIG.API_URL, { method: 'POST', body: JSON.stringify(body), redirect: 'follow' })
      .catch(function () { throw new Error('Tidak dapat terhubung ke server. Periksa koneksi internet.'); })
      .then(function (res) {
        return res.text().then(function (txt) {
          try { return JSON.parse(txt); } catch (e) { throw new Error('Respon server tidak valid. Periksa URL Web App di config.js.'); }
        });
      })
      .then(function (json) {
        if (!json.ok) {
          if (json.kode === 'SESI') App.keluar(true);
          throw new Error(json.error || 'Terjadi kesalahan.');
        }
        return json.data;
      });
  };

  App.reqId = function () {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
  };

  // ---------- Master data (disimpan di browser supaya cepat) ----------
  App.terapkanMaster = function (d) {
    var s = App.state;
    ['user', 'ud', 'kategori', 'satuan', 'barang', 'pelanggan', 'nota', 'versiServer', 'skemaBeda', 'bulanIni', 'hariIni', 'bulanBelumDitutup'].forEach(function (k) {
      if (d[k] !== undefined) s[k] = d[k];
    });
    try {
      localStorage.setItem(KUNCI_MASTER, JSON.stringify({
        user: s.user, ud: s.ud, kategori: s.kategori, satuan: s.satuan, barang: s.barang, pelanggan: s.pelanggan
      }));
    } catch (e) { /* penyimpanan penuh: abaikan */ }
  };

  App.muatMasterLokal = function () {
    try {
      var d = JSON.parse(localStorage.getItem(KUNCI_MASTER) || 'null');
      if (d) { App.terapkanMaster(d); return true; }
    } catch (e) { /* abaikan */ }
    return false;
  };

  App.muatUlangMaster = function () {
    return App.api('bootstrap').then(function (d) {
      if (!d.versiServer) d.versiServer = 'lama';
      App.terapkanMaster(d);
      App.cekVersi();
      return d;
    });
  };

  /** Peringatan bila Apps Script (server) belum diperbarui ke versi yang sama dengan aplikasi. */
  App.cekVersi = function () {
    var el = document.getElementById('versi-alert');
    if (!el) return;
    var v = App.state.versiServer;
    var beda = App.state.skemaBeda || [];
    if ((!v || v === App.VERSI_SERVER) && beda.length) {
      el.innerHTML = '<div class="alert red">⚠ <b>Struktur database perlu diperbarui</b> (sheet: ' + App.esc(beda.join(', ')) +
        '). Buka Apps Script, pilih fungsi <b>setup</b>, lalu klik <b>▶ Run</b>. Data yang ada tidak hilang. Setelah itu tekan ⟳.</div>';
      return;
    }
    if (!v || v === App.VERSI_SERVER) { el.innerHTML = ''; return; }
    el.innerHTML = '<div class="alert red">⚠ <b>Apps Script (server) belum diperbarui.</b> Versi server: <b>' + App.esc(v) +
      '</b>, versi aplikasi: <b>' + App.esc(App.VERSI_SERVER) + '</b>. Salin ulang <b>Code.gs</b> dari folder apps-script-gabungan di GitHub, simpan, lalu ' +
      '<b>Deploy → Manage deployments → ✏️ → Version: New version → Deploy</b>. Setelah itu tekan ⟳.</div>';
  };

  App.simpanToken = function (t) {
    App.state.token = t;
    if (t) localStorage.setItem(KUNCI_TOKEN, t); else localStorage.removeItem(KUNCI_TOKEN);
  };

  App.keluar = function (karenaSesi) {
    var t = App.state.token;
    App.simpanToken('');
    localStorage.removeItem(KUNCI_MASTER);
    if (t && !karenaSesi) App.api('logout').catch(function () {});
    document.getElementById('app').classList.add('hidden');
    document.getElementById('login').classList.remove('hidden');
    if (karenaSesi) App.toast('Silakan login lagi.', 'err');
  };

  // ---------- Pencarian master ----------
  App.cari = function (daftar, id) {
    for (var i = 0; i < daftar.length; i++) if (daftar[i].id === id) return daftar[i];
    return null;
  };
  App.ud = function (id) { return App.cari(App.state.ud, id); };
  App.namaUd = function (id) { var u = App.ud(id); return u ? u.nama : (id ? id : 'Tanpa UD'); };
  App.barang = function (id) { return App.cari(App.state.barang, id); };
  App.pelanggan = function (id) { return App.cari(App.state.pelanggan, id); };
  App.namaSatuan = function (id) { var s = App.cari(App.state.satuan, id); return s ? s.nama : ''; };
  App.namaKategori = function (id) { var s = App.cari(App.state.kategori, id); return s ? s.nama : ''; };

  // ---------- Format ----------
  App.angka = function (n, maksDes) {
    n = Number(n) || 0;
    return n.toLocaleString('id-ID', { maximumFractionDigits: maksDes === undefined ? 2 : maksDes });
  };
  App.rp = function (n) { return 'Rp' + App.angka(n); };
  App.qty = function (n) { return String(Math.round((Number(n) || 0) * 100) / 100); };

  var BLN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  var BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  var HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  App.BULAN = BULAN;
  App.tglPendek = function (t) {
    if (!t) return '-';
    var p = t.split('-');
    return Number(p[2]) + ' ' + BLN[Number(p[1]) - 1] + ' ' + p[0];
  };
  App.tglPanjang = function (t) {
    if (!t) return '-';
    var p = t.split('-');
    var d = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
    return HARI[d.getDay()] + ', ' + Number(p[2]) + ' ' + BULAN[Number(p[1]) - 1] + ' ' + p[0];
  };
  App.tglNota = function (t) {
    if (!t) return '';
    var p = t.split('-');
    return p[2] + '/' + p[1] + '/' + p[0];
  };
  App.namaBulan = function (b) {
    if (!b) return '';
    var p = b.split('-');
    return BULAN[Number(p[1]) - 1] + ' ' + p[0];
  };
  App.hariIniLokal = function () {
    var d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  };

  App.esc = function (s) {
    return String(s === null || s === undefined ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  };

  // ---------- UI: toast, loading, modal ----------
  App.toast = function (pesan, jenis) {
    var el = document.createElement('div');
    el.className = 'toast ' + (jenis || '');
    el.textContent = pesan;
    document.getElementById('toast').appendChild(el);
    setTimeout(function () { el.remove(); }, jenis === 'err' ? 5000 : 2800);
  };

  var nLoading = 0;
  App.loading = function (aktif, teks) {
    nLoading = Math.max(0, nLoading + (aktif ? 1 : -1));
    document.getElementById('loading-text').textContent = teks || 'Memuat…';
    document.getElementById('loading').classList.toggle('hidden', nLoading === 0);
  };

  /** Jalankan promise dengan layar loading + pesan error otomatis. */
  App.proses = function (teks, fn) {
    App.loading(true, teks);
    return Promise.resolve().then(fn).then(function (r) {
      App.loading(false);
      return r;
    }, function (err) {
      App.loading(false);
      App.toast(err.message || String(err), 'err');
      throw err;
    });
  };

  App.modal = function (opsi) {
    var bg = document.createElement('div');
    bg.className = 'modal-bg';
    bg.innerHTML =
      '<div class="modal ' + (opsi.lebar ? 'lebar' : '') + '" role="dialog">' +
        '<div class="modal-head"><h3>' + App.esc(opsi.judul || '') + '</h3>' +
        '<button class="btn icon ghost" data-tutup aria-label="Tutup">✕</button></div>' +
        '<div class="modal-body"></div>' +
        (opsi.foot !== false ? '<div class="modal-foot"></div>' : '') +
      '</div>';
    var body = bg.querySelector('.modal-body');
    if (typeof opsi.isi === 'string') body.innerHTML = opsi.isi; else if (opsi.isi) body.appendChild(opsi.isi);
    // Saat keyboard HP muncul, gulirkan kolom yang sedang diisi ke tengah layar
    body.addEventListener('focusin', function (e) {
      if (!/^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return;
      setTimeout(function () { e.target.scrollIntoView({ block: 'center', behavior: 'smooth' }); }, 300);
    });
    var foot = bg.querySelector('.modal-foot');
    if (foot && opsi.foot) foot.innerHTML = opsi.foot;
    var m = {
      el: bg, body: body, foot: foot,
      tutup: function () { bg.remove(); document.removeEventListener('keydown', esc); if (opsi.onTutup) opsi.onTutup(); }
    };
    function esc(e) { if (e.key === 'Escape') m.tutup(); }
    document.addEventListener('keydown', esc);
    bg.addEventListener('click', function (e) {
      if (e.target === bg && !opsi.tetap) m.tutup();
      if (e.target.closest('[data-tutup]')) m.tutup();
    });
    document.body.appendChild(bg);
    var fokus = bg.querySelector('[autofocus]');
    if (fokus) setTimeout(function () { fokus.focus(); }, 50);
    return m;
  };

  App.konfirmasi = function (judul, pesan, labelYa, bahaya) {
    return new Promise(function (resolve) {
      var selesai = false;
      var m = App.modal({
        judul: judul, isi: '<p style="margin:0">' + pesan + '</p>',
        foot: '<button class="btn" data-tutup>Batal</button><button class="btn ' + (bahaya ? 'red solid' : 'pri') + '" data-ya>' + App.esc(labelYa || 'Ya') + '</button>',
        onTutup: function () { if (!selesai) resolve(false); }
      });
      m.foot.querySelector('[data-ya]').onclick = function () { selesai = true; m.tutup(); resolve(true); };
    });
  };

  App.opsi = function (daftar, terpilih, kosong) {
    var h = kosong !== undefined ? '<option value="">' + App.esc(kosong) + '</option>' : '';
    daftar.forEach(function (x) {
      h += '<option value="' + App.esc(x.id) + '"' + (x.id === terpilih ? ' selected' : '') + '>' + App.esc(x.nama) + '</option>';
    });
    return h;
  };

  /** Tombol halaman: « ‹ Hal 2 dari 5 › ». Klik memanggil onPilih(nomorHalaman). */
  App.paginasi = function (wadah, total, hal, perHal, onPilih) {
    var jml = Math.max(1, Math.ceil(total / perHal));
    if (jml <= 1) { wadah.innerHTML = ''; return; }
    var b = function (h, label, mati) {
      return '<button class="btn sm" data-hal="' + h + '"' + (mati ? ' disabled' : '') + '>' + label + '</button>';
    };
    wadah.innerHTML = '<div class="row wrap" style="justify-content:center;gap:6px;padding:12px">' +
      b(1, '«', hal === 1) + b(hal - 1, '‹ Sebelumnya', hal === 1) +
      '<span class="small muted" style="padding:0 6px">Hal ' + hal + ' dari ' + jml + ' · ' + total + ' data</span>' +
      b(hal + 1, 'Berikutnya ›', hal === jml) + b(jml, '»', hal === jml) + '</div>';
    wadah.onclick = function (e) {
      var t = e.target.closest('[data-hal]');
      if (t && !t.disabled) onPilih(Number(t.getAttribute('data-hal')));
    };
  };
  App.perHalaman = function () { return window.innerWidth > 900 ? 20 : 10; };

  App.udAktif = function () { return App.state.ud.filter(function (u) { return u.aktif; }); };

  /** Ikon mata pada input password */
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-pw]');
    if (!b) return;
    var inp = document.getElementById(b.getAttribute('data-pw'));
    inp.type = inp.type === 'password' ? 'text' : 'password';
    b.textContent = inp.type === 'password' ? '👁' : '🙈';
  });

  // ---------- Unduh / buka PDF dari base64 ----------
  App.blobPdf = function (base64) {
    var bin = atob(base64);
    var arr = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    return new Blob([arr], { type: 'application/pdf' });
  };
})();
