/* 학급 경제(교사): 현황과 급여, 직업, 마트, 주식, 설정. teacher.js의 '경제' 탭에서 부릅니다. */
(function () {
  'use strict';
  const { esc, ui: UI, eco } = QT,
    num = eco.num,
    api = QT.api;
  let sub = 'now',
    DY = null, // 투자 일지
    CO = null, // 국고 회의
    poll,
    E = null,
    cid = '',
    picked = new Set();
  const won = n => esc(QT.money(E.cfg, n)),
    sw = (n, on, label) => `<label class="switch"><input type="checkbox" name="${n}" ${on ? 'checked' : ''}><span></span>${label}</label>`,
    nf = (l, n, v, attr = '', hint = '') =>
      `<label>${l}<input type="number" name="${n}" value="${esc(v)}" inputmode="numeric" required ${attr}>${hint ? `<small>${hint}</small>` : ''}</label>`;
  const tsv = r =>
    r
      .map(c =>
        c
          .map(v =>
            String(v ?? '')
              .replace(/[\t\n]/g, ' ')
              .replace(/^([=+\-@])/, "'$1")
          )
          .join('\t')
      )
      .join('\n');

  // set: 탭이 그대로일 때만 그리는 함수(teacher.js), refresh: 탭의 숫자까지 새로 읽기
  QT.teacherEcon = async (set, box, classId, refresh) => {
    if (cid !== classId) picked.clear();
    cid = classId;
    DY = CO = null;
    clearTimeout(poll);
    if (QT.econTab) {
      sub = QT.econTab; // 마을 건물에서 들어온 자리
      QT.econTab = '';
    }
    E = await api('tEcon', { classId });
    if (!E.on) sub = 'now';
    const paint = () => {
      if (set(E.on ? page() : intro())) bind();
    };
    // 서버 일을 하고 돌아온 새 자료로 화면을 다시 그립니다.
    const act = async (name, body, msg) => {
      E = await api(name, { classId: cid, ...body });
      paint();
      if (msg) QT.toast(typeof msg === 'function' ? msg(E) : msg);
      return E;
    };
    const q = s => box.querySelector(s),
      all = (s, f) => box.querySelectorAll(s).forEach(f);

    // 화폐 단위 고르기: 자주 쓰는 이름을 누르거나 직접 씁니다. 시작 화면과 설정에서 함께 씁니다.
    const UNITS = ['냥', '원', '달란트', '포인트', '클로버', '₩', '$'];
    const unitBox = c =>
      `<fieldset class="unit"><legend>화폐 단위</legend><div class="row">${UNITS.map(u => `<button type="button" class="ghost" data-unit="${u}">${u}</button>`).join('')}</div><div class="two"><label>돈의 이름<input name="unit" maxlength="6" value="${esc(c.unit)}" autocomplete="off" required><small>여섯 글자까지 직접 쓸 수 있습니다.</small></label><fieldset class="seg"><legend>붙이는 자리</legend><label><input type="radio" name="front" value="" ${c.front ? '' : 'checked'}><span>숫자 뒤</span></label><label><input type="radio" name="front" value="1" ${c.front ? 'checked' : ''}><span>숫자 앞</span></label></fieldset></div><p class="sample" aria-live="polite"></p></fieldset>`;
    const bindUnit = f => {
      const show = () =>
        (f.querySelector('.sample').textContent =
          '이렇게 보입니다: ' +
          QT.money({ unit: f.elements.unit.value, front: f.elements.front.value === '1' }, 1200 * (+f.elements.scale?.value || 1)));
      f.querySelectorAll('[data-unit]').forEach(b => {
        b.onclick = () => {
          f.elements.unit.value = b.dataset.unit;
          f.elements.front.value = /[₩$]/.test(b.dataset.unit) ? '1' : '';
          // 원처럼 큰 단위가 어울리면 금액 크기도 함께 권합니다.
          if (f.elements.scale) f.elements.scale.value = /[원₩]/.test(b.dataset.unit) ? '100' : '1';
          show();
        };
      });
      f.addEventListener('input', show);
      show();
    };
    const intro = () =>
      `<div class="first"><h2>학급 경제 열기</h2><p>퀴즈를 완주하고 미션을 승인받으면 학급 화폐를 법니다. 학생은 장터의 은행, 마트, 일자리, 거래소에서 돈을 쓰고 모읍니다.</p>${
        E.was
          ? '<button type="button" class="main big" data-open="">다시 열기</button><p class="keys">잔액과 기록은 그대로 남아 있습니다.</p>'
          : `<form class="startf">${unitBox(E.cfg)}<fieldset class="seg"><legend>금액 크기 (처음 한 번만 정합니다)</legend>${[
              [1, '급여 100'],
              [10, '급여 1,000'],
              [100, '급여 10,000']
            ]
              .map(([v, n], i) => `<label><input type="radio" name="scale" value="${v}" ${i ? '' : 'checked'}><span>${n}</span></label>`)
              .join(
                ''
              )}</fieldset><label class="check"><input type="checkbox" name="starter" checked><span>추천 구성 넣기: 직업 6개, 쿠폰 5개, 가상 회사 3개. 모두 고치거나 지울 수 있습니다.</span></label><p class="err" role="alert"></p><button type="submit" class="main big">시작하기</button></form>`
      }</div>`;
    const TABS = [
      ['now', '현황'],
      ['jobs', '직업'],
      ['mart', '마트'],
      ['stock', '주식'],
      ['diary', '투자 일지'],
      ['vote', '국고 투표'],
      ['set', '설정']
    ];
    const page = () => {
      const w = { mart: E.buys.filter(b => b.status === '사용신청').length, now: E.list.filter(s => s.want).length };
      return `<nav class="tabs sub" role="tablist" aria-label="경제 메뉴">${TABS.map(([k, n]) => `<button type="button" role="tab" aria-selected="${k === sub}" data-sub="${k}">${n}${w[k] ? `<em>${w[k]}</em>` : ''}</button>`).join('')}</nav>${VIEW[sub]()}`;
    };

    const VIEW = {
      now() {
        const sum = E.list.reduce((s, x) => s + x.total, 0),
          n = E.list.length;
        return `<section class="codebar money"><div><small>학급 국고</small><strong>${won(E.fund)}</strong></div><div><small>학생들이 가진 돈</small><strong>${won(sum)}</strong></div><div><small>한 사람 평균</small><strong>${won(n ? Math.round(sum / n) : 0)}</strong></div></section>
          <div class="row tools"><button type="button" class="main" data-pay>급여 주기</button><button type="button" data-grant>상금·벌금</button><button type="button" data-fund>국고 쓰기</button><button type="button" data-sub="vote">국고 투표</button><button type="button" class="ghost" data-copy>표로 복사</button></div><p class="keys">${E.paid ? '마지막 급여 ' + esc(E.paid.slice(5, 16)) : '아직 급여를 준 적이 없습니다.'} · 화폐 단위 ${esc(E.cfg.unit)} <button type="button" class="mini" data-sub="set">바꾸기</button></p>
          ${n ? `<div class="scroll"><table class="stu"><thead><tr><th><input type="checkbox" data-all aria-label="모두 고르기" ${picked.size && picked.size === n ? 'checked' : ''}></th><th>학생</th><th>직업</th><th>현금</th><th>예금</th><th>주식</th><th>모두</th></tr></thead><tbody>${E.list.map(s => `<tr><td><input type="checkbox" data-u="${esc(s.uid)}" aria-label="${esc(s.nick)} 고르기" ${picked.has(s.uid) ? 'checked' : ''}></td><td><b>${esc(s.nick)}</b>${s.no ? ` <small>${esc(s.no)}번</small>` : ''}</td><td><div class="jobcell"><select data-job="${esc(s.uid)}" aria-label="${esc(s.nick)} 직업"><option value="">없음</option>${E.jobs.map(j => `<option value="${esc(j.jobId)}" ${j.jobId === s.jobId ? 'selected' : ''}>${esc(j.name)}</option>`).join('')}</select>${s.want ? `<span class="chip wait">${esc(E.jobs.find(j => j.jobId === s.want).name)} 신청</span><button type="button" data-ok="${esc(s.uid)}">맡기기</button><button type="button" class="ghost" data-no="${esc(s.uid)}">거절</button>` : ''}</div></td><td>${num(s.cash)}</td><td>${num(s.dep)}</td><td>${num(s.stock)}</td><td><b>${num(s.total)}</b></td></tr>`).join('')}</tbody></table></div>` : '<p class="empty">승인된 학생이 없습니다.</p>'}
          <details><summary>최근 거래 ${E.log.length}건</summary><div class="scroll"><table><thead><tr><th>시각</th><th>누구</th><th>종류</th><th>내용</th><th>금액</th></tr></thead><tbody>${E.log.map(l => `<tr><td>${esc(l.at.slice(5, 16))}</td><td>${esc(l.who)}</td><td>${esc(l.kind)}</td><td>${esc(l.memo)}</td><td class="${l.amt < 0 ? 'out' : 'in'}">${l.amt > 0 ? '+' : '−'}${num(Math.abs(l.amt))}</td></tr>`).join('')}</tbody></table></div></details>`;
      },
      jobs: () =>
        `<div class="row tools"><button type="button" class="main" data-new="job">직업 만들기</button></div><ul class="cards">${E.jobs
          .map((j, i) => {
            const who = E.list.filter(s => s.jobId === j.jobId);
            return `<li><div><h3>${esc(j.name)}</h3><p>${esc(j.duty)}</p><p>급여 ${won(j.pay)} · 자리 ${who.length}/${j.seats}${who.length ? ' · ' + who.map(s => esc(s.nick)).join(', ') : ''}</p></div><div class="row"><button type="button" data-edit="job:${i}">고치기</button><button type="button" class="ghost" data-del="job:${i}">삭제</button></div></li>`;
          })
          .join('')}</ul>`,
      mart: () =>
        `${
          E.buys.some(b => b.status === '사용신청')
            ? `<h2>사용 신청</h2><ul class="cards">${E.buys
                .filter(b => b.status === '사용신청')
                .map(
                  b =>
                    `<li><div><h3>${esc(b.nick)} · ${esc(b.name)}</h3><p>${esc(b.at.slice(5, 16))}에 신청</p></div><div class="row"><button type="button" class="main" data-buy="done" data-b="${esc(b.buyId)}">사용 완료</button><button type="button" class="ghost" data-buy="back" data-b="${esc(b.buyId)}">나중에</button><button type="button" class="ghost" data-buy="refund" data-b="${esc(b.buyId)}">환불</button></div></li>`
                )
                .join('')}</ul>`
            : ''
        }<div class="row tools"><button type="button" class="main" data-new="item">상품 만들기</button></div><ul class="cards">${E.goods.map((g, i) => `<li><div><h3>${esc(g.name)}</h3><p>${esc(g.desc)}</p><p>${won(g.price)} · 재고 ${g.stock}${g.max ? ` · 한 사람 ${g.max}개` : ''}${g.open ? '' : ' · 진열 안 함'}</p></div><div class="row"><button type="button" data-edit="item:${i}">고치기</button><button type="button" class="ghost" data-del="item:${i}">삭제</button></div></li>`).join('')}</ul>`,
      stock: () =>
        `<div class="row tools"><button type="button" class="main" data-real>실제 주식 등록</button><button type="button" data-new="stock">가상 회사 만들기</button></div><p class="lead">실제 주식은 진짜 시세를 따라 저절로 움직입니다. 가상 회사는 선생님이 소식과 함께 값을 바꿉니다.</p><ul class="cards stocks">${E.stocks.map((s, i) => `<li><div class="shead"><div><h3>${esc(s.name)}</h3><p>${esc(s.desc)}${s.open ? '' : ' · 거래 멈춤'}</p></div>${eco.spark(s.hist)}<div class="price"><strong>${won(s.price)}</strong>${eco.change(s.hist)}</div></div>${eco.real(s.real)}${s.hist.at(-1)?.t ? `<p class="news">${esc(s.hist.at(-1).t)}</p>` : ''}<div class="row"><button type="button" data-edit="stock:${i}">${s.real ? '값·소식 고치기' : '주가 바꾸기'}</button><button type="button" class="ghost" data-del="stock:${i}">삭제</button></div></li>`).join('')}</ul>`,
      diary: () => (DY ? QT.diary.page(DY, E.cfg) : '<p class="wait" role="status">불러오는 중…</p>'),
      vote: () => (CO ? QT.council.page(CO) : '<p class="wait" role="status">불러오는 중…</p>'),
      set() {
        const c = E.cfg;
        return `<form class="setf"><h2>화폐</h2>${unitBox(c)}<h2>배움 보상</h2><div class="two">${nf('퀴즈 완주 (만점일 때)', 'quiz', c.quiz, 'min="0" max="100000000"', '점수에 비례해 퀴즈마다 한 번 줍니다.')}${nf('미션 점수 100점에', 'mission', c.mission, 'min="0" max="100000000"', '승인하면 모둠원 모두에게 줍니다.')}${nf('별조각 1개에', 'star', c.star, 'min="0" max="100000000"')}</div>
          <h2>세금</h2><div class="two">${nf('소득세 (%)', 'tax', c.tax, 'min="0" max="50"', '급여에서 떼어 국고로 갑니다.')}${nf('소비세 (%)', 'vat', c.vat, 'min="0" max="50"', '마트 물건값에 더해 국고로 갑니다.')}</div>
          <h2>예금</h2><div class="two">${nf('한 사람 예금 한도', 'depMax', c.depMax, 'min="0" max="100000000"')}<fieldset class="os"><legend>상품: 기간과 만기 이자</legend>${[0, 1, 2].map(i => `<div class="line dep"><label class="grow"><span class="sr">${i + 1}번 상품 기간</span><input type="number" data-d min="1" max="90" placeholder="며칠" value="${c.deps[i]?.d ?? ''}"></label><label class="grow"><span class="sr">${i + 1}번 상품 이자</span><input type="number" data-r min="0" max="100" placeholder="이자 %" value="${c.deps[i]?.r ?? ''}"></label></div>`).join('')}</fieldset></div>
          <h2>투자 일지</h2>${sw('why', c.why, '주식을 사고팔 때 이유 쓰기')}<p class="keys">근거를 고르고 이유를 써야 거래가 됩니다. 쓴 글은 그 학생과 선생님만 봅니다.</p>${nf('가장 짧은 글자 수', 'whyMin', c.whyMin, 'min="5" max="60"')}
          <h2>학생끼리 보내기</h2>${sw('send', c.send, '친구에게 돈 보내기 켜기')}<p class="keys">돈을 달라고 조르거나 빼앗는 일이 생길 수 있어 처음에는 꺼져 있습니다. 켜면 현황의 최근 거래에서 모두 볼 수 있습니다.</p>${nf('하루에 보낼 수 있는 돈', 'sendMax', c.sendMax, 'min="1" max="100000000"')}
          <p class="err" role="alert"></p><div class="row end"><button type="button" class="ghost" data-close>학급 경제 닫기</button><button type="submit" class="main">저장하기</button></div></form>`;
      }
    };

    // 실제 주식이 있으면 주식 탭을 열 때 시세를 새로 받습니다. 그동안에도 화면은 쓸 수 있습니다.
    async function freshen() {
      if (sub === 'diary' || sub === 'vote') return more();
      if (sub !== 'stock' || !E.on || !E.stocks.some(s => s.real)) return;
      try {
        const r = await api('tEcon', { classId: cid, market: 1 });
        if (sub === 'stock' && box.isConnected && !document.querySelector('dialog[open]')) {
          E = r;
          paint();
        }
      } catch {
        // 못 받으면 마지막 값을 그대로 보여 줍니다.
      }
    }
    // 투자 일지와 국고 투표는 탭을 열 때 따로 읽습니다.
    async function more() {
      const k = sub,
        r = await api(k === 'diary' ? 'tDiary' : 'council', { classId: cid }).catch(e => ({ err: e.message }));
      if (sub !== k || !box.isConnected || box.querySelector('.sub [aria-selected=true]')?.dataset.sub !== k) return;
      if (r.err) return QT.toast(r.err);
      if (k === 'diary') DY = r;
      else CO = r;
      if (document.querySelector('dialog[open]')) return;
      paint();
    }
    // 투표하는 동안에는 몇 명이 했는지 저절로 새로 고칩니다.
    function watch() {
      clearTimeout(poll);
      if (sub !== 'vote' || CO?.now?.step !== '투표') return;
      poll = setTimeout(() => {
        if (
          sub === 'vote' &&
          box.isConnected &&
          document.body.dataset.view === 'console' &&
          !document.hidden &&
          box.querySelector('[data-close-vote]')
        )
          more().finally(watch);
        else if (box.querySelector('[data-close-vote]')) watch();
      }, 8000);
    }
    function bind() {
      if (!E.on) {
        sub = 'now'; // 열고 나면 현황부터 보여 줍니다.
        all('[data-open]', b => UI.act(b, () => act('saveEcon', {}, '학급 경제를 다시 열었습니다.')));
        const f = q('.startf');
        if (f) {
          bindUnit(f);
          UI.form(f, d =>
            act(
              'saveEcon',
              { starter: d.starter === 'on', scale: +d.scale, cfg: { ...E.cfg, unit: d.unit, front: d.front === '1' } },
              '학급 경제를 열었습니다.'
            )
          );
        }
        return;
      }
      const nav = q('.sub'),
        on = nav.querySelector('[aria-selected=true]');
      nav.scrollLeft = on.offsetLeft - nav.offsetLeft - (nav.clientWidth - on.offsetWidth) / 2; // 고른 메뉴가 휴대폰에서도 보이게
      all('[data-sub]', b => {
        b.onclick = () => {
          sub = b.dataset.sub;
          paint();
          q(`.sub [data-sub=${sub}]`).focus({ preventScroll: true });
          freshen();
        };
      });
      if (sub === 'now') {
        all('[data-u]', c => {
          c.onchange = () => {
            picked[c.checked ? 'add' : 'delete'](c.dataset.u);
            q('[data-all]').checked = picked.size === E.list.length;
          };
        });
        const a = q('[data-all]');
        if (a)
          a.onchange = () => {
            picked = new Set(a.checked ? E.list.map(s => s.uid) : []);
            all('[data-u]', c => {
              c.checked = a.checked;
            });
          };
        all('[data-job]', s => {
          s.onchange = () =>
            act('setJob', { uid: s.dataset.job, jobId: s.value }, '직업을 바꿨습니다.').catch(e => {
              QT.toast(e.message);
              paint();
            });
        });
        all('[data-ok]', b =>
          UI.act(b, () => act('setJob', { uid: b.dataset.ok, jobId: E.list.find(s => s.uid === b.dataset.ok).want }, '일을 맡겼습니다.'))
        );
        all('[data-no]', b => UI.act(b, () => act('setJob', { uid: b.dataset.no, deny: true }, '신청을 거절했습니다.')));
        UI.act(q('[data-pay]'), pay);
        q('[data-grant]').onclick = grant;
        q('[data-fund]').onclick = fund;
        q('[data-copy]').onclick = () =>
          UI.copy(
            tsv([
              ['번호', '별명', '직업', '현금', '예금', '주식', '모두'],
              ...E.list.map(s => [s.no, s.nick, E.jobs.find(j => j.jobId === s.jobId)?.name, s.cash, s.dep, s.stock, s.total])
            ])
          );
      }
      if (sub === 'diary' && DY)
        QT.diary.bindPage(box, DY, {
          cfg: E.cfg,
          tsv,
          repaint: paint,
          async save(v) {
            DY = await api('saveNote', { classId: cid, ...v });
            paint();
            QT.toast(v.prize ? '한마디와 상금을 보냈습니다.' : '한마디를 남겼습니다.');
          }
        });
      if (sub === 'vote' && CO) {
        QT.council.bindPage(box, CO, {
          api: (name, v) => api(name, { classId: cid, ...v }),
          reload: more,
          done(r, msg) {
            CO = r;
            E.fund = r.fund;
            paint();
            QT.toast(msg);
          }
        });
        watch();
      }
      const rb = q('[data-real]');
      if (rb) rb.onclick = register;
      all('[data-new]', b => {
        b.onclick = () => EDIT[b.dataset.new]();
      });
      const LIST = { job: E.jobs, item: E.goods, stock: E.stocks };
      all('[data-edit]', b => {
        const [k, i] = b.dataset.edit.split(':');
        b.onclick = () => EDIT[k](LIST[k][i]);
      });
      all('[data-del]', b =>
        UI.act(b, async () => {
          const [k, i] = b.dataset.del.split(':'),
            o = LIST[k][i],
            note = {
              job: '맡고 있던 학생은 직업이 없어집니다.',
              item: '이미 산 쿠폰은 그대로 쓸 수 있습니다.',
              stock: '가진 학생에게 지금 주가로 돈을 돌려줍니다.'
            }[k];
          if (await UI.confirm(`${QT.josa(o.name, '을', '를')} 지울까요?`, note, '삭제하기'))
            await act({ job: 'saveJob', item: 'saveItem', stock: 'saveStock' }[k], { [k + 'Id']: o[k + 'Id'], del: true }, '지웠습니다.');
        })
      );
      all('[data-buy]', b =>
        UI.act(b, async () => {
          const op = b.dataset.buy;
          if (op === 'refund' && !(await UI.confirm('환불할까요?', '낸 돈을 학생에게 돌려주고 재고를 하나 늘립니다.', '환불하기'))) return;
          await act(
            'itemDone',
            { buyId: b.dataset.b, op },
            { done: '사용 완료로 처리했습니다.', back: '쿠폰함으로 돌려놓았습니다.', refund: '환불했습니다.' }[op]
          );
          refresh(true);
        })
      );
      const f = q('.setf');
      if (f) {
        bindUnit(f);
        UI.form(f, d =>
          act(
            'saveEcon',
            {
              cfg: {
                ...d,
                front: d.front === '1',
                send: d.send === 'on',
                why: d.why === 'on',
                deps: [...f.querySelectorAll('.dep')]
                  .map(r => ({ d: r.querySelector('[data-d]').value, r: r.querySelector('[data-r]').value }))
                  .filter(x => x.d !== '')
                  .map(x => ({ d: +x.d, r: +x.r || 0 }))
              }
            },
            '저장했습니다.'
          )
        );
        UI.act(q('[data-close]'), async () => {
          if (await UI.confirm('학급 경제를 닫을까요?', '학생은 돈을 벌거나 쓸 수 없게 됩니다. 잔액과 기록은 남아 다시 열면 이어집니다.', '닫기'))
            await act('saveEcon', { on: false, cfg: E.cfg }, '닫았습니다.');
        });
      }
    }

    /* ----- 창 ----- */
    async function pay() {
      const l = E.list.filter(s => s.jobId),
        gross = l.reduce((s, x) => s + E.jobs.find(j => j.jobId === x.jobId).pay, 0);
      if (!l.length) {
        QT.toast('직업이 정해진 학생이 없습니다. 표에서 직업을 골라 주세요.');
        return;
      }
      const d = new Date(Date.now() + 324e5).toISOString().slice(0, 10),
        again = E.paid.slice(0, 10) === d;
      if (
        await UI.confirm(
          again ? '오늘 한 번 더 줄까요?' : '급여를 줄까요?',
          `${again ? '오늘 이미 급여를 주었습니다. ' : ''}${l.length}명에게 모두 ${QT.josa(QT.money(E.cfg, gross), '을', '를')} 주고, 소득세 ${E.cfg.tax}%를 국고로 뗍니다.`,
          '급여 주기',
          again
        )
      )
        await act('payday', { again }, x => `${x.done.n}명에게 급여를 주었습니다. 소득세 ${QT.money(x.cfg, x.done.tax)}`);
    }
    function grant() {
      const l = E.list.filter(s => picked.has(s.uid));
      if (!l.length) {
        QT.toast('먼저 표에서 학생을 골라 주세요.');
        return;
      }
      const m = UI.modal({
        title: '상금·벌금',
        lock: true,
        body: `<form><p>${l.length > 6 ? l.length + '명' : l.map(s => esc(s.nick)).join(', ')}</p><fieldset class="seg"><legend>종류</legend><label><input type="radio" name="fine" value="" checked><span>상금 주기</span></label><label><input type="radio" name="fine" value="1"><span>벌금 걷기</span></label></fieldset>${nf('한 사람에', 'amt', 50, 'min="1" max="100000000"')}<label>이유<input name="memo" maxlength="60" autocomplete="off" required placeholder="예: 모둠 발표를 도왔습니다"><small>학생 지갑의 내역에 그대로 보입니다. 벌금은 가진 돈까지만 걷고 국고로 갑니다.</small></label><p class="err" role="alert"></p><button type="submit" class="main big">확인</button></form>`
      });
      UI.form(m.el.querySelector('form'), async d => {
        await act(
          'grant',
          { uids: l.map(s => s.uid), amt: d.amt, memo: d.memo, fine: !!d.fine },
          x => `${x.done.n}명, 모두 ${QT.money(x.cfg, x.done.total)}`
        );
        picked.clear();
        paint();
        m.close();
      });
    }
    function fund() {
      const m = UI.modal({
        title: '국고 쓰기',
        body: `<form><p>지금 국고: ${won(E.fund)}. 학급 회의로 쓸 곳을 정해 보세요. 쓴 곳은 학생 모두에게 보입니다.</p>${nf('쓸 돈', 'amt', '', `min="1" max="${E.fund}"`)}<label>쓴 곳<input name="memo" maxlength="60" autocomplete="off" required placeholder="예: 학급 화분 사기"></label><p class="err" role="alert"></p><button type="submit" class="main big">쓰기</button></form>`
      });
      UI.form(m.el.querySelector('form'), async d => {
        await act('spendFund', { amt: d.amt, memo: d.memo }, '국고 사용을 적었습니다.');
        m.close();
      });
    }
    /* 실제 주식 등록: 이름이나 종목코드로 찾기 → 구글 시세 확인 → 우리 반 값 정하기 */
    function register() {
      const m = UI.modal({
          title: '실제 주식 등록',
          lock: true,
          body: `<label>회사 이름이나 종목코드<input id="k-find" autocomplete="off" placeholder="예: 삼성전자, 005930, AAPL"></label><div class="choice kfind" id="k-list"></div><p class="keys">목록에 없는 회사는 <a id="k-google" target="_blank" rel="noopener noreferrer">구글에서 종목코드 찾기</a>로 여섯 자리 숫자를 찾아 넣으세요.</p><div id="k-pick" aria-live="polite"></div>`
        }),
        $$ = x => m.el.querySelector(x),
        inp = $$('#k-find'),
        list = $$('#k-list'),
        pick = $$('#k-pick'),
        flat = v => v.replace(/\s/g, '').toLowerCase();
      const suggest = () => {
        const v = flat(inp.value),
          have = new Set(E.stocks.filter(s => s.real).map(s => s.real.code)),
          hit = QT.STOCKS.filter(([c, n]) => !v || flat(n).includes(v) || c.toLowerCase().split(':')[1].startsWith(v)).slice(0, v ? 6 : 5),
          code =
            /^([a-z]+:)?[0-9a-z.]{1,8}$/.test(v) && /^([a-z]+:|\d{6}$|[a-z.]{1,6}$)/.test(v) && !hit.some(([c]) => c.toLowerCase().endsWith(':' + v));
        list.innerHTML =
          hit
            .map(
              ([c, n]) =>
                `<button type="button" data-c="${esc(c)}" data-n="${esc(n)}" ${have.has(c) ? 'disabled' : ''}><span>${esc(n)}</span><small>${have.has(c) ? '이미 등록함' : esc(c.replace(':', ' '))}</small></button>`
            )
            .join('') +
          (code
            ? `<button type="button" data-c="${esc(v.toUpperCase())}" data-n=""><span>종목코드 ${esc(v.toUpperCase())} 조회하기</span></button>`
            : v && !hit.length
              ? '<p class="keys">목록에 없습니다. 종목코드로 찾아 주세요.</p>'
              : '');
        $$('#k-google').href = 'https://www.google.com/search?q=' + encodeURIComponent((inp.value.trim() || '회사 이름') + ' 종목코드');
        list.querySelectorAll('[data-c]').forEach(b => UI.act(b, () => look(b.dataset.c, b.dataset.n)));
      };
      async function look(code, name) {
        pick.innerHTML = '<p class="wait" role="status">구글에서 시세를 받는 중…</p>';
        let k;
        try {
          k = await api('findStock', { classId: cid, code });
        } catch (e) {
          pick.innerHTML = `<p class="err" role="alert">${esc(e.message)}</p>`;
          return;
        }
        const known = name || QT.STOCKS.find(([c]) => c === k.code)?.[1] || k.name.replace(/ (Co|Corp|Inc|Ltd|Company)\b.*$/i, ''),
          base = E.cfg.quiz || 100,
          near = Math.max(1, Math.round(k.krw / 1000));
        list.innerHTML = '';
        inp.value = known;
        pick.innerHTML = `<form class="found"><div><h3>${esc(k.name)}</h3>${eco.real({ code: k.code, price: k.price, cur: k.cur, pct: k.pct, at: k.time })}</div><label>학생에게 보일 이름<input name="name" maxlength="14" value="${esc(known.slice(0, 14))}" required></label><label>하는 일 (선택)<input name="desc" maxlength="60" placeholder="예: 반도체와 휴대전화를 만드는 회사"></label><label>우리 반 값<input type="number" name="price" min="1" max="100000000" inputmode="numeric" value="${base}" required><small>1주를 얼마에 시작할지 정합니다. 실제 주가가 10% 오르면 이 값도 10% 오릅니다.</small></label><div class="row">${[
          [base, '모두 같은 값'],
          [near, '1,000분의 1'],
          [Math.round(k.krw), '실제 값']
        ]
          .map(([v, n]) => `<button type="button" class="ghost" data-v="${v}">${n}<small>${won(v)}</small></button>`)
          .join('')}</div><p class="err" role="alert"></p><button type="submit" class="main big">거래소에 등록하기</button></form>`;
        const f = pick.querySelector('form');
        f.querySelectorAll('[data-v]').forEach(b => {
          b.onclick = () => {
            f.elements.price.value = b.dataset.v;
          };
        });
        UI.form(f, async d => {
          await act('saveStock', { ...d, code: k.code }, `${QT.josa(d.name, '을', '를')} 등록했습니다.`);
          m.close();
        });
      }
      inp.oninput = () => {
        pick.innerHTML = '';
        suggest();
      };
      suggest();
    }
    const edit = (title, html, name, id) => {
      const m = UI.modal({
        title,
        lock: true,
        body: `<form>${html}<p class="err" role="alert"></p><button type="submit" class="main big">저장하기</button></form>`
      });
      UI.form(m.el.querySelector('form'), async d => {
        await act(name, { ...d, ...id, ...(m.el.querySelector('[name=open]') ? { open: d.open === 'on' } : {}) }, '저장했습니다.');
        m.close();
      });
    };
    const EDIT = {
      job: j =>
        edit(
          j ? '직업 고치기' : '직업 만들기',
          `<label>직업 이름<input name="name" maxlength="12" value="${esc(j?.name || '')}" required></label><label>하는 일<input name="duty" maxlength="80" value="${esc(j?.duty || '')}"></label><div class="two">${nf('급여', 'pay', j?.pay ?? 100, 'min="0" max="100000000"')}${nf('자리 수', 'seats', j?.seats ?? 1, 'min="1" max="40"')}</div>`,
          'saveJob',
          { jobId: j?.jobId }
        ),
      item: g =>
        edit(
          g ? '상품 고치기' : '상품 만들기',
          `<label>상품 이름<input name="name" maxlength="16" value="${esc(g?.name || '')}" required></label><label>설명<input name="desc" maxlength="80" value="${esc(g?.desc || '')}"></label><div class="two">${nf('값', 'price', g?.price ?? 100, 'min="1" max="100000000"', `소비세 ${E.cfg.vat}%는 따로 붙습니다.`)}${nf('재고', 'stock', g?.stock ?? 10, 'min="0" max="999"')}${nf('한 사람 한도', 'max', g?.max ?? 0, 'min="0" max="99"', '0이면 한도가 없습니다.')}</div>${sw('open', g ? g.open : true, '마트에 진열하기')}`,
          'saveItem',
          { itemId: g?.itemId }
        ),
      stock: s =>
        edit(
          s ? (s.real ? '값·소식 고치기' : '주가 바꾸기') : '가상 회사 만들기',
          `<label>회사 이름<input name="name" maxlength="14" value="${esc(s?.name || '')}" required></label><label>하는 일<input name="desc" maxlength="60" value="${esc(s?.desc || '')}"></label>${nf(s?.real ? '우리 반 값' : '주가', 'price', s?.price ?? E.cfg.quiz ?? 100, 'min="1" max="100000000"', s?.real ? '실제 주식입니다. 값을 바꾸면 그 값에서 다시 실제 시세를 따라갑니다.' : '')}<label>소식 (선택)<input name="news" maxlength="60" autocomplete="off" placeholder="예: 축제가 다가와 등불 주문이 늘었습니다"></label>${sw('open', s ? s.open : true, '살 수 있게 하기')}`,
          'saveStock',
          { stockId: s?.stockId }
        )
    };
    paint();
    freshen();
  };
})();
