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

/* ===== 학급 경제 ===== */
const WY = { kind: '내 계획', why: '점검을 위해 사고파는 거래입니다' };
{
  const A2 = good('login', { id: 'boss', pw: 'pass1234' }).token,
    cl = good('saveClass', { token: A2, name: '경제반', open: true, auto: true }),
    C = cl.classId,
    mk = (id, nick) => (good('signupStudent', { code: cl.code, id, pw: 'abcd1234', nick, agree: true }), good('login', { id, pw: 'abcd1234' }).token),
    s1 = mk('eco1', '하나'),
    s2 = mk('eco2', '두리'),
    t = { token: A2, classId: C },
    w = k => good('wallet', { token: k }),
    cash = k => w(k).cash;
  ok(w(s1).on === false && good('me', { token: s1 }).me.econ === null, '켜기 전에는 닫혀 있음');
  fail('buy', { token: s1, itemId: 'x' }, 'DENY', '켜기 전 구매');
  fail('saveEcon', { token: s1, classId: C }, 'DENY', '학생이 설정');
  let e = good('saveEcon', { ...t, starter: true });
  ok(e.on && e.jobs.length === 6 && e.goods.length === 5 && e.stocks.length === 3 && e.list.length === 2, '추천 구성');
  fail('tEcon', { token: B, classId: C }, 'DENY', '다른 교사가 보기');
  fail('grant', { token: B, classId: C, uids: [e.list[0].uid], amt: 10, memo: 'x' }, 'DENY', '다른 교사가 상금');
  fail('wallet', { token: A2 }, 'DENY', '교사는 학생 지갑 없음');
  const [u1, u2] = e.list.map(x => x.uid),
    job = e.jobs[0];
  // 상금과 벌금
  fail('grant', { ...t, uids: [u1], amt: -5, memo: 'x' }, 'INPUT', '음수 상금');
  fail('grant', { ...t, uids: [u1], amt: 1.5, memo: 'x' }, 'INPUT', '소수 상금');
  fail('grant', { ...t, uids: ['u없음'], amt: 5, memo: 'x' }, 'INPUT', '없는 학생');
  good('grant', { ...t, uids: [u1, u1, u2], amt: 500, memo: '첫 용돈' });
  ok(cash(s1) === 500 && cash(s2) === 500, '같은 학생을 두 번 넣어도 한 번만');
  e = good('grant', { ...t, uids: [u2], amt: 900, memo: '늦음', fine: true });
  ok(e.done.total === 500 && cash(s2) === 0 && e.fund === 500, '벌금은 가진 돈까지만, 국고로');
  // 직업과 급여
  good('applyJob', { token: s1, jobId: job.jobId });
  ok(good('tEcon', t).list[0].want === job.jobId, '직업 신청');
  fail('applyJob', { token: s1, jobId: 'jx' }, 'INPUT', '없는 직업');
  fail('payday', t, 'INPUT', '직업이 없으면 급여 없음');
  e = good('setJob', { ...t, uid: u1, jobId: job.jobId });
  ok(e.list[0].jobId === job.jobId && !e.list[0].want, '신청 승인');
  e = good('payday', t);
  ok(e.done.n === 1 && e.done.tax === 12 && cash(s1) === 608 && e.fund === 512, '급여와 소득세');
  fail('payday', t, 'INPUT', '하루에 두 번 급여');
  good('payday', { ...t, again: true });
  ok(cash(s1) === 716, '확인하고 한 번 더');
  good('saveJob', { ...t, jobId: job.jobId, name: '은행원', duty: '', pay: 120, seats: 1 });
  fail('setJob', { ...t, uid: u2, jobId: job.jobId }, 'INPUT', '정원 초과 배정');
  fail('applyJob', { token: s2, jobId: job.jobId }, 'INPUT', '정원 초과 신청');
  // 마트
  let g = w(s1).goods[0];
  ok(g.price === 315, '소비세가 붙은 값');
  fail('buy', { token: s1, itemId: g.itemId, price: 300 }, 'INPUT', '본 값과 다름');
  fail('buy', { token: s2, itemId: g.itemId, price: 315 }, 'INPUT', '잔액 부족');
  ok(cash(s2) === 0 && w(s2).buys.length === 0, '모자라면 아무 일도 없음');
  let r2 = good('buy', { token: s1, itemId: g.itemId, price: 315 });
  ok(r2.cash === 401 && r2.fund === 539 && r2.goods[0].stock === 2 && r2.buys.length === 1, '구매');
  fail('buy', { token: s1, itemId: g.itemId, price: 315 }, 'DENY', '한 사람 한도');
  const bid = r2.buys[0].buyId;
  fail('useItem', { token: s2, buyId: bid }, 'INPUT', '남의 물건 쓰기');
  good('useItem', { token: s1, buyId: bid });
  fail('useItem', { token: s1, buyId: bid }, 'INPUT', '두 번 쓰기');
  ok(good('tEcon', t).buys[0].status === '사용신청', '교사에게 보임');
  fail('itemDone', { token: B, buyId: bid }, 'DENY', '다른 교사 처리');
  e = good('itemDone', { token: A2, buyId: bid, op: 'refund' });
  ok(cash(s1) === 716 && e.fund === 524 && w(s1).goods[0].stock === 3, '환불');
  fail('itemDone', { token: A2, buyId: bid, op: 'refund' }, 'INPUT', '두 번 환불');
  good('saveItem', { ...t, itemId: g.itemId, name: g.name, price: 300, stock: 0, max: 0 });
  fail('buy', { token: s1, itemId: g.itemId }, 'INPUT', '품절');
  // 예금
  fail('deposit', { token: s1, amt: 100, days: 3 }, 'INPUT', '없는 예금 상품');
  fail('deposit', { token: s1, amt: 1001, days: 1 }, 'DENY', '예금 한도');
  fail('deposit', { token: s1, amt: 1000, days: 1 }, 'INPUT', '잔액보다 많은 예금');
  r2 = good('deposit', { token: s1, amt: 200, days: 7 });
  ok(r2.cash === 516 && r2.deps[0].gain === 20 && !r2.deps[0].ripe, '예금');
  const did = r2.deps[0].depId;
  fail('withdraw', { token: s2, depId: did, early: true }, 'INPUT', '남의 예금');
  fail('withdraw', { token: s1, depId: did }, 'INPUT', '만기 전');
  box.MEM = {};
  box.set_('deps', box.find_('deps', 'depId', did), { due: '2020-01-01 00:00:00' });
  ok(good('withdraw', { token: s1, depId: did }).cash === 736, '만기에 이자');
  fail('withdraw', { token: s1, depId: did }, 'INPUT', '두 번 찾기');
  const d2 = good('deposit', { token: s1, amt: 100, days: 1 }).deps[0].depId;
  ok(good('withdraw', { token: s1, depId: d2, early: true }).cash === 736, '중간에 찾으면 원금만');
  // 주식
  let k = w(s1).stocks[0];
  fail('trade', { ...WY, token: s1, stockId: k.stockId, side: 'sell', qty: 1 }, 'INPUT', '없는 주식 팔기');
  fail('trade', { ...WY, token: s1, stockId: k.stockId, side: 'buy', qty: -3 }, 'INPUT', '음수 수량');
  fail('trade', { ...WY, token: s1, stockId: k.stockId, side: 'buy', qty: 8 }, 'INPUT', '돈보다 많이 사기');
  good('trade', { ...WY, token: s1, stockId: k.stockId, side: 'buy', qty: 3, price: 100 });
  e = good('saveStock', { ...t, stockId: k.stockId, name: k.name, desc: '', price: 130, news: '새 등불 공개' });
  ok(e.stocks[0].hist.length === 2 && e.list[0].stock === 390, '주가 바꾸기와 평가');
  fail('trade', { ...WY, token: s1, stockId: k.stockId, side: 'sell', qty: 1, price: 100 }, 'INPUT', '바뀐 주가 알림');
  r2 = good('trade', { ...WY, token: s1, stockId: k.stockId, side: 'sell', qty: 1 });
  ok(r2.cash === 736 - 300 + 130 && r2.stocks[0].qty === 2 && r2.stocks[0].cost === 200, '팔기');
  good('saveStock', { ...t, stockId: k.stockId, del: true });
  ok(cash(s1) === 826, '회사를 없애면 지금 주가로 돌려줌');
  // 송금
  fail('send', { token: s1, uid: u2, amt: 10 }, 'DENY', '꺼진 송금');
  ok(w(s1).friends.length === 0, '꺼져 있으면 친구 목록도 없음');
  good('saveEcon', { ...t, cfg: { ...e.cfg, send: true, sendMax: 50, quiz: 200, mission: 50, star: 3 } });
  good('send', { token: s1, uid: u2, amt: 30, memo: '고마워' });
  ok(cash(s1) === 796 && cash(s2) === 30, '송금');
  fail('send', { token: s1, uid: u2, amt: 30 }, 'LIMIT', '하루 한도');
  fail('send', { token: s1, uid: u1, amt: 1 }, 'INPUT', '나에게 보내기');
  fail('send', { token: s1, uid: box.find_('users', 'id', 'stu01').uid, amt: 1 }, 'INPUT', '다른 학급에 보내기');
  // 배움 보상
  const z = good('saveQuiz', {
      token: A2,
      title: '보상 퀴즈',
      open: true,
      classIds: [C],
      qs: [
        { t: 'ox', q: 'a', a: 'O' },
        { t: 'ox', q: 'b', a: 'X' }
      ]
    }).quizId,
    qs = good('quizStart', { token: s2, quizId: z }).qs;
  good('answer', { token: s2, quizId: z, qid: qs[0].id, v: 'O' });
  good('answer', { token: s2, quizId: z, qid: qs[1].id, v: 'O' });
  ok(good('quizFinish', { token: s2, quizId: z, sec: 9 }).pay === 100 && cash(s2) === 130, '점수에 비례한 퀴즈 보상');
  ok(good('quizFinish', { token: s2, quizId: z, sec: 9 }).pay === 0, '다시 열어도 한 번만');
  good('quizStart', { token: s2, quizId: z, again: true });
  qs.forEach((q, i) => good('answer', { token: s2, quizId: z, qid: q.id, v: 'OX'[i] }));
  ok(good('quizFinish', { token: s2, quizId: z, sec: 9 }).pay === 0 && cash(s2) === 130, '다시 도전해도 한 번만');
  ok(
    good('saveWorld', { token: s2, stars: [1, 2], zones: [] }).pay === 6 && good('saveWorld', { token: s2, stars: [1, 2], zones: [] }).pay === 0,
    '별조각은 늘어난 만큼만'
  );
  good('saveGroups', { ...t, n: 2 });
  const gid = good('saveGroups', { ...t, name: '한모둠' }).groups[2].groupId;
  [u1, u2].forEach(u => good('setStudent', { token: A2, uid: u, op: 'group', groupId: gid }));
  const mi = good('saveMission', { ...t, title: '보상 미션', type: '텍스트입력형', points: 100, open: true }).missionId,
    b1 = cash(s1),
    b2 = cash(s2);
  good('submit', { token: s1, missionId: mi, text: '글', did: '씀' });
  const sid = good('reviews', t).list[0].subId;
  good('review', { token: A2, subId: sid, ok: true, score: 80 });
  good('review', { token: A2, subId: sid, ok: true, score: 90 });
  ok(cash(s1) === b1 + 40 && cash(s2) === b2 + 40, '미션 보상은 모둠원 모두에게 한 번');
  // 국고
  fail('spendFund', { ...t, amt: 999999, memo: 'x' }, 'INPUT', '국고보다 많이 쓰기');
  e = good('spendFund', { ...t, amt: 100, memo: '학급 화분' });
  ok(e.fundLog[0].memo === '학급 화분' && w(s1).fundLog[0].amt === -100, '국고 쓴 곳 공개');
  // 장부 검사: 거래를 모두 더하면 잔액과 같아야 함
  box.MEM = {};
  const L = box.rows_('ledger').filter(l => l.classId === C),
    sum = u => L.filter(l => l.uid === u).reduce((s, l) => s + Number(l.amt), 0);
  ok(sum(u1) === cash(s1) && sum(u2) === cash(s2) && sum('fund') === e.fund, '장부 합계와 잔액이 같음');
  // 많은 학생에게 한 번에
  for (let i = 0; i < 30; i++) box.MEM = {};
  good('bulkStudents', { ...t, from: 10, to: 39 });
  e = good('tEcon', t);
  good('grant', { ...t, uids: e.list.map(x => x.uid), amt: 7, memo: '모두 잘했어요' });
  ok(cash(s1) === b1 + 47 && good('tEcon', t).list.filter(x => x.cash === 7).length === 30, '32명 한 번에');
  box.MEM = {};
  for (let i = 0; i < 40; i++) good('grant', { ...t, uids: e.list.map(x => x.uid), amt: 1, memo: '줄 늘리기' });
  ok(cash(s1) === b1 + 87, '거래가 1000줄을 넘어도 이어짐');
  // 닫기
  good('saveEcon', { ...t, on: false });
  fail('send', { token: s1, uid: u2, amt: 1 }, 'DENY', '닫은 뒤 송금');
  ok(good('saveEcon', t).on && cash(s1) === b1 + 87, '다시 열면 잔액 그대로');
}

