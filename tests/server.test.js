/* 서버 점검: node tests/server.test.js — 앱스스크립트를 흉내 내어 Code.gs를 그대로 실행합니다. */
const fs = require('fs'),
  vm = require('vm'),
  path = require('path'),
  crypto = require('crypto');
const root = path.join(__dirname, '..'),
  read = f => fs.readFileSync(path.join(root, f), 'utf8');
let code = '';
const box = {
  console,
  TextEncoder,
  btoa,
  atob,
  setTimeout: () => 0,
  clearTimeout() {},
  Logger: {
    log: s => {
      code = (String(s).match(/: (\w+)$/) || [])[1];
    }
  }
};
box.globalThis = box;
vm.createContext(box);
vm.runInContext(read('js/demo/shim.js'), box);
vm.runInContext(read('backend/Code.gs'), box);
let n = 0,
  bad = 0;
const ok = (c, m) => {
  n++;
  if (!c) {
    bad++;
    console.log('  실패:', m);
  }
};
const call = (action, b = {}) => JSON.parse(box.doPost({ postData: { contents: JSON.stringify({ action, ...b }) } }).text);
const good = (a, b, m) => {
  const r = call(a, b);
  ok(r.ok, (m || a) + ' → ' + JSON.stringify(r).slice(0, 200));
  return r.data || {};
};
const fail = (a, b, code, m) => {
  const r = call(a, b);
  ok(!r.ok && (!code || r.code === code), (m || a) + ' 막혀야 함 → ' + JSON.stringify(r).slice(0, 200));
  return r;
};

// 해시가 표준과 같은지
const hx = a => Buffer.from(Array.from(a, v => v & 255)).toString('hex');
ok(
  hx(box.Utilities.computeHmacSha256Signature('한글 test', 'k'.repeat(80))) ===
    crypto.createHmac('sha256', 'k'.repeat(80)).update('한글 test').digest('hex'),
  'HMAC'
);
fail('login', { id: 'abcd', pw: 'x' }, 'SETUP', '설정 전 로그인');
box.setup();
ok(/^\w{10}$/.test(code), '관리자 코드');
// 교사 가입과 승인
const T = { id: 'boss', pw: 'pass1234', nick: '관리쌤', name: '김관리', school: '가나중' };
fail('signupTeacher', { ...T, code: 'WRONG' }, 'INPUT', '틀린 관리자 코드');
fail('signupTeacher', { ...T, pw: 'short1' }, 'INPUT', '짧은 비밀번호');
good('signupTeacher', { ...T, code });
fail('signupTeacher', { ...T, id: 'boss2', code }, 'INPUT', '관리자 코드 재사용');
ok(good('signupTeacher', { ...T, id: 'teacha' }).status === '대기', '교사는 승인 대기');
good('signupTeacher', { ...T, id: 'teachb' });
fail('login', { id: 'teacha', pw: 'pass1234' }, 'WAIT', '승인 전 교사');
const M = good('login', { id: 'BOSS', pw: 'pass1234' }).token;
const tl = good('teachers', { token: M }).list;
ok(tl.length === 2, '교사 목록');
tl.forEach(t => good('setTeacher', { token: M, uid: t.uid, op: 'approve' }));
const A = good('login', { id: 'teacha', pw: 'pass1234' }).token,
  B = good('login', { id: 'teachb', pw: 'pass1234' }).token;
fail('teachers', { token: A }, 'DENY', '교사가 관리자 기능');
// 학급과 학생
const c1 = good('saveClass', { token: A, name: '1학년 3반', open: true, auto: false }),
  c2 = good('saveClass', { token: B, name: '=1+1', open: true, auto: true });
ok(good('tHome', { token: B }).classes[0].name === '=1+1', '수식 모양 이름 보존');
fail('saveClass', { token: B, classId: c1.classId, name: '뺏기' }, 'DENY', '남의 학급');
const st = { code: c1.code, id: 'stu01', pw: 'abcd1234', nick: '별빛', no: 3, agree: true };
fail('signupStudent', { ...st, agree: false }, 'INPUT', '동의 없음');
fail('signupStudent', { ...st, code: 'ZZZZZZ' }, 'INPUT', '틀린 참가 코드');
good('signupStudent', st);
fail('signupStudent', st, 'INPUT', '겹친 아이디');
good('signupStudent', { ...st, id: 'stu02', nick: '007', no: 7 });
fail('login', { id: 'stu01', pw: 'abcd1234' }, 'WAIT', '승인 전 학생');
let d = good('classDetail', { token: A, classId: c1.classId });
ok(d.students.length === 2 && d.students[1].nick === '007', "별명 '007' 보존");
fail('setStudent', { token: B, uid: d.students[0].uid, op: 'approve' }, 'DENY', '다른 교사가 승인');
good('setStudent', { token: A, uids: d.students.map(s => s.uid), op: 'approve' });
const s1 = good('login', { id: 'stu01', pw: 'abcd1234' }),
  S = s1.token,
  S2 = good('login', { id: 'stu02', pw: 'abcd1234' }).token;
