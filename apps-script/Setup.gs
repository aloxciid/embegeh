/**
 * Jalankan fungsi `setup` SEKALI dari editor Apps Script.
 * Aman dijalankan ulang: tidak menghapus data yang sudah ada.
 *
 * Membuat:
 *  - Folder Drive "EMBEGEH" (+ Arsip, Backup, Temp, Realisasi)
 *  - Spreadsheet DB_Utama dengan semua sheet
 *  - Data awal 6 UD, pelanggan SPPG Sukaraja 3, akun admin / admin123
 *  - Trigger arsip bulanan (tanggal 1, 01.00) & backup mingguan (Minggu)
 */
function setup() {
  var p = props_();

  // 1. Folder
  var folder = null;
  var folderId = p.getProperty('FOLDER_ID');
  if (folderId) {
    try { folder = DriveApp.getFolderById(folderId); } catch (e) { folder = null; }
  }
  if (!folder) {
    var it = DriveApp.getRootFolder().getFoldersByName(APP.FOLDER);
    while (it.hasNext()) {
      var f = it.next();
      if (!f.isTrashed()) { folder = f; break; }
    }
    if (!folder) folder = DriveApp.getRootFolder().createFolder(APP.FOLDER);
    p.setProperty('FOLDER_ID', folder.getId());
  }
  ['Arsip', 'Backup', 'Temp', 'Realisasi'].forEach(function (n) { subfolder_(folder, n); });

  // 2. Database
  var ss = null;
  var dbId = p.getProperty('DB_ID');
  if (dbId) {
    try { ss = SpreadsheetApp.openById(dbId); } catch (e) { ss = null; }
  }
  if (!ss) {
    ss = SpreadsheetApp.create(APP.DB_NAMA);
    DriveApp.getFileById(ss.getId()).moveTo(folder);
    p.setProperty('DB_ID', ss.getId());
  }
  _ssCache[ss.getId()] = ss;

  Object.keys(SKEMA).forEach(function (nama) { siapkanSheet_(ss, nama); });
  ss.getSheets().forEach(function (sh) {
    if (!SKEMA[sh.getName()] && sh.getLastRow() === 0 && ss.getSheets().length > 1) ss.deleteSheet(sh);
  });

  // 3. Data awal
  if (!bacaTabel_('UD').length) {
    var awalInv = nomorInvAcak_(UD_AWAL.length);
    tambahBaris_('UD', UD_AWAL.map(function (u, i) {
      var o = {};
      Object.keys(UD_DEFAULT).forEach(function (k) { o[k] = UD_DEFAULT[k]; });
      Object.keys(u).forEach(function (k) { o[k] = u[k]; });
      o.urut = String(i + 1);
      o.noInvBerikut = String(awalInv[i]);
      return o;
    }));
  }
  if (!bacaTabel_('Pelanggan').length) tambahBaris_('Pelanggan', PELANGGAN_AWAL);
  // Nomor INV semua UD sama (misal masih 000001)? beri nomor acak berbeda per UD
  var udAda = bacaTabel_('UD');
  var invUnik = {};
  udAda.forEach(function (u) { invUnik[u.prefixInv + '|' + u.noInvBerikut] = true; });
  if (udAda.length > 1 && Object.keys(invUnik).length === 1) {
    aksiAcakInv_();
    console.log('Nomor INV semua UD sama → diberi nomor acak berbeda per UD.');
  }

  var peng = ambilPengaturan_();
  if (peng.notaBerikut === undefined) {
    setPengaturan_('notaPrefix', NOTA_AWAL.prefix);
    setPengaturan_('notaBerikut', NOTA_AWAL.berikutnya);
  }
  if (!bacaTabel_('Users').length) {
    var salt = buatToken_().slice(0, 16);
    tambahBaris_('Users', [{
      id: 'U1', username: 'admin', nama: 'Admin', salt: salt,
      hash: hashPassword_('admin123', salt), aktif: 'TRUE', dibuat: sekarangIso_()
    }]);
  }

  // 4. Trigger
  var nama = ['tutupBulanOtomatis', 'backupMingguan'];
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (nama.indexOf(t.getHandlerFunction()) !== -1) ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('tutupBulanOtomatis').timeBased().onMonthDay(1).atHour(1).create();
  ScriptApp.newTrigger('backupMingguan').timeBased().onWeekDay(ScriptApp.WeekDay.SUNDAY).atHour(2).create();

  console.log('✅ Setup selesai.');
  console.log('Folder  : ' + folder.getUrl());
  console.log('Database: ' + ss.getUrl());
  console.log('Login awal: admin / admin123 (segera ganti password di aplikasi).');
  console.log('Langkah berikutnya: jalankan fungsi migrasi untuk memindahkan data lama.');
}

/**
 * Nomor INV awal acak 6 digit, satu "blok" ratusan ribu berbeda per UD
 * (misal 318274, 604911, ...). Nomor lalu naik satu per invoice, sehingga
 * tidak akan pernah sama dengan nomor UD lain.
 */
function nomorInvAcak_(n) {
  var blok = [1, 2, 3, 4, 5, 6, 7, 8, 9];
  for (var i = blok.length - 1; i > 0; i--) {
    var j = Math.floor(Math.random() * (i + 1));
    var t = blok[i]; blok[i] = blok[j]; blok[j] = t;
  }
  var hasil = [];
  for (var k = 0; k < n; k++) hasil.push(blok[k % 9] * 100000 + Math.floor(Math.random() * 50000));
  return hasil;
}
