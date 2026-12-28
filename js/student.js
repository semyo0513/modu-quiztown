/* 학생 창: 퀴즈 고르기·풀기·결과, 미션 게시판, 모둠방, 랭킹, 도움방 */
(function () {
  'use strict';
  const { $, esc, ui: UI, game: G } = QT,
    KIND = { ox: 'O/X', mc: '고르기', short: '짧게 쓰기', find: '문장 찾기' };
  const student = () => QT.me.role === 'student';

  /* ===== 퀴즈 ===== */
  UI.quizzes = () => {
    const m = UI.modal({ title: '퀴즈 모험 고르기' });
    UI.load(m, async () => {
      const r = await QT.api('me');
      QT.quizzes = r.quizzes;
      Object.assign(QT.me, { groupId: r.me.groupId, groupName: r.me.groupName });
      UI.setMoney(r.me.econ);
      m.set(
        r.quizzes.length
          ? `<ul class="cards">${r.quizzes.map(q => `<li><div><h3>${esc(q.title)}</h3><p>등불 ${q.lamps}/${q.n}${q.lamps ? ` · ${q.score}점` : ''}${q.done ? ' · 완주' : ''}</p><span class="bar"><i style="width:${q.n ? (q.lamps / q.n) * 100 : 0}%"></i></span></div><button type="button" class="main" data-id="${esc(q.quizId)}" data-done="${q.done ? 1 : ''}">${q.done ? '다시 도전' : q.lamps ? '이어 하기' : '시작'}</button>${q.done ? `<button type="button" class="ghost" data-see="${esc(q.quizId)}">결과 보기</button>` : ''}</li>`).join('')}</ul>${G.quiz ? '<button type="button" class="ghost" data-free>퀴즈를 멈추고 마을 산책하기</button>' : ''}`
          : '<p class="empty">아직 열린 퀴즈가 없습니다. 마을을 둘러보며 별조각을 모아 보세요.</p>'
      );
      m.el.querySelectorAll('[data-id]').forEach(b =>
        UI.act(b, async () => {
          if (b.dataset.done && !(await UI.confirm('다시 도전할까요?', '지난 점수와 기록은 지워지고 처음부터 시작합니다.', '처음부터 하기'))) return;
          await UI.startQuiz(b.dataset.id, !!b.dataset.done);
          m.close();
        })
      );
      m.el.querySelectorAll('[data-see]').forEach(b =>
        UI.act(b, async () => {
          await UI.startQuiz(b.dataset.see, false);
          m.close();
          UI.finale();
        })
      );
      const f = m.el.querySelector('[data-free]');
      if (f)
        f.onclick = () => {
          G.setQuiz(null);
          UI.quest();
          m.close();
        };
    });
  };
  UI.startQuiz = async (id, again) => {
    const q = await QT.api('quizStart', { quizId: id, again });
    q.trial = !student();
    G.setQuiz(q);
    UI.quest();
    QT.sfx('open');
    if (!G.allLit()) QT.toast(`'${q.title}' 모험을 시작합니다.`);
  };

  UI.question = l => {
    const q = l.q,
      S = G.quiz;
    let r = S.res[q.id] || { n: 0, w: [] },
      go = false;
    const m = UI.modal({
      title: `${l.i + 1}번 등불`,
      lock: true,
      onclose: () => {
        if (go) setTimeout(G.goNext, 250);
      }
    });
    const opts = () =>
      q.t === 'ox'
        ? `<div class="ox">${['O', 'X'].map(v => `<button type="button" data-v="${v}" aria-label="${v}">${v}</button>`).join('')}</div>`
        : q.t === 'short'
          ? '<form class="short"><label>답<input name="v" maxlength="100" autocomplete="off" required></label><button type="submit" class="main">확인</button></form>'
          : `<div class="choice ${q.t}">${q.o.map((o, i) => `<button type="button" data-v="${i}">${q.t === 'mc' ? `<i>${i + 1}</i>` : ''}<span>${esc(o)}</span></button>`).join('')}</div>`;
    m.set(`<p class="kind">${KIND[q.t]}</p><p class="ask">${esc(q.q)}</p>${opts()}<div class="msg" role="status" aria-live="polite"></div>`);
    const box = m.el.querySelector('.msg'),
      all = () => m.el.querySelectorAll('[data-v],.short input,.short button');
    const wrong = () =>
      r.w.forEach(v => {
        const b = [...m.el.querySelectorAll('[data-v]')].find(x => x.dataset.v === String(v));
        if (b) {
          b.disabled = true;
          b.classList.add('bad');
        }
      });
    const hint = () => {
      box.className = 'msg try';
      box.innerHTML = `<b>한 번 더 생각해 보세요</b><p>${esc(r.h || '문제를 다시 읽어 보세요.')}</p>`;
    };
    if (r.n) {
      wrong();
      hint();
    }
    async function send(v) {
      all().forEach(b => {
        b.disabled = true;
      });
      box.className = 'msg';
      box.textContent = '확인하는 중…';
      let x;
      try {
        x = await QT.api('answer', { quizId: S.quizId, qid: q.id, v, sec: Math.round(S.sec), n: r.n });
      } catch (e) {
        box.className = 'msg no';
        box.textContent = e.message;
        if (/이미 푼/.test(e.message)) {
          const y = await QT.api('quizStart', { quizId: S.quizId }).catch(() => null);
          if (y) {
            G.setQuiz({ ...y, sec: S.sec });
            m.close();
          }
          return;
        }
        all().forEach(b => {
          b.disabled = false;
        });
        wrong();
        return;
      }
      r = S.res[q.id] = { n: x.n, ok: x.ok, end: x.end, w: x.w, h: x.h, a: x.a, x: x.x };
      if (S.trial && x.end) S.score += x.p;
      else if (x.score !== undefined) S.score = x.score;
      if (!x.end) {
        all().forEach(b => {
          b.disabled = false;
        });
        wrong();
        hint();
        QT.sfx('half');
        m.el.querySelector('.short input')?.select();
        return;
      }
      wrong();
      m.el.querySelectorAll('[data-v]').forEach(b => {
        if (q.t === 'ox' ? b.dataset.v === x.a : q.o[b.dataset.v] === x.a) b.classList.add('good');
      });
      QT.sfx(x.ok ? 'ok' : 'no');
      G.lampDone(l, x.ok);
      UI.quest();
      const end = G.allLit();
      box.className = 'msg ' + (x.ok ? 'yes' : 'no');
      box.innerHTML = `<b>${x.ok ? `정답입니다. ${x.p}점` : `정답은 '${esc(q.t === 'short' ? x.a.split('/')[0] : x.a)}'입니다`}</b>${x.x ? `<p>${esc(x.x)}</p>` : ''}<div class="row end"><button type="button" class="ghost" data-c>여기 있기</button><button type="button" class="main" data-g>${end ? '달빛 누각으로 가기' : '다음 등불로 가기'}</button></div>`;
      box.querySelector('[data-c]').onclick = m.close;
      const g = box.querySelector('[data-g]');
      g.onclick = () => {
        go = true;
        m.close();
      };
      g.focus({ preventScroll: true });
      box.scrollIntoView({ block: 'nearest' });
      if (end) {
        QT.sfx('big');
        QT.toast('등불을 모두 켰습니다. 섬으로 가는 다리가 놓였습니다.');
      }
    }
    m.el.querySelectorAll('[data-v]').forEach(b => {
      b.onclick = () => send(b.dataset.v);
    });
    const f = m.el.querySelector('.short');
    if (f) {
      f.onsubmit = e => {
        e.preventDefault();
        const v = f.elements.v.value.trim();
        if (v) send(v);
      };
    }
  };

  // 누각에 오르면 결과
  UI.finale = () => {
    const S = G.quiz;
    if (!S) {
      QT.toast('달빛 누각입니다. 퀴즈의 등불을 모두 켜면 결과를 볼 수 있습니다.');
      return;
    }
    const m = UI.modal({ title: '달빛 누각' });
    UI.load(m, async () => {
      const trial = S.trial,
        rs = S.qs.map(q => S.res[q.id]);
      let r = trial
        ? {
            score: S.score,
            sec: S.sec,
            n: S.qs.length,
            first: rs.filter(x => x.ok && x.n === 1).length,
            review: S.qs.filter(q => !(S.res[q.id].ok && S.res[q.id].n === 1)).map(q => ({ q: q.q, a: S.res[q.id].a, x: S.res[q.id].x }))
          }
        : await QT.api('quizFinish', { quizId: S.quizId, sec: Math.round(S.sec) });
      if (!S.finished) {
        S.finished = true;
        G.fireworks();
        QT.sfx('big');
      }
      UI.quest();
      if (r.pay && QT.me.econ) UI.setMoney({ ...QT.me.econ, cash: QT.me.econ.cash + r.pay });
      m.set(
        `<div class="score"><strong>${r.score}<small>점</small></strong><p>${esc(S.title)}<br>한 번에 맞힌 문제 ${r.first}/${r.n} · ${UI.time(r.sec)}</p>${r.pay && QT.me.econ ? `<p class="earn">${QT.icon.coin} ${esc(QT.josa(QT.money(QT.me.econ, r.pay), '을', '를'))} 벌었습니다</p>` : ''}</div>${r.review.length ? `<h3>다시 볼 문제</h3><ul class="review">${r.review.map(x => `<li><p>${esc(x.q)}</p><b>${esc(x.a)}</b>${x.x ? `<small>${esc(x.x)}</small>` : ''}</li>`).join('')}</ul>` : '<p class="empty">모든 문제를 한 번에 맞혔습니다.</p>'}<div class="row end"><button type="button" class="ghost" data-f>마을 산책하기</button>${student() ? '<button type="button" class="main" data-q>다른 모험 고르기</button>' : ''}</div>`
      );
      m.el.querySelector('[data-f]').onclick = () => {
        m.close();
        G.setQuiz(null);
        UI.quest();
      };
      const o = m.el.querySelector('[data-q]');
      if (o)
        o.onclick = () => {
          m.close();
          UI.quizzes();
        };
    });
  };

  /* ===== 마을 건물 ===== */
  UI.spot = id => {
    const t = !student();
    if (id === 'rank') return UI.rank();
    if (id === 'camp') return t ? UI.roomPick() : UI.room();
    if (id === 'help') return t ? UI.console('asks') : UI.help();
    if (id === 'office') return t ? UI.console('reviews') : UI.missions(true);
    if (id === 'board') return t ? UI.console('missions') : UI.missions();
    if (['bank', 'mart', 'jobs', 'market', 'hall'].includes(id)) return UI[id]();
  };

  /* ===== 미션 ===== */
  const chip = m =>
    m.lock
      ? ['잠김', 'lock']
      : m.state === '승인'
        ? [m.score + '점 승인', 'good']
        : m.state === '검수대기'
          ? ['검수 기다리는 중', 'wait']
          : m.late
            ? ['마감', 'lock']
            : m.state === '반려'
              ? ['다시 내기', 'bad']
              : ['도전 가능', 'open'];
  UI.missions = mine => {
    const m = UI.modal({ title: mine ? '교무실 제출함' : '미션 게시판', size: 'wide' });
    UI.load(m, async () => {
      const r = await QT.api('missions'),
        l = mine ? r.list.filter(x => x.state !== '대기') : r.list,
        sum = r.list.reduce((s, x) => s + (x.state === '승인' ? x.score : 0), 0);
      m.set(
        `${r.groupId ? `<p class="lead">${esc(QT.me.groupName)} · 받은 점수 ${sum}점</p>` : '<p class="warn">모둠이 아직 없습니다. 선생님이 모둠을 정해 주시면 제출할 수 있습니다.</p>'}${l.length ? `<ul class="cards">${l.map((x, i) => `<li class="tap"><button type="button" data-i="${i}"><span class="chip ${chip(x)[1]}">${chip(x)[0]}</span><b>${esc(x.title)}</b><small>${esc(x.type)} · ${x.points}점${x.due ? ' · 마감 ' + esc(x.due.slice(5)) : ''}</small>${x.lock ? `<small>'${esc(x.lock)}'을 먼저 끝내면 열립니다</small>` : ''}</button></li>`).join('')}</ul>` : `<p class="empty">${mine ? '아직 낸 것이 없습니다.' : '아직 올라온 미션이 없습니다.'}</p>`}`
      );
      m.el.querySelectorAll('[data-i]').forEach(b => {
        b.onclick = () =>
          detail(l[b.dataset.i], () => {
            m.close();
            UI.missions(mine);
          });
      });
    });
  };
  function detail(x, reload) {
    const can = QT.me.groupId && !x.lock && !x.late && (x.state === '대기' || x.state === '반려'),
      file = /문서|음성|영상|복합/.test(x.type),
      link = /링크|음성|영상|복합/.test(x.type),
      need = x.type === '텍스트입력형';
    const m = UI.modal({
      title: x.title,
      lock: can,
      body: `<p><span class="chip ${chip(x)[1]}">${chip(x)[0]}</span> ${esc(x.type)} · ${x.points}점${x.due ? ' · 마감 ' + esc(x.due) : ''}</p>${x.desc ? `<p class="pre">${esc(x.desc)}</p>` : ''}${x.links.length ? `<ul class="links">${x.links.map(l => `<li><a href="${UI.link(l.u)}" target="_blank" rel="noopener noreferrer">${esc(l.k)} 자료 열기</a></li>`).join('')}</ul>` : ''}${x.memo ? `<div class="msg ${x.state === '승인' ? 'yes' : 'no'}"><b>선생님 메모</b><p>${esc(x.memo)}</p></div>` : ''}${x.by ? `<p class="keys">${esc(x.by)} · ${esc(x.at)}에 제출</p>` : ''}
      ${can ? `<form><label>${need ? '내용' : '내용 (선택)'}<textarea name="text" rows="6" maxlength="5000" ${need ? 'required' : ''}></textarea></label>${file ? '<label>파일<input type="file" name="file"><small>10MB까지. 문서, 사진, 소리, 영상, 압축 파일</small></label>' : ''}${link ? '<label>링크<input type="url" name="link" placeholder="https://" maxlength="600"></label>' : ''}<label>내가 한 일<input name="did" maxlength="100" required placeholder="예: 자료 조사와 발표문 쓰기"></label><p class="err" role="alert"></p><button type="submit" class="main big">모둠 이름으로 제출하기</button></form>` : ''}`
    });
    const f = m.el.querySelector('form');
    if (!f) return;
    UI.form(f, async d => {
      let up;
      if (d.file?.size) {
        if (d.file.size > 10485760) throw new Error('파일은 10MB까지 올릴 수 있습니다. 큰 파일은 링크로 내 주세요.');
        const data = await new Promise((ok, no) => {
          const r = new FileReader();
          r.onload = () => ok(String(r.result).split(',')[1] || '');
          r.onerror = () => no(new Error('파일을 읽지 못했습니다.'));
          r.readAsDataURL(d.file);
        });
        up = { name: d.file.name, mime: d.file.type || 'application/octet-stream', data };
      }
      await QT.api('submit', { missionId: x.missionId, text: d.text, link: d.link || '', file: up, did: d.did });
      m.close();
      QT.sfx('ok');
      QT.toast('제출했습니다. 선생님 검수를 기다려 주세요.');
      reload();
    });
  }

  /* ===== 모둠방: 우리 모둠만 보는 글 ===== */
  UI.room = (groupId, name) => {
    if (student() && !QT.me.groupId) {
      UI.modal({ title: '모둠방', body: '<p class="empty">모둠이 아직 없습니다. 선생님께 모둠을 정해 달라고 하세요.</p>' });
      return;
    }
    let t,
      last = '';
    const m = UI.modal({
        title: name || QT.me.groupName,
        onclose: () => clearInterval(t),
        body: `<div class="chat" tabindex="0" aria-live="polite"><p class="wait">불러오는 중…</p></div>${student() ? '<form class="send"><input name="t" maxlength="200" autocomplete="off" aria-label="보낼 말" placeholder="모둠 친구에게 할 말" required><button type="submit" class="main">보내기</button></form><p class="keys">선생님도 이 대화를 볼 수 있습니다.</p>' : ''}`
      }),
      box = m.el.querySelector('.chat');
    const show = l => {
        const k = l.length + (l.at(-1)?.at || '');
        if (k === last) return;
        last = k;
        box.innerHTML = l.length
          ? l
              .map(
                x => `<div class="${x.u === QT.me.uid ? 'mine' : ''}"><small>${esc(x.n)} · ${esc(x.at.slice(11, 16))}</small><p>${esc(x.t)}</p></div>`
              )
              .join('')
          : '<p class="empty">첫 마디를 남겨 보세요.</p>';
        box.scrollTop = box.scrollHeight;
      },
      pull = () =>
        QT.api('chatList', groupId ? { groupId } : {})
          .then(r => show(r.list))
          .catch(e => {
            if (!last) box.innerHTML = `<p class="err">${esc(e.message)}</p>`;
          });
    pull();
    t = setInterval(() => {
      if (!document.hidden) pull();
    }, 7000);
    const f = m.el.querySelector('form');
    if (f)
      UI.form(f, async d => {
        const r = await QT.api('chatSend', { text: d.t });
        f.reset();
        show(r.list);
        f.elements.t.focus();
      });
  };
  UI.roomPick = () => {
    const m = UI.modal({ title: '모둠방 둘러보기' });
    UI.load(m, async () => {
      const r = await QT.api('ranking', { classId: QT.village.classId });
      m.set(
        r.list.length
          ? `<div class="choice">${r.list.map(g => `<button type="button" data-g="${esc(g.groupId)}"><span>${esc(g.name)}</span></button>`).join('')}</div>`
          : '<p class="empty">모둠이 아직 없습니다.</p>'
      );
      m.el.querySelectorAll('[data-g]').forEach(b => {
        b.onclick = () => UI.room(b.dataset.g, b.textContent);
      });
    });
  };

  UI.rank = () => {
    const m = UI.modal({ title: '모둠 랭킹' });
    UI.load(m, async () => {
      const r = await QT.api('ranking', student() ? {} : { classId: QT.village.classId }),
        top = Math.max(1, ...r.list.map(g => g.score));
      m.set(
        r.list.length
          ? `<ol class="rank">${r.list.map((g, i) => `<li class="${g.groupId === QT.me.groupId ? 'mine' : ''}"><i>${i + 1}</i><div><b>${esc(g.name)}</b><span class="bar"><i style="width:${(g.score / top) * 100}%"></i></span><small>승인 미션 ${g.done}개 · 켠 등불 ${g.lamps}개</small></div><strong>${g.score}점</strong></li>`).join('')}</ol><p class="keys">미션 점수가 같으면 등불을 많이 켠 모둠이 앞섭니다.</p>`
          : '<p class="empty">모둠이 아직 없습니다.</p>'
      );
    });
  };

  UI.help = () => {
    const m = UI.modal({
        title: '도움방',
        body: '<form><label>선생님께 묻고 싶은 것<textarea name="text" rows="3" maxlength="300" required></textarea></label><p class="err" role="alert"></p><button type="submit" class="main">질문 보내기</button></form><div class="asks"><p class="wait">불러오는 중…</p></div>'
      }),
      box = m.el.querySelector('.asks');
    const show = l => {
      box.innerHTML = l.length
        ? `<h3>내 질문</h3><ul class="qa">${l.map(a => `<li><p>${esc(a.text)}</p>${a.reply ? `<b>${esc(a.reply)}</b>` : '<small>답변을 기다리는 중</small>'}</li>`).join('')}</ul>`
        : '';
    };
    QT.api('myAsks')
      .then(r => show(r.list))
      .catch(e => {
        box.innerHTML = `<p class="err">${esc(e.message)}</p>`;
      });
    const f = m.el.querySelector('form');
    UI.form(f, async d => {
      const r = await QT.api('ask', { text: d.text });
      f.reset();
      show(r.list);
      QT.toast('질문을 보냈습니다.');
    });
  };
})();
