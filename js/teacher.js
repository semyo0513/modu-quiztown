/* 교사 관리 화면: 학급, 퀴즈, 미션, 검수, 결과, 경제, 질문, 교사 승인 */
(function () {
  'use strict';
  const { $, esc, ui: UI, game: G } = QT,
    api = QT.api;
  let home = null,
    tab = 'class',
    cid = '';
  const cls = () => home.classes.find(c => c.classId === cid),
    KIND = { ox: 'O/X', mc: '고르기', short: '짧게 쓰기', find: '문장 찾기' },
    sw = (n, on, label, attr = '') =>
      `<label class="switch"><input type="checkbox" name="${n}" ${on ? 'checked' : ''} ${attr}><span></span>${label}</label>`;
  const tsv = rows =>
    rows
      .map(r =>
        r
          .map(v =>
            String(v ?? '')
              .replace(/[\t\n]/g, ' ')
              .replace(/^([=+\-@])/, "'$1")
          )
          .join('\t')
      )
      .join('\n');

  UI.console = async t => {
    UI.closeAll();
    QT.net.stop();
    G.setQuiz(null);
    G.background();
    document.body.dataset.view = 'console';
    if (t) tab = t;
    await refresh();
  };
  async function refresh() {
    // 머리글의 숫자와 학급 목록을 새로 읽고 현재 탭을 다시 그립니다.
    try {
      home = await api('tHome');
    } catch (e) {
      if (e.code !== 'AUTH') $('t-body').innerHTML = `<p class="err">${esc(e.message)}</p>`;
      return;
    }
    QT.me = home.me;
    if (!cls()) cid = home.classes[0]?.classId || '';
    const s = $('t-class');
    s.innerHTML = home.classes.length
      ? home.classes.map(c => `<option value="${c.classId}" ${c.classId === cid ? 'selected' : ''}>${esc(c.name)}</option>`).join('')
      : '<option value="">학급 없음</option>';
    s.onchange = () => {
      cid = s.value;
      draw();
    };
    $('t-go').disabled = !cid;
    draw();
  }
  function draw() {
    const T = [
      ['class', '학급', cls()?.wait],
      ['quiz', '퀴즈'],
      ['missions', '미션'],
      ['reviews', '검수', home.todo.subs],
      ['stats', '결과'],
      ['econ', '경제', home.todo.econ],
      ['asks', '질문', home.todo.asks]
    ];
    if (home.me.role === 'admin') T.push(['teachers', '교사 승인', home.todo.teachers]);
    $('t-tabs').innerHTML = T.map(
      ([k, n, c]) => `<button type="button" role="tab" aria-selected="${k === tab}" data-k="${k}">${n}${c ? `<em>${c}</em>` : ''}</button>`
    ).join('');
    $('t-tabs')
      .querySelectorAll('button')
      .forEach(b => {
        b.onclick = () => {
          tab = b.dataset.k;
          draw();
        };
      });
    $('t-tabs').querySelector('[aria-selected=true]')?.scrollIntoView({ block: 'nearest', inline: 'center' });
    const box = $('t-body'),
      key = tab + cid;
    box.dataset.key = key;
    if (!cid && !['class', 'quiz', 'teachers'].includes(tab)) {
      box.innerHTML = '<p class="empty">먼저 학급을 만들어 주세요.</p>';
      return;
    }
    box.innerHTML = '<p class="wait" role="status">불러오는 중…</p>';
    const set = h => {
      if (box.dataset.key !== key) return false;
      box.innerHTML = h;
      return true;
    };
    VIEW[tab](set, box).catch(e => set(`<p class="err" role="alert">${esc(e.message)}</p>`));
  }
  const again = async msg => {
    await refresh();
    if (msg) QT.toast(msg);
  };

  const VIEW = {
    /* ----- 학급과 학생 ----- */
    async class(set, box) {
      const c = cls();
      if (!c) {
        set(
          '<div class="first"><h2>첫 학급을 만들어 보세요</h2><p>학급을 만들면 학생이 가입할 때 쓸 참가 코드가 나옵니다.</p><button type="button" class="main big" data-new>학급 만들기</button></div>'
        );
        box.querySelector('[data-new]').onclick = () => editClass();
        return;
      }
      const r = await api('classDetail', { classId: cid }),
        wait = r.students.filter(s => s.status === '대기');
      if (
        !set(`<section class="codebar"><div><small>학생 참가 코드</small><strong>${esc(c.code)}</strong></div><div class="row"><button type="button" data-copy>코드 복사</button><button type="button" class="ghost" data-newcode>새 코드</button><button type="button" class="ghost" data-edit>학급 설정</button><button type="button" class="ghost" data-new>학급 더 만들기</button></div><p>${c.open ? '가입을 받는 중' : '가입을 닫아 둠'} · ${c.auto ? '바로 승인' : '선생님이 승인'}</p></section>
        <div class="row tools">${wait.length ? `<button type="button" class="main" data-all>대기 ${wait.length}명 모두 승인</button>` : ''}<button type="button" data-bulk>계정 한꺼번에 만들기</button><button type="button" class="ghost" data-mix>모둠 섞어 나누기</button><button type="button" class="ghost" data-names>모둠 이름</button></div>
        ${r.students.length ? `<div class="scroll"><table class="stu"><thead><tr><th>번호</th><th>학생</th><th>모둠</th><th>상태</th><th>별조각</th><th>최근 접속</th><th><span class="sr">관리</span></th></tr></thead><tbody>${r.students.map((s, i) => `<tr><td>${esc(s.no)}</td><td class="who"><canvas width="34" height="48"></canvas><span><b>${esc(s.nick)}</b><small>${esc(s.id)}</small></span></td><td><select data-g="${i}" aria-label="${esc(s.nick)} 모둠"><option value="">없음</option>${r.groups.map(g => `<option value="${g.groupId}" ${g.groupId === s.groupId ? 'selected' : ''}>${esc(g.name)}</option>`).join('')}</select></td><td><span class="chip ${s.status === '승인' ? 'good' : s.status === '대기' ? 'wait' : 'lock'}">${esc(s.status)}</span></td><td>${s.stars}</td><td>${esc(s.last.slice(5, 16)) || '없음'}</td><td>${s.status === '대기' ? `<button type="button" data-ok="${i}">승인</button>` : `<button type="button" class="ghost" data-more="${i}">관리</button>`}</td></tr>`).join('')}</tbody></table></div>` : '<p class="empty">아직 학생이 없습니다. 참가 코드를 알려 주거나 계정을 한꺼번에 만들어 주세요.</p>'}`)
      )
        return;
      const q = s => box.querySelector(s),
        op = (o, more) => api('setStudent', { op: o, ...more });
      box.querySelectorAll('.who canvas').forEach((e, i) => UI.face(e, r.students[i].avatar));
      q('[data-copy]').onclick = () => UI.copy(c.code);
      q('[data-edit]').onclick = () => editClass(c);
      q('[data-new]').onclick = () => editClass();
      UI.act(q('[data-newcode]'), async () => {
        if (
          await UI.confirm(
            '참가 코드를 바꿀까요?',
            '지금 코드로는 더 가입할 수 없게 됩니다. 이미 가입한 학생은 그대로입니다.',
            '새 코드 만들기',
            false
          )
        ) {
          await api('saveClass', { ...c, newCode: true });
          await again('새 코드를 만들었습니다.');
        }
      });
      if (wait.length)
        UI.act(q('[data-all]'), async () => {
          await op('approve', { uids: wait.map(s => s.uid) });
          await again(`${wait.length}명을 승인했습니다.`);
        });
      q('[data-bulk]').onclick = bulk;
      q('[data-names]').onclick = () => names(r.groups);
      q('[data-mix]').onclick = () => mix(r);
      box.querySelectorAll('[data-g]').forEach(s => {
        s.onchange = async () => {
          s.disabled = true;
          try {
            await op('group', { uid: r.students[s.dataset.g].uid, groupId: s.value });
            QT.toast('모둠을 바꿨습니다.');
          } catch (e) {
            QT.toast(e.message);
            draw();
          }
          s.disabled = false;
        };
      });
      box.querySelectorAll('[data-ok]').forEach(b =>
        UI.act(b, async () => {
          const s = r.students[b.dataset.ok];
          await op('approve', { uid: s.uid });
          await again(`${s.nick} 학생을 승인했습니다.`);
        })
      );
      box.querySelectorAll('[data-more]').forEach(b => {
        b.onclick = () => more(r.students[b.dataset.more]);
      });
    },

    /* ----- 퀴즈 ----- */
    async quiz(set, box) {
      if (
        !set(
          `<div class="row tools"><button type="button" class="main" data-new>새 퀴즈</button><button type="button" data-sample>견본 문제로 만들기</button></div>${
            home.quizzes.length
              ? `<ul class="cards">${home.quizzes
                  .map(
                    (q, i) =>
                      `<li><div><h3>${esc(q.title)}</h3><p>문제 ${q.n}개 · ${
                        q.classIds
                          .map(id => esc(home.classes.find(c => c.classId === id)?.name || ''))
                          .filter(Boolean)
                          .join(', ') || '학급을 정하지 않음'
                      }</p>${sw('open', q.open, '학생에게 열기', `data-open="${i}"`)}</div><div class="row"><button type="button" data-edit="${i}">고치기</button><button type="button" class="ghost" data-stat="${i}">결과</button><button type="button" class="ghost" data-del="${i}">삭제</button></div></li>`
                  )
                  .join('')}</ul>`
              : '<p class="empty">퀴즈를 만들면 문제마다 등불이 되어 마을 곳곳에 놓입니다.</p>'
          }`
        )
      )
        return;
      const L = home.quizzes;
      box.querySelector('[data-new]').onclick = () =>
        QT.editQuiz({ title: '', open: true, wide: false, classIds: cid ? [cid] : [], qs: [] }, home.classes, again);
      box.querySelector('[data-sample]').onclick = () =>
        QT.editQuiz(
          { title: '국어 한 바퀴', open: true, wide: true, classIds: cid ? [cid] : [], qs: QT.SAMPLE.map(q => ({ ...q, id: '' })) },
          home.classes,
          again
        );
      box.querySelectorAll('[data-open]').forEach(b => {
        b.onchange = async () => {
          const q = L[b.dataset.open];
          try {
            await api('setQuiz', { quizId: q.quizId, op: b.checked ? 'open' : 'close' });
            q.open = b.checked;
            QT.toast(b.checked ? '학생에게 열었습니다.' : '닫았습니다.');
          } catch (e) {
            b.checked = !b.checked;
            QT.toast(e.message);
          }
        };
      });
      box
        .querySelectorAll('[data-edit]')
        .forEach(b => UI.act(b, async () => QT.editQuiz(await api('getQuiz', { quizId: L[b.dataset.edit].quizId }), home.classes, again)));
      box.querySelectorAll('[data-stat]').forEach(b => {
        b.onclick = () => {
          statId = L[b.dataset.stat].quizId;
          tab = 'stats';
          draw();
        };
      });
      box.querySelectorAll('[data-del]').forEach(b =>
        UI.act(b, async () => {
          const q = L[b.dataset.del];
          await api('setQuiz', { quizId: q.quizId, op: 'delete' });
          await refresh();
          QT.toast(`퀴즈를 지웠습니다: ${q.title}`, {
            label: '되돌리기',
            run: async () => {
              await api('setQuiz', { quizId: q.quizId, op: 'restore' });
              await again('되돌렸습니다. 학생에게는 닫혀 있습니다.');
            }
          });
        })
      );
    },

    /* ----- 미션 ----- */
    async missions(set, box) {
      const r = await api('tMissions', { classId: cid });
      if (
        !set(
          `<div class="row tools"><button type="button" class="main" data-new>새 미션</button><button type="button" data-imp>미션 교실에서 가져오기</button></div>${r.list.length ? `<ul class="cards">${r.list.map((m, i) => `<li><div><h3>${esc(m.title)}</h3><p>${esc(m.type)} · ${m.points}점${m.due ? ' · 마감 ' + esc(m.due.slice(5)) : ''}${m.after ? ` · '${esc(r.list.find(x => x.missionId === m.after)?.title || '')}' 다음` : ''}${m.src ? ' · 가져온 미션' : ''}</p><p>승인 ${m.ok}/${r.groups}모둠${m.wait ? ` · 검수 대기 ${m.wait}` : ''}</p><span class="bar"><i style="width:${r.groups ? (m.ok / r.groups) * 100 : 0}%"></i></span>${sw('open', m.open, '학생에게 열기', `data-open="${i}"`)}</div><div class="row"><button type="button" data-edit="${i}">고치기</button><button type="button" class="ghost" data-del="${i}">삭제</button></div></li>`).join('')}</ul>` : '<p class="empty">미션을 올리면 광장의 미션 게시판에 붙습니다. 모둠이 함께 풀고 제출합니다.</p>'}`
        )
      )
        return;
      const L = r.list;
      box.querySelector('[data-new]').onclick = () => editMission(null, L);
      box.querySelector('[data-imp]').onclick = importer;
      box.querySelectorAll('[data-edit]').forEach(b => {
        b.onclick = () => editMission(L[b.dataset.edit], L);
      });
      box.querySelectorAll('[data-open]').forEach(b => {
        b.onchange = async () => {
          try {
            await api('setMission', { missionId: L[b.dataset.open].missionId, op: b.checked ? 'open' : 'close' });
            QT.toast(b.checked ? '학생에게 열었습니다.' : '닫았습니다.');
          } catch (e) {
            b.checked = !b.checked;
            QT.toast(e.message);
          }
        };
      });
      box.querySelectorAll('[data-del]').forEach(b =>
        UI.act(b, async () => {
          const m = L[b.dataset.del];
          await api('setMission', { missionId: m.missionId, op: 'delete' });
          await refresh();
          QT.toast(`미션을 지웠습니다: ${m.title}`, {
            label: '되돌리기',
            run: async () => {
              await api('setMission', { missionId: m.missionId, op: 'restore' });
              await again('되돌렸습니다.');
            }
          });
        })
      );
    },

    /* ----- 제출물 검수 ----- */
    async reviews(set, box) {
      const all = box.dataset.all === '1',
        r = await api('reviews', { classId: cid, all });
      if (
        !set(
          `<div class="row tools">${sw('all', all, '끝난 것도 보기')}</div>${r.list.length ? `<ul class="subs">${r.list.map((s, i) => `<li data-i="${i}"><header><h3>${esc(s.mission)}</h3><p>${esc(s.group)} · ${esc(s.nick)} · ${esc(s.at.slice(5, 16))} <span class="chip ${s.status === '승인' ? 'good' : s.status === '반려' ? 'bad' : 'wait'}">${esc(s.status)}</span></p></header>${s.text ? `<p class="pre">${esc(s.text)}</p>` : ''}<p class="keys">내가 한 일: ${esc(s.did)}</p><div class="row">${s.link ? `<a class="btn" href="${UI.link(s.link)}" target="_blank" rel="noopener noreferrer">링크 열기</a>` : ''}${s.file ? `<button type="button" data-file>${esc(s.file)} 보기</button>` : ''}</div><form><label>점수<input type="number" name="score" min="0" max="1000" inputmode="numeric" value="${esc(s.score || s.points)}"></label><label class="grow">모둠에게 남길 메모<input name="memo" maxlength="300" value="${esc(s.memo)}" autocomplete="off"></label><button type="submit" class="main">승인</button><button type="button" class="ghost" data-no>돌려보내기</button><p class="err" role="alert"></p></form></li>`).join('')}</ul>` : '<p class="empty">검수할 제출물이 없습니다.</p>'}`
        )
      )
        return;
      box.querySelector('[name=all]').onchange = e => {
        box.dataset.all = e.target.checked ? '1' : '';
        draw();
      };
      box.querySelectorAll('.subs>li').forEach(li => {
        const s = r.list[li.dataset.i],
          f = li.querySelector('form');
        UI.form(f, async d => {
          await api('review', { subId: s.subId, ok: true, score: d.score, memo: d.memo });
          await again(`${s.group}의 제출물을 승인했습니다.`);
        });
        UI.act(f.querySelector('[data-no]'), async () => {
          const memo = f.elements.memo.value.trim();
          if (!memo) {
            f.querySelector('.err').textContent = '무엇을 고치면 좋을지 메모를 남겨 주세요.';
            f.elements.memo.focus();
            return;
          }
          await api('review', { subId: s.subId, ok: false, memo });
          await again(`${s.group}에 돌려보냈습니다.`);
        });
        const b = li.querySelector('[data-file]');
        if (b) UI.act(b, () => openFile(s));
      });
    },

    /* ----- 결과 ----- */
    async stats(set, box) {
      const L = home.quizzes;
      if (!L.length) {
        set('<p class="empty">퀴즈를 먼저 만들어 주세요.</p>');
        return;
      }
      if (!L.some(q => q.quizId === statId)) statId = (L.find(q => q.classIds.includes(cid)) || L[0]).quizId;
      const r = await api('quizStats', { quizId: statId, classId: cid }),
        S = r.students,
        done = S.filter(s => s.done).length,
        rows = r.qs.map((q, i) => ({ ...q, i, pct: q.n ? Math.round((q.ok / q.n) * 100) : null })),
        low = rows.filter(q => q.pct !== null).sort((a, b) => a.pct - b.pct)[0];
      if (
        !set(`<div class="row tools"><label class="grow">퀴즈<select name="q">${L.map(q => `<option value="${q.quizId}" ${q.quizId === statId ? 'selected' : ''}>${esc(q.title)}</option>`).join('')}</select></label><button type="button" data-re>새로 고침</button><button type="button" class="ghost" data-copy>표로 복사</button></div><h2 class="find">${low ? `${low.i + 1}번 문제를 가장 어려워합니다` : '아직 푼 학생이 없습니다'}</h2><p class="lead">${r.total}명 가운데 ${S.length}명이 시작했고 ${done}명이 완주했습니다. 막대는 한 번에 맞힌 비율입니다.</p>
        <ol class="qbars">${rows.map(q => `<li class="${low && q.i === low.i ? 'low' : ''}"><p><i>${q.i + 1}</i>${esc(q.q)}</p><div><span class="bar"><i style="width:${q.pct || 0}%"></i></span><b>${q.pct === null ? '기록 없음' : q.pct + '%'}</b></div>${q.bad ? `<small>가장 많은 오답 '${esc(q.bad)}' ${q.badN}명</small>` : ''}</li>`).join('')}</ol>${S.length ? `<div class="scroll"><table><thead><tr><th>번호</th><th>별명</th><th>점수</th><th>등불</th><th>시간</th></tr></thead><tbody>${S.map(s => `<tr><td>${esc(s.no)}</td><td>${esc(s.nick)}</td><td>${s.score}</td><td>${s.lamps}/${r.qs.length}${s.done ? ' 완주' : ''}</td><td>${UI.time(s.sec)}</td></tr>`).join('')}</tbody></table></div>` : ''}`)
      )
        return;
      box.querySelector('[name=q]').onchange = e => {
        statId = e.target.value;
        draw();
      };
      box.querySelector('[data-re]').onclick = draw;
      box.querySelector('[data-copy]').onclick = () =>
        UI.copy(
          tsv([
            ['번호', '별명', '점수', '켠 등불', '완주', '걸린 시간(초)'],
            ...S.map(s => [s.no, s.nick, s.score, s.lamps, s.done ? 'O' : '', s.sec]),
            [],
            ['문제', '유형', '푼 학생', '한 번에 맞힘', '정답률(%)', '많은 오답'],
            ...rows.map(q => [q.q, KIND[q.t], q.n, q.ok, q.pct ?? '', q.bad])
          ])
        );
    },

    /* ----- 학급 경제: t-economy.js ----- */
    econ: (set, box) => QT.teacherEcon(set, box, cid, refresh),

    async asks(set, box) {
      const r = await api('asks', { classId: cid });
      if (
        !set(
          r.list.length
            ? `<ul class="subs">${r.list.map((a, i) => `<li data-i="${i}"><header><h3>${esc(a.nick)}</h3><p>${esc(a.at.slice(5, 16))}</p></header><p class="pre">${esc(a.text)}</p><form><label class="grow">답변<input name="reply" maxlength="300" value="${esc(a.reply)}" autocomplete="off" required></label><button type="submit" class="${a.reply ? 'ghost' : 'main'}">${a.reply ? '고쳐 보내기' : '답하기'}</button><p class="err" role="alert"></p></form></li>`).join('')}</ul>`
            : '<p class="empty">학생이 도움방에서 보낸 질문이 여기에 모입니다.</p>'
        )
      )
        return;
      box.querySelectorAll('.subs>li').forEach(li =>
        UI.form(li.querySelector('form'), async d => {
          await api('replyAsk', { askId: r.list[li.dataset.i].askId, reply: d.reply });
          await again('답변을 보냈습니다.');
        })
      );
    },

    async teachers(set, box) {
      const r = await api('teachers');
      if (
        !set(
          r.list.length
            ? `<ul class="cards">${r.list.map((t, i) => `<li><div><h3>${esc(t.name)}</h3><p>${esc(t.school)} · ${esc(t.id)}</p><span class="chip ${t.status === '승인' ? 'good' : t.status === '대기' ? 'wait' : 'lock'}">${esc(t.status)}</span></div><div class="row">${t.status === '승인' ? `<button type="button" class="ghost" data-op="resetPw" data-i="${i}">암호 초기화</button><button type="button" class="ghost" data-op="block" data-i="${i}">멈추기</button>` : `<button type="button" class="main" data-op="approve" data-i="${i}">승인</button>`}</div></li>`).join('')}</ul>`
            : '<p class="empty">가입을 신청한 교사가 없습니다.</p>'
        )
      )
        return;
      box.querySelectorAll('[data-op]').forEach(b =>
        UI.act(b, async () => {
          const t = r.list[b.dataset.i],
            op = b.dataset.op;
          if (
            op !== 'approve' &&
            !(await UI.confirm(
              op === 'block' ? '이 교사 계정을 멈출까요?' : '암호를 초기화할까요?',
              `${t.name} (${t.id})`,
              op === 'block' ? '멈추기' : '초기화'
            ))
          )
            return;
          const x = await api('setTeacher', { uid: t.uid, op });
          await again(op === 'approve' ? '승인했습니다.' : '');
          if (x.pw) secrets([{ id: t.id, nick: t.name, pw: x.pw }]);
        })
      );
    }
  };
  let statId = '';

  /* ===== 학급 창 ===== */
  function editClass(c) {
    const m = UI.modal({
        title: c ? '학급 설정' : '학급 만들기',
        lock: true,
        body: `<form><label>학급 이름<input name="name" maxlength="20" required value="${esc(c?.name || '')}" placeholder="예: 1학년 3반"></label>${sw('open', c ? c.open : true, '참가 코드로 가입 받기')}${sw('auto', c ? c.auto : false, '승인 없이 바로 들어오기')}<p class="keys">바로 들어오기를 켜면 코드를 아는 누구나 들어올 수 있습니다. 가입이 끝나면 가입 받기를 꺼 두세요.</p><p class="err" role="alert"></p><div class="row end">${c ? '<button type="button" class="ghost" data-close>학급 닫기</button>' : ''}<button type="submit" class="main">${c ? '저장' : '만들기'}</button></div></form>`
      }),
      f = m.el.querySelector('form');
    UI.form(f, async d => {
      const r = await api('saveClass', { classId: c?.classId, name: d.name, open: d.open === 'on', auto: d.auto === 'on' });
      cid = r.classId;
      m.close();
      await again('저장했습니다.');
    });
    const x = f.querySelector('[data-close]');
    if (x)
      UI.act(x, async () => {
        if (await UI.confirm('학급을 닫을까요?', '목록에서 사라지고 이 학급에는 더 가입할 수 없습니다. 기록은 시트에 남습니다.', '학급 닫기')) {
          await api('saveClass', { ...c, close: true });
          m.close();
          await again('학급을 닫았습니다.');
        }
      });
  }
  // 임시 비밀번호는 이 창에서 한 번만 보입니다. 서버에는 풀 수 없는 값만 남습니다.
  function secrets(l) {
    if (!l.length) {
      QT.toast('이미 모두 만들어져 있습니다.');
      return;
    }
    const m = UI.modal({
      title: '임시 비밀번호',
      lock: true,
      body: `<p class="warn">이 창을 닫으면 다시 볼 수 없습니다. 지금 적거나 복사해 두세요. 학생은 처음 들어올 때 비밀번호를 바꿉니다.</p><div class="scroll"><table><thead><tr><th>별명</th><th>아이디</th><th>임시 비밀번호</th></tr></thead><tbody>${l.map(s => `<tr><td>${esc(s.nick)}</td><td>${esc(s.id)}</td><td><b class="mono">${esc(s.pw)}</b></td></tr>`).join('')}</tbody></table></div><button type="button" class="main" data-c>표로 복사</button>`
    });
    m.el.querySelector('[data-c]').onclick = () => UI.copy(tsv([['별명', '아이디', '임시 비밀번호'], ...l.map(s => [s.nick, s.id, s.pw])]));
  }
  function bulk() {
    const m = UI.modal({
      title: '계정 한꺼번에 만들기',
      body: '<form><p>번호로 아이디와 임시 비밀번호를 만듭니다. 학생이 직접 가입하지 않아도 됩니다.</p><div class="two"><label>첫 번호<input type="number" name="from" min="1" max="99" value="1" required></label><label>끝 번호<input type="number" name="to" min="1" max="99" value="25" required></label></div><p class="err" role="alert"></p><button type="submit" class="main big">만들기</button></form>'
    });
    UI.form(m.el.querySelector('form'), async d => {
      const r = await api('bulkStudents', { classId: cid, from: d.from, to: d.to });
      m.close();
      await refresh();
      secrets(r.list);
    });
  }
  function mix(r) {
    const n = r.students.filter(s => s.status === '승인').length,
      m = UI.modal({
        title: '모둠 섞어 나누기',
        body: `<form><p>승인된 학생 ${n}명을 고르게 섞어 나눕니다. 지금 모둠 배정은 바뀝니다.</p><label>모둠 수<input type="number" name="n" min="2" max="10" value="${Math.max(2, r.groups.length || 6)}" required></label><p class="err" role="alert"></p><button type="submit" class="main big">나누기</button></form>`
      });
    UI.form(m.el.querySelector('form'), async d => {
      await api('saveGroups', { classId: cid, n: d.n });
      m.close();
      await again('모둠을 나눴습니다.');
    });
  }
  function names(gs) {
    const m = UI.modal({
      title: '모둠 이름',
      body: `${gs.map(g => `<form data-g="${g.groupId}" class="line"><label class="grow"><span class="sr">모둠 이름</span><input name="to" maxlength="12" value="${esc(g.name)}" required></label><button type="submit" class="ghost">바꾸기</button><p class="err"></p></form>`).join('')}<form class="line" data-add><label class="grow">새 모둠<input name="name" maxlength="12" required></label><button type="submit" class="main">만들기</button><p class="err"></p></form>`
    });
    m.el.querySelectorAll('[data-g]').forEach(f =>
      UI.form(f, async d => {
        await api('saveGroups', { classId: cid, rename: f.dataset.g, to: d.to });
        await again('이름을 바꿨습니다.');
      })
    );
    UI.form(m.el.querySelector('[data-add]'), async d => {
      const r = await api('saveGroups', { classId: cid, name: d.name });
      m.close();
      await again('모둠을 만들었습니다.');
      names(r.groups);
    });
  }
  function more(s) {
    const m = UI.modal({
      title: s.nick,
      body: `<div class="prof"><canvas width="84" height="118"></canvas><div><p>아이디 ${esc(s.id)}</p><p>별조각 ${s.stars}개</p><p>최근 접속 ${esc(s.last || '없음')}</p></div></div><div class="stack"><button type="button" data-op="resetPw">비밀번호 초기화</button>${s.status === '승인' ? '<button type="button" class="ghost" data-op="block">사용 멈추기</button>' : '<button type="button" class="ghost" data-op="approve">다시 쓰게 하기</button>'}<button type="button" class="ghost red" data-op="delete">학생 삭제</button></div>`
    });
    UI.face(m.el.querySelector('canvas'), s.avatar);
    m.el.querySelectorAll('[data-op]').forEach(b =>
      UI.act(b, async () => {
        const op = b.dataset.op;
        if (
          op === 'delete' &&
          !(await UI.confirm('학생을 삭제할까요?', `${s.nick} 학생의 아이디·별명·비밀번호를 지웁니다. 되돌릴 수 없습니다.`, '삭제하기'))
        )
          return;
        const r = await api('setStudent', { uid: s.uid, op });
        m.close();
        await again({ block: '사용을 멈췄습니다.', approve: '다시 쓸 수 있습니다.', delete: '삭제했습니다.' }[op]);
        if (op === 'resetPw') secrets(r.list);
      })
    );
  }

  /* ===== 미션 창 ===== */
  function editMission(x, L) {
    const TY = ['텍스트입력형', '문서제출형', '음성제출형', '영상제출형', '링크제출형', '복합형'],
      LK = ['영상', '오디오', 'PDF', '이미지', '링크'],
      row = (l = { k: '링크', u: '' }) =>
        `<div class="line lk"><select aria-label="자료 종류">${LK.map(k => `<option ${k === l.k ? 'selected' : ''}>${k}</option>`).join('')}</select><input type="url" placeholder="https://" maxlength="600" value="${esc(l.u)}" aria-label="자료 주소"></div>`;
    const m = UI.modal({
      title: x ? '미션 고치기' : '새 미션',
      size: 'wide',
      lock: true,
      body: `<form><label>제목<input name="title" maxlength="60" required value="${esc(x?.title || '')}"></label><label>설명<textarea name="desc" rows="5" maxlength="1500">${esc(x?.desc || '')}</textarea></label><div class="two"><label>내는 방법<select name="type">${TY.map(t => `<option ${t === x?.type ? 'selected' : ''}>${t}</option>`).join('')}</select></label><label>배점<input type="number" name="points" min="0" max="1000" value="${x?.points ?? 100}" required></label><label>마감 (선택)<input type="datetime-local" name="due" value="${esc((x?.due || '').replace(' ', 'T'))}"></label><label>먼저 끝낼 미션<select name="after"><option value="">없음</option>${L.filter(
        o => o.missionId !== x?.missionId
      )
        .map(o => `<option value="${o.missionId}" ${o.missionId === x?.after ? 'selected' : ''}>${esc(o.title)}</option>`)
        .join(
          ''
        )}</select></label></div><fieldset><legend>자료 링크</legend><div class="lks">${(x?.links?.length ? x.links : [undefined]).map(row).join('')}</div><button type="button" class="ghost" data-add>링크 더하기</button></fieldset>${sw('open', x ? x.open : true, '학생에게 열기')}<p class="err" role="alert"></p><button type="submit" class="main big">저장하기</button></form>`
    });
    m.el.querySelector('[data-add]').onclick = () => {
      const b = m.el.querySelector('.lks');
      if (b.children.length < 6) b.insertAdjacentHTML('beforeend', row());
    };
    UI.form(m.el.querySelector('form'), async d => {
      await api('saveMission', {
        ...d,
        missionId: x?.missionId,
        classId: cid,
        open: d.open === 'on',
        links: [...m.el.querySelectorAll('.lk')].map(e => ({ k: e.querySelector('select').value, u: e.querySelector('input').value }))
      });
      m.close();
      await again('미션을 저장했습니다.');
    });
  }
  function importer() {
    const m = UI.modal({
      title: '미션 교실에서 가져오기',
      lock: true,
      body: `<form><p>쓰고 있는 '미션 교실'의 학급 참가 코드를 넣으면 미션과 모둠 이름을 복사해 옵니다. 미션 교실의 자료는 바뀌지 않고, 가져온 미션은 닫힌 채로 들어옵니다.</p><label>학급 참가 코드<input name="code" maxlength="10" autocapitalize="characters" autocomplete="off" required></label><details><summary>웹앱 주소 바꾸기</summary><label>미션 교실 웹앱 주소<input type="url" name="url" value="${esc(QT.CFG.MISSION_URL)}" required></label></details>${QT.DEMO ? '<p class="warn">체험판은 견본 자료로 흉내 냅니다. 코드에 MC2026을 넣어 보세요.</p>' : ''}<p class="err" role="alert"></p><button type="submit" class="main big">가져오기</button></form>`
    });
    UI.form(m.el.querySelector('form'), async d => {
      const r = await api('importMissions', { classId: cid, url: d.url, code: d.code });
      m.close();
      await again(`'${r.from}'에서 미션 ${r.missions}개, 모둠 ${r.groups}개를 가져왔습니다.`);
    });
  }
  async function openFile(s) {
    // 제출 파일은 드라이브에서 공유하지 않고, 이 화면으로만 받아 옵니다.
    const r = await api('getFile', { subId: s.subId }),
      b = Uint8Array.from(atob(r.data), c => c.charCodeAt(0)),
      safe = /^(image\/(png|jpeg)|audio\/|video\/)/.test(r.mime),
      u = URL.createObjectURL(new Blob([b], { type: safe ? r.mime : 'application/octet-stream' })),
      v = r.mime.split('/')[0];
    const m = UI.modal({
      title: r.name,
      size: 'wide',
      onclose: () => setTimeout(() => URL.revokeObjectURL(u), 5000),
      body: `${safe ? (v === 'image' ? `<img src="${u}" alt="${esc(r.name)}">` : `<${v} src="${u}" controls></${v}>`) : '<p>이 파일은 내려받아 열어 주세요.</p>'}<p><a class="btn" href="${u}" download="${esc(r.name)}">내려받기</a></p>${QT.DEMO ? '<p class="keys">체험판에서는 내려받기가 막힐 수 있습니다.</p>' : ''}`
    });
    return m;
  }

  /* ===== 교사가 마을에 들어갔을 때 ===== */
  UI.enterVillage = () => {
    const c = cls();
    if (c) ((QT.village = c), QT.enterVillage(c.room, c.classId));
  };
  UI.gather = () => {
    const m = UI.modal({
      title: '학생에게 알리기',
      body: '<form><label>알릴 말<input name="text" maxlength="80" autocomplete="off" placeholder="예: 광장으로 모여 주세요"></label><label class="check"><input type="checkbox" name="gather" checked><span>지금 내가 있는 곳으로 모이는 단추 붙이기</span></label><p class="err" role="alert"></p><button type="submit" class="main big">알리기</button></form>'
    });
    UI.form(m.el.querySelector('form'), async d => {
      await api('notice', { classId: QT.village.classId, text: d.text, gather: d.gather === 'on', x: G.me.x, y: G.me.y });
      m.close();
      QT.toast('알렸습니다. 학생 화면에는 몇 초 안에 뜹니다.');
    });
  };
  UI.tryQuiz = () => {
    const m = UI.modal({
      title: '퀴즈 풀어 보기',
      body: home.quizzes.length
        ? `<p>학생 화면 그대로 풀어 봅니다. 점수는 저장되지 않습니다.</p><div class="choice">${home.quizzes.map((q, i) => `<button type="button" data-i="${i}"><span>${esc(q.title)}</span></button>`).join('')}</div>`
        : '<p class="empty">퀴즈를 먼저 만들어 주세요.</p>'
    });
    m.el.querySelectorAll('[data-i]').forEach(b =>
      UI.act(b, async () => {
        await UI.startQuiz(home.quizzes[b.dataset.i].quizId);
        m.close();
      })
    );
  };
  UI.bindConsole = () => {
    $('t-go').onclick = UI.enterVillage;
    $('t-out').onclick = QT.logout;
    $('t-pw').onclick = () => UI.password();
  };
})();
