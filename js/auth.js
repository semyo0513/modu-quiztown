/* 로그인, 학생 가입, 교사 가입, 비밀번호 바꾸기 */
(function () {
  'use strict';
  const { $, esc, ui: UI } = QT,
    field = (l, n, attr = '', hint = '') => `<label>${l}<input name="${n}" ${attr}>${hint ? `<small>${hint}</small>` : ''}</label>`;
  const PW = 'type="password" autocomplete="new-password" minlength="8" maxlength="64" required',
    ID = 'autocomplete="username" autocapitalize="none" spellcheck="false" minlength="4" maxlength="20" pattern="[A-Za-z0-9_\\-]{4,20}" required';
  const need2 = d => {
    if (d.pw !== d.pw2) throw new Error('비밀번호 두 칸이 서로 다릅니다.');
  };
  const VIEWS = {
    login: () =>
      `<form>${field('아이디', 'id', 'autocomplete="username" autocapitalize="none" spellcheck="false" maxlength="40" required')}${field('비밀번호', 'pw', 'type="password" autocomplete="current-password" maxlength="64" required')}<p class="err" role="alert"></p><button type="submit" class="main big">마을로 들어가기</button></form>${QT.DEMO ? `<div class="demo"><p><b>체험판입니다.</b> 가입부터 완주까지 모두 해 볼 수 있고, 기록은 이 브라우저에만 남습니다.</p><div class="row"><button type="button" data-as="haneul">학생으로 체험</button><button type="button" data-as="teacher">선생님으로 체험</button></div></div>` : ''}`,
    student:
      () => `<form><div class="code"><label>학급 참가 코드<input name="code" maxlength="6" autocomplete="off" autocapitalize="characters" spellcheck="false" required ${QT.DEMO ? 'value="DEMO24"' : ''}></label><output id="c-name">선생님께 받은 여섯 글자</output></div>${field('별명', 'nick', 'maxlength="8" autocomplete="off" required', '친구들에게 보입니다. 이름 대신 별명을 쓰세요.')}${field('번호 (선택)', 'no', 'type="number" min="1" max="99" inputmode="numeric" autocomplete="off"')}${field('아이디', 'id', ID, '영어와 숫자 4~20자')}${field('비밀번호', 'pw', PW, '글자와 숫자를 섞어 8자 이상')}${field('비밀번호 다시', 'pw2', PW)}
      <label class="check"><input type="checkbox" name="agree" required><span>아이디·별명·번호와 학습 기록이 이 수업에만 쓰이고, 선생님이 볼 수 있으며, 요청하면 지워진다는 것을 확인했습니다. 만 14세가 안 되었다면 보호자 동의서를 선생님께 냈습니다.</span></label><p class="err" role="alert"></p><button type="submit" class="main big">학생으로 가입</button></form>`,
    teacher:
      () => `<form>${field('이름', 'name', 'maxlength="20" autocomplete="name" required')}${field('학교', 'school', 'maxlength="30" autocomplete="organization" required')}${field('학생에게 보일 이름', 'nick', 'maxlength="10" autocomplete="off" placeholder="예: 박 선생님" required')}${field('아이디', 'id', ID, '영어와 숫자 4~20자')}${field('비밀번호', 'pw', PW, '글자와 숫자를 섞어 8자 이상')}${field('비밀번호 다시', 'pw2', PW)}
      <details><summary>관리자 코드가 있어요</summary>${field('관리자 코드', 'code', 'maxlength="20" autocomplete="off" autocapitalize="characters" spellcheck="false"', '서버를 처음 설정한 사람만 한 번 씁니다.')}</details><p class="err" role="alert"></p><button type="submit" class="main big">교사로 가입 신청</button></form>`
  };
  const TABS = [
    ['login', '로그인'],
    ['student', '학생 가입'],
    ['teacher', '교사 가입']
  ];

  async function login(id, pw) {
    const r = await QT.api('login', { id, pw });
    QT.setToken(r.token);
    await QT.enter(r.me);
  }
  function done(title, text) {
    $('auth-body').innerHTML =
      `<div class="done"><h2>${esc(title)}</h2><p>${esc(text)}</p><button type="button" class="big">로그인 화면으로</button></div>`;
    $('auth-body').querySelector('button').onclick = () => show('login');
  }
  function show(k) {
    $('auth-tabs').innerHTML = TABS.map(
      ([id, n]) => `<button type="button" role="tab" aria-selected="${id === k}" data-k="${id}">${n}</button>`
    ).join('');
    $('auth-tabs')
      .querySelectorAll('button')
      .forEach(b => {
        b.onclick = () => show(b.dataset.k);
      });
    const box = $('auth-body');
    box.innerHTML = VIEWS[k]();
    box.scrollTop = 0;
    const f = box.querySelector('form');
    if (k === 'login') {
      UI.form(f, d => login(d.id, d.pw));
      box.querySelectorAll('[data-as]').forEach(b => UI.act(b, () => login(b.dataset.as, 'demo1234')));
    }
    if (k === 'student') {
      // 코드를 다 쓰면 학급 이름을 보여 주어 잘못 들어가는 일을 막습니다.
      const c = f.elements.code,
        o = $('c-name');
      const look = async () => {
        const v = (c.value = c.value.toUpperCase().replace(/[^A-Z0-9]/g, ''));
        if (v.length < 6) {
          o.textContent = '선생님께 받은 여섯 글자';
          o.className = '';
          return;
        }
        try {
          const r = await QT.api('classInfo', { code: v });
          if (c.value !== v) return;
          o.textContent = r.open ? r.name : r.name + ' · 지금은 가입을 받지 않습니다';
          o.className = r.open ? 'good' : 'bad';
        } catch (e) {
          o.textContent = e.message;
          o.className = 'bad';
        }
      };
      c.oninput = look;
      if (c.value) look();
      UI.form(f, async d => {
        need2(d);
        const r = await QT.api('signupStudent', { code: d.code, id: d.id, pw: d.pw, nick: d.nick, no: d.no, agree: d.agree === 'on' });
        if (r.status === '승인') {
          QT.toast(r.className + '에 가입했습니다.');
          await login(d.id, d.pw);
        } else done('가입 신청을 보냈습니다', r.className + ' 선생님이 승인하면 바로 들어올 수 있습니다.');
      });
    }
    if (k === 'teacher')
      UI.form(f, async d => {
        need2(d);
        const r = await QT.api('signupTeacher', { name: d.name, school: d.school, nick: d.nick, id: d.id, pw: d.pw, code: d.code });
        if (r.status === '승인') {
          QT.toast('관리자로 가입했습니다.');
          await login(d.id, d.pw);
        } else done('가입 신청을 보냈습니다', '관리자 선생님이 승인하면 들어올 수 있습니다.');
      });
  }
  UI.auth = () => {
    UI.closeAll(true);
    document.body.dataset.view = 'auth';
    QT.game.background();
    show('login');
  };

  // 비밀번호 바꾸기. 임시 비밀번호로 들어온 사람은 반드시 바꿔야 다음으로 넘어갑니다.
  UI.password = force =>
    new Promise(ok => {
      let did = false;
      const m = UI.modal({
        title: '비밀번호 바꾸기',
        force,
        lock: true,
        onclose: () => ok(did),
        body: `<form>${force ? '<p>임시 비밀번호로 들어왔습니다. 나만 아는 비밀번호로 바꿔 주세요.</p>' : ''}${field('지금 비밀번호', 'old', 'type="password" autocomplete="current-password" required')}${field('새 비밀번호', 'pw', PW, '글자와 숫자를 섞어 8자 이상')}${field('새 비밀번호 다시', 'pw2', PW)}<p class="err" role="alert"></p><button type="submit" class="main big">바꾸기</button></form>`
      });
      UI.form(m.el.querySelector('form'), async d => {
        need2(d);
        const r = await QT.api('changePw', { old: d.old, pw: d.pw });
        QT.setToken(r.token);
        if (QT.me) QT.me.must = false;
        did = true;
        m.close();
        QT.toast('비밀번호를 바꿨습니다.');
      });
    });
})();
