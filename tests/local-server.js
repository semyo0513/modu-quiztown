/* 배포 전에 실제 통신을 시험하는 작은 서버: node tests/local-server.js [번호]
 * Code.gs를 그대로 실행하고 앱스스크립트 웹 앱처럼 응답합니다. config.js의 GAS_URL에 http://localhost:8793 을 넣어 시험합니다. */
const http = require('http'),
  fs = require('fs'),
  vm = require('vm'),
  path = require('path');
const root = path.join(__dirname, '..'),
  port = +process.argv[2] || 8793,
  box = { console, TextEncoder, btoa, atob, setTimeout: () => 0, clearTimeout() {}, Logger: { log: s => console.log(s) } };
box.globalThis = box;
vm.createContext(box);
for (const f of ['js/demo/shim.js', 'backend/Code.gs']) vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), box);
box.setup();
http
  .createServer((q, r) => {
    let b = '';
    q.on('data', d => {
      b += d;
    });
    q.on('end', () => {
      r.setHeader('Access-Control-Allow-Origin', '*');
      r.setHeader('Content-Type', 'application/json');
      r.end(q.method === 'POST' ? box.doPost({ postData: { contents: b } }).text : box.doGet().text);
    });
  })
  .listen(port, () => console.log('http://localhost:' + port));
