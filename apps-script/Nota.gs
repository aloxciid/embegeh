/**
 * Nota struk 7,2 cm — dibuat lewat Google Docs PERSIS seperti script nota lama
 * (UdNajiyah, UdNabila, UdJannatunNaim), sehingga huruf (Courier New, Arial,
 * Verdana, Comic Sans MS) dan ukurannya sama persis.
 * PDF dikirim ke browser, tidak disimpan di Drive.
 *
 * Perbedaan dengan script lama (sesuai permintaan):
 *  - Kolom harga kanan dirapikan (selalu rata kanan).
 *  - Nomor nota diisi otomatis.
 */

var LEBAR_KARAKTER_ITEM = 36; // Courier New 8pt pada lebar isi 7,2 cm − 30pt ≈ 36 karakter

function aksiNotaPdf_(data) {
  var cari = cariTrx_(String(data.id || ''), String(data.bulan || ''));
  if (!cari) throw new Error('Transaksi tidak ditemukan.');
  var t = cari.trx;
  var ud = bacaTabel_('UD').filter(function (u) { return u.id === t.udId; })[0];
  if (!ud || !ud.desainNota) throw new Error('UD ini tidak memiliki desain nota.');
  var items = cari.detail.sort(function (a, b) { return num_(a.urut) - num_(b.urut); });
  var nota = {
    tgl: tglIndo_(t.tanggal), jam: t.jam || '', no: t.noNota || '',
    namaUD: ud.nama, baris1: ud.baris1, baris2: ud.baris2, logoId: ud.logoId,
    items: items.map(function (d) { return { nama: d.nama, qty: num_(d.qty), satuan: d.satuan, harga: num_(d.harga) }; })
  };
  var fileName = 'NOTA_' + nota.no.replace(/[^a-zA-Z0-9]/g, '') + '_' + nota.tgl.replace(/\//g, '');
  var pembuat = { NAJIYAH: notaNajiyah_, NABILA: notaNabila_, JANNATUNNAIM: notaJannatunNaim_ }[ud.desainNota];
  if (!pembuat) throw new Error('Desain nota "' + ud.desainNota + '" tidak dikenal.');

  var doc = DocumentApp.create('Temp_' + fileName);
  try {
    var body = doc.getBody();
    body.setPageWidth(7.2 * 28.3465).setPageHeight(60 * 28.3465);
    body.setMarginLeft(15).setMarginRight(15).setMarginTop(10).setMarginBottom(10);
    body.clear();
    pembuat(body, nota);
    doc.saveAndClose();
    var blob = doc.getAs('application/pdf');
    return { nama: fileName + '.pdf', base64: Utilities.base64Encode(blob.getBytes()) };
  } finally {
    hapusPermanen_(doc.getId());
  }
}

// ---------- Format angka seperti nota lama (toLocaleString id-ID) ----------
function rpNota_(n) { return ribuan_(num_(n), '.', ','); }

function sisipLogo_(body, logoId) {
  if (!logoId) return;
  try {
    var img = body.insertImage(0, DriveApp.getFileById(logoId).getBlob());
    img.setWidth(120).setHeight(120 * (img.getHeight() / img.getWidth()));
    var pLogo = img.getParent().asParagraph();
    pLogo.setAlignment(DocumentApp.HorizontalAlignment.CENTER);
    pLogo.setSpacingAfter(0).setSpacingBefore(0).setLineSpacing(1);
  } catch (e) { /* logo tidak bisa dibuka: lanjut tanpa logo */ }
}

/** Baris harga Courier: kiri + spasi + kanan, rata kanan. Kalau terlalu panjang, harga turun ke baris berikutnya. */
function barisHargaMono_(body, kiri, kanan, style) {
  var sisa = LEBAR_KARAKTER_ITEM - kiri.length - kanan.length;
  if (sisa >= 1) {
    addParaNota_(body, kiri + new Array(sisa + 1).join(' ') + kanan, style, 'LEFT');
  } else {
    addParaNota_(body, kiri, style, 'LEFT');
    addParaNota_(body, kanan, style, 'RIGHT');
  }
}

function notaNajiyah_(body, n) {
  var styleHeader = {}; styleHeader[DocumentApp.Attribute.FONT_FAMILY] = 'Arial'; styleHeader[DocumentApp.Attribute.FONT_SIZE] = 11; styleHeader[DocumentApp.Attribute.BOLD] = true;
  var styleNormal = {}; styleNormal[DocumentApp.Attribute.FONT_FAMILY] = 'Courier New'; styleNormal[DocumentApp.Attribute.FONT_SIZE] = 8.5;
  var styleItem = {}; styleItem[DocumentApp.Attribute.FONT_FAMILY] = 'Courier New'; styleItem[DocumentApp.Attribute.FONT_SIZE] = 8;

  sisipLogo_(body, n.logoId);
  addParaNota_(body, n.namaUD, styleHeader, 'CENTER').setSpacingBefore(2);
  addParaNota_(body, '', styleNormal, 'CENTER');
  addParaNota_(body, n.baris1, styleNormal, 'CENTER');
  addParaNota_(body, n.baris2, styleNormal, 'CENTER');
  addParaNota_(body, '----------------------------------', styleNormal, 'CENTER');
  addParaNota_(body, n.no + '   ' + n.tgl + ' ' + n.jam, styleNormal, 'RIGHT');
  addParaNota_(body, '', styleNormal, 'CENTER');

  var grandTotal = 0;
  n.items.forEach(function (it) {
    var subtotal = bulat_(it.qty * it.harga);
    grandTotal += subtotal;
    addParaNota_(body, it.nama, styleItem, 'LEFT');
    barisHargaMono_(body, fmtQty_(it.qty) + it.satuan + ' x Rp.' + rpNota_(it.harga), 'Rp.' + rpNota_(subtotal), styleItem);
  });

  addParaNota_(body, '----------------------------------', styleNormal, 'CENTER');
  var tot = 'Rp.' + rpNota_(grandTotal);
  addParaNota_(body, 'Sub Total       : ' + tot, styleNormal, 'LEFT');
  addParaNota_(body, 'Bayar           : ' + tot, styleNormal, 'LEFT');
  addParaNota_(body, 'Kembali         : Rp.0', styleNormal, 'LEFT');
  addParaNota_(body, '', styleNormal, 'CENTER');
  addParaNota_(body, 'TERIMAKASIH ATAS KUNJUNGAN ANDA', styleNormal, 'CENTER');
  addParaNota_(body, '\n', styleNormal, 'CENTER');
}

function notaJannatunNaim_(body, n) {
  var styleHeader = {}; styleHeader[DocumentApp.Attribute.FONT_FAMILY] = 'Verdana'; styleHeader[DocumentApp.Attribute.FONT_SIZE] = 11; styleHeader[DocumentApp.Attribute.BOLD] = true;
  var styleNormal = {}; styleNormal[DocumentApp.Attribute.FONT_FAMILY] = 'Courier New'; styleNormal[DocumentApp.Attribute.FONT_SIZE] = 8.5;
  var styleItem = {}; styleItem[DocumentApp.Attribute.FONT_FAMILY] = 'Courier New'; styleItem[DocumentApp.Attribute.FONT_SIZE] = 8;

  sisipLogo_(body, n.logoId);
  addParaNota_(body, n.namaUD, styleHeader, 'CENTER').setSpacingBefore(2);
  addParaNota_(body, '', styleNormal, 'CENTER');
  addParaNota_(body, n.baris1, styleNormal, 'CENTER');
  addParaNota_(body, n.baris2 + '-' + n.tgl + '-' + n.no, styleNormal, 'CENTER');
  addParaNota_(body, '', styleNormal, 'CENTER');
  addParaNota_(body, '----------------------------------', styleNormal, 'CENTER');

  var totalQTY = 0, grandTotal = 0;
  n.items.forEach(function (it, i) {
    var subtotal = bulat_(it.qty * it.harga);
    totalQTY += it.qty;
    grandTotal += subtotal;
    addParaNota_(body, (i + 1) + '.' + it.nama, styleItem, 'LEFT');
    barisHargaMono_(body, '  ' + fmtQty_(it.qty) + it.satuan + ' xRp.' + rpNota_(it.harga), 'Rp.' + rpNota_(subtotal), styleItem);
  });

  var tot = 'Rp.' + rpNota_(grandTotal);
  addParaNota_(body, '----------------------------------', styleNormal, 'CENTER');
  addParaNota_(body, 'Jumlah Barang : ' + fmtQty_(totalQTY), styleNormal, 'LEFT');
  addParaNota_(body, '----------------------------------', styleNormal, 'CENTER');
  addParaNota_(body, 'Subtotal           : ' + tot, styleNormal, 'LEFT');
  addParaNota_(body, '----------------------------------', styleNormal, 'CENTER');
  addParaNota_(body, 'Total              : ' + tot, styleNormal, 'LEFT');
  addParaNota_(body, '----------------------------------', styleNormal, 'CENTER');
  addParaNota_(body, 'Tunai              : ' + tot, styleNormal, 'LEFT');
  addParaNota_(body, '----------------------------------', styleNormal, 'CENTER');
  addParaNota_(body, '', styleNormal, 'CENTER');
  addParaNota_(body, 'TERIMAKASIH', styleNormal, 'CENTER');
  addParaNota_(body, '\n', styleNormal, 'CENTER');
}

function notaNabila_(body, n) {
  var styleHeader = {}; styleHeader[DocumentApp.Attribute.FONT_FAMILY] = 'Comic Sans MS'; styleHeader[DocumentApp.Attribute.FONT_SIZE] = 11; styleHeader[DocumentApp.Attribute.BOLD] = true;
  var styleNormal = {}; styleNormal[DocumentApp.Attribute.FONT_FAMILY] = 'Arial'; styleNormal[DocumentApp.Attribute.FONT_SIZE] = 8.5;
  var styleItem = {}; styleItem[DocumentApp.Attribute.FONT_FAMILY] = 'Arial'; styleItem[DocumentApp.Attribute.FONT_SIZE] = 8;
  var garis = '-------------------------------------------------------------';

  sisipLogo_(body, n.logoId);
  addParaNota_(body, n.namaUD, styleHeader, 'CENTER').setSpacingBefore(2);
  addParaNota_(body, '', styleNormal, 'CENTER');
  addParaNota_(body, n.baris1, styleNormal, 'CENTER');
  addParaNota_(body, n.baris2, styleNormal, 'CENTER');
  addParaNota_(body, garis, styleNormal, 'CENTER');
  addParaNota_(body, n.tgl, styleNormal, 'CENTER');
  addParaNota_(body, n.jam, styleNormal, 'CENTER');
  addParaNota_(body, n.no, styleNormal, 'CENTER');
  addParaNota_(body, garis, styleNormal, 'CENTER');

  var totalQTY = 0, grandTotal = 0;
  n.items.forEach(function (it, i) {
    var subtotal = bulat_(it.qty * it.harga);
    totalQTY += it.qty;
    grandTotal += subtotal;
    addParaNota_(body, (i + 1) + '.' + it.nama, styleItem, 'LEFT');
    addTable2ColNota_(body, '  ' + fmtQty_(it.qty) + it.satuan + ' xRp.' + rpNota_(it.harga), 'Rp.' + rpNota_(subtotal), styleItem);
  });

  addParaNota_(body, garis, styleNormal, 'CENTER');
  addParaNota_(body, 'Total QTY : ' + fmtQty_(totalQTY), styleNormal, 'LEFT');
  addParaNota_(body, garis, styleNormal, 'CENTER');
  var tot = 'Rp.' + rpNota_(grandTotal);
  addTable3ColNota_(body, 'Sub Total', ':', tot, styleNormal);
  addTable3ColNota_(body, 'Total', ':', tot, styleNormal);
  addTable3ColNota_(body, 'Transfer', ':', tot, styleNormal);
  addParaNota_(body, garis, styleNormal, 'CENTER');
  addParaNota_(body, '', styleNormal, 'CENTER');
  addParaNota_(body, 'Terimakasih telah berbelanja', styleNormal, 'CENTER');
  addParaNota_(body, 'di tempat kami :)', styleNormal, 'CENTER');
  addParaNota_(body, '\n', styleNormal, 'CENTER');
  addParaNota_(body, 'KASIR', styleHeader, 'CENTER');
}

// ---------- Fungsi bantu (sama dengan script lama) ----------

function addParaNota_(body, text, style, align) {
  var p = body.appendParagraph(text);
  p.setAttributes(style).setSpacingAfter(0).setSpacingBefore(0).setLineSpacing(1);
  if (align === 'CENTER') p.setAlignment(DocumentApp.HorizontalAlignment.CENTER);
  if (align === 'RIGHT') p.setAlignment(DocumentApp.HorizontalAlignment.RIGHT);
  return p;
}

function addTable2ColNota_(body, textKiri, textKanan, style) {
  var table = body.appendTable();
  table.setBorderWidth(0);
  var tr = table.appendTableRow();
  var td1 = tr.appendTableCell(textKiri);
  var td2 = tr.appendTableCell(textKanan);
  td1.setPaddingTop(0).setPaddingBottom(0).setPaddingLeft(0).setPaddingRight(0);
  td2.setPaddingTop(0).setPaddingBottom(0).setPaddingLeft(0).setPaddingRight(0);
  td1.getChild(0).asParagraph().setAttributes(style).setAlignment(DocumentApp.HorizontalAlignment.LEFT).setSpacingAfter(0).setSpacingBefore(0).setLineSpacing(1);
  td2.getChild(0).asParagraph().setAttributes(style).setAlignment(DocumentApp.HorizontalAlignment.RIGHT).setSpacingAfter(0).setSpacingBefore(0).setLineSpacing(1);
}

function addTable3ColNota_(body, label, tanda, nilai, style) {
  var table = body.appendTable();
  table.setBorderWidth(0);
  var tr = table.appendTableRow();
  var td1 = tr.appendTableCell(label);
  var td2 = tr.appendTableCell(tanda);
  var td3 = tr.appendTableCell(nilai);
  td1.setWidth(65);
  td2.setWidth(10);
  td1.setPaddingTop(0).setPaddingBottom(0).setPaddingLeft(0).setPaddingRight(0);
  td2.setPaddingTop(0).setPaddingBottom(0).setPaddingLeft(0).setPaddingRight(0);
  td3.setPaddingTop(0).setPaddingBottom(0).setPaddingLeft(0).setPaddingRight(0);
  td1.getChild(0).asParagraph().setAttributes(style).setAlignment(DocumentApp.HorizontalAlignment.LEFT).setSpacingAfter(0).setSpacingBefore(0).setLineSpacing(1);
  td2.getChild(0).asParagraph().setAttributes(style).setAlignment(DocumentApp.HorizontalAlignment.CENTER).setSpacingAfter(0).setSpacingBefore(0).setLineSpacing(1);
  td3.getChild(0).asParagraph().setAttributes(style).setAlignment(DocumentApp.HorizontalAlignment.RIGHT).setSpacingAfter(0).setSpacingBefore(0).setLineSpacing(1);
}
