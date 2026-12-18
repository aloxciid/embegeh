/* Tiruan sederhana layanan Google Apps Script untuk pengujian lokal (Node). */
'use strict';
const crypto = require('crypto');

function buatGas(opsi) {
  opsi = opsi || {};
  const TZ = 'Asia/Makassar';
  let idSeq = 0;
  const idBaru = (p) => (p || 'id') + '_' + (++idSeq) + '_' + crypto.randomBytes(8).toString('hex');

  // ---------- Spreadsheet ----------
  class Range {
    constructor(sh, r, c, nr, nc) { Object.assign(this, { sh, r, c, nr, nc }); }
    getValues() {
      const out = [];
      for (let i = 0; i < this.nr; i++) {
        const row = [];
        for (let j = 0; j < this.nc; j++) {
          const v = (this.sh.data[this.r - 1 + i] || [])[this.c - 1 + j];
          row.push(v === undefined ? '' : v);
        }
        out.push(row);
      }
      return out;
    }
    setValues(vals) {
      if (vals.length !== this.nr || vals[0].length !== this.nc) throw new Error('Ukuran setValues tidak cocok');
      if (this.r - 1 + this.nr > this.sh.maxRows) throw new Error('The coordinates of the range are outside the dimensions of the sheet.');
      for (let i = 0; i < this.nr; i++) {
        const ri = this.r - 1 + i;
        while (this.sh.data.length <= ri) this.sh.data.push([]);
        for (let j = 0; j < this.nc; j++) this.sh.data[ri][this.c - 1 + j] = vals[i][j];
      }
      return this;
    }
    clearContent() {
      for (let i = 0; i < this.nr; i++) {
        const row = this.sh.data[this.r - 1 + i];
        if (row) for (let j = 0; j < this.nc; j++) row[this.c - 1 + j] = '';
      }
      return this;
    }
    setNumberFormat() { return this; }
    setFontWeight() { return this; }
    setBackground() { return this; }
  }
  class Sheet {
    constructor(ss, name) { this.ss = ss; this.name = name; this.data = []; this.maxRows = 1000; }
    getName() { return this.name; }
    setName(n) { this.name = n; return this; }
    getRange(r, c, nr, nc) {
      if (typeof r === 'string') throw new Error('A1 tidak didukung mock');
      return new Range(this, r, c, nr || 1, nc || 1);
    }
    getLastRow() {
      for (let i = this.data.length - 1; i >= 0; i--) {
        if ((this.data[i] || []).some((v) => v !== '' && v !== undefined && v !== null)) return i + 1;
      }
      return 0;
    }
    getLastColumn() { return Math.max(0, ...this.data.map((r) => r.length)); }
    getMaxRows() { return this.maxRows; }
    insertRowsAfter(after, n) { this.maxRows += n; }
    deleteRows(start, n) {
      if (this.maxRows - n < 2) throw new Error('Sorry, it is not possible to delete all non-frozen rows.');
      this.data.splice(start - 1, n); this.maxRows -= n;
    }
    setFrozenRows() {}
  }
  class SS {
    constructor(name) { this.id = idBaru('ss'); this.name = name; this.sheets = [new Sheet(this, 'Sheet1')]; files[this.id] = { kind: 'ss', ss: this, name, parent: null }; }
    getId() { return this.id; }
    getUrl() { return 'https://docs.google.com/spreadsheets/d/' + this.id; }
    getSheetByName(n) { return this.sheets.find((s) => s.name === n) || null; }
    getSheets() { return this.sheets.slice(); }
    insertSheet(n) { const s = new Sheet(this, n); this.sheets.push(s); return s; }
    deleteSheet(s) { this.sheets = this.sheets.filter((x) => x !== s); }
  }
  const files = {};
  const SpreadsheetApp = {
    create: (name) => new SS(name),
    openById: (id) => { const f = files[id]; if (!f || f.kind !== 'ss' || f.trashed) throw new Error('Spreadsheet tidak ada: ' + id); return f.ss; },
    flush: () => {}
  };

  // ---------- Drive ----------
  class Folder {
    constructor(name, parent) { this.id = idBaru('fd'); this.name = name; this.parent = parent; folders[this.id] = this; }
    getId() { return this.id; }
    getName() { return this.name; }
    getUrl() { return 'https://drive.google.com/drive/folders/' + this.id; }
    isTrashed() { return !!this.trashed; }
    setTrashed(v) { this.trashed = v; }
    getFolders() { return iter(Object.values(folders).filter((f) => f.parent === this && !f.trashed)); }
    getFoldersByName(n) { const l = Object.values(folders).filter((f) => f.parent === this && f.name === n); return iter(l); }
    createFolder(n) { return new Folder(n, this); }
    getFilesByName(n) { return iter(Object.keys(files).filter((id) => files[id].parent === this && files[id].name === n && !files[id].trashed).map((id) => fileObj(id))); }
    createFile(blob) { const id = idBaru('file'); files[id] = { kind: 'file', name: blob.getName(), parent: this, bytes: blob.getBytes(), created: new Date() }; return fileObj(id); }
    getFiles() { return iter(Object.keys(files).filter((id) => files[id].parent === this && !files[id].trashed).map((id) => fileObj(id))); }
  }
  const folders = {};
  const root = new Folder('root', null);
  function iter(l) { let i = 0; return { hasNext: () => i < l.length, next: () => l[i++] }; }
  function fileObj(id) {
    const f = files[id];
    if (!f) throw new Error('File tidak ada: ' + id);
    return {
      getId: () => id,
      getUrl: () => 'https://drive.google.com/file/d/' + id,
      getName: () => f.name,
      moveTo: (folder) => { f.parent = folder; },
      setTrashed: (v) => { f.trashed = v; },
      getDateCreated: () => f.created || new Date(0),
      makeCopy: (name, folder) => {
        const nid = idBaru('copy');
        files[nid] = Object.assign({}, f, { name, parent: folder, created: new Date(Date.now() + (++idSeq)), copyOf: id,
          doc: f.doc ? JSON.parse(JSON.stringify(f.doc)) : undefined });
        return fileObj(nid);
      },
      getAs: () => blobPdf(files[id].doc),
      getBlob: () => (f.bytes ? { getBytes: () => f.bytes } : blobPdf('logo')),
      isTrashed: () => !!f.trashed
    };
  }
  const DriveApp = {
    getRootFolder: () => root,
    getFolderById: (id) => { if (!folders[id]) throw new Error('Folder tidak ada'); return folders[id]; },
    getFileById: (id) => fileObj(id)
  };

  // ---------- Document (mock sederhana) ----------
  function teksBaris(row) { return row.join(' '); }
  function buatElemen(doc) {
    const ganti = (s, pola, nilai) => s.replace(new RegExp(pola, 'g'), () => nilai);
    return {
      getTables: () => doc.tables.map((t) => ({
        getNumRows: () => t.length,
        getRow: (r) => ({
          getText: () => teksBaris(t[r]),
          copy: () => t[r].slice(),
          replaceText: (p, v) => { t[r] = t[r].map((c) => ganti(c, p, v)); }
        }),
        insertTableRow: (i, row) => { t.splice(i, 0, row); }
      })),
      replaceText: (p, v) => {
        doc.paras = doc.paras.map((x) => ganti(x, p, v));
        doc.tables.forEach((t) => t.forEach((row, i) => { t[i] = row.map((c) => ganti(c, p, v)); }));
      }
    };
  }
  function blobPdf(isi) {
    let nama = '';
    return { getBytes: () => Array.from(Buffer.from('%PDF-mock ' + JSON.stringify(isi))), setName(n) { nama = n; return this; }, getName: () => nama };
  }
  // Dokumen baru: proxy berantai yang mencatat semua teks yang ditambahkan
  function docBaru(name) {
    const id = idBaru('newdoc');
    const log = [];
    files[id] = { kind: 'doc', name, parent: root, log };
    const teks = (a) => (Array.isArray(a) ? JSON.stringify(a) : typeof a === 'string' ? a : typeof a === 'number' ? a : undefined);
    const proxy = new Proxy(function () {}, {
      get(t, prop) {
        if (prop === 'getId') return () => id;
        if (prop === 'getAs') return () => blobPdf(log);
        if (prop === 'getNumRows') return () => 3;
        if (prop === 'getHeight' || prop === 'getWidth') return () => 100;
        if (prop === 'editAsText') return () => null; // sel tabel kosong di Docs asli tidak punya Text
        return (...args) => {
          if (['appendParagraph', 'appendTable', 'appendTableCell', 'setText', 'insertImage'].includes(prop)) log.push([prop].concat(args.map(teks).filter((x) => x !== undefined)));
          if (prop === 'setAlignment') log.push(['align', String(args[0])]);
          // Di Google Docs asli, method ini TIDAK mengembalikan elemen (void)
          if (prop === 'setText' || prop === 'saveAndClose') return undefined;
          return proxy;
        };
      }
    });
    return proxy;
  }
  const DocumentApp = {
    create: (name) => docBaru(name),
    Attribute: { FONT_FAMILY: 'FONT_FAMILY', FONT_SIZE: 'FONT_SIZE', BOLD: 'BOLD', FOREGROUND_COLOR: 'FOREGROUND_COLOR' },
    HorizontalAlignment: { LEFT: 'LEFT', CENTER: 'CENTER', RIGHT: 'RIGHT' },
    openById: (id) => {
      const f = files[id];
      return { getBody: () => buatElemen(f.doc), getHeader: () => null, getFooter: () => null, saveAndClose: () => {} };
    }
  };
  function buatDoc(doc) { const id = idBaru('doc'); files[id] = { kind: 'doc', name: 'tpl', doc, parent: root }; return id; }

  // ---------- Lain-lain ----------
  const props = {};
  const PropertiesService = { getScriptProperties: () => ({ getProperty: (k) => props[k] || null, setProperty: (k, v) => { props[k] = String(v); }, deleteProperty: (k) => { delete props[k]; }, getProperties: () => Object.assign({}, props) }) };
  const cacheData = {};
  const CacheService = { getScriptCache: () => ({
    get: (k) => (k in cacheData ? cacheData[k] : null), put: (k, v) => { cacheData[k] = String(v); }, remove: (k) => { delete cacheData[k]; }
  }) };
  const LockService = { getScriptLock: () => ({ tryLock: () => true, waitLock: () => {}, releaseLock: () => {} }) };
  const triggers = [];
  const ScriptApp = {
    getProjectTriggers: () => triggers.slice(),
    deleteTrigger: (t) => { triggers.splice(triggers.indexOf(t), 1); },
    newTrigger: (fn) => {
      const b = { timeBased: () => b, onMonthDay: () => b, atHour: () => b, onWeekDay: () => b,
        create: () => { const t = { getHandlerFunction: () => fn }; triggers.push(t); return t; } };
      return b;
    },
    WeekDay: { SUNDAY: 'SUNDAY' },
    getOAuthToken: () => 'tok'
  };
  const deleted = [];
  const UrlFetchApp = { fetch: (url, o) => {
    const id = url.split('/').pop();
    if (o && o.method === 'delete') { delete files[id]; deleted.push(id); }
    return { getResponseCode: () => 204 };
  } };

  let jamPalsu = opsi.sekarang ? new Date(opsi.sekarang) : null;
  const RealDate = Date;
  function fmt(d, pola) {
    const p = {};
    new Intl.DateTimeFormat('en-GB', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' })
      .formatToParts(d).forEach((x) => { p[x.type] = x.value; });
    return pola.replace(/'([^']*)'|yyyy|yy|MM|dd|HH|mm|ss/g, (m, lit) => {
      if (lit !== undefined) return lit;
      return { yyyy: p.year, yy: p.year.slice(2), MM: p.month, dd: p.day, HH: p.hour, mm: p.minute, ss: p.second }[m];
    });
  }
  const Utilities = {
    computeDigest: (alg, s) => Array.from(crypto.createHash('sha256').update(s, 'utf8').digest()).map((b) => (b > 127 ? b - 256 : b)),
    DigestAlgorithm: { SHA_256: 'sha256' },
    getUuid: () => crypto.randomUUID(),
    formatDate: (d, tz, pola) => fmt(d, pola),
    base64Encode: (bytes) => Buffer.from(bytes.map((b) => b & 255)).toString('base64')
  };
  const Session = { getScriptTimeZone: () => TZ };
  const ContentService = { createTextOutput: (s) => ({ s, setMimeType() { return this; } }), MimeType: { JSON: 'json' } };
  const MimeType = { PDF: 'application/pdf' };
  const logs = [];
  const konsol = { log: (...a) => logs.push(a.join(' ')) };

  // Date yang bisa dipalsukan ("sekarang")
  function FakeDate(...a) {
    if (!(this instanceof FakeDate)) return new RealDate(jamPalsu || RealDate.now()).toString();
    if (a.length === 0) return new RealDate(jamPalsu ? jamPalsu.getTime() : RealDate.now());
    return new RealDate(...a);
  }
  FakeDate.prototype = RealDate.prototype;
  FakeDate.now = () => (jamPalsu ? jamPalsu.getTime() : RealDate.now());
  FakeDate.UTC = RealDate.UTC;
  FakeDate.parse = RealDate.parse;

  return {
    global: { SpreadsheetApp, DriveApp, DocumentApp, PropertiesService, CacheService, LockService, ScriptApp, UrlFetchApp,
      Utilities, Session, ContentService, MimeType, console: konsol, Date: FakeDate },
    files, folders, props, cacheData, triggers, logs, deleted, buatDoc,
    setSekarang: (iso) => { jamPalsu = new RealDate(iso); }
  };
}

module.exports = { buatGas };
