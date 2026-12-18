/**
 * Login berbasis token. Satu role: Admin (akses penuh).
 */

function hashPassword_(password, salt) {
  var teks = salt + '|' + password;
  var hasil = '';
  for (var i = 0; i < 300; i++) {
    var bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, teks + hasil);
    hasil = bytes.map(function (b) { return ('0' + (b & 0xff).toString(16)).slice(-2); }).join('');
  }
  return hasil;
}

function buatToken_() {
  return (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '');
}

function cariUser_(pred) {
  var rows = bacaTabel_('Users');
  for (var i = 0; i < rows.length; i++) if (pred(rows[i])) return rows[i];
  return null;
}

function userPublik_(u) {
  return { id: u.id, username: u.username, nama: u.nama, aktif: benar_(u.aktif), dibuat: u.dibuat };
}

function aksiLogin_(data) {
  var username = String(data.username || '').trim().toLowerCase();
  var password = String(data.password || '');
  if (!username || !password) throw new Error('Username dan password wajib diisi.');

  var cache = CacheService.getScriptCache();
  var kunciGagal = 'gagal_' + username;
  var gagal = Number(cache.get(kunciGagal) || 0);
  if (gagal >= APP.MAKS_GAGAL_LOGIN) {
    throw new Error('Terlalu banyak percobaan. Coba lagi 5 menit lagi.');
  }

  var u = cariUser_(function (r) { return r.username.toLowerCase() === username; });
  if (!u || hashPassword_(password, u.salt) !== u.hash) {
    cache.put(kunciGagal, String(gagal + 1), APP.KUNCI_LOGIN_DETIK);
    throw new Error('Username atau password salah.');
  }
  if (!benar_(u.aktif)) throw new Error('Akun ini dinonaktifkan.');

  cache.remove(kunciGagal);
  var token = buatToken_();
  cache.put('sess_' + token, u.id, APP.SESSION_DETIK);
  return { token: token, user: userPublik_(u) };
}

/** Periksa token; perpanjang masa berlaku setiap ada aktivitas. */
function cekSesi_(token) {
  if (!token) throw kesalahanSesi_();
  var cache = CacheService.getScriptCache();
  var userId = cache.get('sess_' + token);
  if (!userId) throw kesalahanSesi_();
  var u = cariUser_(function (r) { return r.id === userId; });
  if (!u || !benar_(u.aktif)) {
    cache.remove('sess_' + token);
    throw kesalahanSesi_();
  }
  cache.put('sess_' + token, userId, APP.SESSION_DETIK);
  return u;
}

function kesalahanSesi_() {
  var e = new Error('Sesi berakhir. Silakan login lagi.');
  e.kode = 'SESI';
  return e;
}

function aksiLogout_(data, user, token) {
  CacheService.getScriptCache().remove('sess_' + token);
  return { ok: true };
}

function aksiGantiPassword_(data, user) {
  var lama = String(data.passwordLama || '');
  var baru = String(data.passwordBaru || '');
  if (hashPassword_(lama, user.salt) !== user.hash) throw new Error('Password lama salah.');
  if (baru.length < 6) throw new Error('Password baru minimal 6 karakter.');
  user.salt = buatToken_().slice(0, 16);
  user.hash = hashPassword_(baru, user.salt);
  ubahBaris_('Users', user._row, user);
  return { ok: true };
}

function aksiDaftarUser_() {
  return bacaTabel_('Users').map(userPublik_);
}

function aksiSimpanUser_(data, user) {
  var rows = bacaTabel_('Users');
  var username = String(data.username || '').trim().toLowerCase();
  var nama = String(data.nama || '').trim();
  if (!/^[a-z0-9._-]{3,30}$/.test(username)) throw new Error('Username 3–30 karakter: huruf kecil, angka, titik, strip.');
  if (!nama) throw new Error('Nama wajib diisi.');

  var sama = rows.filter(function (r) { return r.username.toLowerCase() === username && r.id !== data.id; });
  if (sama.length) throw new Error('Username sudah dipakai.');

  if (data.id) {
    var u = rows.filter(function (r) { return r.id === data.id; })[0];
    if (!u) throw new Error('Pengguna tidak ditemukan.');
    var aktif = data.aktif === false ? 'FALSE' : 'TRUE';
    if (aktif === 'FALSE') {
      if (u.id === user.id) throw new Error('Anda tidak bisa menonaktifkan akun sendiri.');
      var aktifLain = rows.filter(function (r) { return r.id !== u.id && benar_(r.aktif); });
      if (!aktifLain.length) throw new Error('Minimal harus ada satu admin aktif.');
    }
    u.username = username;
    u.nama = nama;
    u.aktif = aktif;
    if (data.password) {
      if (String(data.password).length < 6) throw new Error('Password minimal 6 karakter.');
      u.salt = buatToken_().slice(0, 16);
      u.hash = hashPassword_(String(data.password), u.salt);
    }
    ubahBaris_('Users', u._row, u);
    return userPublik_(u);
  }

  if (String(data.password || '').length < 6) throw new Error('Password minimal 6 karakter.');
  var salt = buatToken_().slice(0, 16);
  var baru = {
    id: idBaru_(rows, 'U'), username: username, nama: nama, salt: salt,
    hash: hashPassword_(String(data.password), salt), aktif: 'TRUE', dibuat: sekarangIso_()
  };
  tambahBaris_('Users', [baru]);
  return userPublik_(baru);
}