/* ===== 실제 주식과 화폐 단위 ===== */
{
  const A3 = good('login', { id: 'boss', pw: 'pass1234' }).token,
    cl = good('saveClass', { token: A3, name: '주식반', open: true, auto: true }),
    t = { token: A3, classId: cl.classId };
  good('signupStudent', { code: cl.code, id: 'stk1', pw: 'abcd1234', nick: '투자', agree: true });
  const k = good('login', { id: 'stk1', pw: 'abcd1234' }).token,
    fake = { 'KRX:005930': ['Samsung Electronics', 200000, 'KRW'], 'KOSDAQ:035900': ['JYP', 50000, 'KRW'], 'NYSE:DIS': ['Disney', 100, 'USD'] };
  let calls = 0;
  box.__demoQuote = c => (
    calls++,
    fake[c] ? { name: fake[c][0], price: fake[c][1], changepct: 1.5, currency: fake[c][2], tradetime: '2026-12-24 15:30' } : null
  );
  const later = () => box.CacheService.getScriptCache().remove('q:at');
  // 화폐 단위
  let e = good('saveEcon', { ...t, starter: true, scale: 100, cfg: { ...good('tEcon', t).cfg, unit: '₩', front: true } });
  ok(
    e.cfg.unit === '₩' && e.cfg.front === true && e.cfg.quiz === 10000 && e.jobs[0].pay === 12000 && e.stocks[0].price === 10000,
    '단위 이름, 자리, 금액 크기'
  );
  ok(good('me', { token: k }).me.econ.front === true, '학생 화면에도 단위 자리');
  fail('saveEcon', { ...t, cfg: { ...e.cfg, unit: '' } }, 'INPUT', '빈 단위');
  fail('saveEcon', { ...t, cfg: { ...e.cfg, unit: '너무긴단위이름' } }, 'INPUT', '긴 단위');
  ok(good('saveEcon', { ...t, scale: 100, cfg: { ...e.cfg, unit: '원', front: false } }).cfg.quiz === 10000, '이미 연 뒤에는 크기가 곱해지지 않음');
  // 조회
  let q = good('findStock', { ...t, code: '005930' });
  ok(q.code === 'KRX:005930' && q.price === 200000 && q.krw === 200000, '숫자 여섯 자리로 조회');
  ok(good('findStock', { ...t, code: '035900' }).code === 'KOSDAQ:035900', '코스닥 자동 판별');
  q = good('findStock', { ...t, code: 'dis' });
  ok(q.code === 'NYSE:DIS' && q.krw === 130000, '미국 종목과 환율');
  fail('findStock', { ...t, code: '000001' }, 'INPUT', '없는 종목');
  fail('findStock', { ...t, code: '1");X("' }, 'INPUT', '수식 끼워 넣기 막기');
  fail('findStock', { ...t, code: 'KRX:005930","price")&A1' }, 'INPUT', '수식 끼워 넣기 막기 2');
  fail('findStock', { token: k, classId: cl.classId, code: '005930' }, 'DENY', '학생이 조회');
  fail('findStock', { token: B, classId: cl.classId, code: '005930' }, 'DENY', '다른 교사가 조회');
  // 등록과 따라가기
  e = good('saveStock', { ...t, code: 'KRX:005930', name: '삼성전자', price: 1000 });
  const s0 = e.stocks.at(-1);
  ok(s0.price === 1000 && s0.real.price === 200000 && s0.real.code === 'KRX:005930', '우리 반 값 1000으로 등록');
  fail('saveStock', { ...t, code: '005930', name: '또', price: 5 }, 'INPUT', '같은 주식 두 번 등록');
  good('grant', { ...t, uids: [e.list[0].uid], amt: 5000, memo: '용돈' });
  good('wallet', { token: k, market: 1 });
  good('trade', { ...WY, token: k, stockId: s0.stockId, side: 'buy', qty: 2, price: 1000 });
  fake['KRX:005930'][1] = 220000;
  const c0 = calls;
  let w = good('wallet', { token: k, market: 1 }),
    st = w.stocks.find(x => x.stockId === s0.stockId);
  ok(st.price === 1000 && calls === c0, '10분 안에는 다시 묻지 않음');
  later();
  fail('trade', { ...WY, token: k, stockId: s0.stockId, side: 'sell', qty: 1, price: 1000 }, 'INPUT', '오래된 값으로 거래하면 새 주가를 알림');
  st = good('wallet', { token: k, market: 1 }).stocks.find(x => x.stockId === s0.stockId);
  ok(st.price === 1100 && st.real.price === 220000 && st.hist.length === 2, '실제 주가 10% 오르면 1100');
  fake['KRX:005930'][1] = 210000;
  later();
  st = good('wallet', { token: k, market: 1 }).stocks.find(x => x.stockId === s0.stockId);
  ok(st.price === 1050 && st.hist.length === 2, '같은 날은 점 하나만');
  // 우리 반 값 다시 정하기
  e = good('saveStock', { ...t, stockId: s0.stockId, name: '삼성전자', price: 2100, news: '값을 다시 정했습니다' });
  fake['KRX:005930'][1] = 105000;
  later();
  e = good('tEcon', { ...t, market: 1 });
  ok(e.stocks.at(-1).price === 1050, '새 비율로 따라감');
  // 시세를 못 받을 때
  delete fake['KRX:005930'];
  later();
  ok(good('tEcon', { ...t, market: 1 }).stocks.at(-1).price === 1050, '시세를 못 받으면 마지막 값 유지');
  good('trade', { ...WY, token: k, stockId: s0.stockId, side: 'sell', qty: 2, price: 1050 });
  ok(good('wallet', { token: k }).cash === 5000 - 2000 + 2100, '사고팔아 남은 돈');
  // 가상 회사는 그대로
  ok(good('tEcon', t).stocks[0].real === null, '가상 회사는 시세 없음');
  box.__demoQuote = null;
}
/* ===== 투자 일지 ===== */
{
  const A4 = good('login', { id: 'boss', pw: 'pass1234' }).token,
    PW = 'abcd1234',
    cl = good('saveClass', { token: A4, name: '일지반', open: true, auto: true }),
    t = { token: A4, classId: cl.classId };
  const kid = (id, nick) => {
    good('signupStudent', { code: cl.code, id, pw: PW, nick, agree: true });
    return good('login', { id, pw: PW }).token;
  };
  const a = kid('diarya', '일지가'),
    b = kid('diaryb', '일지나');
  let e = good('saveEcon', { ...t, starter: true });
  ok(e.cfg.why === true && e.cfg.whyMin === 10, '이유 쓰기는 처음부터 켜짐');
  good('grant', { ...t, uids: e.list.map(x => x.uid), amt: 1000, memo: '용돈' });
  const k = e.stocks[0],
    buy = { token: a, stockId: k.stockId, side: 'buy', qty: 4, price: 100 },
    R = { kind: '소식을 보고', why: '축제가 다가와 등불 주문이 늘 것 같다' };
  fail('trade', buy, 'INPUT', '이유 없이 사기');
  fail('trade', { ...buy, kind: '몰라', why: R.why }, 'INPUT', '없는 근거');
  fail('trade', { ...buy, kind: R.kind, why: '그냥' }, 'INPUT', '짧은 이유');
  ok(good('wallet', { token: a }).cash === 1000, '막힌 거래는 돈이 그대로');
  let w = good('trade', { ...buy, ...R });
  ok(
    w.diary.length === 1 && w.diary[0].side === '사기' && w.diary[0].qty === 4 && w.diary[0].gain === null && w.diary[0].now === 100,
    '산 이유가 일지에 남음'
  );
  ok(good('wallet', { token: a }).diary === undefined, '은행·마트에서는 일지를 보내지 않음');
  good('saveStock', { ...t, stockId: k.stockId, name: k.name, desc: k.desc, price: 130, news: '주문이 늘었습니다' });
  w = good('trade', { token: a, stockId: k.stockId, side: 'sell', qty: 1, kind: '내 계획', why: '=값이 올라 일부만 팔아 두기로 했다' });
  ok(w.diary[0].side === '팔기' && w.diary[0].gain === 30 && w.diary[0].why[0] === '=', '판 이익 30, 등호로 시작해도 글자 그대로');
  ok(w.diary[1].now === 130, '그때 값과 지금 값');
  // 돌아보기: 내 것만
  const id = w.diary[1].diaryId;
  fail('saveLook', { token: b, diaryId: id, look: '남의 일지' }, 'INPUT', '남의 일지 돌아보기');
  fail('saveLook', { token: a, diaryId: id, look: ' ' }, 'INPUT', '빈 돌아보기');
  fail('saveLook', { token: A4, diaryId: id, look: '교사' }, 'DENY', '교사가 돌아보기');
  ok(good('saveLook', { token: a, diaryId: id, look: '소식이 맞아서 올랐다' }).diary[1].look === '소식이 맞아서 올랐다', '돌아보기 저장');
  ok(good('wallet', { token: b, market: 1 }).diary.length === 0, '남의 일지는 보이지 않음');
  // 교사: 모아 보기, 한마디와 상금
  fail('tDiary', { token: a, classId: cl.classId }, 'DENY', '학생이 모아 보기');
  let y = good('tDiary', t);
  ok(y.list.length === 2 && y.list[1].nick === '일지가' && y.kinds.length === 5, '교사 모아 보기');
  fail('saveNote', { ...t, diaryId: id }, 'INPUT', '빈 한마디');
  y = good('saveNote', { ...t, diaryId: id, note: '근거가 뚜렷합니다', prize: 50 });
  ok(
    y.list[1].note === '근거가 뚜렷합니다' && y.list[1].prize === 50 && y.list[1].look === '소식이 맞아서 올랐다',
    '한마디와 상금, 돌아보기는 그대로'
  );
  fail('saveNote', { ...t, diaryId: id, note: '또', prize: 50 }, 'INPUT', '상금은 한 번만');
  good('saveNote', { ...t, diaryId: id, note: '한마디만 고침' });
  w = good('wallet', { token: a, market: 1 });
  ok(w.cash === 1000 - 400 + 130 + 50 && w.diary[1].note === '한마디만 고침' && w.diary[1].prize === 50, '상금은 한 번만 들어옴');
  const T2 = B;
  fail('tDiary', { token: T2, classId: cl.classId }, 'DENY', '다른 교사가 일지 보기');
  fail('saveNote', { token: T2, classId: cl.classId, diaryId: id, note: 'x' }, 'DENY', '다른 교사가 한마디');
  // 끄기
  e = good('saveEcon', { ...t, cfg: { ...e.cfg, why: false } });
  good('trade', { token: a, stockId: k.stockId, side: 'sell', qty: 1 });
  ok(good('tDiary', t).list.length === 2, '끄면 이유 없이 거래하고 일지도 남지 않음');

  /* ===== 국고 회의 ===== */
  const fund = async => good('council', t).fund;
  ok(good('council', { token: a }).now === null, '처음에는 회의가 없음');
  fail('propose', { token: a, title: '화분', amt: 10, why: '교실이 밝아지면 좋겠습니다' }, 'DENY', '회의 전 제안');
  fail('meet', { token: a, classId: cl.classId, op: 'open', title: 'x' }, 'DENY', '학생이 회의 열기');
  fail('meet', { token: T2, classId: cl.classId, op: 'open', title: 'x' }, 'DENY', '다른 교사가 회의 열기');
  good('grant', { ...t, uids: [e.list[0].uid, e.list[1].uid], amt: 200, memo: '국고 채우기', fine: true });
  ok(fund() === 400, '국고 400');
  let m = good('meet', { ...t, op: 'open', title: '국고를 어디에 쓸까요?', x: 100, y: 200 });
  ok(m.now.step === '제안', '제안 단계');
  fail('meet', { ...t, op: 'open', title: '또' }, 'INPUT', '회의 두 개');
  ok(good('sync', { token: a }).notice.x === 100, '학생에게 알림');
  const P = { token: a, title: '교실 화분', amt: 100, why: '교실 공기가 맑아지고 돌보는 재미가 있습니다' };
  fail('propose', { ...P, amt: 401 }, 'INPUT', '국고보다 큰 제안');
  fail('propose', { ...P, why: '짧음' }, 'INPUT', '짧은 이유');
  fail('propose', { ...P, amt: -5 }, 'INPUT', '음수 제안');
  m = good('propose', P);
  fail('propose', { ...P, title: '둘째' }, 'INPUT', '한 사람에 하나');
  const pa = m.now.props[0].propId;
  ok(good('propose', { ...P, propId: pa, title: '교실 화분 셋' }).now.props[0].title === '교실 화분 셋', '제안 고치기');
  ok(good('council', { token: b }).now.props.length === 0 && good('council', { token: b }).now.total === 1, '투표 전에는 남의 제안이 안 보임');
  fail('propose', { token: b, propId: pa, del: true }, 'INPUT', '남의 제안 지우기');
  good('propose', { token: b, title: '보드게임', amt: 300, why: '비 오는 날 다 함께 놀 수 있습니다' });
  m = good('propose', { ...t, title: '선생님 제안', amt: 50, why: '학급 문고를 조금 더 채우면 좋겠습니다' });
  ok(m.now.props.length === 3 && m.now.props[0].nick === '일지가', '교사는 모두 봄');
  const [p1, p2, p3] = m.now.props.map(x => x.propId);
  fail('vote', { token: a, meetId: m.now.meetId, round: 1, pick: p1 }, 'INPUT', '투표 전 투표');
  fail('meet', { ...t, op: 'start', picks: [] }, 'INPUT', '후보 없이 시작');
  fail('meet', { ...t, op: 'start', picks: ['없는것'] }, 'INPUT', '없는 후보');
  fail('meet', { ...t, op: 'close' }, 'INPUT', '단계 건너뛰기');
  m = good('meet', { ...t, op: 'start', picks: [p1, p2, p2], min: 0 });
  ok(m.now.props.length === 2 && m.now.save && m.now.n === 2 && m.now.left.length === 2 && m.now.tally === undefined, '투표 시작, 중간 집계는 감춤');
  let v = good('council', { token: a });
  ok(v.now.props.find(x => x.propId === p2).nick === undefined && v.now.left === undefined, '누가 낸 제안인지, 누가 안 했는지 학생에게 감춤');
  fail('propose', { ...P, propId: p1 }, 'DENY', '투표 중 제안 고치기');
  const V = (token, pick, round = 1) => ({ token, meetId: m.now.meetId, round, pick });
  fail('vote', V(a, p3), 'INPUT', '후보에 없는 제안');
  fail('vote', V(A4, p1), 'DENY', '교사 투표');
  fail('vote', V(a, p1, 2), 'INPUT', '다른 차수');
  v = good('vote', V(a, p1));
  ok(v.now.done && v.now.voted === 1 && v.now.tally === undefined, '투표함');
  fail('vote', V(a, p2), 'DENY', '두 번 투표');
  good('vote', V(b, p2));
  const sheet = JSON.stringify(box.rows_('meets')) + JSON.stringify(box.rows_('logs').slice(-3));
  ok(!/"pick"/.test(sheet) && box.rows_('meets').at(-1).voted.includes('u'), '누가 무엇을 골랐는지 적지 않음');
  m = good('meet', { ...t, op: 'close' });
  ok(m.now.step === '결과' && m.now.won === '' && m.now.top.length === 2, '표가 같음');
  fail('meet', { ...t, op: 'spend' }, 'INPUT', '정해지지 않았는데 쓰기');
  ok(
    good('council', { token: a }).now.props.every(x => x.nick),
    '결과에서는 낸 사람이 보임'
  );
  m = good('meet', { ...t, op: 'runoff', min: 10 });
  ok(m.now.round === 2 && !m.now.save && m.now.voted === 0 && m.now.due, '결선 투표');
  good('vote', V(a, p2, 2));
  good('vote', V(b, p2, 2));
  m = good('meet', { ...t, op: 'close' });
  ok(m.now.won === p2 && m.now.tally[p2] === 2, '결선 결과');
  fail('meet', { ...t, op: 'runoff' }, 'INPUT', '같은 표가 없는데 결선');
  m = good('meet', { ...t, op: 'spend' });
  ok(m.now === null && m.past[0].spent === 300 && fund() === 100, '국고에서 300 씀');
  ok(good('wallet', { token: a }).fundLog[0].memo.includes('보드게임'), '국고 내역에 남음');
  fail('meet', { ...t, op: 'spend' }, 'INPUT', '두 번 쓰기');
  // 시간이 끝난 투표, 모으기로 결정, 중간에 그만두기
  good('meet', { ...t, op: 'open', title: '둘째 회의' });
  m = good('propose', { token: a, title: '간식', amt: 90, why: '모두 함께 먹으면 즐겁습니다' });
  m = good('meet', { ...t, op: 'start', picks: [good('council', t).now.props[0].propId], min: 10 });
  good('vote', V(a, '-'));
  const row = box.rows_('meets').at(-1);
  box.set_('meets', box.find_('meets', 'meetId', row.meetId), { due: '2020-01-01 00:00:00' });
  fail('vote', V(b, '-'), 'DENY', '마감 뒤 투표');
  ok(good('council', { token: b }).now.late, '시간이 끝난 것을 알림');
  m = good('meet', { ...t, op: 'close' });
  ok(m.now.won === '-', '모으기로 결정');
  fail('meet', { ...t, op: 'spend' }, 'INPUT', '모으기인데 쓰기');
  m = good('meet', { ...t, op: 'end' });
  ok(m.past.length === 2 && m.past[0].won === '-' && fund() === 100, '쓰지 않고 마침');
  good('meet', { ...t, op: 'open', title: '셋째' });
  m = good('meet', { ...t, op: 'end' });
  ok(m.now === null && m.past.length === 2, '그만둔 회의는 기록에 보이지 않음');
  good('saveEcon', { ...t, on: false });
  ok(good('council', { token: a }).on === false, '경제를 닫으면 회의도 닫힘');
}
console.log(`서버 점검 ${n}개 중 ${n - bad}개 통과`);
process.exit(bad ? 1 : 0);
