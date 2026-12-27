/* Code.gs를 고친 뒤 실행하면 체험판이 쓰는 복사본(js/demo/server.js)을 새로 만듭니다: node tools/sync-demo.js */
const fs = require('fs'),
  path = require('path'),
  root = path.join(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'backend/Code.gs'), 'utf8');
fs.writeFileSync(
  path.join(root, 'js/demo/server.js'),
  '/* 자동으로 만든 파일입니다. backend/Code.gs를 고치고 node tools/sync-demo.js를 실행하세요. */\n' + src
);
console.log('js/demo/server.js를 새로 만들었습니다.');