ok(!JSON.stringify(s1).match(/hash|salt/), '암호값이 화면으로 나가지 않음');
fail('tHome', { token: S }, 'DENY', '학생이 교사 기능');
fail('missions', { token: A }, 'DENY', '교사가 학생 기능');
fail('me', { token: S.slice(0, -2) + 'xx' }, 'AUTH', '고친 토큰');
fail('constructor', {}, 'BAD');
fail('__proto__', {}, 'BAD');
{
  const p = S.split('.');
  p[2] = String(Date.now() + 9e9);
  fail('me', { token: p.join('.') }, 'AUTH', '기한을 늘린 토큰');
}
const bulk = good('bulkStudents', { token: A, classId: c1.classId, from: 1, to: 5 }).list;
ok(bulk.length === 5, '일괄 만들기');
const b1 = good('login', bulk[0] && { id: bulk[0].id, pw: bulk[0].pw });
ok(b1.me.must === true, '임시 암호는 바꾸게 함');
good('changePw', { token: b1.token, old: bulk[0].pw, pw: 'newpass12' });
fail('me', { token: b1.token }, 'AUTH', '암호 변경 뒤 옛 토큰');
good('login', { id: bulk[0].id, pw: 'newpass12' });
for (let i = 0; i < 6; i++) fail('login', { id: 'stu02x', pw: 'no' }, 'AUTH');
fail('login', { id: 'stu02x', pw: 'no' }, 'LIMIT', '여러 번 틀림');
// 캐릭터와 별조각
const av = { s: 1, h: 2, e: 0, m: 0, b: 1, t: 1, p: 1, a: 0, g: 0, k: 0, hc: '#112233', tc: 'red;}', z: 500, w: 100 };
const a2 = good('saveAvatar', { token: S, avatar: av, nick: '달빛' }).avatar;
ok(a2.z === 112 && a2.tc === '#27505c', '캐릭터 값 검사');
fail('saveAvatar', { token: S, avatar: { ...av, a: 8 } }, 'DENY', '잠긴 모자');
good('saveWorld', { token: S, stars: Array.from({ length: 30 }, (_, i) => i), zones: [1, 99, -1, 'x'] });
good('saveAvatar', { token: S, avatar: { ...av, a: 8 } });
{
  const m = good('me', { token: S }).me;
  ok(m.stars.length === 30 && m.zones.length === 1 && m.nick === '달빛', '월드 기록');
}
// 퀴즈
const Q = [
  { t: 'ox', q: "'가'는 조사다", a: 'O', h: 'h1', x: 'x1' },
  { t: 'mc', q: '둘', o: ['가', '나', '다'], a: 2, h: 'h2', x: 'x2' },
  { t: 'short', q: '셋', a: '조사/토씨', h: 'h3', x: 'x3' }
];
fail('saveQuiz', { token: A, title: 't', qs: [{ t: 'mc', q: 'q', o: ['a'], a: 0 }] }, 'INPUT', '보기 부족');
fail('saveQuiz', { token: A, title: 't', qs: Q, classIds: [c2.classId] }, 'DENY', '남의 학급에 배포');
const z = good('saveQuiz', { token: A, title: '1단원', qs: Q, classIds: [c1.classId], open: true, wide: true }).quizId;
ok(good('me', { token: S }).quizzes.length === 1, '열린 퀴즈 보임');
const qs = good('quizStart', { token: S, quizId: z });
ok(!/x1|h2|"a":/.test(JSON.stringify(qs)), '정답·힌트가 미리 나가지 않음');
fail('quizFinish', { token: S, quizId: z }, 'INPUT', '다 풀기 전 완주');
fail('getQuiz', { token: S, quizId: z }, 'DENY', '학생이 정답지 조회');
let r = good('answer', { token: S, quizId: z, qid: qs.qs[0].id, v: 'O' });
ok(r.end && r.ok && r.p === 100, '한 번에 정답');
fail('answer', { token: S, quizId: z, qid: qs.qs[0].id, v: 'O' }, 'INPUT', '두 번 채점');
r = good('answer', { token: S, quizId: z, qid: qs.qs[1].id, v: '0' });
ok(!r.end && r.h === 'h2' && r.a === undefined, '첫 오답은 힌트만');
r = good('answer', { token: S, quizId: z, qid: qs.qs[1].id, v: '2' });
ok(r.p === 50 && r.score === 150, '두 번째 정답 50점');
r = good('answer', { token: S, quizId: z, qid: qs.qs[2].id, v: ' 토 씨 ' });
ok(r.ok, '여러 정답 인정');
r = good('quizFinish', { token: S, quizId: z, sec: 65 });
ok(r.score === 250 && r.first === 2 && r.review.length === 1, '완주 집계');
r = good('quizStats', { token: A, quizId: z, classId: c1.classId });
ok(r.qs[1].ok === 0 && r.qs[1].bad === '가' && r.students.length === 1, '문제별 통계');
fail('quizStats', { token: B, quizId: z }, 'DENY', '남의 퀴즈 통계');
good('setQuiz', { token: A, quizId: z, op: 'delete' });
fail('quizStart', { token: S2, quizId: z }, 'INPUT', '지운 퀴즈');
good('setQuiz', { token: A, quizId: z, op: 'restore' });
fail('quizStart', { token: S2, quizId: z }, 'DENY', '닫힌 퀴즈');
good('setQuiz', { token: A, quizId: z, op: 'open' });
good('quizStart', { token: S2, quizId: z });
// 모둠과 미션
const m1 = good('saveMission', {
  token: A,
  classId: c1.classId,
  title: '3-4 조사하기',
  desc: 'd',
  type: '복합형',
  points: 80,
  open: true,
  links: [{ k: '영상', u: 'https://youtu.be/abc' }]
}).missionId;
fail('saveMission', { token: A, classId: c1.classId, title: 'x', links: [{ k: '영상', u: 'javascript:alert(1)' }] }, 'INPUT', '위험한 링크');
const m2 = good('saveMission', { token: A, classId: c1.classId, title: '발표', type: '텍스트입력형', points: 50, open: true, after: m1 }).missionId;
fail('saveMission', { token: A, classId: c1.classId, missionId: m1, title: '3-4 조사하기', after: m2 }, 'INPUT', '맞물린 선행 미션');
fail('submit', { token: S, missionId: m1, text: 'a', did: 'b' }, 'DENY', '모둠 없이 제출');
d = good('saveGroups', { token: A, classId: c1.classId, n: 2 });
ok(d.groups.length === 2 && d.students.filter(s => s.status === '승인').every(s => s.groupId), '모둠 자동 나누기');
const g = d.groups[0].groupId,
  ids = d.students.filter(s => ['stu01', 'stu02'].includes(s.id)).map(s => s.uid);
