/* 월드 점검: 등불, 건물, 별조각, 이정표에 모두 걸어서 갈 수 있는지 봅니다. node tests/world.test.js */
const fs = require('fs'),
  path = require('path'),
  vm = require('vm');
const box = { QT: {}, console, Math };
vm.createContext(box);
vm.runInContext(fs.readFileSync(path.join(__dirname, '../js/world.js'), 'utf8'), box);
const w = box.QT.world,
  T = w.T,
  sx = (w.spawn[0] / T) | 0,
  sy = (w.spawn[1] / T) | 0;
let bad = 0;
const ok = (c, m) => {
  if (!c) {
    bad++;
    console.log('  실패:', m);
  }
};
ok(!w.blocked(sx, sy), '시작점');
w.setFinal(false);
const slots = w.ZONES.flatMap(z => z.slots || []);
w.setLamps(true, slots);
ok(slots.length === 40, '등불 자리 ' + slots.length);
w.ZONES.forEach((z, i) => {
  (z.slots || []).forEach(s => ok(w.route(sx, sy, s[0], s[1], true), z.n + ' 등불 ' + s));
  ok(w.route(sx, sy, z.warp[0], z.warp[1]), z.n + ' 이정표');
});
w.spots.forEach(s => ok(s.id === 'final' ? !w.route(sx, sy, s.tx, s.ty) : w.route(sx, sy, s.tx, s.ty), s.n));
ok(w.stars.length === 60, '별조각 ' + w.stars.length);
w.stars.forEach((s, i) => ok(w.route(sx, sy, s[0], s[1]), '별조각 ' + i));
w.setFinal(true);
const f = w.spots.find(s => s.id === 'final');
ok(w.route(sx, sy, f.tx, f.ty), '다리가 놓인 뒤 누각');
let n = 0;
w.bins.forEach(b => (n += b.length));
console.log(`월드 ${w.W}x${w.H}칸, 물건 ${n}개, 구역 ${w.ZONES.length}곳: ${bad ? '문제 ' + bad + '개' : '모두 도달 가능'}`);
process.exit(bad ? 1 : 0);
