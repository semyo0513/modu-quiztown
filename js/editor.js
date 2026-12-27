/* 퀴즈 편집: 문제 카드와 표 붙여넣기 */
(function () {
  'use strict';
  const { esc, ui: UI } = QT,
    KIND = { ox: 'O/X', mc: '고르기', short: '짧게 쓰기', find: '문장 찾기' };
  const kindOf = s => {
    s = String(s || '')
      .replace(/\s/g, '')
      .toLowerCase();
    return /^(ox|o\/x|참거짓)$/.test(s)
      ? 'ox'
      : /찾기|find|오류/.test(s)
        ? 'find'
        : /쓰기|단답|short/.test(s)
          ? 'short'
          : /고르기|객관식|선다|mc/.test(s)
            ? 'mc'
            : '';
  };

  // 표 붙여넣기: 유형, 문제, 보기(| 로 구분), 정답(번호·O/X·낱말), 힌트, 해설
  QT.parseRows = text => {
    const out = [],
      bad = [];
    text
      .replace(/\r/g, '')
      .split('\n')
      .forEach((line, i) => {
        if (!line.trim()) return;
        const [t, q, o, a, h, x] = line.split('\t').map(s => (s || '').trim()),
          k = kindOf(t);
        if (!k) {
          if (i || !/유형/.test(t)) bad.push(`${i + 1}번째 줄: 유형을 알 수 없습니다.`);
          return;
        }
        const opts = (o || '')
          .split('|')
          .map(s => s.trim())
          .filter(Boolean);
        let ans = a || '';
        if (k === 'ox') ans = /^(o|참|맞음|○)$/i.test(ans) ? 'O' : /^(x|거짓|틀림|×)$/i.test(ans) ? 'X' : '';
        else if (k !== 'short') {
          const n = Number(ans);
          ans = n >= 1 && n <= opts.length ? n - 1 : opts.indexOf(ans);
        }
        if (!q || ans === '' || ans === -1 || (['mc', 'find'].includes(k) && opts.length < 2)) {
          bad.push(`${i + 1}번째 줄: 문제나 보기, 정답을 확인하세요.`);
          return;
        }
        out.push({ id: '', t: k, q, o: k === 'mc' || k === 'find' ? opts : [], a: ans, h: h || '', x: x || '' });
      });
    return { out, bad };
  };

  QT.editQuiz = (quiz, classes, after) => {
    const qs = quiz.qs.map(q => ({ ...q, o: [...q.o] })),
      old = new Map(quiz.qs.filter(q => q.id).map(q => [q.id, JSON.stringify([q.t, q.a, q.o])]));
    let open = qs.length ? -1 : 0;
    if (!qs.length) qs.push(blank());
    function blank() {
      return { id: '', t: 'mc', q: '', o: ['', '', '', ''], a: 0, h: '', x: '' };
    }
    const m = UI.modal({
        title: quiz.quizId ? '퀴즈 고치기' : '새 퀴즈',
        size: 'full',
        lock: true,
        body: `<form class="ed"><div class="two"><label>퀴즈 제목<input name="title" maxlength="40" required value="${esc(quiz.title)}"></label><fieldset class="pickc"><legend>어느 학급에 열까요?</legend>${classes.map(c => `<label class="check"><input type="checkbox" name="c" value="${c.classId}" ${quiz.classIds.includes(c.classId) ? 'checked' : ''}><span>${esc(c.name)}</span></label>`).join('') || '<p>학급이 없습니다.</p>'}</fieldset></div>
      <div class="row"><label class="switch"><input type="checkbox" name="open" ${quiz.open ? 'checked' : ''}><span></span>학생에게 열기</label><label class="switch"><input type="checkbox" name="wide" ${quiz.wide ? 'checked' : ''}><span></span>등불을 마을 전체에 흩어 놓기</label></div>
      <h3>문제 <span class="cnt"></span></h3><div class="qs"></div><div class="row"><button type="button" data-add>문제 더하기</button><button type="button" class="ghost" data-paste>표에서 붙여넣기</button></div><div class="savebar"><p class="err" role="alert"></p><button type="submit" class="main big">저장하기</button></div></form>`
      }),
      box = m.el.querySelector('.qs');
    const card = (q, i) =>
      i !== open
        ? `<div class="qc"><button type="button" data-open="${i}"><i>${i + 1}</i><span><b>${esc(q.q || '빈 문제')}</b><small>${KIND[q.t]} · 정답 ${esc(q.t === 'mc' || q.t === 'find' ? q.o[q.a] || '없음' : q.a || '없음')}</small></span></button></div>`
        : `<div class="qc on" data-i="${i}"><div class="row"><b class="no">${i + 1}번</b><label class="grow"><span class="sr">유형</span><select data-f="t">${Object.entries(
            KIND
          )
            .map(([k, n]) => `<option value="${k}" ${k === q.t ? 'selected' : ''}>${n}</option>`)
            .join(
              ''
            )}</select></label><button type="button" class="ghost" data-up ${i ? '' : 'disabled'}>위로</button><button type="button" class="ghost" data-down ${i < qs.length - 1 ? '' : 'disabled'}>아래로</button><button type="button" class="ghost" data-del>삭제</button></div><label>문제<textarea data-f="q" rows="2" maxlength="600">${esc(q.q)}</textarea></label>
      ${q.t === 'ox' ? `<fieldset class="seg"><legend>정답</legend>${['O', 'X'].map(v => `<label><input type="radio" name="ans" value="${v}" ${q.a === v ? 'checked' : ''}><span>${v}</span></label>`).join('')}</fieldset>` : q.t === 'short' ? `<label>정답 (여러 개면 / 로 나눔)<input data-f="a" maxlength="100" value="${esc(q.a)}"></label>` : `<fieldset class="os"><legend>${q.t === 'find' ? '문장들. 정답 문장에 표시하세요' : '보기. 정답에 표시하세요'}</legend>${q.o.map((o, k) => `<div class="line"><input type="radio" name="ans" value="${k}" aria-label="${k + 1}번이 정답" ${Number(q.a) === k ? 'checked' : ''}><input data-o="${k}" maxlength="200" value="${esc(o)}" aria-label="${k + 1}번"><button type="button" class="ghost ic" data-rm="${k}" aria-label="${k + 1}번 지우기">${QT.icon.close}</button></div>`).join('')}${q.o.length < 8 ? '<button type="button" class="ghost" data-more>칸 더하기</button>' : ''}</fieldset>`}
      <div class="two"><label>힌트 (틀렸을 때)<input data-f="h" maxlength="200" value="${esc(q.h)}"></label><label>해설 (끝난 뒤)<input data-f="x" maxlength="400" value="${esc(q.x)}"></label></div></div>`;
    function draw(focus) {
      m.el.querySelector('.cnt').textContent = qs.length + '개';
      box.innerHTML = qs.map(card).join('');
      box.querySelectorAll('[data-open]').forEach(b => {
        b.onclick = () => {
          open = +b.dataset.open;
          draw(true);
        };
      });
      const e = box.querySelector('.on');
      if (!e) return;
      const q = qs[open],
        $$ = s => e.querySelector(s),
        move = d => {
          [qs[open], qs[open + d]] = [qs[open + d], qs[open]];
          open += d;
          draw(true);
        };
      e.oninput = v => {
        const t = v.target;
        if (t.dataset.f && t.dataset.f !== 't') q[t.dataset.f] = t.value;
        else if (t.dataset.o) q.o[t.dataset.o] = t.value;
        else if (t.name === 'ans') q.a = q.t === 'ox' ? t.value : +t.value;
      };
      $$('[data-f=t]').onchange = v => {
        const was = q.t;
        q.t = v.target.value;
        const list = k => k === 'mc' || k === 'find';
        if (!(list(was) && list(q.t))) {
          q.a = q.t === 'ox' ? 'O' : q.t === 'short' ? '' : 0;
          if (list(q.t) && q.o.length < 2) q.o = ['', '', '', ''];
        }
        draw();
      };
      $$('[data-up]').onclick = () => move(-1);
      $$('[data-down]').onclick = () => move(1);
      $$('[data-del]').onclick = () => {
        const [x] = qs.splice(open, 1),
          at = open;
        open = -1;
        if (!qs.length) {
          qs.push(blank());
          open = 0;
        }
        draw();
        QT.toast('문제를 지웠습니다.', {
          label: '되돌리기',
          run: () => {
            qs.splice(at, 0, x);
            draw();
          }
        });
      };
      e.querySelectorAll('[data-rm]').forEach(b => {
        b.onclick = () => {
          const k = +b.dataset.rm;
          if (q.o.length <= 2) {
            QT.toast('두 칸은 있어야 합니다.');
            return;
          }
          q.o.splice(k, 1);
          q.a = q.a === k ? 0 : q.a > k ? q.a - 1 : q.a;
          draw();
        };
      });
      const mo = $$('[data-more]');
      if (mo)
        mo.onclick = () => {
          q.o.push('');
          draw();
          box.querySelector(`[data-o="${q.o.length - 1}"]`).focus();
        };
      if (focus) {
        e.scrollIntoView({ block: 'nearest' });
        $$('textarea').focus({ preventScroll: true });
      }
    }
    m.el.querySelector('[data-add]').onclick = () => {
      if (qs.length >= 40) {
        QT.toast('문제는 40개까지 넣을 수 있습니다.');
        return;
      }
      qs.push(blank());
      open = qs.length - 1;
      draw(true);
    };
    m.el.querySelector('[data-paste]').onclick = () => {
      const p = UI.modal({
        title: '표에서 붙여넣기',
        size: 'wide',
        lock: true,
        body: '<form><p>엑셀이나 구글 시트에서 여섯 칸을 골라 복사한 뒤 붙여넣으세요.</p><div class="scroll"><table><thead><tr><th>유형</th><th>문제</th><th>보기</th><th>정답</th><th>힌트</th><th>해설</th></tr></thead><tbody><tr><td>고르기</td><td>품사가 다른 것은?</td><td>하늘 | 달리다 | 나무</td><td>2</td><td>움직임을 찾아요</td><td>달리다는 동사</td></tr></tbody></table></div><label>붙여넣기<textarea name="t" rows="8" required></textarea></label><p class="keys">유형은 OX, 고르기, 쓰기, 찾기 가운데 하나입니다. 정답은 번호, O나 X, 또는 낱말로 씁니다.</p><p class="err" role="alert"></p><button type="submit" class="main big">문제로 바꾸기</button></form>'
      });
      UI.form(p.el.querySelector('form'), async d => {
        const r = QT.parseRows(d.t);
        if (r.bad.length) throw new Error(r.bad.slice(0, 4).join(' '));
        if (!r.out.length) throw new Error('문제를 찾지 못했습니다.');
        const keep = qs.filter(q => q.q.trim());
        if (keep.length + r.out.length > 40) throw new Error('문제는 모두 40개까지 넣을 수 있습니다.');
        qs.splice(0, qs.length, ...keep, ...r.out);
        open = -1;
        draw();
        p.close();
        QT.toast(`문제 ${r.out.length}개를 넣었습니다.`);
      });
    };
    UI.form(m.el.querySelector('form'), async (d, f) => {
      const out = qs.map((q, i) => {
        const o = [],
          list = q.t === 'mc' || q.t === 'find';
        let a = q.a;
        if (list) {
          q.o.forEach((s, k) => {
            if (s.trim()) {
              if (k === Number(q.a)) a = o.length;
              o.push(s.trim());
            }
          });
          if (!String(q.o[q.a] || '').trim()) {
            open = i;
            draw(true);
            throw new Error(`${i + 1}번 문제의 정답 칸이 비어 있습니다.`);
          }
        }
        if (!q.q.trim()) {
          open = i;
          draw(true);
          throw new Error(`${i + 1}번 문제를 써 주세요.`);
        }
        if (q.t === 'short') a = String(q.a).trim();
        // 정답이나 보기가 바뀐 문제는 새 문제로 다루어, 예전 기록과 섞이지 않게 합니다.
        const same = q.id && old.get(q.id) === JSON.stringify([q.t, a, o]);
        return { ...q, id: same ? q.id : '', o, a };
      });
      const changed = quiz.quizId && out.some(q => !q.id) && [...old.keys()].some(id => !out.some(q => q.id === id));
      if (
        changed &&
        !(await UI.confirm('바뀐 문제가 있습니다', '정답이나 보기를 고친 문제는 새 문제가 되어, 이미 푼 학생도 다시 풀게 됩니다.', '저장하기', false))
      )
        return;
      await QT.api('saveQuiz', {
        quizId: quiz.quizId,
        title: d.title,
        open: d.open === 'on',
        wide: d.wide === 'on',
        classIds: [...f.querySelectorAll('[name=c]:checked')].map(c => c.value),
        qs: out
      });
      m.close();
      await after('퀴즈를 저장했습니다.');
    });
    draw();
  };
})();
