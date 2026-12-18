/* Server uji lokal: menyajikan docs/ dan meneruskan /api ke backend Apps Script tiruan. */
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { buatGas } = require('./mock-gas');

function buatServer(port) {
  const gas = buatGas({ sekarang: '2026-12-18T10:00:00+08:00' });
  const ctx = vm.createContext(Object.assign({}, gas.global));
  const dir = path.join(__dirname, '..', 'apps-script');
  fs.readdirSync(dir).filter((f) => f.endsWith('.gs')).forEach((f) => vm.runInContext(fs.readFileSync(path.join(dir, f), 'utf8'), ctx, { filename: f }));
  ctx.setup();

  const docs = path.join(__dirname, '..', 'docs');
  const tipe = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json' };
  const srv = http.createServer((req, res) => {
    if (req.url.startsWith('/api')) {
      let body = '';
      req.on('data', (c) => { body += c; });
      req.on('end', () => {
        const out = ctx.doPost({ postData: { contents: body } });
        res.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
        setTimeout(() => res.end(out.s), 80);
      });
      return;
    }
    let p = decodeURIComponent(req.url.split('?')[0]);
    if (p.endsWith('/')) p += 'index.html';
    const file = path.join(docs, p);
    if (p === '/js/config.js') {
      res.writeHead(200, { 'Content-Type': 'text/javascript' });
      return res.end("window.CONFIG={API_URL:'http://localhost:" + port + "/api'};");
    }
    fs.readFile(file, (err, data) => {
      if (err) { res.writeHead(404); return res.end('404'); }
      res.writeHead(200, { 'Content-Type': tipe[path.extname(file)] || 'application/octet-stream' });
      res.end(data);
    });
  });
  return new Promise((r) => srv.listen(port, () => r({ srv, ctx, gas })));
}

module.exports = { buatServer };
if (require.main === module) buatServer(Number(process.argv[2] || 8765)).then(() => console.log('jalan'));
