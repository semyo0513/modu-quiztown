/* 자동으로 만든 파일입니다. backend/Code.gs를 고치고 node tools/sync-demo.js를 실행하세요. */
/**
 * 모두의 퀴즈타운 · 서버 (Google Apps Script)
 * ⓒ 2026. 창순기획 Co. All rights reserved.
 *
 * 처음 한 번만: 편집기에서 setup 함수를 실행하고, 로그에 나온 "관리자 코드"로 교사 가입을 합니다.
 * 구조: doPost → handle_ → ROUTES(동작 이름, 허용 역할, 잠금 여부) → 각 기능 함수
 * 비밀 값(서명 키, 관리자 코드)은 코드가 아니라 스크립트 속성에만 저장합니다.
 */

/* ============ 1. 설정 ============ */
var CFG = {
  TOKEN_HOURS: 12, // 로그인 유지 시간
  HASH_ROUNDS: 150, // 비밀번호 해시 반복
  FILE_MB: 10, // 제출 파일 최대 크기
  FILE_EXT: ['pdf', 'docx', 'pptx', 'hwp', 'hwpx', 'txt', 'zip', 'jpg', 'jpeg', 'png', 'mp3', 'm4a', 'mp4'],
  MAX_Q: 40,
  MIN_Q: 1,
  STARS: 60,
  ZONES: 9,
  // 캐릭터 부품의 가장 큰 번호와, 별조각을 모아야 열리는 부품. js/avatar.js와 같아야 합니다.
  AV_MAX: { s: 7, h: 11, e: 5, m: 4, b: 1, t: 6, p: 3, a: 8, g: 3, k: 4 },
  AV_LOCK: { a: { 6: 10, 7: 20, 8: 30 }, k: { 3: 15, 4: 25 } },
  MISSION_TYPES: ['텍스트입력형', '문서제출형', '음성제출형', '영상제출형', '링크제출형', '복합형'],
  LINK_KINDS: ['영상', '오디오', 'PDF', '이미지', '링크']
};

/* ============ 2. 시트 구조: 키 → 시트에 보이는 제목 ============ */
var TABLES = {
  users: [
    '회원',
    {
      uid: '회원ID',
      role: '역할',
      id: '아이디',
      salt: '솔트',
      hash: '암호값',
      nick: '별명',
      name: '이름',
      school: '학교',
      classId: '학급ID',
      no: '번호',
      groupId: '모둠ID',
      status: '상태',
      ver: '세션버전',
      must: '암호변경',
      avatar: '캐릭터',
      stars: '별조각',
      zones: '발견구역',
      at: '가입일',
      last: '최근접속'
    }
  ],
  classes: [
    '학급',
    { classId: '학급ID', code: '참가코드', name: '학급이름', teacherId: '교사ID', open: '가입받기', auto: '자동승인', closed: '닫음', at: '만든날' }
  ],
  groups: ['모둠', { groupId: '모둠ID', classId: '학급ID', name: '모둠이름' }],
  quizzes: [
    '퀴즈',
    {
      quizId: '퀴즈ID',
      teacherId: '교사ID',
      title: '제목',
      classIds: '학급ID들',
      open: '공개',
      wide: '넓게놓기',
      qs: '문항',
      gone: '삭제',
      at: '고친날'
    }
  ],
  progress: [
    '퀴즈진행',
    {
      key: '진행ID',
      quizId: '퀴즈ID',
      uid: '회원ID',
      classId: '학급ID',
      score: '점수',
      lamps: '켠등불',
      done: '완주',
      sec: '걸린초',
      data: '기록',
      at: '최근'
    }
  ],
  missions: [
    '미션',
    {
      missionId: '미션ID',
      classId: '학급ID',
      title: '제목',
      desc: '설명',
      type: '과제유형',
      links: '자료',
      points: '배점',
      due: '마감',
      after: '선행미션ID',
      open: '공개',
      src: '가져온곳',
      gone: '삭제',
      at: '만든날'
    }
  ],
  subs: [
    '제출',
    {
      subId: '제출ID',
      missionId: '미션ID',
      classId: '학급ID',
      groupId: '모둠ID',
      uid: '회원ID',
      nick: '별명',
      text: '내용',
      link: '링크',
      fileId: '파일ID',
      fileName: '파일이름',
      did: '내가한일',
      status: '상태',
      score: '점수',
      memo: '메모',
      at: '제출시각',
      rat: '검수시각'
    }
  ],
  chats: ['채팅', { at: '시각', classId: '학급ID', groupId: '모둠ID', uid: '회원ID', nick: '별명', text: '내용' }],
  asks: ['도움요청', { askId: '요청ID', classId: '학급ID', uid: '회원ID', nick: '별명', text: '질문', reply: '답변', at: '시각', rat: '답변시각' }],
  // 학급 경제 (15번)
  econ: ['경제', { classId: '학급ID', on: '열림', cfg: '설정', fund: '국고', paid: '최근급여', at: '만든날' }],
  accts: ['계좌', { uid: '회원ID', classId: '학급ID', cash: '잔액', jobId: '직업ID', want: '신청직업ID', got: '받은보상', starPaid: '보상받은별' }],
  ledger: ['거래', { at: '시각', classId: '학급ID', uid: '회원ID', kind: '종류', amt: '금액', bal: '거래뒤잔액', memo: '내용', by: '상대' }],
  jobs: ['직업', { jobId: '직업ID', classId: '학급ID', name: '이름', duty: '하는일', pay: '급여', seats: '정원', gone: '삭제' }],
  goods: [
    '상품',
    { itemId: '상품ID', classId: '학급ID', name: '이름', desc: '설명', price: '값', stock: '재고', max: '한사람한도', open: '판매', gone: '삭제' }
  ],
  buys: [
    '구매',
    {
      buyId: '구매ID',
      classId: '학급ID',
      itemId: '상품ID',
      uid: '회원ID',
      nick: '별명',
      name: '상품이름',
      price: '낸돈',
      vat: '소비세',
      status: '상태',
      at: '산시각',
      uat: '처리시각'
    }
  ],
  deps: [
    '예금',
    { depId: '예금ID', classId: '학급ID', uid: '회원ID', amt: '원금', rate: '이율', days: '기간', due: '만기', status: '상태', at: '맡긴시각' }
  ],
  stocks: [
    '주식',
    {
      stockId: '주식ID',
      classId: '학급ID',
      name: '회사',
      desc: '설명',
      price: '주가',
      hist: '주가기록',
      open: '거래',
      gone: '삭제',
      code: '실제종목',
      ratio: '환산비율',
      real: '실제가격',
      cur: '통화',
      pct: '등락률',
      seen: '시세시각'
    }
  ],
  holds: ['보유주식', { key: '보유ID', classId: '학급ID', uid: '회원ID', stockId: '주식ID', qty: '수량', cost: '산값합계' }],
  diary: [
    '투자일지',
    {
      diaryId: '일지ID',
      classId: '학급ID',
      uid: '회원ID',
      nick: '별명',
      stockId: '주식ID',
      name: '회사',
      side: '구분',
      qty: '수량',
      price: '주가',
      kind: '근거',
      why: '이유',
      gain: '손익',
      at: '시각',
      look: '돌아보기',
      lat: '돌아본시각',
      note: '선생님한마디',
      prize: '상금'
    }
  ],
  meets: [
    '회의',
    {
      meetId: '회의ID',
      classId: '학급ID',
      title: '주제',
      step: '단계',
      round: '차수',
      picks: '후보',
      tally: '표',
      voted: '투표한학생',
      due: '마감',
      won: '결과',
      spent: '쓴돈',
      at: '연시각',
      rat: '끝난시각'
    }
  ],
  props: [
    '제안',
    {
      propId: '제안ID',
      classId: '학급ID',
      meetId: '회의ID',
      uid: '회원ID',
      nick: '별명',
      title: '제안',
      amt: '금액',
      why: '이유',
      gone: '삭제',
      at: '시각'
    }
  ],
  logs: ['로그', { at: '시각', who: '아이디', role: '역할', act: '동작', detail: '내용' }]
};

/* ============ 3. 동작 목록: [함수, 허용 역할, 잠금] ============
 * 역할: '' 누구나, 'a' 로그인한 사람, 's' 학생, 't' 교사(관리자 포함), 'm' 관리자
 * 잠금: 1 한 번에 하나씩 처리, 2 잠그지 않고 내 정보만 새로 읽기, 0 없음
 *   (퀴즈·대화는 한 반이 동시에 누르므로 잠그지 않고, 자기 줄만 고치거나 끝에 덧붙입니다.) */
function routes_() {
  return {
    ping: [
      function () {
        return { v: 5 };
      },
      '',
      0
    ],
    login: [login_, '', 0],
    signupTeacher: [signupTeacher_, '', 1],
    signupStudent: [signupStudent_, '', 1],
    classInfo: [classInfo_, '', 0],
    me: [me_, 'a', 0],
    changePw: [changePw_, 'a', 1],
    saveAvatar: [saveAvatar_, 'a', 2],
    saveWorld: [saveWorld_, 'a', 2],
    sync: [sync_, 'a', 0],
    quizStart: [quizStart_, 'a', 0],
    answer: [answer_, 'a', 0],
    quizFinish: [quizFinish_, 's', 0],
    missions: [missions_, 's', 0],
    submit: [submit_, 's', 1],
    ranking: [ranking_, 'a', 0],
    chatList: [chatList_, 'a', 0],
    chatSend: [chatSend_, 's', 0],
    ask: [ask_, 's', 1],
    myAsks: [myAsks_, 's', 0],
    tHome: [tHome_, 't', 0],
    saveClass: [saveClass_, 't', 1],
    classDetail: [classDetail_, 't', 0],
    setStudent: [setStudent_, 't', 1],
    bulkStudents: [bulkStudents_, 't', 1],
    saveGroups: [saveGroups_, 't', 1],
    notice: [notice_, 't', 0],
    getQuiz: [getQuiz_, 't', 0],
    saveQuiz: [saveQuiz_, 't', 1],
    setQuiz: [setQuiz_, 't', 1],
    quizStats: [quizStats_, 't', 0],
    tMissions: [tMissions_, 't', 0],
    saveMission: [saveMission_, 't', 1],
    setMission: [setMission_, 't', 1],
    importMissions: [importMissions_, 't', 1],
    reviews: [reviews_, 't', 0],
    review: [review_, 't', 1],
    getFile: [getFile_, 't', 0],
    asks: [asks_, 't', 0],
    replyAsk: [replyAsk_, 't', 1],
    teachers: [teachers_, 'm', 0],
    setTeacher: [setTeacher_, 'm', 1],
    // 학급 경제: 돈이 움직이는 동작은 모두 잠금 1
    wallet: [wallet_, 's', 0],
    applyJob: [applyJob_, 's', 1],
    buy: [buy_, 's', 1],
    useItem: [useItem_, 's', 1],
    deposit: [deposit_, 's', 1],
    withdraw: [withdraw_, 's', 1],
    trade: [trade_, 's', 1],
    send: [send_, 's', 1],
    tEcon: [tEcon_, 't', 0],
    saveEcon: [saveEcon_, 't', 1],
    saveJob: [saveJob_, 't', 1],
    setJob: [setJob_, 't', 1],
    payday: [payday_, 't', 1],
    grant: [grant_, 't', 1],
    spendFund: [spendFund_, 't', 1],
    saveItem: [saveItem_, 't', 1],
    itemDone: [itemDone_, 't', 1],
    saveStock: [saveStock_, 't', 1],
    findStock: [findStock_, 't', 0],
    // 투자 일지와 국고 회의
    saveLook: [saveLook_, 's', 0],
    tDiary: [tDiary_, 't', 0],
    saveNote: [saveNote_, 't', 1],
    council: [council_, 'a', 0],
    propose: [propose_, 'a', 1],
    vote: [vote_, 's', 1],
    meet: [meet_, 't', 1]
  };
}

function doGet() {
  return out_({ ok: true, data: { app: '모두의 퀴즈타운', v: 5 } });
}
function doPost(e) {
  var b;
  try {
    b = JSON.parse(e.postData.contents);
  } catch (x) {
    return out_({ ok: false, code: 'BAD', error: '요청을 읽을 수 없습니다.' });
  }
  return out_(handle_(b));
}
function out_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

function handle_(b) {
  MEM = {};
  HELD = false;
  var lock = null;
  try {
    var R = routes_(),
      r = Object.prototype.hasOwnProperty.call(R, b.action) ? R[b.action] : null;
    if (!r) throw err_('BAD', '알 수 없는 요청입니다.');
    var me = r[1] ? auth_(b.token) : null;
    if (r[1] === 's' && me.role !== 'student') throw err_('DENY', '학생만 할 수 있습니다.');
    if (r[1] === 't' && me.role !== 'teacher' && me.role !== 'admin') throw err_('DENY', '교사만 할 수 있습니다.');
    if (r[1] === 'm' && me.role !== 'admin') throw err_('DENY', '관리자만 할 수 있습니다.');
    if (r[2] === 1) {
      lock = LockService.getScriptLock();
      if (!lock.tryLock(25000)) {
        lock = null;
        throw err_('BUSY', '접속이 몰려 있습니다. 잠시 뒤 다시 눌러 주세요.');
      }
      HELD = true;
      MEM = {}; // 기다리는 동안 바뀌었을 수 있으니 시트를 새로 읽습니다.
    }
    if (r[2] && me) me = user_(me.uid, true); // 고치기 전에 최신 값으로 다시 읽기
    return { ok: true, data: r[0](b, me) };
  } catch (x) {
    if (x && x.app) return { ok: false, code: x.code, error: x.message };
    try {
      console.error(b && b.action, x && x.stack);
    } catch (y) {}
    return { ok: false, code: 'ERR', error: '서버에서 문제가 생겼습니다. 잠시 뒤 다시 해 주세요.' };
  } finally {
    if (lock) {
      SpreadsheetApp.flush(); // 쓴 내용을 시트에 모두 남긴 뒤에 잠금을 풉니다.
      HELD = false;
      lock.releaseLock();
    }
  }
}
function err_(code, msg) {
  var e = new Error(msg);
  e.app = true;
  e.code = code;
  return e;
}

/* ============ 4. 처음 설정 ============ */
function onOpen() {
  SpreadsheetApp.getUi().createMenu('퀴즈타운').addItem('처음 설정', 'setup').addItem('관리자 코드 보기', 'showAdminCode').addToUi();
}
function setup() {
  Object.keys(TABLES).forEach(function (t) {
    sheet_(t);
  });
  var P = PropertiesService.getScriptProperties();
  if (!P.getProperty('SECRET')) P.setProperty('SECRET', Utilities.getUuid() + Utilities.getUuid());
  if (
    !P.getProperty('ADMIN_CODE') &&
    !rows_('users').some(function (u) {
      return u.role === 'admin';
    })
  )
    P.setProperty('ADMIN_CODE', code_(10));
  Logger.log('관리자 코드: ' + (P.getProperty('ADMIN_CODE') || '이미 사용했습니다'));
}
function showAdminCode() {
  SpreadsheetApp.getUi().alert(
    '관리자 코드',
    PropertiesService.getScriptProperties().getProperty('ADMIN_CODE') || '이미 사용했거나 아직 설정하지 않았습니다.',
    SpreadsheetApp.getUi().ButtonSet.OK
  );
}
function secret_() {
  var s = PropertiesService.getScriptProperties().getProperty('SECRET');
  if (!s) throw err_('SETUP', '서버 설정이 끝나지 않았습니다. 편집기에서 setup을 한 번 실행하세요.');
  return s;
}

