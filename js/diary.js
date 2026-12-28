/* 투자 일지: 사고팔 때 이유를 쓰는 창, 내 일지, 교사의 모아 보기. 저장과 검사는 서버가 합니다. */
(function () {
  'use strict';
  const { esc, ui: UI } = QT,
    D = (QT.diary = {});
  // 근거마다 예시를 바꿔 보여 줍니다. 이름은 Code.gs의 WHY와 같아야 합니다.
  const KIND = {
    '소식을 보고': '예: 축제가 다가온다는 소식을 보니 등불 주문이 늘 것 같아서',
    '주가 흐름': '예: 사흘째 값이 내려 지금이 쌀 때라고 생각해서',
    '회사가 하는 일': '예: 종이를 만드는 회사라 새 학기에 많이 팔릴 것 같아서',
    '내 계획': '예: 목표로 정한 돈을 모으려고 이익이 난 만큼만 팔려고',
    느낌으로: '예: 이름이 마음에 들어서. 다음에는 소식도 찾아보려고 한다'
  };
  const pct = (a, b) => Math.round(((b - a) / a) * 1000) / 10,
    move = (a, b, money) => {
      const p = pct(a, b);
      return `<b class="${p > 0 ? 'up' : p < 0 ? 'down' : 'flat'}">${money(b)} ${p > 0 ? '▲' : p < 0 ? '▼' : ''}${Math.abs(p)}%</b>`;
    },
    count = l => {
      const n = {};
      l.forEach(x => (n[x.kind] = (n[x.kind] || 0) + 1));
      return Object.entries(n).sort((a, b) => b[1] - a[1]);
    };

  /* 사고팔기 전에 이유 쓰기. info()는 지금 주가로 만든 요약, run(v)는 거래를 보냅니다. */
  D.ask = ({ title, ok, info, min, run }) => {
    const m = UI.modal({
        title,
        lock: true,
        body: `<div data-info></div><form><fieldset class="seg kinds"><legend>무엇을 보고 정했나요?</legend>${Object.keys(KIND)
          .map(k => `<label><input type="radio" name="kind" value="${k}" required><span>${k}</span></label>`)
          .join(
            ''
          )}</fieldset><label>그렇게 정한 이유<textarea name="why" rows="3" minlength="${min}" maxlength="200" required placeholder="먼저 위에서 근거를 골라 보세요"></textarea><small><span data-n>0</span>자 · ${min}자 이상. 나와 선생님만 봅니다.</small></label><p class="err" role="alert"></p><button type="submit" class="main big">${ok}</button></form>`
      }),
      f = m.el.querySelector('form'),
      show = () => {
        m.el.querySelector('[data-info]').innerHTML = info();
      };
    show();
    f.oninput = e => {
      if (e.target.name === 'kind') f.elements.why.placeholder = KIND[e.target.value];
      f.querySelector('[data-n]').textContent = f.elements.why.value.trim().length;
    };
    UI.form(f, async v => {
      try {
        await run(v);
        m.close();
      } catch (e) {
        show(); // 주가가 바뀌었으면 새 값으로 고쳐 보여 줍니다.
        throw e;
      }
    });
  };

  // 일지 한 장. money(n)은 화폐 단위를 붙인 글, side는 오른쪽 단추 자리
  const entry = (x, money, who, side) =>
    `<li class="entry"><div><h3>${who ? `${esc(who)} · ` : ''}${esc(x.name)} ${x.qty}주 ${esc(x.side)}</h3><p>${esc(x.at.slice(5, 16))} · 그때 ${money(x.price)}${x.now ? ` → 지금 ${move(x.price, x.now, money)}` : ''}${x.gain === null ? '' : ` · 손익 <b class="${x.gain > 0 ? 'up' : x.gain < 0 ? 'down' : 'flat'}">${x.gain > 0 ? '+' : x.gain < 0 ? '−' : ''}${money(Math.abs(x.gain))}</b>`}</p></div><blockquote><span class="chip">${esc(x.kind)}</span> ${esc(x.why)}</blockquote>${x.look ? `<p class="reflect"><b>돌아보기</b> ${esc(x.look)}</p>` : ''}${x.note || x.prize ? `<p class="reflect"><b>선생님</b> ${esc(x.note)}${x.prize ? ` <span class="chip good">상금 ${money(x.prize)}</span>` : ''}</p>` : ''}<div class="row">${side}</div></li>`;

  /* 학생: 내 일지 */
  D.mine = (list, cfg) => {
    const money = n => esc(QT.money(cfg, n)),
      top = count(list)[0];
    return list.length
      ? `<p class="lead">가장 많이 든 근거는 <b>${esc(top[0])}</b>입니다. ${list.length}번 가운데 ${top[1]}번.${top[0] === '느낌으로' ? ' 다음에는 소식이나 주가 흐름도 살펴보세요.' : ''}</p><ul class="cards">${list
          .map(x =>
            entry(
              x,
              money,
              '',
              `<button type="button" class="${x.look ? 'ghost' : ''}" data-look="${esc(x.diaryId)}">${x.look ? '돌아보기 고치기' : '돌아보기 쓰기'}</button>`
            )
          )
          .join('')}</ul>`
      : `<p class="empty">아직 일지가 없습니다. ${cfg.why ? '주식을 사거나 팔 때 이유를 쓰면 여기에 모입니다.' : '선생님이 이유 쓰기를 켜면 여기에 모입니다.'}</p>`;
  };
  D.bindMine = (el, list, save) =>
    el.querySelectorAll('[data-look]').forEach(b => {
      b.onclick = () => {
        const x = list.find(v => v.diaryId === b.dataset.look),
          m = UI.modal({
            title: '돌아보기',
            lock: true,
            body: `<form><p>그때 쓴 이유: ${esc(x.why)}</p><label>지금 보니 어떤가요?<textarea name="look" rows="3" maxlength="200" required placeholder="예상과 맞았나요? 다음에는 무엇을 더 살펴볼까요?">${esc(x.look)}</textarea></label><p class="err" role="alert"></p><button type="submit" class="main big">저장하기</button></form>`
          });
        UI.form(m.el.querySelector('form'), async v => {
          await save({ diaryId: x.diaryId, look: v.look });
          m.close();
        });
      };
    });

  /* 교사: 학급 일지 모아 보기. t는 t-economy.js가 넘겨주는 도구 { cfg, save, repaint } */
  let who = '';
  D.page = (r, cfg) => {
    const money = n => esc(QT.money(cfg, n)),
      names = new Map(r.list.map(x => [x.uid, x.nick]));
    if (!names.has(who)) who = '';
    const l = r.list.filter(x => !who || x.uid === who),
      n = count(l);
    return `${cfg.why ? '' : '<p class="warn">이유 쓰기가 꺼져 있습니다. 설정 → 투자 일지에서 켤 수 있습니다.</p>'}${
      r.list.length
        ? `<div class="row tools"><label class="inline"><span class="sr">학생 고르기</span><select data-who><option value="">모든 학생</option>${[...names].map(([u, k]) => `<option value="${esc(u)}" ${u === who ? 'selected' : ''}>${esc(k)}</option>`).join('')}</select></label><button type="button" class="ghost" data-dcopy>표로 복사</button></div>
        <section class="bars" aria-label="근거별 횟수"><h2>무엇을 보고 정했나</h2>${n.map(([k, c]) => `<div class="bar1"><span>${esc(k)}</span><i style="--w:${(c / n[0][1]) * 100}%"></i><b>${c}번</b></div>`).join('')}</section>
        <ul class="cards">${l.map(x => entry(x, money, x.nick, `<button type="button" class="${x.note ? 'ghost' : ''}" data-note="${esc(x.diaryId)}">${x.note ? '한마디 고치기' : '한마디 쓰기'}</button>`)).join('')}</ul>`
        : '<p class="empty">아직 일지가 없습니다. 학생이 거래소에서 주식을 사거나 팔면 그 이유가 여기에 모입니다.</p>'
    }`;
  };
  D.bindPage = (box, r, { cfg, save, repaint, tsv }) => {
    const s = box.querySelector('[data-who]');
    if (!s) return;
    s.onchange = () => {
      who = s.value;
      repaint();
      box.querySelector('[data-who]').focus({ preventScroll: true });
    };
    box.querySelector('[data-dcopy]').onclick = () =>
      UI.copy(
        tsv([
          ['날짜', '번호', '별명', '구분', '회사', '수량', '주가', '손익', '근거', '이유', '돌아보기', '선생님 한마디'],
          ...r.list
            .filter(x => !who || x.uid === who)
            .map(x => [x.at.slice(0, 16), x.no, x.nick, x.side, x.name, x.qty, x.price, x.gain ?? '', x.kind, x.why, x.look, x.note])
        ])
      );
    box.querySelectorAll('[data-note]').forEach(b => {
      b.onclick = () => {
        const x = r.list.find(v => v.diaryId === b.dataset.note),
          m = UI.modal({
            title: `${x.nick}에게 한마디`,
            lock: true,
            body: `<form><blockquote><span class="chip">${esc(x.kind)}</span> ${esc(x.why)}</blockquote><label>한마디<textarea name="note" rows="2" maxlength="100" placeholder="예: 소식을 근거로 든 점이 좋습니다. 반대 소식도 찾아볼까요?">${esc(x.note)}</textarea></label>${x.prize ? `<p class="keys">상금 ${esc(QT.josa(QT.money(cfg, x.prize), '을', '를'))} 이미 주었습니다.</p>` : '<label>상금 (선택)<input type="number" name="prize" min="1" max="100000000" inputmode="numeric" placeholder="비워 두면 주지 않습니다"><small>일지 하나에 한 번만 줄 수 있습니다.</small></label>'}<p class="err" role="alert"></p><button type="submit" class="main big">저장하기</button></form>`
          });
        UI.form(m.el.querySelector('form'), async v => {
          await save({ diaryId: x.diaryId, note: v.note, prize: v.prize ? +v.prize : 0 });
          m.close();
        });
      };
    });
  };
})();
