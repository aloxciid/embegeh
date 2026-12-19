/* EMBEGEH — Form transaksi (dipakai untuk input baru & edit)
 * KELUAR : barang dari beberapa UD boleh dicampur; server memecah per UD.
 * MASUK  : stok masuk.
 * OPNAME : penyesuaian stok (+/-).
 */
(function () {
  'use strict';
  var App = window.App;
  var esc = App.esc;

  function angkaInput(v) {
    var s = String(v === undefined || v === null ? '' : v).trim().replace(/\s/g, '');
    if (s === '' || s === '-') return NaN;
    // "1.500" (ribuan) atau "1,5" (desimal)
    if (/^-?\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
    s = s.replace(',', '.');
    return Number(s);
  }
  App.angkaInput = angkaInput;

  function kunciDraft(jenis) { return 'embegeh_draft_' + jenis; }

  App.FormTrx = function (opsi) {
    var jenis = opsi.jenis;
    var edit = !!opsi.trx;
    var keluar = jenis === 'KELUAR';
    var real = jenis === 'REALISASI';
    var adaHarga = jenis !== 'OPNAME';
    var pilihUd = real || keluar; // UD dipilih per barang (saat edit: barang bisa dipindah ke UD lain)
    var s = App.state;

    var f;
    if (edit && real) {
      var r0 = opsi.trx;
      f = {
        tanggalPo: r0.tanggalPo, tanggalDis: r0.tanggalDis, pelangganId: r0.pelangganId, catatan: r0.catatan,
        items: r0.items.map(function (it) {
          return { barangId: it.barangId, nama: it.nama, qty: it.qty, satuan: it.satuan, harga: it.harga, udId: it.udId };
        })
      };
    } else if (edit) {
      var t = opsi.trx;
      f = {
        tanggal: t.tanggal, jam: t.jam, pelangganId: t.pelangganId, tenggat: t.tenggat, catatan: t.catatan,
        noNota: t.noNota, noInv: t.noInv, udId: t.udId,
        items: t.items.map(function (it) {
          return { barangId: it.barangId, nama: it.nama, qty: it.qty, satuan: it.satuan, harga: it.harga, udId: t.udId };
        })
      };
    } else {
      f = null;
      try { f = JSON.parse(localStorage.getItem(kunciDraft(jenis)) || 'null'); } catch (e) { f = null; }
      if (!f) f = { tanggal: App.hariIniLokal(), pelangganId: '', tenggat: '', catatan: '', items: [], reqId: App.reqId() };
      if (real && !f.tanggalPo) { f.tanggalPo = App.hariIniLokal(); f.tanggalDis = App.hariIniLokal(); }
      if ((keluar || real) && !f.pelangganId) {
        var akt = s.pelanggan.filter(function (x) { return x.aktif; });
        if (akt.length) f.pelangganId = akt[0].id;
      }
    }

    var el = document.createElement('div');
    el.className = 'form-trx';

    function simpanDraft() {
      if (!edit) localStorage.setItem(kunciDraft(jenis), JSON.stringify(f));
    }

    function subtotal(it) {
      var q = Number(it.qty) || 0, h = Number(it.harga) || 0;
      return Math.round(q * h * 100) / 100;
    }

    function headerHtml() {
      var h = '<div class="grid c3 stack">';
      if (real) {
        h += '<div class="field"><label class="f">Tanggal PO</label><input class="in" type="date" data-f="tanggalPo" value="' + esc(f.tanggalPo) + '"></div>';
        h += '<div class="field"><label class="f">Tanggal distribusi</label><input class="in" type="date" data-f="tanggalDis" value="' + esc(f.tanggalDis) + '"></div>';
      } else {
        h += '<div class="field"><label class="f">Tanggal</label><input class="in" type="date" data-f="tanggal" value="' + esc(f.tanggal) + '"></div>';
      }
      if (keluar || real) {
        h += '<div class="field"><label class="f">Pelanggan</label><div class="row">' +
             '<select class="in grow" data-f="pelangganId">' + App.opsi(s.pelanggan.filter(function (x) { return x.aktif || x.id === f.pelangganId; }), f.pelangganId, '— pilih —') + '</select>' +
             '<button class="btn icon" type="button" data-aksi="pelanggan-baru" title="Pelanggan baru">＋</button></div></div>';
        if (keluar) h += '<div class="field"><label class="f">Tenggat</label><input class="in" type="date" data-f="tenggat" value="' + esc(f.tenggat || '') + '">' +
             (edit ? '' : '<div class="hint">Kosongkan = otomatis sesuai pengaturan UD</div>') + '</div>';
      }
      if (edit && keluar) {
        var ud = App.ud(f.udId);
        h += '<div class="field"><label class="f">Jam nota</label><input class="in" type="time" step="1" data-f="jam" value="' + esc(f.jam || '') + '"></div>';
        h += '<div class="field"><label class="f">No. Nota</label><input class="in" data-f="noNota" value="' + esc(f.noNota) + '"></div>';
        h += '<div class="field"><label class="f">No. Invoice</label><input class="in" data-f="noInv" value="' + esc(f.noInv) + '"></div>';
      }
      h += '<div class="field" style="grid-column:1/-1"><label class="f">Catatan</label><input class="in" data-f="catatan" value="' + esc(f.catatan || '') + '" placeholder="opsional"></div>';
      h += '</div>';
      return h;
    }

    function itemRowHtml(it, idx) {
      var pindah = edit && keluar && it.udId && it.udId !== f.udId;
      var cls = 'item-row' + (!adaHarga ? ' no-harga' : (pilihUd ? '' : ' no-ud')) + (pindah ? ' pindah' : '');
      var h = '<div class="' + cls + '" data-idx="' + idx + '">';
      var b = App.barang(it.barangId);
      var label = pindah ? '<div class="lbl-pindah">→ pindah ke ' + esc(App.namaUd(it.udId)) + '</div>'
        : (keluar && pilihUd && !it.udId ? '<div class="lbl-pindah">⚠ Tanpa UD</div>' : '');
      h += '<div class="nm">' + esc(it.nama) + (b ? '<div class="hint">Stok: ' + App.qty(b.stok) + ' ' + esc(App.namaSatuan(b.satuanId)) + '</div>' : '<div class="hint">tidak terhubung ke master</div>') + label + '</div>';
      h += '<div><span class="lbl-m">' + (jenis === 'OPNAME' ? 'Selisih (+/−)' : 'Jumlah') + '</span><input class="in sm" inputmode="decimal" data-i="qty" value="' + esc(it.qty === '' ? '' : App.qty(it.qty)) + '"></div>';
      h += '<div><span class="lbl-m">Satuan</span><input class="in sm" data-i="satuan" value="' + esc(it.satuan) + '"></div>';
      if (adaHarga) {
        h += '<div><span class="lbl-m">Harga</span><input class="in sm" inputmode="decimal" data-i="harga" value="' + esc(it.harga === '' ? '' : it.harga) + '"></div>';
        h += '<div class="sub" data-sub>' + App.rp(subtotal(it)) + '</div>';
      }
      if (pilihUd) {
        h += '<div class="udsel"><span class="lbl-m">UD</span><select class="in sm" data-i="udId">' + App.opsi(App.udAktif(), it.udId, '— pilih UD —') + '</select></div>';
      }
      h += '<div class="del"><button class="btn icon sm red" type="button" data-aksi="hapus-item" title="Hapus">✕</button></div>';
      h += '</div>';
      return h;
    }

    function headRow() {
      if (!adaHarga) return '<div class="item-row no-harga item-head"><div>Barang</div><div>Selisih (+/−)</div><div>Satuan</div><div></div></div>';
      var cls = 'item-row item-head' + (pilihUd ? '' : ' no-ud');
      return '<div class="' + cls + '"><div>Barang</div><div>Jumlah</div><div>Satuan</div><div>Harga</div><div class="right">Subtotal</div>' +
        (pilihUd ? '<div>UD</div>' : '') + '<div></div></div>';
    }

    function itemsHtml() {
      if (!f.items.length) return '<div class="empty">Belum ada barang. Cari barang di atas untuk menambahkan.</div>';
      // Urutan barang SELALU tetap (tidak disusun ulang saat UD diganti) supaya tidak salah ketuk.
      // Pembagian per UD ditampilkan sebagai ringkasan di bawah daftar.
      if (pilihUd) {
        return '<div class="ud-group">' + headRow() + f.items.map(itemRowHtml).join('') + '</div><div data-ringkas>' + ringkasHtml() + '</div>';
      }
      return '<div class="ud-group">' + headRow() + f.items.map(itemRowHtml).join('') + '</div>';
    }

    function ringkasHtml() {
      if (!pilihUd || !f.items.length) return '';
      var grup = {}, urut = [];
      f.items.forEach(function (it) {
        var k = it.udId || '';
        if (!grup[k]) { grup[k] = { n: 0, tot: 0 }; urut.push(k); }
        grup[k].n++;
        grup[k].tot += subtotal(it);
      });
      var judul = edit ? 'Setelah disimpan' : 'Per UD (dibuat ' + urut.length + ' transaksi)';
      return '<div class="ud-group"><div class="ud-head"><span>' + judul + '</span><span></span></div>' + urut.map(function (k) {
        var udK = App.ud(k);
        var manual = keluar && !edit && udK && udK.notaMode === 'MANUAL';
        var ket = !k ? '<span style="color:var(--amber)">⚠ Tanpa UD</span> <span class="small muted">(pilih nanti lewat Edit di Riwayat)</span>'
          : '<b>' + esc(App.namaUd(k)) + '</b>' + (edit ? (k === f.udId ? ' <span class="small muted">(transaksi ini)</span>' : ' <span class="badge amber">menerima barang pindahan</span>') : '');
        return '<div class="row wrap" style="padding:8px 12px;border-top:1px solid #f0f2f4;gap:8px">' +
          '<div class="grow">' + ket + ' <span class="small muted">· ' + grup[k].n + ' barang</span></div>' +
          (manual ? '<label class="small" style="white-space:nowrap">No. nota</label><input class="in sm" style="max-width:160px" data-nota-manual="' + esc(k) + '" value="' + esc((f.notaManual || {})[k] || '') + '" placeholder="isi nomor nota">' : '') +
          '<b class="nowrap">' + App.rp(grup[k].tot) + '</b></div>';
      }).join('') + '</div>';
    }

    function totalHtml() {
      var tot = f.items.reduce(function (a, it) { return a + subtotal(it); }, 0);
      var q = f.items.reduce(function (a, it) { return a + (Number(it.qty) || 0); }, 0);
      var nUd = {};
      f.items.forEach(function (it) { nUd[it.udId || '?'] = 1; });
      var nUdJml = Object.keys(nUd).length;
      var nPindah = edit && keluar ? f.items.filter(function (it) { return it.udId && it.udId !== f.udId; }).length : 0;
      var info = nPindah ? '<div class="hint" style="color:var(--amber)">' + nPindah + ' barang akan dipindah ke UD lain' +
          (nPindah === f.items.length ? '; transaksi ini akan terhapus karena kosong' : '') + '</div>'
        : keluar && !edit && nUdJml > 1 ? '<div class="hint">Akan dibuat ' + nUdJml + ' transaksi (per UD)</div>'
        : real && f.items.length ? '<div class="hint">' + f.items.length + ' barang dari ' + nUdJml + ' UD</div>' : '';
      return '<div class="grow">' + (adaHarga ? '<div class="small muted">Total</div><div class="tot">' + App.rp(tot) + '</div>' :
        '<div class="small muted">' + f.items.length + ' barang</div><div class="tot">' + App.qty(q) + '</div>') + info + '</div>' +
        (edit ? '' : '<button class="btn" type="button" data-aksi="kosongkan">Kosongkan</button>') +
        '<button class="btn pri" type="button" data-aksi="simpan">💾 Simpan</button>';
    }

    function render() {
      el.innerHTML =
        headerHtml() +
        '<div class="cari-wrap field"><input class="in" data-cari placeholder="🔍 Cari & tambah barang…" autocomplete="off"><div class="saran hidden"></div></div>' +
        '<div data-items>' + itemsHtml() + '</div>' +
        '<div class="total-bar" data-total>' + totalHtml() + '</div>';
      pasangCari();
    }

    function renderItems() {
      el.querySelector('[data-items]').innerHTML = itemsHtml();
      el.querySelector('[data-total]').innerHTML = totalHtml();
    }

    function tambahItem(b) {
      var it = {
        barangId: b ? b.id : '', nama: b ? b.nama : '', qty: '', satuan: b ? App.namaSatuan(b.satuanId) : '',
        harga: b && adaHarga ? (b.harga || '') : '', udId: real ? (b ? b.udId : '') : keluar ? (edit ? f.udId : (b ? b.udId : '')) : ''
      };
      f.items.push(it);
      simpanDraft();
      renderItems();
      var baris = el.querySelector('[data-idx="' + (f.items.length - 1) + '"] [data-i="qty"]');
      if (baris) baris.focus();
    }

    // ---------- Pencarian barang ----------
    function pasangCari() {
      var inp = el.querySelector('[data-cari]');
      var box = el.querySelector('.saran');
      var hasil = [], aktif = 0;

      function tampil() {
        var kata = inp.value.trim().toLowerCase();
        if (!kata) { box.classList.add('hidden'); return; }
        var bagian = kata.split(/\s+/);
        hasil = s.barang.filter(function (b) {
          if (!b.aktif) return false;
          var n = b.nama.toLowerCase();
          return bagian.every(function (k) { return n.indexOf(k) !== -1; });
        }).slice(0, 30);
        aktif = 0;
        var h = hasil.map(function (b, i) {
          return '<div data-pilih="' + i + '" class="' + (i === 0 ? 'aktif' : '') + '"><div class="nm">' + esc(b.nama) + '</div>' +
            '<div class="mt2">' + esc(App.namaUd(b.udId)) + ' · stok ' + App.qty(b.stok) + ' ' + esc(App.namaSatuan(b.satuanId)) +
            (adaHarga && b.harga ? ' · ' + App.rp(b.harga) : '') + '</div></div>';
        }).join('');
        h += '<div data-baru><div class="nm">＋ Tambah barang baru "' + esc(inp.value.trim()) + '"</div><div class="mt2">Simpan ke master barang</div></div>';
        box.innerHTML = h;
        box.classList.remove('hidden');
      }
      function pilih(i) {
        var b = hasil[i];
        inp.value = '';
        box.classList.add('hidden');
        if (b) tambahItem(b);
      }
      inp.addEventListener('input', tampil);
      inp.addEventListener('focus', tampil);
      inp.addEventListener('keydown', function (e) {
        var items = box.querySelectorAll('[data-pilih]');
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
          e.preventDefault();
          if (!items.length) return;
          aktif = (aktif + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
          items.forEach(function (x, i) { x.classList.toggle('aktif', i === aktif); });
          items[aktif].scrollIntoView({ block: 'nearest' });
        } else if (e.key === 'Enter') {
          e.preventDefault();
          if (hasil.length) pilih(aktif);
        } else if (e.key === 'Escape') {
          box.classList.add('hidden');
        }
      });
      box.addEventListener('mousedown', function (e) {
        e.preventDefault();
        var p = e.target.closest('[data-pilih]');
        if (p) return pilih(Number(p.getAttribute('data-pilih')));
        if (e.target.closest('[data-baru]')) {
          var nama = inp.value.trim();
          inp.value = '';
          box.classList.add('hidden');
          App.pages.barang.formBarang({ nama: nama, udId: edit ? f.udId : '' }, function (b) { tambahItem(b); });
        }
      });
      inp.addEventListener('blur', function () { setTimeout(function () { box.classList.add('hidden'); }, 150); });
    }

    // ---------- Event ----------
    el.addEventListener('input', function (e) {
      var nm = e.target.getAttribute('data-nota-manual');
      if (nm) { f.notaManual = f.notaManual || {}; f.notaManual[nm] = e.target.value; simpanDraft(); return; }
      var fld = e.target.getAttribute('data-f');
      if (fld) { f[fld] = e.target.value; simpanDraft(); return; }
      var key = e.target.getAttribute('data-i');
      if (!key) return;
      var idx = Number(e.target.closest('[data-idx]').getAttribute('data-idx'));
      var it = f.items[idx];
      if (key === 'qty' || key === 'harga') {
        var n = angkaInput(e.target.value);
        it[key] = isNaN(n) ? '' : n;
        var subEl = e.target.closest('[data-idx]').querySelector('[data-sub]');
        if (subEl) subEl.textContent = App.rp(subtotal(it));
        el.querySelector('[data-total]').innerHTML = totalHtml();
        // perbarui subtotal grup UD
        var rk2 = el.querySelector('[data-ringkas]');
        if (rk2 && !rk2.contains(document.activeElement)) rk2.innerHTML = ringkasHtml();
      } else if (key === 'satuan') {
        it.satuan = e.target.value;
      }
      simpanDraft();
    });

    el.addEventListener('change', function (e) {
      if (e.target.getAttribute('data-i') === 'udId') {
        var baris = e.target.closest('[data-idx]');
        var idx = Number(baris.getAttribute('data-idx'));
        f.items[idx].udId = e.target.value;
        simpanDraft();
        // perbarui baris ini saja (posisi semua baris tetap)
        var tmp = document.createElement('div');
        tmp.innerHTML = itemRowHtml(f.items[idx], idx);
        baris.replaceWith(tmp.firstChild);
        var rk = el.querySelector('[data-ringkas]');
        if (rk) rk.innerHTML = ringkasHtml();
        el.querySelector('[data-total]').innerHTML = totalHtml();
      }
    });

    el.addEventListener('click', function (e) {
      var a = e.target.closest('[data-aksi]');
      if (!a) return;
      var aksi = a.getAttribute('data-aksi');
      if (aksi === 'hapus-item') {
        f.items.splice(Number(a.closest('[data-idx]').getAttribute('data-idx')), 1);
        simpanDraft();
        renderItems();
      } else if (aksi === 'kosongkan') {
        App.konfirmasi('Kosongkan form?', 'Semua barang di form ini akan dihapus.', 'Kosongkan', true).then(function (ya) {
          if (!ya) return;
          localStorage.removeItem(kunciDraft(jenis));
          f = { tanggal: App.hariIniLokal(), pelangganId: f.pelangganId, tenggat: '', catatan: '', items: [], reqId: App.reqId() };
          if (real) { f.tanggalPo = App.hariIniLokal(); f.tanggalDis = App.hariIniLokal(); }
          render();
        });
      } else if (aksi === 'pelanggan-baru') {
        App.pages.pelanggan.formPelanggan(null, function (p) {
          f.pelangganId = p.id;
          simpanDraft();
          render();
        });
      } else if (aksi === 'simpan') {
        simpan();
      }
    });

    function validasi() {
      if (real) {
        if (!f.tanggalPo || !f.tanggalDis) return 'Tanggal PO dan tanggal distribusi wajib diisi.';
      } else if (!f.tanggal) return 'Tanggal wajib diisi.';
      if (!f.items.length) return 'Belum ada barang.';
      for (var i = 0; i < f.items.length; i++) {
        var it = f.items[i];
        if (!it.nama) return 'Nama barang baris ' + (i + 1) + ' kosong.';
        var q = Number(it.qty);
        if (it.qty === '' || isNaN(q) || (jenis === 'OPNAME' ? q === 0 : q <= 0)) return 'Jumlah "' + it.nama + '" belum benar.';
        if (real && !it.udId) return 'Pilih UD untuk "' + it.nama + '".';
      }
      if ((keluar || real) && !f.pelangganId) return 'Pilih pelanggan.';
      if (keluar && !edit) {
        var udDipakai = {};
        f.items.forEach(function (it) { if (it.udId) udDipakai[it.udId] = 1; });
        for (var u in udDipakai) {
          var ud = App.ud(u);
          if (ud && ud.notaMode === 'MANUAL' && !String((f.notaManual || {})[u] || '').trim()) return 'Isi No. nota untuk ' + ud.nama + '.';
        }
      }
      return '';
    }

    function simpan() {
      var err = validasi();
      if (err) { App.toast(err, 'err'); return; }
      var dipindah = edit && keluar ? f.items.filter(function (it) { return it.udId && it.udId !== f.udId; }) : [];
      if (!dipindah.length) return kirim();
      var semua = dipindah.length === f.items.length;
      App.konfirmasi('Pindahkan ' + dipindah.length + ' barang?',
        'Periksa sebelum menyimpan:<ul style="margin:8px 0;padding-left:18px">' + dipindah.map(function (it) {
          return '<li><b>' + esc(it.nama) + '</b> ' + esc(App.qty(it.qty) + ' ' + it.satuan) + ' → <b>' + esc(App.namaUd(it.udId)) + '</b></li>';
        }).join('') + '</ul>Barang masuk ke transaksi UD tujuan di tanggal yang sama (atau dibuat transaksi baru).' +
        (semua ? ' <b>Transaksi ini akan terhapus</b> karena semua barangnya dipindah.' : ''), 'Ya, pindahkan').then(function (ya) {
        if (ya) kirim();
      });
    }

    function kirim() {
      var data = {
        jenis: jenis, tanggal: f.tanggal, catatan: f.catatan, pelangganId: f.pelangganId || '',
        tenggat: f.tenggat || '',
        notaManual: f.notaManual || {},
        items: f.items.map(function (it) {
          return { barangId: it.barangId, nama: it.nama, qty: it.qty, satuan: it.satuan, harga: adaHarga ? (it.harga || 0) : 0, udId: it.udId };
        })
      };
      if (edit) {
        data.id = opsi.trx.id;
        data.bulanLama = opsi.trx.tanggal.slice(0, 7);
        data.jam = f.jam || '';
        data.udId = f.udId;
        if (f.noNota !== undefined) data.noNota = f.noNota;
        if (f.noInv !== undefined) data.noInv = f.noInv;
      }
      if (real) {
        data = { id: edit ? opsi.trx.id : '', tanggalPo: f.tanggalPo, tanggalDis: f.tanggalDis, pelangganId: f.pelangganId,
          catatan: f.catatan, items: data.items };
      }
      var reqId = edit ? App.reqId() : (f.reqId || (f.reqId = App.reqId()));
      simpanDraft();
      App.proses('Menyimpan…', function () {
        return App.api(real ? 'simpanRealisasi' : 'simpanTransaksi', data, { reqId: reqId });
      }).then(function (hasil) {
        if (!edit) {
          localStorage.removeItem(kunciDraft(jenis));
          f = { tanggal: f.tanggal, tanggalPo: f.tanggalPo, tanggalDis: f.tanggalDis, pelangganId: f.pelangganId, tenggat: '', catatan: '', items: [], notaManual: {}, reqId: App.reqId() };
          render();
        }
        App.toast('Tersimpan ✓', 'ok');
        if (!real) App.muatUlangMaster().catch(function () {});
        if (opsi.onSelesai) opsi.onSelesai(real ? hasil : hasil.transaksi, hasil);
      }).catch(function () {});
    }

    render();
    return el;
  };
})();