good('setStudent', { token: A, uids: [ids[0]], op: 'group', groupId: g });
good('setStudent', { token: A, uids: [ids[1]], op: 'group', groupId: d.groups[1].groupId });
fail('submit', { token: S, missionId: m2, text: 'a', did: 'b' }, 'DENY', '선행 미션 전');
fail('submit', { token: S, missionId: m1, did: 'b', file: { name: 'a.exe', data: 'QQ==' } }, 'INPUT', '실행 파일');
good('submit', {
  token: S,
  missionId: m1,
  text: '<b>=조사</b>',
  did: '자료 찾기',
  file: { name: 'a.txt', mime: 'text/plain', data: Buffer.from('안녕').toString('base64') }
});
fail('submit', { token: S, missionId: m1, text: 'a', did: 'b' }, 'DENY', '중복 제출');
let rv = good('reviews', { token: A, classId: c1.classId }).list;
ok(rv.length === 1 && rv[0].text === '<b>=조사</b>', '검수 목록');
ok(Buffer.from(good('getFile', { token: A, subId: rv[0].subId }).data, 'base64').toString() === '안녕', '파일 열람');
fail('getFile', { token: B, subId: rv[0].subId }, 'DENY', '다른 교사 파일 열람');
fail('getFile', { token: S2, subId: rv[0].subId }, 'DENY', '학생 파일 열람');
good('review', { token: A, subId: rv[0].subId, ok: false, memo: '보완' });
ok(good('missions', { token: S }).list[0].state === '반려', '반려');
good('submit', { token: S, missionId: m1, link: 'https://a.b/c', did: '고침' });
rv = good('reviews', { token: A, classId: c1.classId }).list;
good('review', { token: A, subId: rv[0].subId, ok: true, score: 70 });
{
  const l = good('missions', { token: S }).list;
  ok(l[0].score === 70 && !l[1].lock, '승인되면 다음 미션 열림');
}
ok(good('ranking', { token: S }).list[0].score === 70, '랭킹');
// 모둠 대화와 도움
good('chatSend', { token: S, text: '3-4쪽 볼래?' });
ok(good('chatList', { token: S }).list[0].t === '3-4쪽 볼래?', '대화');
ok(good('chatList', { token: S2 }).list.length === 0, '다른 모둠 대화 안 보임');
fail('chatList', { token: B, groupId: g }, 'DENY', '다른 교사 대화 열람');
ok(good('chatList', { token: A, groupId: g }).list.length === 1, '담당 교사 열람');
good('ask', { token: S, text: '도와주세요' });
const as = good('asks', { token: A, classId: c1.classId }).list;
good('replyAsk', { token: A, askId: as[0].askId, reply: '네' });
ok(good('myAsks', { token: S }).list[0].reply === '네', '도움 답변');
// 위치와 알림
good('sync', { token: S, x: 10, y: 20, d: 1, s: 0 });
ok(good('sync', { token: S2, x: 1, y: 1, d: 0 }).list.length === 1, '친구 위치');
good('notice', { token: A, classId: c1.classId, text: '모여라', gather: true, x: 5, y: 6 });
ok(good('sync', { token: S, x: 1, y: 1 }).notice.x === 5, '모이기');
fail('notice', { token: B, classId: c1.classId, text: 'x' }, 'DENY', '다른 교사 알림');
fail('sync', { token: B, classId: c1.classId }, 'DENY');
// 기존 '미션 교실' 가져오기
box.__demoFetch = u => {
  const q = new URL(u).searchParams,
    a = q.get('action');
  return JSON.stringify(
    a === 'verifyClassCode'
      ? q.get('code') === 'A1B2C3'
        ? { success: true, data: { 반ID: 'C1', 반이름: '2-1' } }
        : { success: false }
      : a === 'getMissions'
        ? {
            success: true,
            data: [
              { 미션ID: 'M1', 제목: '옛 미션', 과제유형: '링크제출형', 배점: 30, 마감일시: '2027-01-02T10:00', 첨부예시링크: 'https://x.y/z' },
              { 미션ID: 'M2', 제목: '나쁜 링크', 과제유형: '??', 배점: 'a', 첨부예시링크: 'javascript:1' }
            ]
          }
        : { success: true, data: [{ 모둠ID: 'G', 모둠명: '해모둠' }] }
  );
};
const U = 'https://script.google.com/macros/s/' + 'A'.repeat(40) + '/exec';
r = good('importMissions', { token: A, classId: c1.classId, url: U, code: 'a1b2c3' });
ok(r.missions === 2 && r.groups === 1, '가져오기');
ok(good('importMissions', { token: A, classId: c1.classId, url: U, code: 'A1B2C3' }).missions === 0, '두 번 가져와도 겹치지 않음');
fail('importMissions', { token: A, classId: c1.classId, url: 'https://evil.com/exec', code: 'A1B2C3' }, 'INPUT', '다른 주소');
fail('importMissions', { token: A, classId: c1.classId, url: U, code: 'ZZZZ' }, 'INPUT', '없는 코드');
{
  const l = good('tMissions', { token: A, classId: c1.classId }).list.filter(m => m.src);
  ok(l[0].due === '2027-01-02 10:00' && l[1].links.length === 0 && !l[0].open, '가져온 값 검사');
}
// 정지와 삭제
good('setStudent', { token: A, uid: ids[1], op: 'block' });
fail('me', { token: S2 }, 'AUTH', '멈춘 계정');
good('setStudent', { token: A, uid: ids[1], op: 'delete' });
ok(!good('classDetail', { token: A, classId: c1.classId }).students.some(s => s.id === 'stu02'), '삭제');
fail('login', { id: 'stu02', pw: 'abcd1234' }, 'AUTH', '지운 계정');
good('signupStudent', { ...st, id: 'stu02', nick: '새' });
console.log(`서버 점검 ${n}개 중 ${n - bad}개 통과`);
process.exit(bad ? 1 : 0);