/* ============ 5. 시트 읽고 쓰기 ============ */
var MEM = {}; // 요청 한 번 동안만 쓰는 기억
var HELD = false; // 지금 요청이 잠금을 쥐고 있는지
var ZW = '\u200B'; // 숫자·수식으로 바뀌지 않게 앞에 붙이는 보이지 않는 글자
function keys_(t) {
  return Object.keys(TABLES[t][1]);
}
function sheet_(t) {
  var ss = SpreadsheetApp.getActiveSpreadsheet(),
    s = ss.getSheetByName(TABLES[t][0]);
  if (!s) {
    s = ss.insertSheet(TABLES[t][0]);
    var h = keys_(t).map(function (k) {
      return TABLES[t][1][k];
    });
    s.getRange(1, 1, s.getMaxRows(), h.length).setNumberFormat('@');
    s.getRange(1, 1, 1, h.length).setValues([h]).setFontWeight('bold').setBackground('#cfe2d0');
    s.setFrozenRows(1);
  }
  return s;
}
function enc_(v) {
  v = v === null || v === undefined ? '' : String(v);
  return /^[\[{]/.test(v) ? v : /\d|^[=+\-@']|^(true|false)$/i.test(v) ? ZW + v : v;
}
function dec_(v) {
  v = v === null || v === undefined ? '' : String(v);
  return v.charAt(0) === ZW ? v.slice(1) : v;
}
function rows_(t) {
  if (MEM[t]) return MEM[t];
  var s = sheet_(t),
    n = s.getLastRow(),
    ks = keys_(t),
    out = [];
  if (n > 1)
    s.getRange(2, 1, n - 1, ks.length)
      .getValues()
      .forEach(function (r, i) {
        var o = { _r: i + 2 };
        ks.forEach(function (k, j) {
          o[k] = dec_(r[j]);
        });
        out.push(o);
      });
  return (MEM[t] = out);
}
function line_(t, o) {
  return keys_(t).map(function (k) {
    return enc_(o[k]);
  });
}
function add_(t, o) {
  var s = sheet_(t);
  s.appendRow(line_(t, o));
  o._r = s.getLastRow();
  if (MEM[t]) MEM[t].push(o);
  return o;
}
function set_(t, o, p) {
  Object.keys(p).forEach(function (k) {
    o[k] = p[k] === null || p[k] === undefined ? '' : String(p[k]);
  });
  sheet_(t)
    .getRange(o._r, 1, 1, keys_(t).length)
    .setValues([line_(t, o)]);
  if (t === 'users') cache_().remove('u:' + o.uid);
  if (t === 'quizzes') cache_().remove('q:' + o.quizId);
  if (t === 'classes') cache_().remove('c:' + o.classId);
  if (t === 'econ') cache_().remove('e:' + o.classId);
  return o;
}
function find_(t, k, v) {
  var a = rows_(t);
  for (var i = 0; i < a.length; i++) if (a[i][k] === v) return a[i];
  return null;
}
function filter_(t, f) {
  return rows_(t).filter(f);
}
function cache_() {
  return CacheService.getScriptCache();
}
// 자주 읽는 한 줄은 캐시에 두어 시트를 덜 읽습니다.
function cached_(key, sec, make) {
  var c = cache_(),
    v = c.get(key);
  if (v) return JSON.parse(v);
  v = make();
  if (v) {
    var s = JSON.stringify(v);
    if (s.length < 90000) c.put(key, s, sec);
  }
  return v;
}
function user_(uid, fresh) {
  return fresh
    ? find_('users', 'uid', uid)
    : cached_('u:' + uid, 600, function () {
        return find_('users', 'uid', uid);
      });
}
function class_(id) {
  return cached_('c:' + id, 600, function () {
    return find_('classes', 'classId', id);
  });
}
function quiz_(id) {
  return cached_('q:' + id, 600, function () {
    return find_('quizzes', 'quizId', id);
  });
}
function log_(me, act, detail) {
  add_('logs', { at: now_(), who: me ? me.id : '', role: me ? me.role : '', act: act, detail: String(detail || '').slice(0, 300) });
}

/* ============ 6. 공통 도구: 시간, 번호, 입력 검사 ============ */
function now_() {
  return Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd HH:mm:ss');
}
function newId_(p) {
  return p + Utilities.getUuid().replace(/-/g, '').slice(0, 14);
}
function code_(n) {
  // 헷갈리는 글자(0 O 1 I L)를 뺀 코드
  var A = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789',
    h = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, Utilities.getUuid() + Utilities.getUuid()),
    s = '';
  for (var i = 0; i < n; i++) s += A.charAt(((h[i] + 256) % 256) % A.length);
  return s;
}
function str_(v, max, label, need) {
  v =
    v === null || v === undefined
      ? ''
      : String(v)
          .replace(/[\u0000-\u0008\u000B-\u001F\u200B]/g, '')
          .trim();
  if (need && !v) throw err_('INPUT', label + '을(를) 써 주세요.');
  if (v.length > max) throw err_('INPUT', label + '은(는) ' + max + '자까지 쓸 수 있습니다.');
  return v;
}
function int_(v, a, b, d) {
  v = Math.round(Number(v));
  return isFinite(v) ? Math.max(a, Math.min(b, v)) : d;
}
function json_(s, d) {
  try {
    return s ? JSON.parse(s) : d;
  } catch (e) {
    return d;
  }
}
function url_(v, label) {
  v = str_(v, 600, label || '링크');
  if (v && !/^https:\/\/[^\s"'<>]+$/i.test(v)) throw err_('INPUT', '링크는 https:// 로 시작해야 합니다.');
  return v;
}
function limit_(key, max, sec, msg) {
  var c = cache_(),
    n = Number(c.get(key) || 0);
  if (n >= max) throw err_('LIMIT', msg);
  c.put(key, String(n + 1), sec);
}

/* ============ 7. 로그인과 회원 ============ */
function hash_(pw, salt) {
  var k = secret_(),
    h = Utilities.computeHmacSha256Signature(salt + ':' + pw, k);
  for (var i = 0; i < CFG.HASH_ROUNDS; i++) h = Utilities.computeHmacSha256Signature(Utilities.base64Encode(h) + salt, k);
  return Utilities.base64Encode(h);
}
function pwRule_(pw) {
  pw = String(pw || '');
  if (pw.length < 8 || pw.length > 64 || !/\d/.test(pw) || !/\D/.test(pw))
    throw err_('INPUT', '비밀번호는 숫자와 글자를 섞어 8자 이상으로 정해 주세요.');
  return pw;
}
function idRule_(id) {
  id = String(id || '')
    .trim()
    .toLowerCase();
  if (!/^[a-z0-9_-]{4,20}$/.test(id)) throw err_('INPUT', '아이디는 영어 소문자와 숫자로 4~20자여야 합니다.');
  return id;
}
function same_(a, b) {
  a = String(a);
  b = String(b);
  if (a.length !== b.length) return false;
  var d = 0;
  for (var i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}
function sign_(s) {
  return Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(s, secret_())).replace(/=+$/, '');
}
function token_(u) {
  var p = [u.uid, u.ver, Date.now() + CFG.TOKEN_HOURS * 3600000].join('.');
  return p + '.' + sign_(p);
}
function auth_(t) {
  var a = String(t || '').split('.'),
    bad = err_('AUTH', '다시 로그인해 주세요.');
  if (a.length !== 4 || !same_(sign_(a.slice(0, 3).join('.')), a[3]) || Number(a[2]) < Date.now()) throw bad;
  var u = user_(a[0]);
  if (!u || u.status !== '승인' || String(u.ver) !== a[1]) throw bad;
  return u;
}
function newUser_(o, pw) {
  if (find_('users', 'id', o.id)) throw err_('INPUT', '이미 쓰고 있는 아이디입니다.');
  var salt = Utilities.getUuid(),
    u = { uid: newId_('u'), ver: '1', stars: '[]', zones: '[]', at: now_(), salt: salt, hash: hash_(pw, salt) };
  Object.keys(o).forEach(function (k) {
    u[k] = o[k];
  });
  return add_('users', u);
}
function login_(b) {
  var id = String(b.id || '')
      .trim()
      .toLowerCase()
      .slice(0, 40),
    c = cache_(),
    fk = 'f:' + id,
    n = Number(c.get(fk) || 0);
  if (n >= 6) throw err_('LIMIT', '여러 번 틀려 10분 동안 잠갔습니다.');
  var u = find_('users', 'id', id),
    ok = same_(hash_(String(b.pw || ''), u ? u.salt : 'none'), u ? u.hash : 'x');
  if (!u || !ok) {
    c.put(fk, String(n + 1), 600);
    throw err_('AUTH', '아이디나 비밀번호가 맞지 않습니다.');
  }
  if (u.status === '대기')
    throw err_('WAIT', u.role === 'student' ? '선생님이 승인하면 들어올 수 있습니다.' : '관리자가 승인하면 들어올 수 있습니다.');
  if (u.status !== '승인') throw err_('DENY', '사용이 멈춘 계정입니다. 선생님께 문의하세요.');
  c.remove(fk);
  return { token: token_(u), me: pub_(u) };
}
// 화면에 보내도 되는 내 정보만 고릅니다.
function pub_(u) {
  var o = {
    uid: u.uid,
    role: u.role,
    id: u.id,
    nick: u.nick,
    must: u.must === 'Y',
    avatar: json_(u.avatar, null),
    stars: json_(u.stars, []),
    zones: json_(u.zones, [])
  };
  if (u.role === 'student') {
    var c = class_(u.classId),
      g = u.groupId ? find_('groups', 'groupId', u.groupId) : null;
    o.classId = u.classId;
    o.className = c ? c.name : '';
    o.groupId = g ? g.groupId : '';
    o.groupName = g ? g.name : '';
    o.room = room_(u.classId);
    var E = econC_(u.classId);
    o.econ = E.on ? { unit: E.cfg.unit, front: E.cfg.front, cash: Number(acct_(u.uid).cash) } : null;
  }
  return o;
}
function room_(classId) {
  return sign_('room:' + classId).slice(0, 24);
}
function signupTeacher_(b) {
  limit_('su:t', 60, 3600, '가입 신청이 너무 많습니다. 한 시간 뒤 다시 해 주세요.');
  var P = PropertiesService.getScriptProperties(),
    code = str_(b.code, 20, '관리자 코드').toUpperCase(),
    real = P.getProperty('ADMIN_CODE'),
    admin = false;
  if (code) {
    if (!real || !same_(code, real)) throw err_('INPUT', '관리자 코드가 맞지 않습니다.');
    admin = true;
  }
  var u = newUser_(
    {
      id: idRule_(b.id),
      role: admin ? 'admin' : 'teacher',
      nick: str_(b.nick, 10, '표시 이름', true),
      name: str_(b.name, 20, '이름', true),
      school: str_(b.school, 30, '학교', true),
      status: admin ? '승인' : '대기'
    },
    pwRule_(b.pw)
  );
  if (admin) P.deleteProperty('ADMIN_CODE'); // 한 번만 쓸 수 있음
  log_(u, '교사 가입', u.status);
  return { status: u.status };
}
function classByCode_(code) {
  code = String(code || '')
    .trim()
    .toUpperCase();
  var c = /^[A-Z0-9]{6}$/.test(code) ? find_('classes', 'code', code) : null;
  if (!c || c.closed === 'Y') throw err_('INPUT', '참가 코드를 다시 확인해 주세요.');
  return c;
}
function classInfo_(b) {
  limit_('ci', 600, 600, '잠시 뒤 다시 해 주세요.');
  var c = classByCode_(b.code);
  return { name: c.name, open: c.open === 'Y' };
}
function signupStudent_(b) {
  limit_('su:s', 400, 3600, '가입이 몰려 있습니다. 잠시 뒤 다시 해 주세요.');
  var c = classByCode_(b.code);
  if (c.open !== 'Y') throw err_('DENY', '지금은 가입을 받지 않는 학급입니다.');
  if (b.agree !== true) throw err_('INPUT', '개인정보 안내를 확인해 주세요.');
  var u = newUser_(
    {
      id: idRule_(b.id),
      role: 'student',
      nick: str_(b.nick, 8, '별명', true),
      classId: c.classId,
      no: String(int_(b.no, 1, 99, 0) || ''),
      status: c.auto === 'Y' ? '승인' : '대기'
    },
    pwRule_(b.pw)
  );
  if (!u.no) set_('users', u, { no: '' });
  log_(u, '학생 가입', c.name + ' ' + u.status);
  return { status: u.status, className: c.name };
}
function me_(b, me) {
  var o = { me: pub_(me) };
  if (me.role === 'student') {
    o.quizzes = filter_('quizzes', function (q) {
      return q.gone !== 'Y' && q.open === 'Y' && q.classIds.split(',').indexOf(me.classId) >= 0;
    }).map(function (q) {
      var p = find_('progress', 'key', q.quizId + ':' + me.uid);
      return {
        quizId: q.quizId,
        title: q.title,
        n: json_(q.qs, []).length,
        score: p ? Number(p.score) : 0,
        lamps: p ? Number(p.lamps) : 0,
        done: !!p && p.done === 'Y'
      };
    });
    if (me.last.slice(0, 13) !== now_().slice(0, 13)) set_('users', find_('users', 'uid', me.uid), { last: now_() });
  }
  return o;
}
function changePw_(b, me) {
  if (!same_(hash_(String(b.old || ''), me.salt), me.hash)) throw err_('INPUT', '지금 비밀번호가 맞지 않습니다.');
  var salt = Utilities.getUuid();
  set_('users', me, { salt: salt, hash: hash_(pwRule_(b.pw), salt), ver: Number(me.ver) + 1, must: '' });
  log_(me, '비밀번호 변경', '');
  return { token: token_(me) };
}
function saveAvatar_(b, me) {
  var a = b.avatar || {},
    o = {},
    n = json_(me.stars, []).length;
  Object.keys(CFG.AV_MAX).forEach(function (k) {
    o[k] = int_(a[k], 0, CFG.AV_MAX[k], 0);
    var need = CFG.AV_LOCK[k] && CFG.AV_LOCK[k][o[k]];
    if (need && me.role === 'student' && n < need) throw err_('DENY', '별조각 ' + need + '개를 모으면 쓸 수 있는 꾸미기입니다.');
  });
  ['hc', 'tc', 'pc', 'sc', 'ac', 'kc'].forEach(function (k) {
    o[k] = /^#[0-9a-f]{6}$/i.test(a[k]) ? a[k].toLowerCase() : '#27505c';
  });
  o.z = int_(a.z, 88, 112, 100);
  o.w = int_(a.w, 88, 114, 100);
  var p = { avatar: JSON.stringify(o) };
  if (b.nick !== undefined) p.nick = str_(b.nick, me.role === 'student' ? 8 : 10, '별명', true);
  set_('users', me, p);
  return { avatar: o, nick: me.nick };
}
function saveWorld_(b, me) {
  // 별조각과 발견한 구역은 더하기만 됩니다.
  function merge(old, add, max) {
    var s = {};
    old.concat(Array.isArray(add) ? add : []).forEach(function (v) {
      v = Number(v);
      if (v === Math.floor(v) && v >= 0 && v < max) s[v] = 1;
    });
    return Object.keys(s).map(Number);
  }
  var st = merge(json_(me.stars, []), b.stars, CFG.STARS),
    zo = merge(json_(me.zones, []), b.zones, CFG.ZONES);
  set_('users', me, { stars: JSON.stringify(st), zones: JSON.stringify(zo) });
  return { stars: st, zones: zo, pay: me.role === 'student' ? starPay_(me, st.length) : 0 };
}

/* ============ 8. 같은 마을에 있는 친구 위치와 알림 (캐시만 사용) ============ */
function sync_(b, me) {
  var room = me.role === 'student' ? me.classId : String(b.classId || '');
  if (me.role !== 'student') own_(me, room);
  var c = cache_(),
    rk = 'r:' + room,
    ids = json_(c.get(rk), []);
  if (b.x !== undefined && !b.off) {
    c.put(
      'p:' + room + ':' + me.uid,
      JSON.stringify({
        u: me.uid,
        n: me.nick,
        r: me.role === 'student' ? 0 : 1,
        g: me.groupId || '',
        a: json_(me.avatar, null),
        x: int_(b.x, 0, 9999, 0),
        y: int_(b.y, 0, 9999, 0),
        d: int_(b.d, 0, 3, 0),
        s: int_(b.s, 0, 20, 0),
        t: Date.now()
      }),
      25
    );
    if (ids.indexOf(me.uid) < 0) {
      ids.push(me.uid);
      c.put(rk, JSON.stringify(ids.slice(-120)), 21600);
    }
  }
  var got = ids.length
      ? c.getAll(
          ids.map(function (i) {
            return 'p:' + room + ':' + i;
          })
        )
      : {},
    list = [];
  Object.keys(got).forEach(function (k) {
    var p = json_(got[k], null);
    if (p && p.u !== me.uid) list.push(p);
  });
  return { list: list, notice: json_(c.get('n:' + room), null) };
}
function notice_(b, me) {
  own_(me, b.classId);
  var n = { id: newId_('n'), text: str_(b.text, 80, '알림'), by: me.nick };
  if (b.gather) {
    n.x = int_(b.x, 0, 9999, 0);
    n.y = int_(b.y, 0, 9999, 0);
  }
  if (!n.text && !b.gather) throw err_('INPUT', '알림을 써 주세요.');
  cache_().put('n:' + b.classId, JSON.stringify(n), 90);
  return n;
}

/* ============ 9. 퀴즈: 정답은 학생 화면으로 보내지 않고 서버에서 채점 ============ */
function norm_(s) {
  return String(s).replace(/\s+/g, '').toLowerCase();
}
function check_(q, v) {
  return q.t === 'ox'
    ? v === q.a
    : q.t === 'short'
      ? !!norm_(v) &&
        String(q.a)
          .split('/')
          .some(function (a) {
            return norm_(a) === norm_(v);
          })
      : Number(v) === Number(q.a);
}
function ansText_(q) {
  return q.t === 'ox' || q.t === 'short' ? q.a : q.o[q.a];
}
function quizFor_(me, id) {
  var q = quiz_(String(id || ''));
  if (!q || q.gone === 'Y') throw err_('INPUT', '없는 퀴즈입니다.');
  if (me.role === 'student' ? q.open !== 'Y' || q.classIds.split(',').indexOf(me.classId) < 0 : me.role !== 'admin' && q.teacherId !== me.uid)
    throw err_('DENY', '열려 있지 않은 퀴즈입니다.');
  return q;
}
function quizStart_(b, me) {
  var q = quizFor_(me, b.quizId),
    qs = json_(q.qs, []),
    res = {},
    sec = 0,
    score = 0;
  if (me.role === 'student') {
    var key = q.quizId + ':' + me.uid,
      p = find_('progress', 'key', key);
    if (!p)
      p = add_('progress', {
        key: key,
        quizId: q.quizId,
        uid: me.uid,
        classId: me.classId,
        score: '0',
        lamps: '0',
        done: '',
        sec: '0',
        data: '{}',
        at: now_()
      });
    else if (b.again && p.done === 'Y') set_('progress', p, { score: 0, lamps: 0, done: '', sec: 0, data: '{}', at: now_() });
    var d = json_(p.data, {});
    sec = Number(p.sec);
    score = Number(p.score);
    qs.forEach(function (x) {
      var r = d[x.id];
      if (r) res[x.id] = r.end ? { n: r.n, ok: r.ok, end: true, w: r.w, a: ansText_(x), x: x.x } : { n: r.n, w: r.w, h: x.h };
    });
  }
  return {
    quizId: q.quizId,
    title: q.title,
    wide: q.wide === 'Y',
    res: res,
    sec: sec,
    score: score,
    qs: qs.map(function (x) {
      return { id: x.id, t: x.t, q: x.q, o: x.o };
    })
  };
}
function answer_(b, me) {
  var q = quizFor_(me, b.quizId),
    x = json_(q.qs, []).filter(function (y) {
      return y.id === b.qid;
    })[0];
  if (!x) throw err_('INPUT', '없는 문제입니다.');
  var v = str_(b.v, 100, '답', true),
    p = null,
    d = {},
    r;
  if (me.role === 'student') {
    p = find_('progress', 'key', q.quizId + ':' + me.uid);
    if (!p) throw err_('INPUT', '퀴즈를 먼저 시작해 주세요.');
    d = json_(p.data, {});
  } else d[x.id] = { n: int_(b.n, 0, 1, 0), w: [] }; // 교사의 시험 삼아 풀기: 저장하지 않음
  r = d[x.id] || { n: 0, w: [] };
  if (r.end) throw err_('INPUT', '이미 푼 문제입니다.');
  var ok = check_(x, v);
  r.n++;
  if (!ok) r.w.push(v.slice(0, 40));
  if (ok || r.n >= 2 || x.t === 'ox') {
    r.end = true;
    r.ok = ok;
    r.p = ok ? (r.n === 1 ? 100 : 50) : 0;
  }
  d[x.id] = r;
  var ks = Object.keys(d),
    score = ks.reduce(function (s, k) {
      return s + (d[k].p || 0);
    }, 0),
    lamps = ks.filter(function (k) {
      return d[k].end;
    }).length;
  if (p)
    set_('progress', p, {
      data: JSON.stringify(d),
      score: score,
      lamps: lamps,
      sec: int_(b.sec, Number(p.sec) || 0, 86400, Number(p.sec) || 0),
      at: now_()
    });
  return r.end
    ? { end: true, ok: ok, p: r.p, n: r.n, w: r.w, a: ansText_(x), x: x.x, score: score }
    : { end: false, ok: false, n: r.n, w: r.w, h: x.h };
}
function quizFinish_(b, me) {
  var q = quizFor_(me, b.quizId),
    p = find_('progress', 'key', q.quizId + ':' + me.uid),
    qs = json_(q.qs, []);
  var d = p ? json_(p.data, {}) : {};
  if (
    !p ||
    qs.some(function (x) {
      return !d[x.id] || !d[x.id].end;
    })
  )
    throw err_('INPUT', '아직 켜지 않은 등불이 있습니다.');
  if (p.done !== 'Y') set_('progress', p, { done: 'Y', sec: int_(b.sec, 0, 86400, 0), at: now_() });
  var pay = reward_(me.classId, function (cfg) {
    // 퀴즈마다 한 번만, 점수에 비례해서
    return [{ uid: me.uid, amt: Math.round((Number(p.score) / (qs.length * 100)) * cfg.quiz), memo: '퀴즈 완주: ' + q.title, ref: q.quizId }];
  });
  return {
    pay: pay[me.uid] || 0,
    score: Number(p.score),
    sec: Number(p.sec),
    first: qs.filter(function (x) {
      return d[x.id].ok && d[x.id].n === 1;
    }).length,
    n: qs.length,
    review: qs
      .filter(function (x) {
        return !(d[x.id].ok && d[x.id].n === 1);
      })
      .map(function (x) {
        return { q: x.q, a: ansText_(x), x: x.x };
      })
  };
}

/* ============ 10. 미션 교실: 미션, 제출, 랭킹, 모둠 대화, 도움 요청 ============ */
function latest_(classId) {
  // 모둠별·미션별 가장 최근 제출
  var m = {};
  filter_('subs', function (s) {
    return s.classId === classId;
  }).forEach(function (s) {
    m[s.groupId + ':' + s.missionId] = s;
  });
  return m;
}
function missions_(b, me) {
  var last = latest_(me.classId),
    all = filter_('missions', function (m) {
      return m.classId === me.classId && m.gone !== 'Y' && m.open === 'Y';
    });
  return {
    groupId: me.groupId,
    list: all.map(function (m) {
      var s = last[me.groupId + ':' + m.missionId],
        pre = m.after
          ? all.filter(function (x) {
              return x.missionId === m.after;
            })[0]
          : null,
        ps = pre ? last[me.groupId + ':' + pre.missionId] : null;
      return {
        missionId: m.missionId,
        title: m.title,
        desc: m.desc,
        type: m.type,
        links: json_(m.links, []),
        points: Number(m.points),
        due: m.due,
        late: !!m.due && m.due < now_().slice(0, 16),
        lock: pre && (!ps || ps.status !== '승인') ? pre.title : '',
        state: s ? s.status : '대기',
        score: s ? Number(s.score) || 0 : 0,
        memo: s ? s.memo : '',
        by: s ? s.nick : '',
        at: s ? s.at : ''
      };
    })
  };
}
function submit_(b, me) {
  if (!me.groupId) throw err_('DENY', '모둠이 아직 없습니다. 선생님께 모둠을 정해 달라고 하세요.');
  var m = missions_(b, me).list.filter(function (x) {
    return x.missionId === b.missionId;
  })[0];
  if (!m) throw err_('INPUT', '없는 미션입니다.');
  if (m.lock) throw err_('DENY', "'" + m.lock + "' 미션을 먼저 끝내야 합니다.");
  if (m.late) throw err_('DENY', '마감이 지났습니다.');
  if (m.state === '검수대기' || m.state === '승인') throw err_('DENY', '이미 제출한 미션입니다.');
  limit_('sb:' + me.uid, 10, 300, '제출이 너무 잦습니다. 5분 뒤 다시 해 주세요.');
  var text = str_(b.text, 5000, '내용'),
    link = url_(b.link),
    f = b.file,
    s = {
      subId: newId_('s'),
      missionId: m.missionId,
      classId: me.classId,
      groupId: me.groupId,
      uid: me.uid,
      nick: me.nick,
      text: text,
      link: link,
      did: str_(b.did, 100, '내가 한 일', true),
      status: '검수대기',
      score: '',
      memo: '',
      at: now_()
    };
  if (f) {
    var name = str_(f.name, 80, '파일 이름', true).replace(/[\\\/:*?"<>|]/g, '_'),
      ext = name.split('.').pop().toLowerCase(),
      data = String(f.data || '');
    if (CFG.FILE_EXT.indexOf(ext) < 0) throw err_('INPUT', '올릴 수 없는 파일 형식입니다.');
    if (data.length * 0.75 > CFG.FILE_MB * 1048576)
      throw err_('INPUT', '파일은 ' + CFG.FILE_MB + 'MB까지 올릴 수 있습니다. 큰 파일은 링크로 내 주세요.');
    var mime = /^[\w.+-]+\/[\w.+-]+$/.test(f.mime) ? f.mime : 'application/octet-stream';
    s.fileId = folder_(me)
      .createFile(Utilities.newBlob(Utilities.base64Decode(data), mime, me.nick + '_' + name))
      .getId();
    s.fileName = name; // 공유하지 않음: 교사가 앱에서만 열람
  }
  if (!text && !link && !s.fileId) throw err_('INPUT', '낼 내용이 없습니다.');
  add_('subs', s);
  log_(me, '미션 제출', m.title);
  return { state: '검수대기' };
}
function folder_(me) {
  var P = PropertiesService.getScriptProperties(),
    id = P.getProperty('FOLDER'),
    root;
  try {
    root = id ? DriveApp.getFolderById(id) : null;
  } catch (e) {
    root = null;
  }
  if (!root) {
    root = DriveApp.createFolder('퀴즈타운 제출물');
    P.setProperty('FOLDER', root.getId());
  }
  function sub(p, n) {
    var it = p.getFoldersByName(n);
    return it.hasNext() ? it.next() : p.createFolder(n);
  }
  var g = find_('groups', 'groupId', me.groupId);
  return sub(sub(root, class_(me.classId).name), g ? g.name : '모둠 없음');
}
function ranking_(b, me) {
  var id = me.role === 'student' ? me.classId : String(b.classId || '');
  if (me.role !== 'student') own_(me, id);
  return cached_('rk:' + id, 15, function () {
    var sc = {},
      dn = {},
      lp = {},
      who = {};
    filter_('subs', function (s) {
      return s.classId === id && s.status === '승인';
    }).forEach(function (s) {
      sc[s.groupId] = (sc[s.groupId] || 0) + (Number(s.score) || 0);
      dn[s.groupId] = (dn[s.groupId] || 0) + 1;
    });
    filter_('users', function (u) {
      return u.classId === id && u.status === '승인';
    }).forEach(function (u) {
      who[u.uid] = u.groupId;
    });
    filter_('progress', function (p) {
      return p.classId === id;
    }).forEach(function (p) {
      var g = who[p.uid];
      if (g) lp[g] = (lp[g] || 0) + Number(p.lamps);
    });
    return {
      list: filter_('groups', function (g) {
        return g.classId === id;
      })
        .map(function (g) {
          return { groupId: g.groupId, name: g.name, score: sc[g.groupId] || 0, done: dn[g.groupId] || 0, lamps: lp[g.groupId] || 0 };
        })
        .sort(function (a, c) {
          return c.score - a.score || c.lamps - a.lamps;
        })
    };
  });
}
function chatOf_(gid) {
  return (
    cached_('ch:' + gid, 60, function () {
      return filter_('chats', function (c) {
        return c.groupId === gid;
      })
        .slice(-60)
        .map(function (c) {
          return { at: c.at, u: c.uid, n: c.nick, t: c.text };
        });
    }) || []
  );
}
function chatList_(b, me) {
  var gid = me.role === 'student' ? me.groupId : String(b.groupId || '');
  if (!gid) return { list: [], members: [] };
  if (me.role !== 'student') {
    var g = find_('groups', 'groupId', gid);
    own_(me, g ? g.classId : '');
  }
  return { list: chatOf_(gid) };
}
function chatSend_(b, me) {
  if (!me.groupId) throw err_('DENY', '모둠이 아직 없습니다.');
  limit_('cs:' + me.uid, 20, 60, '조금 천천히 보내 주세요.');
  var t = str_(b.text, 200, '내용', true),
    l = chatOf_(me.groupId),
    at = now_();
  add_('chats', { at: at, classId: me.classId, groupId: me.groupId, uid: me.uid, nick: me.nick, text: t });
  l.push({ at: at, u: me.uid, n: me.nick, t: t });
  l = l.slice(-60);
  cache_().put('ch:' + me.groupId, JSON.stringify(l), 60);
  return { list: l };
}
function ask_(b, me) {
  limit_('as:' + me.uid, 5, 600, '질문은 10분에 5개까지 보낼 수 있습니다.');
  add_('asks', { askId: newId_('a'), classId: me.classId, uid: me.uid, nick: me.nick, text: str_(b.text, 300, '질문', true), reply: '', at: now_() });
  return myAsks_(b, me);
}
function askPub_(a) {
  return { askId: a.askId, nick: a.nick, text: a.text, reply: a.reply, at: a.at };
}
function myAsks_(b, me) {
  return {
    list: filter_('asks', function (a) {
      return a.uid === me.uid;
    })
      .slice(-10)
      .reverse()
      .map(askPub_)
  };
}

/* ============ 11. 교사: 학급, 학생, 모둠 ============ */
function own_(me, classId) {
  // 내 학급인지 확인 (관리자는 모두)
  var c = classId ? class_(String(classId)) : null;
  if (!c || (me.role !== 'admin' && c.teacherId !== me.uid)) throw err_('DENY', '내 학급이 아닙니다.');
  return c;
}
function myClasses_(me) {
  return filter_('classes', function (c) {
    return c.closed !== 'Y' && (me.role === 'admin' || c.teacherId === me.uid);
  });
}
function tHome_(b, me) {
  var cs = myClasses_(me),
    ids = cs.map(function (c) {
      return c.classId;
    }),
    us = filter_('users', function (u) {
      return u.role === 'student' && ids.indexOf(u.classId) >= 0;
    });
  return {
    me: pub_(me),
    classes: cs.map(function (c) {
      return {
        classId: c.classId,
        name: c.name,
        code: c.code,
        open: c.open === 'Y',
        auto: c.auto === 'Y',
        room: room_(c.classId),
        n: us.filter(function (u) {
          return u.classId === c.classId && u.status === '승인';
        }).length,
        wait: us.filter(function (u) {
          return u.classId === c.classId && u.status === '대기';
        }).length
      };
    }),
    quizzes: filter_('quizzes', function (q) {
      return q.gone !== 'Y' && (me.role === 'admin' || q.teacherId === me.uid);
    }).map(function (q) {
      return {
        quizId: q.quizId,
        title: q.title,
        n: json_(q.qs, []).length,
        open: q.open === 'Y',
        wide: q.wide === 'Y',
        classIds: q.classIds ? q.classIds.split(',') : []
      };
    }),
    todo: {
      subs: filter_('subs', function (s) {
        return s.status === '검수대기' && ids.indexOf(s.classId) >= 0;
      }).length,
      asks: filter_('asks', function (a) {
        return !a.reply && ids.indexOf(a.classId) >= 0;
      }).length,
      econ:
        filter_('buys', function (x) {
          return x.status === '사용신청' && ids.indexOf(x.classId) >= 0;
        }).length +
        us.filter(function (u) {
          return u.status === '승인' && acct_(u.uid).want;
        }).length,
      teachers:
        me.role === 'admin'
          ? filter_('users', function (u) {
              return u.role === 'teacher' && u.status === '대기';
            }).length
          : 0
    }
  };
}
function saveClass_(b, me) {
  var p = { name: str_(b.name, 20, '학급 이름', true), open: b.open ? 'Y' : 'N', auto: b.auto ? 'Y' : 'N' },
    c;
  if (b.classId) {
    own_(me, b.classId);
    c = find_('classes', 'classId', b.classId);
    if (b.close) p.closed = 'Y';
    if (b.newCode) p.code = freeCode_();
    set_('classes', c, p);
  } else {
    p.classId = newId_('c');
    p.code = freeCode_();
    p.teacherId = me.uid;
    p.at = now_();
    c = add_('classes', p);
  }
  log_(me, '학급 저장', c.name);
  return { classId: c.classId, code: c.code };
}
function freeCode_() {
  for (var i = 0; i < 20; i++) {
    var c = code_(6);
    if (!find_('classes', 'code', c)) return c;
  }
  throw err_('ERR', '코드를 만들지 못했습니다.');
}
function classDetail_(b, me) {
  var c = own_(me, b.classId);
  return {
    classId: c.classId,
    groups: filter_('groups', function (g) {
      return g.classId === c.classId;
    }).map(function (g) {
      return { groupId: g.groupId, name: g.name };
    }),
    students: filter_('users', function (u) {
      return u.role === 'student' && u.classId === c.classId && u.status !== '삭제';
    })
      .map(function (u) {
        return {
          uid: u.uid,
          id: u.id,
          nick: u.nick,
          no: u.no,
          status: u.status,
          groupId: u.groupId,
          last: u.last,
          stars: json_(u.stars, []).length,
          avatar: json_(u.avatar, null)
        };
      })
      .sort(function (x, y) {
        return (Number(x.no) || 999) - (Number(y.no) || 999);
      })
  };
}
function setStudent_(b, me) {
  var ids = (Array.isArray(b.uids) ? b.uids : [b.uid]).slice(0, 100),
    out = [];
  ids.forEach(function (id) {
    var u = find_('users', 'uid', String(id));
    if (!u || u.role !== 'student') throw err_('INPUT', '없는 학생입니다.');
    own_(me, u.classId);
    if (b.op === 'approve') set_('users', u, { status: '승인' });
    else if (b.op === 'block') set_('users', u, { status: '멈춤', ver: Number(u.ver) + 1 });
    else if (b.op === 'group') {
      var g = b.groupId ? find_('groups', 'groupId', b.groupId) : null;
      if (b.groupId && (!g || g.classId !== u.classId)) throw err_('INPUT', '없는 모둠입니다.');
      set_('users', u, { groupId: g ? g.groupId : '' });
    } else if (b.op === 'resetPw') {
      var pw = temp_(),
        salt = Utilities.getUuid();
      set_('users', u, { salt: salt, hash: hash_(pw, salt), ver: Number(u.ver) + 1, must: 'Y' });
      out.push({ id: u.id, nick: u.nick, pw: pw });
    } else if (b.op === 'delete')
      set_('users', u, {
        status: '삭제',
        id: '삭제-' + u.uid,
        nick: '삭제한 학생',
        name: '',
        no: '',
        salt: '',
        hash: '',
        avatar: '',
        groupId: '',
        ver: Number(u.ver) + 1
      });
    else throw err_('INPUT', '알 수 없는 작업입니다.');
  });
  log_(me, '학생 ' + b.op, ids.length + '명');
  return { list: out };
}
function temp_() {
  return code_(6).toLowerCase() + int_(Math.random() * 90 + 10, 10, 99, 37);
}
function bulkStudents_(b, me) {
  // 번호만으로 계정을 한꺼번에 만들고 임시 비밀번호를 한 번만 보여 줌
  var c = own_(me, b.classId),
    a = int_(b.from, 1, 99, 1),
    z = int_(b.to, 1, 99, 0),
    out = [];
  if (z < a || z - a > 39) throw err_('INPUT', '한 번에 40명까지 만들 수 있습니다.');
  for (var i = a; i <= z; i++) {
    var id = c.code.toLowerCase() + ('0' + i).slice(-2);
    if (find_('users', 'id', id)) continue;
    var pw = temp_();
    newUser_({ id: id, role: 'student', nick: i + '번', classId: c.classId, no: String(i), status: '승인', must: 'Y' }, pw);
    out.push({ id: id, nick: i + '번', pw: pw });
  }
  log_(me, '학생 계정 만들기', out.length + '명');
  return { list: out };
}
function saveGroups_(b, me) {
  // 이름을 넘기면 만들고, n을 넘기면 승인된 학생을 고르게 섞어 나눔
  var c = own_(me, b.classId),
    have = filter_('groups', function (g) {
      return g.classId === c.classId;
    });
  if (b.name) add_('groups', { groupId: newId_('g'), classId: c.classId, name: str_(b.name, 12, '모둠 이름', true) });
  if (b.rename) {
    var g = have.filter(function (x) {
      return x.groupId === b.rename;
    })[0];
    if (!g) throw err_('INPUT', '없는 모둠입니다.');
    set_('groups', g, { name: str_(b.to, 12, '모둠 이름', true) });
  }
  if (b.n) {
    var n = int_(b.n, 2, 10, 6);
    while (have.length < n) have.push(add_('groups', { groupId: newId_('g'), classId: c.classId, name: have.length + 1 + '모둠' }));
    var us = filter_('users', function (u) {
      return u.role === 'student' && u.classId === c.classId && u.status === '승인';
    });
    for (var i = us.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1)),
        t = us[i];
      us[i] = us[j];
      us[j] = t;
    }
    us.forEach(function (u, k) {
      set_('users', u, { groupId: have[k % n].groupId });
    });
  }
  log_(me, '모둠 저장', c.name);
  return classDetail_(b, me);
}

/* ============ 12. 교사: 퀴즈 ============ */
function getQuiz_(b, me) {
  var q = quizFor_(me, b.quizId);
  return {
    quizId: q.quizId,
    title: q.title,
    wide: q.wide === 'Y',
    open: q.open === 'Y',
    classIds: q.classIds ? q.classIds.split(',') : [],
    qs: json_(q.qs, [])
  };
}
function cleanQ_(q, i) {
  var L = i + 1 + '번 문제: ',
    t = q.t,
    o = (Array.isArray(q.o) ? q.o : [])
      .map(function (s) {
        return str_(s, 200, '보기');
      })
      .filter(String),
    a = q.a;
  if (['ox', 'mc', 'short', 'find'].indexOf(t) < 0) throw err_('INPUT', L + '유형을 고르세요.');
  if (t === 'ox') {
    o = [];
    if (a !== 'O' && a !== 'X') throw err_('INPUT', L + '정답은 O 또는 X입니다.');
  } else if (t === 'short') {
    o = [];
    a = str_(a, 100, '정답');
    if (!norm_(a.replace(/\//g, ''))) throw err_('INPUT', L + '정답을 쓰세요.');
  } else {
    if (o.length < 2 || o.length > 8) throw err_('INPUT', L + '보기나 문장은 2~8개여야 합니다.');
    a = Number(a);
    if (a !== Math.floor(a) || a < 0 || a >= o.length) throw err_('INPUT', L + '정답 번호를 확인하세요.');
  }
  return {
    id: /^[\w-]{1,20}$/.test(q.id) ? q.id : newId_('q'),
    t: t,
    q: str_(q.q, 600, L + '문제', true),
    o: o,
    a: a,
    h: str_(q.h, 200, '힌트'),
    x: str_(q.x, 400, '해설')
  };
}
function saveQuiz_(b, me) {
  var qs = (Array.isArray(b.qs) ? b.qs : []).map(cleanQ_),
    seen = {};
  if (qs.length < CFG.MIN_Q || qs.length > CFG.MAX_Q) throw err_('INPUT', '문제는 ' + CFG.MIN_Q + '~' + CFG.MAX_Q + '개여야 합니다.');
  qs.forEach(function (q) {
    if (seen[q.id]) q.id = newId_('q');
    seen[q.id] = 1;
  });
  var js = JSON.stringify(qs);
  if (js.length > 45000) throw err_('INPUT', '글이 너무 깁니다. 퀴즈를 둘로 나눠 주세요.');
  var ids = (b.classIds || []).map(function (c) {
      own_(me, c);
      return c;
    }),
    p = {
      title: str_(b.title, 40, '퀴즈 제목', true),
      classIds: ids.join(','),
      open: b.open ? 'Y' : 'N',
      wide: b.wide ? 'Y' : 'N',
      qs: js,
      at: now_()
    },
    q;
  if (b.quizId) {
    quizFor_(me, b.quizId);
    q = set_('quizzes', find_('quizzes', 'quizId', b.quizId), p);
  } else {
    p.quizId = newId_('z');
    p.teacherId = me.uid;
    q = add_('quizzes', p);
  }
  log_(me, '퀴즈 저장', q.title);
  return { quizId: q.quizId };
}
function setQuiz_(b, me) {
  var q = find_('quizzes', 'quizId', String(b.quizId));
  if (!q || (me.role !== 'admin' && q.teacherId !== me.uid)) throw err_('DENY', '내 퀴즈가 아닙니다.');
  set_('quizzes', q, b.op === 'delete' ? { gone: 'Y', open: 'N' } : b.op === 'restore' ? { gone: '' } : { open: b.op === 'open' ? 'Y' : 'N' });
  log_(me, '퀴즈 ' + b.op, q.title);
  return {};
}
function quizStats_(b, me) {
  var q = quizFor_(me, b.quizId),
    qs = json_(q.qs, []),
    ids = b.classId
      ? [own_(me, b.classId).classId]
      : myClasses_(me).map(function (c) {
          return c.classId;
        }),
    us = {};
  filter_('users', function (u) {
    return u.role === 'student' && u.status !== '삭제' && ids.indexOf(u.classId) >= 0;
  }).forEach(function (u) {
    us[u.uid] = u;
  });
  var ps = filter_('progress', function (p) {
    return p.quizId === q.quizId && us[p.uid];
  }).map(function (p) {
    p.d = json_(p.data, {});
    return p;
  });
  return {
    title: q.title,
    qs: qs.map(function (x) {
      var n = 0,
        ok = 0,
        w = {};
      ps.forEach(function (p) {
        var r = p.d[x.id];
        if (!r || !r.end) return;
        n++;
        if (r.ok && r.n === 1) ok++;
        r.w.forEach(function (v) {
          v = x.t === 'mc' || x.t === 'find' ? x.o[v] : v;
          w[v] = (w[v] || 0) + 1;
        });
      });
      var bad = Object.keys(w).sort(function (a, c) {
        return w[c] - w[a];
      })[0];
      return { q: x.q, t: x.t, n: n, ok: ok, bad: bad || '', badN: bad ? w[bad] : 0 };
    }),
    students: ps
      .map(function (p) {
        return {
          no: us[p.uid].no,
          nick: us[p.uid].nick,
          lamps: Number(p.lamps),
          score: Number(p.score),
          sec: Number(p.sec),
          done: p.done === 'Y',
          at: p.at
        };
      })
      .sort(function (a, c) {
        return (Number(a.no) || 999) - (Number(c.no) || 999);
      }),
    total: Object.keys(us).filter(function (k) {
      return us[k].status === '승인' && q.classIds.split(',').indexOf(us[k].classId) >= 0;
    }).length
  };
}

/* ============ 13. 교사: 미션과 검수, 기존 '미션 교실'에서 가져오기 ============ */
function tMissions_(b, me) {
  var c = own_(me, b.classId),
    last = latest_(c.classId),
    gs = filter_('groups', function (g) {
      return g.classId === c.classId;
    });
  return {
    groups: gs.length,
    list: filter_('missions', function (m) {
      return m.classId === c.classId && m.gone !== 'Y';
    }).map(function (m) {
      var st = gs.map(function (g) {
        var s = last[g.groupId + ':' + m.missionId];
        return s ? s.status : '대기';
      });
      return {
        missionId: m.missionId,
        title: m.title,
        desc: m.desc,
        type: m.type,
        links: json_(m.links, []),
        points: Number(m.points),
        due: m.due,
        after: m.after,
        open: m.open === 'Y',
        src: m.src ? true : false,
        ok: st.filter(function (s) {
          return s === '승인';
        }).length,
        wait: st.filter(function (s) {
          return s === '검수대기';
        }).length
      };
    })
  };
}
function due_(v) {
  v = String(v || '')
    .trim()
    .replace('T', ' ')
    .slice(0, 16);
  if (v && !/^\d{4}-\d\d-\d\d \d\d:\d\d$/.test(v)) throw err_('INPUT', '마감 날짜를 확인하세요.');
  return v;
}
function saveMission_(b, me) {
  var c = own_(me, b.classId),
    p = {
      title: str_(b.title, 60, '미션 제목', true),
      desc: str_(b.desc, 1500, '설명'),
      type: CFG.MISSION_TYPES.indexOf(b.type) >= 0 ? b.type : '텍스트입력형',
      points: int_(b.points, 0, 1000, 100),
      due: due_(b.due),
      open: b.open ? 'Y' : 'N',
      after: '',
      links: JSON.stringify(
        (Array.isArray(b.links) ? b.links : [])
          .slice(0, 6)
          .map(function (l) {
            return { k: CFG.LINK_KINDS.indexOf(l.k) >= 0 ? l.k : '링크', u: url_(l.u) };
          })
          .filter(function (l) {
            return l.u;
          })
      )
    },
    m = b.missionId ? find_('missions', 'missionId', b.missionId) : null;
  if (b.missionId && (!m || m.classId !== c.classId)) throw err_('INPUT', '없는 미션입니다.');
  if (b.after) {
    // 앞 미션이 돌고 돌아 자기 자신을 가리키지 않는지 확인
    var x = find_('missions', 'missionId', b.after),
      hop = 0;
    for (var y = x; y; y = y.after ? find_('missions', 'missionId', y.after) : null)
      if (++hop > 30 || (m && y.missionId === m.missionId)) throw err_('INPUT', '먼저 할 미션이 서로 맞물려 있습니다.');
    if (!x || x.classId !== c.classId) throw err_('INPUT', '먼저 할 미션을 다시 고르세요.');
    p.after = b.after;
  }
  if (m) set_('missions', m, p);
  else {
    p.missionId = newId_('m');
    p.classId = c.classId;
    p.at = now_();
    m = add_('missions', p);
  }
  log_(me, '미션 저장', m.title);
  return { missionId: m.missionId };
}
function setMission_(b, me) {
  var m = find_('missions', 'missionId', String(b.missionId));
  if (!m) throw err_('INPUT', '없는 미션입니다.');
  own_(me, m.classId);
  set_('missions', m, b.op === 'delete' ? { gone: 'Y' } : b.op === 'restore' ? { gone: '' } : { open: b.op === 'open' ? 'Y' : 'N' });
  log_(me, '미션 ' + b.op, m.title);
  return {};
}
function importMissions_(b, me) {
  // 기존 '미션 교실' 서버의 조회 기능만 부릅니다. 기존 자료는 바꾸지 않습니다.
  var c = own_(me, b.classId),
    u = String(b.url || '').trim(),
    code = String(b.code || '')
      .trim()
      .toUpperCase();
  if (!/^https:\/\/script\.google\.com\/macros\/s\/[\w-]{20,}\/exec$/.test(u)) throw err_('INPUT', "'미션 교실'의 웹앱 주소(…/exec)를 확인하세요.");
  if (!/^[A-Z0-9]{4,10}$/.test(code)) throw err_('INPUT', '참가 코드를 확인하세요.');
  function get(q) {
    var r;
    try {
      r = JSON.parse(
        UrlFetchApp.fetch(
          u +
            '?' +
            Object.keys(q)
              .map(function (k) {
                return k + '=' + encodeURIComponent(q[k]);
              })
              .join('&'),
          { muteHttpExceptions: true }
        ).getContentText()
      );
    } catch (e) {
      throw err_('INPUT', "'미션 교실' 서버가 응답하지 않습니다.");
    }
    if (!r || !r.success) throw err_('INPUT', "'미션 교실'에서 그 참가 코드를 찾지 못했습니다.");
    return r.data;
  }
  var k = get({ action: 'verifyClassCode', code: code }),
    ms = get({ action: 'getMissions', classId: k['반ID'] }) || [],
    gs = get({ action: 'getClassGroups', classId: k['반ID'] }) || [],
    nm = 0,
    ng = 0;
  ms.slice(0, 100).forEach(function (m) {
    var src = 'mc:' + m['미션ID'];
    if (
      rows_('missions').some(function (x) {
        return x.src === src && x.classId === c.classId;
      })
    )
      return;
    var due = String(m['마감일시'] || '')
        .replace('T', ' ')
        .slice(0, 16),
      l = String(m['첨부예시링크'] || '').trim();
    add_('missions', {
      missionId: newId_('m'),
      classId: c.classId,
      title: str_(String(m['제목'] || '제목 없음').slice(0, 60), 60, '제목'),
      desc: str_(String(m['설명'] || '').slice(0, 1500), 1500, '설명'),
      type: CFG.MISSION_TYPES.indexOf(m['과제유형']) >= 0 ? m['과제유형'] : '텍스트입력형',
      links: JSON.stringify(/^https:\/\/[^\s"'<>]+$/i.test(l) ? [{ k: '링크', u: l.slice(0, 600) }] : []),
      points: int_(m['배점'], 0, 1000, 100),
      due: /^\d{4}-\d\d-\d\d \d\d:\d\d$/.test(due) ? due : '',
      after: '',
      open: 'N',
      src: src,
      at: now_()
    });
    nm++;
  });
  gs.slice(0, 20).forEach(function (g) {
    var n = str_(String(g['모둠명'] || '').slice(0, 12), 12, '모둠');
    if (
      !n ||
      rows_('groups').some(function (x) {
        return x.classId === c.classId && x.name === n;
      })
    )
      return;
    add_('groups', { groupId: newId_('g'), classId: c.classId, name: n });
    ng++;
  });
  log_(me, '미션 교실에서 가져오기', nm + '개');
  return { from: String(k['반이름'] || ''), missions: nm, groups: ng };
}
function reviews_(b, me) {
  var c = own_(me, b.classId),
    ms = {},
    gs = {};
  rows_('missions').forEach(function (m) {
    ms[m.missionId] = m;
  });
  rows_('groups').forEach(function (g) {
    gs[g.groupId] = g.name;
  });
  return {
    list: filter_('subs', function (s) {
      return s.classId === c.classId && (b.all || s.status === '검수대기');
    })
      .slice(-80)
      .reverse()
      .map(function (s) {
        var m = ms[s.missionId] || {};
        return {
          subId: s.subId,
          mission: m.title || '',
          points: Number(m.points) || 0,
          group: gs[s.groupId] || '',
          nick: s.nick,
          text: s.text,
          link: s.link,
          file: s.fileId ? s.fileName : '',
          did: s.did,
          status: s.status,
          score: s.score,
          memo: s.memo,
          at: s.at
        };
      })
  };
}
function sub_(b, me) {
  var s = find_('subs', 'subId', String(b.subId));
  if (!s) throw err_('INPUT', '없는 제출물입니다.');
  own_(me, s.classId);
  return s;
}
function review_(b, me) {
  var s = sub_(b, me),
    m = find_('missions', 'missionId', s.missionId),
    ok = b.ok === true;
  set_('subs', s, {
    status: ok ? '승인' : '반려',
    score: ok ? int_(b.score, 0, 1000, m ? Number(m.points) : 100) : 0,
    memo: str_(b.memo, 300, '메모'),
    rat: now_()
  });
  cache_().remove('rk:' + s.classId);
  if (ok)
    reward_(s.classId, function (cfg) {
      // 승인된 미션은 모둠원 모두에게 한 번만
      return mates_(s.classId)
        .filter(function (u) {
          return u.groupId === s.groupId;
        })
        .map(function (u) {
          return { uid: u.uid, amt: pct_(Number(s.score), cfg.mission), memo: '미션: ' + (m ? m.title : ''), ref: s.missionId };
        });
    });
  log_(me, '검수 ' + s.status, m ? m.title : '');
  return {};
}
function getFile_(b, me) {
  var s = sub_(b, me);
  if (!s.fileId) throw err_('INPUT', '파일이 없습니다.');
  var bl = DriveApp.getFileById(s.fileId).getBlob();
  return { name: s.fileName, mime: bl.getContentType(), data: Utilities.base64Encode(bl.getBytes()) };
}
function asks_(b, me) {
  var c = own_(me, b.classId);
  return {
    list: filter_('asks', function (a) {
      return a.classId === c.classId;
    })
      .slice(-50)
      .reverse()
      .map(askPub_)
  };
}
function replyAsk_(b, me) {
  var a = find_('asks', 'askId', String(b.askId));
  if (!a) throw err_('INPUT', '없는 질문입니다.');
  own_(me, a.classId);
  set_('asks', a, { reply: str_(b.reply, 300, '답변', true), rat: now_() });
  return {};
}

/* ============ 14. 관리자: 교사 승인 ============ */
function teachers_() {
  return {
    list: filter_('users', function (u) {
      return u.role === 'teacher' && u.status !== '삭제';
    }).map(function (u) {
      return { uid: u.uid, id: u.id, name: u.name, school: u.school, status: u.status, at: u.at };
    })
  };
}
function setTeacher_(b, me) {
  var u = find_('users', 'uid', String(b.uid)),
    out = {};
  if (!u || u.role !== 'teacher') throw err_('INPUT', '없는 교사입니다.');
  if (b.op === 'approve') set_('users', u, { status: '승인' });
  else if (b.op === 'block') set_('users', u, { status: '멈춤', ver: Number(u.ver) + 1 });
  else if (b.op === 'resetPw') {
    var pw = temp_(),
      salt = Utilities.getUuid();
    set_('users', u, { salt: salt, hash: hash_(pw, salt), ver: Number(u.ver) + 1, must: 'Y' });
    out.pw = pw;
  } else throw err_('INPUT', '알 수 없는 작업입니다.');
  log_(me, '교사 ' + b.op, u.id);
  return out;
}

/* ============ 15. 학급 경제: 통장, 직업과 급여, 세금과 국고, 마트, 예금, 주식, 송금 ============
 * 돈은 반드시 moves_ 한 곳으로만 움직이고, 움직일 때마다 '거래' 시트에 한 줄이 남습니다.
 * 잔액을 바꾸는 동작은 모두 잠금 안에서 처리해, 동시에 눌러도 돈이 두 번 나가거나 들어오지 않습니다. */
var ECON = {
  unit: '냥', // 돈의 이름
  front: false, // true면 숫자 앞에 붙입니다 (₩100)
  tax: 10,
  vat: 5,
  quiz: 100,
  mission: 100,
  star: 5,
  send: false,
  sendMax: 100,
  depMax: 1000,
  why: true, // 주식을 사고팔 때 이유 쓰기
  whyMin: 10, // 이유의 가장 짧은 글자 수
  deps: [
    { d: 1, r: 2 },
    { d: 7, r: 10 }
  ]
};
var BIG = 100000000; // 한 번에 다룰 수 있는 가장 큰 금액
var FUND = 'fund'; // 거래 시트에서 국고를 뜻하는 회원ID
// '추천 구성으로 시작'을 누르면 넣어 주는 직업, 상품, 주식
var STARTER = {
  jobs: [
    ['은행원', '예금과 통장 보는 법을 친구에게 알려 줍니다.', 120, 2],
    ['우체부', '안내장과 활동지를 나누어 줍니다.', 100, 2],
    ['도서 관리인', '학급 문고를 정리하고 빌려준 책을 적습니다.', 100, 2],
    ['환경 지킴이', '분리배출과 창문 열기를 챙깁니다.', 110, 3],
    ['칠판 지킴이', '쉬는 시간마다 칠판을 정리합니다.', 100, 2],
    ['학급 기자', '한 주의 학급 소식을 세 문장으로 씁니다.', 120, 2]
  ],
  goods: [
    ['자리 선택권', '하루 동안 앉고 싶은 자리에 앉습니다.', 300, 3, 1],
    ['신청곡 재생권', '점심시간에 듣고 싶은 노래 한 곡을 고릅니다.', 150, 5, 0],
    ['줄 서기 우선권', '줄을 설 때 맨 앞에 섭니다.', 120, 10, 0],
    ['필기구 교환권', '선생님께 필기구 하나를 받습니다.', 200, 10, 0],
    ['칭찬 방송권', '칭찬하고 싶은 친구를 학급에 소개합니다.', 80, 0, 0]
  ],
  stocks: [
    ['등불전기', '마을 등불을 만드는 회사', 100],
    ['솔숲제지', '종이와 공책을 만드는 회사', 80],
    ['포구수산', '포구 마을의 물고기 가게', 120]
  ]
};

/* ----- 설정, 계좌, 돈 움직이기 ----- */
function econC_(classId) {
  // 설정은 자주 읽으므로 캐시에 둡니다. 국고 금액은 여기서 쓰지 않습니다.
  return cached_('e:' + classId, 600, function () {
    var e = find_('econ', 'classId', classId);
    return { on: !!e && e.on === 'Y', cfg: ecfg_(e) };
  });
}
function ecfg_(e) {
  var s = json_(e && e.cfg, {}),
    o = {};
  Object.keys(ECON).forEach(function (k) {
    o[k] = s[k] === undefined ? ECON[k] : s[k];
  });
  return o;
}
function open_(classId) {
  var e = find_('econ', 'classId', classId);
  if (!e || e.on !== 'Y') throw err_('DENY', '학급 경제가 아직 열리지 않았습니다.');
  return e;
}
function locked_(fn) {
  // 이미 잠근 요청이면 그대로, 아니면 잠그고 돈과 관련된 시트를 새로 읽습니다.
  if (HELD) return fn();
  var l = LockService.getScriptLock();
  if (!l.tryLock(25000)) throw err_('BUSY', '접속이 몰려 있습니다. 잠시 뒤 다시 눌러 주세요.');
  HELD = true;
  ['econ', 'accts', 'users', 'stocks', 'holds'].forEach(function (t) {
    delete MEM[t];
  });
  try {
    return fn();
  } finally {
    SpreadsheetApp.flush();
    HELD = false;
    l.releaseLock();
  }
}
function append_(t, list) {
  // 여러 줄을 한 번에 덧붙입니다.
  if (!list.length) return;
  var s = sheet_(t),
    at = s.getLastRow() + 1,
    need = at + list.length - 1 - s.getMaxRows();
  if (need > 0) s.insertRowsAfter(s.getMaxRows(), need + 200);
  s.getRange(at, 1, list.length, keys_(t).length).setValues(
    list.map(function (o, i) {
      o._r = at + i;
      return line_(t, o);
    })
  );
  if (MEM[t]) MEM[t] = MEM[t].concat(list);
}
function tail_(t, n) {
  // 길어지는 시트는 끝부분만 읽습니다.
  var s = sheet_(t),
    last = s.getLastRow(),
    ks = keys_(t);
  if (last < 2) return [];
  var a = Math.max(2, last - n + 1);
  return s
    .getRange(a, 1, last - a + 1, ks.length)
    .getValues()
    .map(function (r) {
      var o = {};
      ks.forEach(function (k, j) {
        o[k] = dec_(r[j]);
      });
      return o;
    });
}
function acct_(uid) {
  return find_('accts', 'uid', uid) || { uid: uid, cash: '0', jobId: '', want: '', got: '[]', starPaid: '0' };
}
function openAccts_(classId, uids) {
  append_(
    'accts',
    uids
      .filter(function (u, i) {
        return uids.indexOf(u) === i && !find_('accts', 'uid', u);
      })
      .map(function (u) {
        return { uid: u, classId: classId, cash: '0', jobId: '', want: '', got: '[]', starPaid: '0' };
      })
  );
}
function saveAccts_(list) {
  // 몇 줄이면 그 줄만, 많으면 계좌 시트를 한 번에 씁니다.
  if (list.length < 4)
    return list.forEach(function (a) {
      set_('accts', a, {});
    });
  var all = rows_('accts');
  sheet_('accts')
    .getRange(2, 1, all.length, keys_('accts').length)
    .setValues(
      all.map(function (a) {
        return line_('accts', a);
      })
    );
}
/* list: { uid, amt(+/-), kind, memo, by }. 한 사람이라도 잔액이 모자라면 아무 돈도 움직이지 않습니다. */
function moves_(classId, list) {
  if (!HELD) throw new Error('moves_는 잠금 안에서만 부릅니다.');
  openAccts_(
    classId,
    list.map(function (m) {
      return m.uid;
    })
  );
  var bal = {},
    at = now_(),
    touched = [];
  var log = list.map(function (m) {
    var a = acct_(m.uid),
      b = (bal[m.uid] === undefined ? Number(a.cash) : bal[m.uid]) + m.amt;
    if (m.amt !== Math.round(m.amt) || !isFinite(m.amt)) throw err_('INPUT', '금액은 정수여야 합니다.');
    if (b < 0) throw err_('INPUT', '잔액이 모자랍니다.');
    bal[m.uid] = b;
    return { at: at, classId: classId, uid: m.uid, kind: m.kind, amt: m.amt, bal: b, memo: m.memo || '', by: m.by || '' };
  });
  Object.keys(bal).forEach(function (u) {
    var a = acct_(u);
    a.cash = String(bal[u]);
    touched.push(a);
  });
  saveAccts_(touched);
  append_('ledger', log);
}
function fund_(e, amt, kind, memo) {
  // 국고도 같은 거래 시트에 남깁니다.
  if (!amt) return;
  var b = Number(e.fund || 0) + amt;
  if (b < 0) throw err_('INPUT', '국고가 모자랍니다.');
  set_('econ', e, { fund: b });
  append_('ledger', [{ at: now_(), classId: e.classId, uid: FUND, kind: kind, amt: amt, bal: b, memo: memo || '', by: '' }]);
}
function won_(cfg, n) {
  // 화폐 단위를 붙인 금액 (안내 글에 씁니다)
  return cfg.front ? cfg.unit + n : n + cfg.unit;
}
function pct_(n, p) {
  return Math.round((n * p) / 100);
}
/* 배움 보상. ref가 같으면 한 사람에게 한 번만 줍니다. make(cfg)는 { uid, amt, memo, ref } 목록을 돌려줍니다.
 * 경제를 켜지 않았거나 접속이 몰려 못 주면 0을 돌려주고, 하던 일은 그대로 끝냅니다. */
function reward_(classId, make) {
  var paid = {};
  try {
    var C = econC_(classId);
    if (!C.on) return paid;
    var list = make(C.cfg).filter(function (r) {
      return r.amt > 0;
    });
    if (!list.length) return paid;
    locked_(function () {
      openAccts_(
        classId,
        list.map(function (r) {
          return r.uid;
        })
      );
      var give = list.filter(function (r) {
        var a = acct_(r.uid),
          got = json_(a.got, []);
        if (got.indexOf(r.ref) >= 0) return false;
        got.push(r.ref);
        a.got = JSON.stringify(got);
        return true;
      });
      moves_(
        classId,
        give.map(function (r) {
          return { uid: r.uid, amt: r.amt, kind: '배움 보상', memo: r.memo };
        })
      );
      give.forEach(function (r) {
        paid[r.uid] = r.amt;
      });
    });
  } catch (x) {
    if (!x || !x.app) console.error('reward', x && x.stack);
    return {};
  }
  return paid;
}
function starPay_(me, n) {
  // 별조각은 지금까지 받은 개수보다 늘어난 만큼만 줍니다.
  var C = econC_(me.classId);
  if (!C.on || !C.cfg.star || n <= Number(acct_(me.uid).starPaid || 0)) return 0;
  try {
    return locked_(function () {
      openAccts_(me.classId, [me.uid]);
      var a = acct_(me.uid),
        k = n - Number(a.starPaid || 0);
      if (k <= 0) return 0;
      a.starPaid = String(n);
      moves_(me.classId, [{ uid: me.uid, amt: k * C.cfg.star, kind: '별조각', memo: '별조각 ' + k + '개' }]);
      return k * C.cfg.star;
    });
  } catch (x) {
    if (!x || !x.app) throw x;
    return 0;
  }
}

/* ----- 학생 ----- */
function live_(t, classId) {
  return filter_(t, function (o) {
    return o.classId === classId && o.gone !== 'Y';
  });
}
function mates_(classId) {
  return filter_('users', function (u) {
    return u.role === 'student' && u.classId === classId && u.status === '승인';
  });
}
function ripe_(d) {
  return d.due <= now_();
}
function wallet_(b, me) {
  // 학생 화면에 필요한 것을 한 번에 보냅니다. 다른 학생의 잔액은 보내지 않습니다.
  if (b.market) refresh_();
  var e = find_('econ', 'classId', me.classId);
  if (!e || e.on !== 'Y') return { on: false };
  var cfg = ecfg_(e),
    a = acct_(me.uid),
    ac = {},
    hold = {},
    buys = filter_('buys', function (x) {
      return x.uid === me.uid;
    }),
    mates = mates_(me.classId),
    tail = tail_('ledger', 2500).filter(function (l) {
      return l.classId === me.classId;
    });
  mates.forEach(function (u) {
    var j = acct_(u.uid).jobId;
    if (j) ac[j] = (ac[j] || 0) + 1;
  });
  filter_('holds', function (h) {
    return h.uid === me.uid;
  }).forEach(function (h) {
    hold[h.stockId] = h;
  });
  return {
    on: true,
    cfg: cfg,
    fund: Number(e.fund || 0),
    cash: Number(a.cash),
    jobId: a.jobId,
    want: a.want,
    jobs: live_('jobs', me.classId).map(function (j) {
      return { jobId: j.jobId, name: j.name, duty: j.duty, pay: Number(j.pay), seats: Number(j.seats), n: ac[j.jobId] || 0 };
    }),
    goods: live_('goods', me.classId)
      .filter(function (g) {
        return g.open === 'Y';
      })
      .map(function (g) {
        return {
          itemId: g.itemId,
          name: g.name,
          desc: g.desc,
          price: Number(g.price) + pct_(Number(g.price), cfg.vat),
          stock: Number(g.stock),
          max: Number(g.max),
          mine: buys.filter(function (x) {
            return x.itemId === g.itemId && x.status !== '환불';
          }).length
        };
      }),
    buys: buys
      .slice(-40)
      .reverse()
      .map(function (x) {
        return { buyId: x.buyId, name: x.name, price: Number(x.price), status: x.status, at: x.at };
      }),
    deps: filter_('deps', function (d) {
      return d.uid === me.uid && d.status === '맡김';
    }).map(function (d) {
      return {
        depId: d.depId,
        amt: Number(d.amt),
        gain: pct_(Number(d.amt), Number(d.rate)),
        days: Number(d.days),
        rate: Number(d.rate),
        due: d.due,
        ripe: ripe_(d)
      };
    }),
    stocks: live_('stocks', me.classId)
      .filter(function (s) {
        return s.open === 'Y' || hold[s.stockId];
      })
      .map(function (s) {
        var h = hold[s.stockId];
        return {
          stockId: s.stockId,
          name: s.name,
          desc: s.desc,
          price: Number(s.price),
          hist: json_(s.hist, []),
          open: s.open === 'Y',
          real: real_(s),
          qty: h ? Number(h.qty) : 0,
          cost: h ? Number(h.cost) : 0
        };
      }),
    friends: cfg.send
      ? mates
          .filter(function (u) {
            return u.uid !== me.uid;
          })
          .map(function (u) {
            return { uid: u.uid, nick: u.nick };
          })
      : [],
    log: tail
      .filter(function (l) {
        return l.uid === me.uid;
      })
      .slice(-40)
      .reverse()
      .map(log1_),
    fundLog: fundLog_(tail),
    // 일지는 거래소를 볼 때만 보냅니다.
    diary: b.market || b.stockId ? myDiary_(me) : undefined
  };
}
function log1_(l) {
  return { at: l.at, kind: l.kind, amt: Number(l.amt), bal: Number(l.bal), memo: l.memo };
}
function fundLog_(tail) {
  return tail
    .filter(function (l) {
      return l.uid === FUND && l.kind !== '소비세';
    })
    .slice(-15)
    .reverse()
    .map(log1_);
}
function pick_(t, key, id, classId, what) {
  var o = find_(t, key, String(id || ''));
  if (!o || o.classId !== classId || o.gone === 'Y') throw err_('INPUT', '없는 ' + what + '입니다.');
  return o;
}
function applyJob_(b, me) {
  open_(me.classId);
  var id = String(b.jobId || '');
  if (id) {
    var j = pick_('jobs', 'jobId', id, me.classId, '직업');
    if (acct_(me.uid).jobId === id) throw err_('INPUT', '이미 맡고 있는 직업입니다.');
    if (jobCount_(j) >= Number(j.seats)) throw err_('INPUT', '자리가 다 찼습니다.');
  }
  openAccts_(me.classId, [me.uid]);
  set_('accts', acct_(me.uid), { want: id });
  return wallet_(b, me);
}
function jobCount_(j) {
  return mates_(j.classId).filter(function (u) {
    return acct_(u.uid).jobId === j.jobId;
  }).length;
}
function buy_(b, me) {
  var e = open_(me.classId),
    cfg = ecfg_(e),
    g = pick_('goods', 'itemId', b.itemId, me.classId, '상품');
  if (g.open !== 'Y') throw err_('DENY', '지금은 팔지 않는 상품입니다.');
  if (Number(g.stock) <= 0) throw err_('INPUT', '다 팔렸습니다.');
  var mine = filter_('buys', function (x) {
    return x.uid === me.uid && x.itemId === g.itemId && x.status !== '환불';
  }).length;
  if (Number(g.max) && mine >= Number(g.max)) throw err_('DENY', '한 사람이 ' + g.max + '개까지 살 수 있습니다.');
  var vat = pct_(Number(g.price), cfg.vat),
    pay = Number(g.price) + vat;
  // 화면에서 본 값과 다르면 사지 않고 새 값을 보여 줍니다.
  if (b.price !== undefined && Number(b.price) !== pay) throw err_('INPUT', '값이 바뀌었습니다. 마트를 다시 열어 확인해 주세요.');
  moves_(me.classId, [{ uid: me.uid, amt: -pay, kind: '마트', memo: g.name }]);
  fund_(e, vat, '소비세', g.name);
  set_('goods', g, { stock: Number(g.stock) - 1 });
  add_('buys', {
    buyId: newId_('b'),
    classId: me.classId,
    itemId: g.itemId,
    uid: me.uid,
    nick: me.nick,
    name: g.name,
    price: pay,
    vat: vat,
    status: '보관',
    at: now_(),
    uat: ''
  });
  return wallet_(b, me);
}
function useItem_(b, me) {
  open_(me.classId);
  var x = find_('buys', 'buyId', String(b.buyId));
  if (!x || x.uid !== me.uid) throw err_('INPUT', '없는 물건입니다.');
  if (x.status !== '보관') throw err_('INPUT', '이미 쓰겠다고 했거나 쓴 물건입니다.');
  set_('buys', x, { status: '사용신청', uat: now_() });
  return wallet_(b, me);
}
function amount_(v, max, label) {
  var n = Number(v);
  if (!isFinite(n) || n !== Math.floor(n) || n < 1) throw err_('INPUT', label + '은 1 이상의 정수로 써 주세요.');
  if (n > max) throw err_('INPUT', label + '은 ' + max + '까지 쓸 수 있습니다.');
  return n;
}
function deposit_(b, me) {
  var cfg = ecfg_(open_(me.classId)),
    amt = amount_(b.amt, BIG, '예금할 돈'),
    p = cfg.deps.filter(function (x) {
      return x.d === Number(b.days);
    })[0],
    sum = filter_('deps', function (d) {
      return d.uid === me.uid && d.status === '맡김';
    }).reduce(function (s, d) {
      return s + Number(d.amt);
    }, 0);
  if (!p) throw err_('INPUT', '예금 상품을 다시 골라 주세요.');
  if (sum + amt > cfg.depMax)
    throw err_('DENY', '예금은 모두 합해 ' + won_(cfg, cfg.depMax) + '까지 맡길 수 있습니다. 지금 맡긴 돈은 ' + won_(cfg, sum) + '입니다.');
  moves_(me.classId, [{ uid: me.uid, amt: -amt, kind: '예금', memo: p.d + '일 예금' }]);
  add_('deps', {
    depId: newId_('d'),
    classId: me.classId,
    uid: me.uid,
    amt: amt,
    rate: p.r,
    days: p.d,
    due: Utilities.formatDate(new Date(Date.now() + p.d * 86400000), 'Asia/Seoul', 'yyyy-MM-dd HH:mm:ss'),
    status: '맡김',
    at: now_()
  });
  return wallet_(b, me);
}
function withdraw_(b, me) {
  open_(me.classId);
  var d = find_('deps', 'depId', String(b.depId));
  if (!d || d.uid !== me.uid || d.status !== '맡김') throw err_('INPUT', '없는 예금입니다.');
  var ripe = ripe_(d);
  if (!ripe && b.early !== true) throw err_('INPUT', '아직 만기가 되지 않았습니다.');
  var gain = ripe ? pct_(Number(d.amt), Number(d.rate)) : 0;
  set_('deps', d, { status: ripe ? '만기' : '해지' }); // 먼저 닫아 두 번 찾는 일을 막습니다.
  moves_(me.classId, [
    { uid: me.uid, amt: Number(d.amt) + gain, kind: ripe ? '예금 만기' : '예금 해지', memo: d.days + '일 예금' + (gain ? ' 이자 ' + gain : '') }
  ]);
  return wallet_(b, me);
}
function trade_(b, me) {
  // 사고파는 값은 언제나 서버의 지금 가격입니다. 실제 주식은 시세가 오래됐으면 새로 받고 나서 거래합니다.
  var cfg = ecfg_(open_(me.classId)),
    why = cfg.why ? reason_(b, cfg) : null;
  refresh_();
  var s = pick_('stocks', 'stockId', b.stockId, me.classId, '주식'),
    sell = b.side === 'sell',
    n = amount_(b.qty, 10000, '수량'),
    price = Number(s.price),
    key = me.uid + ':' + s.stockId,
    h = find_('holds', 'key', key),
    q = h ? Number(h.qty) : 0,
    cost = h ? Number(h.cost) : 0;
  if (b.price !== undefined && Number(b.price) !== price) throw err_('INPUT', '주가가 ' + price + '(으)로 바뀌었습니다. 다시 확인해 주세요.');
  if (!sell && s.open !== 'Y') throw err_('DENY', '지금은 살 수 없는 주식입니다.');
  if (sell && q < n) throw err_('INPUT', '가진 주식보다 많이 팔 수 없습니다.');
  moves_(me.classId, [{ uid: me.uid, amt: (sell ? 1 : -1) * price * n, kind: sell ? '주식 팔기' : '주식 사기', memo: s.name + ' ' + n + '주' }]);
  var p = sell ? { qty: q - n, cost: q === n ? 0 : Math.round((cost * (q - n)) / q) } : { qty: q + n, cost: cost + price * n };
  if (h) set_('holds', h, p);
  else add_('holds', { key: key, classId: me.classId, uid: me.uid, stockId: s.stockId, qty: p.qty, cost: p.cost });
  if (why)
    append_('diary', [
      {
        diaryId: newId_('y'),
        classId: me.classId,
        uid: me.uid,
        nick: me.nick,
        stockId: s.stockId,
        name: s.name,
        side: sell ? '팔기' : '사기',
        qty: n,
        price: price,
        kind: why.kind,
        why: why.text,
        gain: sell ? price * n - (cost - p.cost) : '',
        at: now_()
      }
    ]);
  return wallet_(b, me);
}
function send_(b, me) {
  var cfg = ecfg_(open_(me.classId)),
    amt = amount_(b.amt, BIG, '보낼 돈'),
    to = mates_(me.classId).filter(function (u) {
      return u.uid === b.uid && u.uid !== me.uid;
    })[0];
  if (!cfg.send) throw err_('DENY', '지금은 친구에게 돈을 보낼 수 없습니다.');
  if (!to) throw err_('INPUT', '받을 친구를 다시 골라 주세요.');
  var day = now_().slice(0, 10),
    today = tail_('ledger', 2500).reduce(function (s, l) {
      return l.uid === me.uid && l.kind === '보냄' && l.at.slice(0, 10) === day ? s - Number(l.amt) : s;
    }, 0);
  if (today + amt > cfg.sendMax)
    throw err_('LIMIT', '하루에 ' + won_(cfg, cfg.sendMax) + '까지 보낼 수 있습니다. 오늘 보낸 돈은 ' + won_(cfg, today) + '입니다.');
  var memo = str_(b.memo, 40, '남길 말');
  moves_(me.classId, [
    { uid: me.uid, amt: -amt, kind: '보냄', memo: to.nick + (memo ? ' · ' + memo : ''), by: to.uid },
    { uid: to.uid, amt: amt, kind: '받음', memo: me.nick + (memo ? ' · ' + memo : ''), by: me.uid }
  ]);
  return wallet_(b, me);
}

/* ----- 실제 주가: 구글 시트의 GOOGLEFINANCE 함수 -----
 * '시세' 시트에 수식을 써서 값을 받아 옵니다. 무료이고 API 키가 필요 없습니다.
 * 값은 최대 20분 늦을 수 있고, 10분에 한 번만 새로 받습니다. 종목: KRX(코스피), KOSDAQ, NASDAQ, NYSE */
var QUOTE_COLS = ['종목', '이름', '가격', '등락률', '통화', '거래시각', '원화환산'];
function real_(s) {
  // 화면에 보여 줄 실제 주식 정보. 가상 회사면 null
  return s.code ? { code: s.code, price: Number(s.real), cur: s.cur, pct: Number(s.pct || 0), at: s.seen } : null;
}
function codes_(v) {
  // 시장 이름이 없으면 후보를 만듭니다: 005930 → KRX, KOSDAQ / AAPL → NASDAQ, NYSE
  var c = String(v || '')
    .toUpperCase()
    .replace(/\s/g, '');
  if (/^(KRX|KOSDAQ|NASDAQ|NYSE|NYSEARCA):[0-9A-Z.]{1,8}$/.test(c)) return [c];
  if (/^[0-9][0-9A-Z]{5}$/.test(c)) return ['KRX:' + c, 'KOSDAQ:' + c];
  if (/^[A-Z.]{1,6}$/.test(c)) return ['NASDAQ:' + c, 'NYSE:' + c];
  throw err_('INPUT', '종목코드를 확인해 주세요. 한국 주식은 숫자 여섯 자리입니다.');
}
function fetchQuotes_(codes) {
  // codes의 시세를 한 번에 받아 { 종목: {...} }로 돌려줍니다. 없는 종목은 빠집니다.
  if (!HELD) throw new Error('fetchQuotes_는 잠금 안에서만 부릅니다.');
  var ss = SpreadsheetApp.getActiveSpreadsheet(),
    s = ss.getSheetByName('시세') || ss.insertSheet('시세'),
    n = codes.length,
    out = {},
    rg = s.getRange(2, 1, n, QUOTE_COLS.length),
    vals;
  s.clearContents();
  s.getRange(1, 1, 1, QUOTE_COLS.length).setValues([QUOTE_COLS]);
  SpreadsheetApp.flush(); // 비운 뒤 다시 써야 새 값을 받습니다.
  rg.setFormulas(
    codes.map(function (c, i) {
      var f = function (a) {
        return '=GOOGLEFINANCE("' + c + '","' + a + '")';
      };
      return [
        '="' + c + '"',
        f('name'),
        f('price'),
        f('changepct'),
        f('currency'),
        f('tradetime'),
        '=IF(E' + (i + 2) + '="KRW",1,GOOGLEFINANCE("CURRENCY:"&E' + (i + 2) + '&"KRW"))'
      ];
    })
  );
  for (var k = 0; k < 8; k++) {
    SpreadsheetApp.flush();
    vals = rg.getValues();
    var wait = vals.some(function (r) {
      return r.slice(1).some(function (v) {
        return /loading|로드/i.test(String(v));
      });
    });
    if (!wait) break;
    Utilities.sleep(600);
  }
  vals.forEach(function (r) {
    var p = Number(r[2]),
      fx = Number(r[6]);
    if (!(p > 0) || !(fx > 0)) return;
    var t = r[5] instanceof Date ? Utilities.formatDate(r[5], 'Asia/Seoul', 'yyyy-MM-dd HH:mm') : String(r[5]);
    out[r[0]] = { code: r[0], name: String(r[1]), price: p, pct: Number(r[3]) || 0, cur: String(r[4]), time: t, krw: p * fx };
  });
  return out;
}
function quote_(v) {
  // 종목 하나 조회. 등록할 때 다시 쓰도록 10분 동안 기억합니다.
  var cs = codes_(v),
    hit = cs
      .map(function (c) {
        return json_(cache_().get('qq:' + c), null);
      })
      .filter(Boolean)[0];
  if (hit) return hit;
  var got = locked_(function () {
      return fetchQuotes_(cs);
    }),
    q = got[cs[0]] || got[cs[1]];
  if (!q) throw err_('INPUT', '구글에서 시세를 찾지 못했습니다. 종목코드를 확인해 주세요.');
  cache_().put('qq:' + q.code, JSON.stringify(q), 600);
  return q;
}
function findStock_(b, me) {
  own_(me, b.classId);
  return quote_(b.code);
}
function refresh_() {
  // 등록된 실제 주식의 값을 모두 새로 고칩니다. 10분 안에 이미 했으면 건너뜁니다.
  var fresh = function () {
    return cache_().get('q:at');
  };
  if (fresh()) return;
  if (
    !filter_('stocks', function (s) {
      return s.code && s.gone !== 'Y';
    }).length
  )
    return;
  try {
    locked_(function () {
      if (fresh()) return; // 기다리는 동안 다른 사람이 새로 고쳤으면 그대로 씁니다.
      cache_().put('q:at', '1', 600);
      var L = filter_('stocks', function (s) {
          return s.code && s.gone !== 'Y';
        }),
        seen = {},
        Q = fetchQuotes_(
          L.map(function (s) {
            return s.code;
          }).filter(function (c) {
            return seen[c] ? false : (seen[c] = true);
          })
        ),
        day = now_().slice(0, 10);
      L.forEach(function (s) {
        var q = Q[s.code];
        if (!q || (Number(s.real) === q.price && s.seen === q.time)) return;
        var p = Math.max(1, Math.round(q.krw * Number(s.ratio))),
          h = json_(s.hist, []),
          z = h[h.length - 1];
        // 하루에 점 하나: 같은 날은 마지막 값만 고칩니다.
        if (z && z.at.slice(0, 10) === day && h.length > 1) z.p = p;
        else if (!z || z.p !== p) h.push({ at: now_().slice(0, 16), p: p, t: '' });
        set_('stocks', s, { price: p, real: q.price, cur: q.cur, pct: q.pct, seen: q.time, hist: JSON.stringify(h.slice(-30)) });
      });
    });
  } catch (x) {
    // 시세를 못 받아도 마지막 값으로 계속 쓸 수 있습니다.
    if (!x || !x.app) console.error('refresh', x && x.stack);
  }
}

/* ----- 교사 ----- */
function tEcon_(b, me) {
  var c = own_(me, b.classId),
    e = find_('econ', 'classId', c.classId),
    cfg = ecfg_(e);
  if (!e || e.on !== 'Y') return { on: false, was: !!e, cfg: cfg };
  if (b.market) refresh_();
  var jobs = live_('jobs', c.classId),
    stocks = live_('stocks', c.classId),
    price = {},
    dep = {},
    stk = {},
    jn = {},
    nick = {},
    tail = tail_('ledger', 2500).filter(function (l) {
      return l.classId === c.classId;
    });
  stocks.forEach(function (s) {
    price[s.stockId] = Number(s.price);
  });
  jobs.forEach(function (j) {
    jn[j.jobId] = j.name;
  });
  filter_('deps', function (d) {
    return d.classId === c.classId && d.status === '맡김';
  }).forEach(function (d) {
    dep[d.uid] = (dep[d.uid] || 0) + Number(d.amt);
  });
  filter_('holds', function (h) {
    return h.classId === c.classId;
  }).forEach(function (h) {
    stk[h.uid] = (stk[h.uid] || 0) + Number(h.qty) * (price[h.stockId] || 0);
  });
  var list = mates_(c.classId)
    .map(function (u) {
      var a = acct_(u.uid),
        o = {
          uid: u.uid,
          no: u.no,
          nick: u.nick,
          cash: Number(a.cash),
          dep: dep[u.uid] || 0,
          stock: stk[u.uid] || 0,
          jobId: jn[a.jobId] ? a.jobId : '',
          want: jn[a.want] ? a.want : ''
        };
      o.total = o.cash + o.dep + o.stock;
      nick[u.uid] = u.nick;
      return o;
    })
    .sort(function (x, y) {
      return (Number(x.no) || 999) - (Number(y.no) || 999);
    });
  return {
    on: true,
    cfg: cfg,
    fund: Number(e.fund || 0),
    paid: e.paid,
    list: list,
    jobs: jobs.map(function (j) {
      return { jobId: j.jobId, name: j.name, duty: j.duty, pay: Number(j.pay), seats: Number(j.seats) };
    }),
    goods: live_('goods', c.classId).map(function (g) {
      return {
        itemId: g.itemId,
        name: g.name,
        desc: g.desc,
        price: Number(g.price),
        stock: Number(g.stock),
        max: Number(g.max),
        open: g.open === 'Y'
      };
    }),
    stocks: stocks.map(function (s) {
      return {
        stockId: s.stockId,
        name: s.name,
        desc: s.desc,
        price: Number(s.price),
        hist: json_(s.hist, []),
        open: s.open === 'Y',
        real: real_(s)
      };
    }),
    buys: filter_('buys', function (x) {
      return x.classId === c.classId;
    })
      .slice(-200)
      .reverse()
      .sort(function (x, y) {
        return (y.status === '사용신청' ? 1 : 0) - (x.status === '사용신청' ? 1 : 0);
      })
      .slice(0, 40)
      .map(function (x) {
        return { buyId: x.buyId, name: x.name, nick: nick[x.uid] || x.nick, price: Number(x.price), status: x.status, at: x.uat || x.at };
      }),
    log: tail
      .slice(-120)
      .reverse()
      .map(function (l) {
        var o = log1_(l);
        o.who = l.uid === FUND ? '국고' : nick[l.uid] || '삭제한 학생';
        return o;
      }),
    fundLog: fundLog_(tail)
  };
}
function saveEcon_(b, me) {
  var c = own_(me, b.classId),
    e = find_('econ', 'classId', c.classId),
    old = ecfg_(e),
    s = b.cfg || old,
    seen = {},
    cfg = {
      unit: str_(s.unit, 6, '돈의 이름', true),
      front: s.front === true,
      tax: int_(s.tax, 0, 50, 10),
      vat: int_(s.vat, 0, 50, 5),
      quiz: int_(s.quiz, 0, BIG, 100),
      mission: int_(s.mission, 0, BIG, 100),
      star: int_(s.star, 0, BIG, 5),
      send: s.send === true,
      sendMax: int_(s.sendMax, 1, BIG, 100),
      depMax: int_(s.depMax, 0, BIG, 1000),
      why: s.why !== false,
      whyMin: int_(s.whyMin, 5, 60, 10),
      deps: (Array.isArray(s.deps) ? s.deps : [])
        .slice(0, 4)
        .map(function (d) {
          return { d: int_(d.d, 1, 90, 1), r: int_(d.r, 0, 100, 0) };
        })
        .filter(function (d) {
          return seen[d.d] ? false : (seen[d.d] = true);
        })
        .sort(function (x, y) {
          return x.d - y.d;
        })
    };
  var first = !e,
    x = [1, 10, 100].indexOf(Number(b.scale)) >= 0 ? Number(b.scale) : 1; // 처음 열 때 정하는 금액 크기
  if (first && x > 1)
    ['quiz', 'mission', 'star', 'sendMax', 'depMax'].forEach(function (k) {
      cfg[k] = cfg[k] * x;
    });
  if (first) e = add_('econ', { classId: c.classId, on: 'N', cfg: '', fund: 0, paid: '', at: now_() });
  set_('econ', e, { on: b.on === false ? 'N' : 'Y', cfg: JSON.stringify(cfg) });
  if (first && b.starter) starter_(c.classId, x);
  log_(me, '학급 경제 ' + (b.on === false ? '닫기' : '저장'), c.name);
  return tEcon_(b, me);
}
function starter_(id, x) {
  append_(
    'jobs',
    STARTER.jobs.map(function (j) {
      return { jobId: newId_('j'), classId: id, name: j[0], duty: j[1], pay: j[2] * x, seats: j[3], gone: '' };
    })
  );
  append_(
    'goods',
    STARTER.goods.map(function (g) {
      return { itemId: newId_('i'), classId: id, name: g[0], desc: g[1], price: g[2] * x, stock: g[3] || 30, max: g[4], open: 'Y', gone: '' };
    })
  );
  append_(
    'stocks',
    STARTER.stocks.map(function (s) {
      return {
        stockId: newId_('k'),
        classId: id,
        name: s[0],
        desc: s[1],
        price: s[2] * x,
        hist: JSON.stringify([{ at: now_().slice(0, 10), p: s[2] * x, t: '' }]),
        open: 'Y',
        gone: ''
      };
    })
  );
}
// 직업·상품·주식을 만들거나 고치거나 지우는 공통 함수
function put_(t, key, prefix, what, b, me, p) {
  var c = own_(me, b.classId);
  open_(c.classId);
  var o = b[key] ? pick_(t, key, b[key], c.classId, what) : null;
  if (b.del) {
    if (!o) throw err_('INPUT', '없는 ' + what + '입니다.');
    set_(t, o, { gone: 'Y' });
  } else if (o) set_(t, o, p(o));
  else {
    if (live_(t, c.classId).length >= 40) throw err_('LIMIT', what + '은 40개까지 만들 수 있습니다.');
    var n = p(null);
    n[key] = newId_(prefix);
    n.classId = c.classId;
    n.gone = '';
    o = add_(t, n);
  }
  log_(me, what + (b.del ? ' 삭제' : ' 저장'), o.name);
  return o;
}
function saveJob_(b, me) {
  put_('jobs', 'jobId', 'j', '직업', b, me, function () {
    return {
      name: str_(b.name, 12, '직업 이름', true),
      duty: str_(b.duty, 80, '하는 일'),
      pay: int_(b.pay, 0, BIG, 100),
      seats: int_(b.seats, 1, 40, 1)
    };
  });
  return tEcon_(b, me);
}
function setJob_(b, me) {
  // jobId가 비면 직업을 거둡니다. 신청을 받아들일 때도 이 동작을 씁니다.
  var u = find_('users', 'uid', String(b.uid));
  if (!u || u.role !== 'student') throw err_('INPUT', '없는 학생입니다.');
  own_(me, u.classId);
  open_(u.classId);
  openAccts_(u.classId, [u.uid]);
  var a = acct_(u.uid),
    id = String(b.jobId || '');
  if (b.deny) set_('accts', a, { want: '' });
  else {
    if (id && a.jobId !== id) {
      var j = pick_('jobs', 'jobId', id, u.classId, '직업');
      if (jobCount_(j) >= Number(j.seats)) throw err_('INPUT', j.name + '은(는) 자리가 다 찼습니다.');
    }
    set_('accts', a, { jobId: id, want: a.want === id ? '' : a.want });
  }
  b.classId = u.classId;
  return tEcon_(b, me);
}
function payday_(b, me) {
  // 급여를 한 번에 주고, 소득세를 떼어 국고에 넣습니다.
  var c = own_(me, b.classId),
    e = open_(c.classId),
    cfg = ecfg_(e),
    day = now_().slice(0, 10),
    jobs = {},
    tax = 0,
    total = 0;
  if (e.paid.slice(0, 10) === day && b.again !== true) throw err_('INPUT', '오늘 이미 급여를 주었습니다.');
  live_('jobs', c.classId).forEach(function (j) {
    jobs[j.jobId] = j;
  });
  var list = mates_(c.classId)
    .map(function (u) {
      var j = jobs[acct_(u.uid).jobId];
      if (!j || !Number(j.pay)) return null;
      var t = pct_(Number(j.pay), cfg.tax);
      tax += t;
      total += Number(j.pay);
      return { uid: u.uid, amt: Number(j.pay) - t, kind: '급여', memo: j.name + ' ' + j.pay + (t ? ' - 소득세 ' + t : '') };
    })
    .filter(Boolean);
  if (!list.length) throw err_('INPUT', '급여를 받을 직업이 정해진 학생이 없습니다.');
  moves_(c.classId, list);
  fund_(e, tax, '소득세', list.length + '명 급여');
  set_('econ', e, { paid: now_() });
  log_(me, '급여', list.length + '명 ' + total);
  var o = tEcon_(b, me);
  o.done = { n: list.length, total: total, tax: tax };
  return o;
}
function grant_(b, me) {
  // 상금(+)과 벌금(-). 벌금은 가진 돈까지만 걷고 국고로 들어갑니다.
  var c = own_(me, b.classId),
    e = open_(c.classId),
    fine = b.fine === true,
    amt = amount_(b.amt, BIG, '금액'),
    memo = str_(b.memo, 60, '이유', true),
    ok = {},
    sum = 0;
  mates_(c.classId).forEach(function (u) {
    ok[u.uid] = 1;
  });
  var ids = (Array.isArray(b.uids) ? b.uids : []).filter(function (u, i, a) {
    return ok[u] && a.indexOf(u) === i;
  });
  if (!ids.length) throw err_('INPUT', '학생을 골라 주세요.');
  var list = ids
    .map(function (u) {
      var v = fine ? Math.min(amt, Number(acct_(u).cash)) : amt;
      sum += v;
      return { uid: u, amt: fine ? -v : v, kind: fine ? '벌금' : '상금', memo: memo };
    })
    .filter(function (m) {
      return m.amt;
    });
  if (list.length) moves_(c.classId, list);
  if (fine) fund_(e, sum, '벌금', memo);
  log_(me, fine ? '벌금' : '상금', ids.length + '명 ' + sum + ' ' + memo);
  var o = tEcon_(b, me);
  o.done = { n: list.length, total: sum };
  return o;
}
function spendFund_(b, me) {
  var c = own_(me, b.classId),
    memo = str_(b.memo, 60, '쓴 곳', true);
  fund_(open_(c.classId), -amount_(b.amt, BIG, '금액'), '국고 사용', memo);
  log_(me, '국고 사용', memo);
  return tEcon_(b, me);
}
function saveItem_(b, me) {
  put_('goods', 'itemId', 'i', '상품', b, me, function () {
    return {
      name: str_(b.name, 16, '상품 이름', true),
      desc: str_(b.desc, 80, '설명'),
      price: int_(b.price, 1, BIG, 100),
      stock: int_(b.stock, 0, 999, 1),
      max: int_(b.max, 0, 99, 0),
      open: b.open === false ? 'N' : 'Y'
    };
  });
  return tEcon_(b, me);
}
function itemDone_(b, me) {
  // done: 사용 완료, back: 쿠폰함으로 되돌림, refund: 돈을 돌려줌
  var x = find_('buys', 'buyId', String(b.buyId));
  if (!x) throw err_('INPUT', '없는 물건입니다.');
  own_(me, x.classId);
  var e = open_(x.classId);
  if (x.status === '환불' || (x.status === '사용완료' && b.op !== 'back')) throw err_('INPUT', '이미 끝난 물건입니다.');
  if (b.op === 'refund') {
    var g = find_('goods', 'itemId', x.itemId),
      vat = Math.min(Number(x.vat || 0), Number(e.fund || 0));
    set_('buys', x, { status: '환불', uat: now_() });
    moves_(x.classId, [{ uid: x.uid, amt: Number(x.price), kind: '환불', memo: x.name }]);
    fund_(e, -vat, '소비세', x.name + ' 환불');
    if (g) set_('goods', g, { stock: Number(g.stock) + 1 });
  } else set_('buys', x, { status: b.op === 'back' ? '보관' : '사용완료', uat: now_() });
  b.classId = x.classId;
  return tEcon_(b, me);
}
function saveStock_(b, me) {
  if (b.del) {
    // 회사를 없애면 가진 학생에게 지금 주가로 돌려줍니다.
    own_(me, b.classId);
    var x = pick_('stocks', 'stockId', b.stockId, b.classId, '주식'),
      hs = filter_('holds', function (h) {
        return h.stockId === x.stockId && Number(h.qty) > 0;
      });
    if (hs.length)
      moves_(
        b.classId,
        hs.map(function (h) {
          return { uid: h.uid, amt: Number(h.qty) * Number(x.price), kind: '주식 정리', memo: x.name + ' ' + h.qty + '주' };
        })
      );
    hs.forEach(function (h) {
      set_('holds', h, { qty: 0, cost: 0 });
    });
  }
  // 새 실제 주식이면 방금 조회한 시세를, 이미 있는 실제 주식이면 저장해 둔 시세를 씁니다.
  var q = !b.del && !b.stockId && b.code ? quote_(b.code) : null;
  if (
    q &&
    live_('stocks', String(b.classId)).some(function (o) {
      return o.code === q.code;
    })
  )
    throw err_('INPUT', '이미 등록한 주식입니다.');
  put_('stocks', 'stockId', 'k', '주식', b, me, function (o) {
    // 가격이 바뀌면 소식과 함께 기록을 남깁니다. 최근 30번까지 보관합니다.
    var p = int_(b.price, 1, BIG, 100),
      h = o ? json_(o.hist, []) : [],
      t = str_(b.news, 60, '소식'),
      r = { name: str_(b.name, 14, '회사 이름', true), desc: str_(b.desc, 60, '설명'), price: p, open: b.open === false ? 'N' : 'Y' };
    if (q) {
      // 환산비율 = 우리 반 값 / 원화로 바꾼 실제 값. 뒤로는 이 비율로 실제 주가를 따라갑니다.
      r.code = q.code;
      r.ratio = p / q.krw;
      r.real = q.price;
      r.cur = q.cur;
      r.pct = q.pct;
      r.seen = q.time;
    } else if (o && o.code && Number(o.price) !== p) r.ratio = (Number(o.ratio) * p) / Number(o.price);
    if (!o || Number(o.price) !== p || t) h.push({ at: now_().slice(0, 16), p: p, t: t });
    r.hist = JSON.stringify(h.slice(-30));
    return r;
  });
  return tEcon_(b, me);
}

/* ============ 16. 투자 일지: 사고팔 때 이유를 쓰고, 나중에 돌아봅니다 ============
 * 일지는 쓴 학생과 담당 교사만 봅니다. */
var WHY = ['소식을 보고', '주가 흐름', '회사가 하는 일', '내 계획', '느낌으로'];
function reason_(b, cfg) {
  var t = str_(b.why, 200, '이유', true);
  if (WHY.indexOf(b.kind) < 0) throw err_('INPUT', '근거를 골라 주세요.');
  if (t.length < cfg.whyMin) throw err_('INPUT', '이유를 ' + cfg.whyMin + '자 이상으로 써 주세요.');
  return { kind: b.kind, text: t };
}
function part_(t, o, p) {
  // 한 줄에서 이어진 몇 칸만 고칩니다. 학생의 돌아보기와 교사의 한마디가 겹쳐도 서로 지우지 않습니다.
  var ks = keys_(t),
    f = Object.keys(p),
    a = ks.indexOf(f[0]);
  f.forEach(function (k, i) {
    if (ks[a + i] !== k) throw new Error('part_: 이어진 칸이 아닙니다.');
    o[k] = String(p[k]);
  });
  sheet_(t)
    .getRange(o._r, a + 1, 1, f.length)
    .setValues([
      f.map(function (k) {
        return enc_(o[k]);
      })
    ]);
}
function diary1_(prices) {
  return function (d) {
    var o = { gain: d.gain === '' ? null : Number(d.gain), now: prices[d.stockId] || null };
    ['diaryId', 'name', 'side', 'kind', 'why', 'at', 'look', 'lat', 'note'].forEach(function (k) {
      o[k] = d[k];
    });
    ['qty', 'price', 'prize'].forEach(function (k) {
      o[k] = Number(d[k] || 0);
    });
    return o;
  };
}
function prices_(classId) {
  var o = {};
  live_('stocks', classId).forEach(function (s) {
    o[s.stockId] = Number(s.price);
  });
  return o;
}
function myDiary_(me) {
  return tail_('diary', 1500)
    .filter(function (d) {
      return d.uid === me.uid;
    })
    .slice(-30)
    .reverse()
    .map(diary1_(prices_(me.classId)));
}
function saveLook_(b, me) {
  open_(me.classId);
  var d = find_('diary', 'diaryId', String(b.diaryId || ''));
  if (!d || d.uid !== me.uid) throw err_('INPUT', '없는 일지입니다.');
  part_('diary', d, { look: str_(b.look, 200, '돌아보기', true), lat: now_() });
  return { diary: myDiary_(me) };
}
function tDiary_(b, me) {
  var c = own_(me, b.classId),
    one = diary1_(prices_(c.classId)),
    now = {};
  open_(c.classId);
  mates_(c.classId).forEach(function (u) {
    now[u.uid] = u;
  });
  return {
    kinds: WHY,
    list: tail_('diary', 1500)
      .filter(function (d) {
        return d.classId === c.classId;
      })
      .slice(-300)
      .reverse()
      .map(function (d) {
        var o = one(d),
          u = now[d.uid];
        o.uid = d.uid;
        o.nick = u ? u.nick : d.nick;
        o.no = u ? u.no : '';
        return o;
      })
  };
}
function saveNote_(b, me) {
  // 한마디를 남기고, 원하면 일지 하나에 한 번 상금을 줍니다.
  var c = own_(me, b.classId),
    d = find_('diary', 'diaryId', String(b.diaryId || '')),
    amt = b.prize ? amount_(b.prize, BIG, '상금') : 0;
  open_(c.classId);
  if (!d || d.classId !== c.classId) throw err_('INPUT', '없는 일지입니다.');
  if (amt && Number(d.prize)) throw err_('INPUT', '이미 상금을 준 일지입니다.');
  if (
    amt &&
    !mates_(c.classId).some(function (u) {
      return u.uid === d.uid;
    })
  )
    throw err_('INPUT', '지금 학급에 없는 학생입니다.');
  var note = str_(b.note, 100, '한마디', !amt);
  if (amt) moves_(c.classId, [{ uid: d.uid, amt: amt, kind: '상금', memo: '투자 일지: ' + d.name }]);
  part_('diary', d, { note: note, prize: amt || d.prize });
  return tDiary_(b, me);
}

/* ============ 17. 국고 회의: 제안 → 투표 → 결과 → 국고에서 쓰기 ============
 * 비밀 투표입니다. 누가 투표했는지(voted)와 후보마다 몇 표인지(tally)만 따로 적고,
 * 누가 무엇을 골랐는지는 어디에도 남기지 않습니다. */
var SAVE = '-'; // '쓰지 않고 모으기'를 뜻하는 후보
function meetNow_(classId) {
  return (
    filter_('meets', function (m) {
      return m.classId === classId && m.step !== '끝';
    }).pop() || null
  );
}
function meetProps_(m) {
  return filter_('props', function (p) {
    return p.meetId === m.meetId && p.gone !== 'Y';
  });
}
function late_(m) {
  return !!m.due && m.due <= now_();
}
function top_(m) {
  // 가장 많은 표를 받은 후보들. 표가 하나도 없으면 빈 목록
  var t = json_(m.tally, {}),
    max = 0;
  json_(m.picks, []).forEach(function (k) {
    max = Math.max(max, t[k] || 0);
  });
  return max
    ? json_(m.picks, []).filter(function (k) {
        return t[k] === max;
      })
    : [];
}
function meet1_(m, me, mates) {
  var teacher = me.role !== 'student',
    voted = json_(m.voted, []),
    picks = json_(m.picks, []),
    open = m.step === '결과' || m.step === '끝',
    all = meetProps_(m),
    cand =
      m.step === '제안'
        ? all.filter(function (p) {
            return teacher || p.uid === me.uid; // 투표에 오르기 전에는 낸 학생과 교사만 봅니다.
          })
        : picks
            .filter(function (k) {
              return k !== SAVE;
            })
            .map(function (k) {
              return find_('props', 'propId', k);
            });
  var o = {
    meetId: m.meetId,
    title: m.title,
    step: m.step,
    round: Number(m.round),
    due: m.due,
    late: m.step === '투표' && late_(m),
    total: all.length,
    save: picks.indexOf(SAVE) >= 0,
    voted: voted.length,
    done: voted.indexOf(me.uid) >= 0,
    props: cand.map(function (p) {
      var q = { propId: p.propId, title: p.title, amt: Number(p.amt), why: p.why, mine: p.uid === me.uid };
      // 투표하는 동안 학생에게는 누가 낸 제안인지 보이지 않습니다.
      if (teacher || open || q.mine) q.nick = p.nick;
      return q;
    }),
    at: m.at
  };
  if (mates) {
    o.n = mates.length;
    if (teacher && m.step === '투표')
      o.left = mates
        .filter(function (u) {
          return voted.indexOf(u.uid) < 0;
        })
        .map(function (u) {
          return u.nick;
        });
  }
  if (open) {
    o.tally = json_(m.tally, {});
    o.won = m.won;
    o.spent = Number(m.spent || 0);
    o.top = top_(m);
    o.rat = m.rat;
  }
  return o;
}
function council_(b, me) {
  var id = me.role === 'student' ? me.classId : own_(me, b.classId).classId,
    e = find_('econ', 'classId', id);
  if (!e || e.on !== 'Y') return { on: false };
  var cfg = ecfg_(e),
    m = meetNow_(id);
  return {
    on: true,
    cfg: { unit: cfg.unit, front: cfg.front },
    fund: Number(e.fund || 0),
    now: m ? meet1_(m, me, mates_(id)) : null,
    past: filter_('meets', function (x) {
      return x.classId === id && x.step === '끝' && x.won !== 'x'; // 중간에 그만둔 회의는 빼고
    })
      .slice(-6)
      .reverse()
      .map(function (x) {
        return meet1_(x, me, null);
      })
  };
}
function propose_(b, me) {
  var teacher = me.role !== 'student',
    id = teacher ? own_(me, b.classId).classId : me.classId,
    e = open_(id),
    m = meetNow_(id);
  if (!m || m.step !== '제안') throw err_('DENY', '지금은 제안을 받지 않습니다.');
  var ps = meetProps_(m),
    o = null;
  if (b.propId) {
    o = ps.filter(function (p) {
      return p.propId === String(b.propId) && (teacher || p.uid === me.uid);
    })[0];
    if (!o) throw err_('INPUT', '없는 제안입니다.');
  }
  if (b.del) {
    if (!o) throw err_('INPUT', '없는 제안입니다.');
    set_('props', o, { gone: 'Y' });
    return council_(b, me);
  }
  if (
    !o &&
    !teacher &&
    ps.some(function (p) {
      return p.uid === me.uid;
    })
  )
    throw err_('INPUT', '제안은 한 사람이 하나만 낼 수 있습니다. 낸 제안을 고쳐 주세요.');
  if (!o && ps.length >= 80) throw err_('LIMIT', '제안이 너무 많습니다.');
  var p = {
    title: str_(b.title, 30, '제안', true),
    amt: amount_(b.amt, BIG, '필요한 돈'),
    why: str_(b.why, 150, '이유', true)
  };
  if (p.amt > Number(e.fund || 0)) throw err_('INPUT', '국고에 있는 돈(' + won_(ecfg_(e), Number(e.fund || 0)) + ')까지만 제안할 수 있습니다.');
  if (p.why.length < 10) throw err_('INPUT', '이유를 10자 이상으로 써 주세요.');
  if (o) set_('props', o, p);
  else {
    p.propId = newId_('p');
    p.classId = id;
    p.meetId = m.meetId;
    p.uid = me.uid;
    p.nick = me.nick;
    p.gone = '';
    p.at = now_();
    add_('props', p);
  }
  return council_(b, me);
}
function vote_(b, me) {
  open_(me.classId);
  var m = meetNow_(me.classId),
    pick = String(b.pick || '');
  if (!m || m.meetId !== b.meetId || m.step !== '투표' || Number(b.round) !== Number(m.round))
    throw err_('INPUT', '투표가 바뀌었습니다. 회의소를 다시 열어 주세요.');
  if (late_(m)) throw err_('DENY', '투표 시간이 끝났습니다.');
  if (json_(m.picks, []).indexOf(pick) < 0) throw err_('INPUT', '후보를 골라 주세요.');
  var voted = json_(m.voted, []),
    t = json_(m.tally, {});
  if (voted.indexOf(me.uid) >= 0) throw err_('DENY', '이미 투표했습니다.');
  voted.push(me.uid);
  t[pick] = (t[pick] || 0) + 1;
  // 투표한 차례로 표를 짐작할 수 없게 명단은 회원 번호 차례로 적습니다.
  set_('meets', m, { voted: JSON.stringify(voted.sort()), tally: JSON.stringify(t) });
  return council_(b, me);
}
function meet_(b, me) {
  var c = own_(me, b.classId),
    e = open_(c.classId),
    m = meetNow_(c.classId),
    op = String(b.op || ''),
    tell = '';
  var need = function (step) {
    if (!m || m.step !== step) throw err_('INPUT', '회의 단계가 바뀌었습니다. 화면을 새로 열어 주세요.');
  };
  var start = function (picks, round) {
    var min = [0, 10, 1440, 4320].indexOf(Number(b.min)) >= 0 ? Number(b.min) : 0;
    set_('meets', m, {
      step: '투표',
      round: round,
      picks: JSON.stringify(picks),
      tally: '{}',
      voted: '[]',
      won: '',
      due: min ? Utilities.formatDate(new Date(Date.now() + min * 60000), 'Asia/Seoul', 'yyyy-MM-dd HH:mm:ss') : ''
    });
  };
  if (op === 'open') {
    if (m) throw err_('INPUT', '이미 열린 회의가 있습니다.');
    m = add_('meets', {
      meetId: newId_('g'),
      classId: c.classId,
      title: str_(b.title, 40, '회의 주제', true),
      step: '제안',
      round: 0,
      picks: '[]',
      tally: '{}',
      voted: '[]',
      due: '',
      won: '',
      spent: '',
      at: now_(),
      rat: ''
    });
    tell = '국고 회의를 열었습니다. 회의소에서 제안을 내 주세요.';
  } else if (op === 'start') {
    need('제안');
    var ok = {};
    meetProps_(m).forEach(function (p) {
      ok[p.propId] = p;
    });
    var picks = (Array.isArray(b.picks) ? b.picks : []).map(String).filter(function (k, i, a) {
      return ok[k] && a.indexOf(k) === i;
    });
    if (!picks.length) throw err_('INPUT', '투표에 올릴 제안을 골라 주세요.');
    if (picks.length > 6) throw err_('INPUT', '후보는 6개까지 올릴 수 있습니다.');
    picks.forEach(function (k) {
      if (Number(ok[k].amt) > Number(e.fund || 0)) throw err_('INPUT', "'" + ok[k].title + "'에 필요한 돈이 국고보다 많습니다.");
    });
    start(picks.concat(SAVE), 1);
    tell = '투표를 시작했습니다. 회의소에서 한 표를 내 주세요.';
  } else if (op === 'close') {
    need('투표');
    var top = top_(m);
    set_('meets', m, { step: '결과', won: top.length === 1 ? top[0] : '' });
    tell = '투표 결과가 나왔습니다. 회의소에서 확인해 보세요.';
  } else if (op === 'runoff') {
    need('결과');
    var tie = top_(m);
    if (tie.length < 2) throw err_('INPUT', '표가 같은 후보가 없습니다.');
    start(tie, Number(m.round) + 1);
    tell = '결선 투표를 시작했습니다. 회의소에서 다시 한 표를 내 주세요.';
  } else if (op === 'spend') {
    need('결과');
    var w = m.won && m.won !== SAVE ? find_('props', 'propId', m.won) : null;
    if (!w) throw err_('INPUT', '뽑힌 제안이 없습니다.');
    fund_(e, -Number(w.amt), '국고 사용', '투표로 정함: ' + w.title);
    set_('meets', m, { step: '끝', spent: w.amt, rat: now_() });
  } else if (op === 'end') {
    // 쓰지 않고 마치기. 제안이나 투표 단계에서 마치면 없던 일이 됩니다.
    if (!m) throw err_('INPUT', '열린 회의가 없습니다.');
    set_('meets', m, { step: '끝', rat: now_(), won: m.step === '결과' ? m.won : 'x', tally: m.step === '결과' ? m.tally : '{}' });
  } else throw err_('INPUT', '알 수 없는 작업입니다.');
  log_(me, '국고 회의 ' + op, m.title);
  if (tell) {
    // 학생 화면에 알림을 띄웁니다. 건물 앞 좌표를 함께 받으면 '모이러 가기' 단추가 붙습니다.
    var n = { id: newId_('n'), text: tell, by: me.nick, k: 'meet' };
    if (b.x !== undefined) {
      n.x = int_(b.x, 0, 9999, 0);
      n.y = int_(b.y, 0, 9999, 0);
    }
    cache_().put('n:' + c.classId, JSON.stringify(n), 90);
  }
  return council_(b, me);
}
