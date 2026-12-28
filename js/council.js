/* 마을 회의소: 국고를 어디에 쓸지 제안하고 투표합니다. 비밀 투표라 누가 무엇을 골랐는지는 서버에도 남지 않습니다. */
(function () {
  'use strict';
  const { esc, ui: UI, world: w } = QT,
    C = (QT.council = {}),
    SAVE = '-'; // '쓰지 않고 모으기'. Code.gs의 SAVE와 같아야 합니다.
  const STEP = ['제안', '투표', '결과'],
    steps = s => `<ol class="steps">${STEP.map((n, i) => `<li ${n === s ? 'aria-current="step"' : ''}><b>${i + 1}</b>${n}</li>`).join('')}</ol>`,
    MIN = [
      [0, '내가 마감할 때까지'],
      [10, '10분 뒤'],
      [1440, '하루 뒤'],
      [4320, '사흘 뒤']
    ],
    until = m => (m.late ? '투표 시간이 끝났습니다' : m.due ? `${esc(m.due.slice(5, 16))}까지` : ''),
    nameOf = (m, k) => (k === SAVE ? '쓰지 않고 모으기' : m.props.find(p => p.propId === k)?.title || ''),
    limit = (sel = 0) =>
      `<label>투표 시간<select name="min">${MIN.map(([v, n]) => `<option value="${v}" ${v === sel ? 'selected' : ''}>${n}</option>`).join('')}</select></label>`;

  // 결과 막대. 글자로도 표 수와 뽑힌 제안을 알려 줍니다.
  function bars(m, money) {
    const l = [...m.props.map(p => p.propId), ...(m.save ? [SAVE] : [])],
      max = Math.max(1, ...l.map(k => m.tally[k] || 0));
    return `<div class="bars">${l
      .sort((a, b) => (m.tally[b] || 0) - (m.tally[a] || 0))
      .map(k => {
        const p = m.props.find(x => x.propId === k),
          v = m.tally[k] || 0;
        return `<div class="bar1 ${m.won === k ? 'win1' : ''}"><span>${esc(nameOf(m, k))}${p ? `<small>${money(p.amt)}${p.nick ? ' · ' + esc(p.nick) : ''}</small>` : ''}</span><i style="--w:${(v / max) * 100}%"></i><b>${v}표</b></div>`;
      })
      .join('')}</div>`;
  }
  const verdict = (m, money) =>
    m.won === SAVE
      ? '이번에는 쓰지 않고 모으기로 했습니다.'
      : m.won
        ? `<b>${esc(QT.josa(nameOf(m, m.won), '이', '가'))}</b> 뽑혔습니다.${m.spent ? ` 국고에서 ${QT.josa(money(m.spent), '을', '를')} 썼습니다.` : m.step === '끝' ? ' 국고는 쓰지 않았습니다.' : ''}`
        : m.top.length > 1
          ? `${m.top.map(k => esc(nameOf(m, k))).join(', ')}의 표가 같습니다.`
          : '낸 표가 없습니다.';
  const past = (l, money) =>
    l.length
      ? `<details class="past"><summary>지난 회의 ${l.length}번</summary>${l.map(m => `<section><h3>${esc(m.title)}</h3><p>${esc(m.rat.slice(5, 10))} · ${verdict(m, money)}</p>${bars(m, money)}</section>`).join('')}</details>`
      : '';

  /* ===== 학생 ===== */
  UI.hall = () => {
    if (QT.me.role !== 'student') {
      QT.econTab = 'vote';
      return UI.console('econ');
    }
    let R;
    const nt = document.getElementById('notice');
    if (nt.dataset.k === 'meet') UI.hide(nt); // 회의 알림을 보고 들어왔으면 알림은 내립니다.
    const m = UI.modal({
        title: '마을 회의소',
        size: 'wide',
        onclose: () => {
          UI.onNotice = null;
        }
      }),
      money = n => esc(QT.money(R.cfg, n)),
      load = async () => {
        R = await QT.api('council');
        paint();
      };
    // 쓰던 글이 있으면 알림이 와도 지우지 않습니다.
    UI.onNotice = n => {
      QT.toast(n.text);
      if (!m.el.querySelector('textarea')?.value) load().catch(() => {});
    };
    const act = async (name, body, msg, sound = 'ok') => {
      R = await QT.api(name, body);
      paint();
      QT.sfx(sound);
      if (msg) QT.toast(msg);
    };
    function view() {
      if (!R.on) return '<p class="empty">아직 문을 열지 않았습니다. 선생님이 학급 경제를 켜면 열립니다.</p>';
      const n = R.now,
        purse = `<p class="purse"><span>국고에 모인 돈</span><strong>${money(R.fund)}</strong></p>`;
      if (!n)
        return `${purse}<p class="empty">지금 열린 회의가 없습니다. 선생님이 회의를 열면 국고를 어디에 쓸지 제안하고 투표합니다.</p>${past(R.past, money)}`;
      const top = `${purse}${steps(n.step)}<h3 class="topic">${esc(n.title)}</h3>`;
      if (n.step === '제안') {
        const p = n.props[0];
        return `${top}<p class="lead">지금까지 제안 ${n.total}개. 선생님이 투표에 올리면 친구들에게 보입니다. 투표하는 동안에는 누가 냈는지 보이지 않습니다.</p>
          <form><label>무엇에 쓸까요?<input name="title" maxlength="30" autocomplete="off" value="${esc(p?.title || '')}" placeholder="예: 비 오는 날 할 보드게임" required></label><label>필요한 돈<input type="number" name="amt" min="1" max="${R.fund}" inputmode="numeric" value="${p?.amt ?? ''}" required><small>국고에 있는 ${money(R.fund)}까지</small></label><label>친구들을 설득할 이유<textarea name="why" rows="3" minlength="10" maxlength="150" required placeholder="누구에게 어떤 점이 좋은지 써 보세요">${esc(p?.why || '')}</textarea></label><p class="err" role="alert"></p><div class="row end">${p ? '<button type="button" class="ghost" data-del>제안 거두기</button>' : ''}<button type="submit" class="main">${p ? '제안 고치기' : '제안하기'}</button></div></form>${past(R.past, money)}`;
      }
      if (n.step === '투표') {
        const join = `<p class="lead">${n.n}명 가운데 ${n.voted}명이 투표했습니다${until(n) ? ' · ' + until(n) : ''}</p>`;
        if (n.done || n.late)
          return `${top}${join}<p class="empty">${n.done ? '투표했습니다. ' : ''}선생님이 결과를 발표하면 여기에서 볼 수 있습니다.</p><div class="row end"><button type="button" class="ghost" data-again>새로 고침</button></div>`;
        return `${top}${n.round > 1 ? '<p class="warn">표가 같아 결선 투표를 합니다. 다시 한 표를 내 주세요.</p>' : ''}${join}<form><fieldset class="choice radio ballot"><legend class="sr">후보</legend>${n.props.map(p => `<label><input type="radio" name="pick" value="${esc(p.propId)}" required><span><b>${esc(p.title)} <em>${money(p.amt)}</em></b><small>${esc(p.why)}</small></span></label>`).join('')}${n.save ? `<label><input type="radio" name="pick" value="${SAVE}" required><span><b>쓰지 않고 모으기</b><small>나중에 더 큰 일에 쓰도록 남겨 둡니다.</small></span></label>` : ''}</fieldset><p class="keys">비밀 투표입니다. 누가 무엇을 골랐는지는 선생님도 볼 수 없습니다.</p><p class="err" role="alert"></p><button type="submit" class="main big">투표하기</button></form>`;
      }
      return `${top}<p class="lead">${verdict(n, money)}</p>${bars(n, money)}${past(R.past, money)}`;
    }
    function paint() {
      m.set(view());
      const n = R.now,
        f = m.el.querySelector('form'),
        re = m.el.querySelector('[data-again]'),
        del = m.el.querySelector('[data-del]');
      if (re) UI.act(re, load);
      if (del)
        UI.act(del, async () => {
          if (await UI.confirm('제안을 거둘까요?', '쓴 내용이 지워집니다.', '거두기'))
            await act('propose', { propId: n.props[0].propId, del: true }, '제안을 거두었습니다.');
        });
      if (!f) return;
      if (n.step === '제안')
        UI.form(f, v => act('propose', { ...v, propId: n.props[0]?.propId }, n.props[0] ? '제안을 고쳤습니다.' : '제안했습니다.'));
      else
        UI.form(f, async v => {
          if (await UI.confirm(`${nameOf(n, v.pick)}`, '이 후보에 투표할까요? 한 번 내면 바꿀 수 없습니다.', '투표하기', false))
            await act('vote', { meetId: n.meetId, round: n.round, pick: v.pick }, '한 표를 냈습니다.', 'big');
        });
    }
    UI.load(m, load);
    return m;
  };

  /* ===== 교사: 경제 탭의 '국고 투표' ===== */
  C.page = R => {
    const money = n => esc(QT.money(R.cfg, n)),
      n = R.now,
      fund = `<section class="codebar money"><div><small>학급 국고</small><strong>${money(R.fund)}</strong></div>${n?.step === '투표' ? `<div><small>투표한 학생</small><strong>${n.voted}/${n.n}</strong></div>` : n ? `<div><small>제안</small><strong>${n.total}개</strong></div>` : ''}</section>`;
    if (!n)
      return `${fund}<form class="openf"><h2>국고 회의 열기</h2><p>학생이 국고를 쓸 곳을 제안하고, 선생님이 고른 후보로 비밀 투표를 합니다. 뽑힌 제안의 돈은 단추 하나로 국고에서 빠집니다.</p><label>회의 주제<input name="title" maxlength="40" autocomplete="off" value="국고를 어디에 쓸까요?" required></label><p class="err" role="alert"></p><button type="submit" class="main big">회의 열고 제안 받기</button></form>${past(R.past, money)}`;
    const top = `${fund}${steps(n.step)}<h2 class="topic">${esc(n.title)}</h2>`,
      quit = '<button type="button" class="ghost" data-quit>회의 그만두기</button>';
    if (n.step === '제안')
      return `${top}<div class="row tools"><button type="button" data-add>제안 직접 넣기</button><button type="button" class="ghost" data-again>새로 고침</button>${quit}</div>${
        n.props.length
          ? `<form class="pickf"><p class="lead">투표에 올릴 제안을 고르세요. 6개까지 올릴 수 있고, '쓰지 않고 모으기'는 저절로 들어갑니다.</p><ul class="cards">${n.props.map(p => `<li><label class="check"><input type="checkbox" name="p" value="${esc(p.propId)}" ${p.amt > R.fund ? 'disabled' : ''}><span><b>${esc(p.title)}</b> ${money(p.amt)} · ${esc(p.nick)}<small>${esc(p.why)}${p.amt > R.fund ? ' (국고보다 큽니다)' : ''}</small></span></label><button type="button" class="ghost" data-out="${esc(p.propId)}">지우기</button></li>`).join('')}</ul><div class="two">${limit()}</div><p class="err" role="alert"></p><div class="row end"><button type="submit" class="main">투표 시작하기</button></div></form>`
          : '<p class="empty">아직 제안이 없습니다. 학생은 장터 거리의 마을 회의소나 지갑의 학급 국고에서 제안할 수 있습니다.</p>'
      }${past(R.past, money)}`;
    if (n.step === '투표')
      return `${top}<p class="lead">후보: ${n.props.map(p => `${esc(p.title)} ${money(p.amt)}`).join(', ')}${n.save ? ', 쓰지 않고 모으기' : ''}${until(n) ? ' · ' + until(n) : ''}</p><div class="meter" role="img" aria-label="${n.n}명 가운데 ${n.voted}명 투표"><i style="--w:${n.n ? Math.min(100, (n.voted / n.n) * 100) : 0}%"></i></div>${n.left.length ? `<p class="keys">아직 안 한 학생: ${n.left.map(esc).join(', ')}</p>` : '<p class="keys">모두 투표했습니다.</p>'}<p class="keys">비밀 투표라 누가 무엇을 골랐는지는 기록하지 않습니다. 중간 집계도 마감한 뒤에 보입니다.</p><div class="row tools"><button type="button" class="main" data-close-vote>마감하고 결과 발표하기</button><button type="button" class="ghost" data-again>새로 고침</button>${quit}</div>`;
    const won = n.won && n.won !== SAVE ? n.props.find(p => p.propId === n.won) : null,
      tie = !n.won && n.top.length > 1;
    return `${top}<p class="lead">${verdict(n, money)}</p>${bars(n, money)}${tie ? `<form class="runf two">${limit()}<button type="submit" class="main">결선 투표 하기</button></form>` : ''}<div class="row tools">${won ? `<button type="button" class="main" data-spend>국고에서 ${money(won.amt)} 쓰기</button>` : ''}<button type="button" class="${won || tie ? 'ghost' : 'main'}" data-end>${won || tie ? '쓰지 않고 마치기' : '회의 마치기'}</button></div>${past(R.past, money)}`;
  };
  // t: { api(name, body), reload(), done(R, msg) } — t-economy.js가 넘겨줍니다.
  C.bindPage = (box, R, t) => {
    const q = s => box.querySelector(s),
      n = R.now,
      hall = w.spots.find(s => s.id === 'hall'),
      meet = async (op, body, msg) => t.done(await t.api('meet', { op, x: Math.round(hall.x), y: Math.round(hall.y + 20), ...body }), msg);
    const of = q('.openf');
    if (of) UI.form(of, v => meet('open', { title: v.title }, '회의를 열고 학생 화면에 알렸습니다.'));
    if (q('[data-again]')) UI.act(q('[data-again]'), t.reload);
    if (q('[data-quit]'))
      UI.act(q('[data-quit]'), async () => {
        if (await UI.confirm('회의를 그만둘까요?', '제안과 투표가 모두 없던 일이 됩니다. 국고는 그대로입니다.', '그만두기'))
          await meet('end', {}, '회의를 그만두었습니다.');
      });
    if (q('[data-add]'))
      q('[data-add]').onclick = () => {
        const m = UI.modal({
          title: '제안 직접 넣기',
          lock: true,
          body: `<form><label>무엇에 쓸까요?<input name="title" maxlength="30" autocomplete="off" required></label><label>필요한 돈<input type="number" name="amt" min="1" max="${R.fund}" inputmode="numeric" required></label><label>이유<textarea name="why" rows="2" minlength="10" maxlength="150" required></textarea></label><p class="err" role="alert"></p><button type="submit" class="main big">넣기</button></form>`
        });
        UI.form(m.el.querySelector('form'), async v => {
          t.done(await t.api('propose', v), '제안을 넣었습니다.');
          m.close();
        });
      };
    box.querySelectorAll('[data-out]').forEach(b =>
      UI.act(b, async () => {
        const p = n.props.find(x => x.propId === b.dataset.out);
        if (await UI.confirm(`'${p.title}' 제안을 지울까요?`, '제안한 학생은 새 제안을 낼 수 있습니다.', '지우기'))
          t.done(await t.api('propose', { propId: p.propId, del: true }), '지웠습니다.');
      })
    );
    const pf = q('.pickf');
    if (pf)
      UI.form(pf, async v => {
        const picks = [...pf.querySelectorAll('[name=p]:checked')].map(x => x.value);
        if (!picks.length) throw new Error('투표에 올릴 제안을 하나 이상 골라 주세요.');
        await meet('start', { picks, min: +v.min }, '투표를 시작하고 학생 화면에 알렸습니다.');
      });
    if (q('[data-close-vote]'))
      UI.act(q('[data-close-vote]'), async () => {
        const wait = n.n - n.voted;
        if (wait > 0 && !n.late && !(await UI.confirm('지금 마감할까요?', `아직 ${wait}명이 투표하지 않았습니다.`, '마감하기'))) return;
        await meet('close', {}, '결과를 발표했습니다.');
      });
    const rf = q('.runf');
    if (rf) UI.form(rf, v => meet('runoff', { min: +v.min }, '결선 투표를 시작했습니다.'));
    if (q('[data-spend]'))
      UI.act(q('[data-spend]'), async () => {
        const p = n.props.find(x => x.propId === n.won);
        if (
          await UI.confirm(
            `국고에서 ${QT.josa(QT.money(R.cfg, p.amt), '을', '를')} 쓸까요?`,
            '국고 내역에 제안 이름이 남아 모두에게 보입니다. 되돌릴 수 없습니다.',
            '쓰기'
          )
        )
          await meet('spend', {}, '국고에서 쓰고 회의를 마쳤습니다.');
      });
    if (q('[data-end]')) UI.act(q('[data-end]'), () => meet('end', {}, '회의를 마쳤습니다.'));
  };
})();
