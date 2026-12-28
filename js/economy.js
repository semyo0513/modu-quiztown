/* 학급 경제(학생): 지갑, 은행, 마트, 일자리, 거래소. 돈 계산은 모두 서버가 하고, 여기서는 받은 값을 보여 줍니다. */
(function () {
  'use strict';
  const { esc, ui: UI, game: G, world: w } = QT,
    W = (QT.eco = { data: null });
  const num = n => Number(n).toLocaleString('ko-KR'),
    // 화폐 단위 { unit, front }: 지갑 자료가 있으면 그것을, 없으면 로그인할 때 받은 것을 씁니다.
    U = () => (W.data?.on && W.data.cfg) || QT.me?.econ || {};
  W.num = num;
  const won = n => esc(QT.money(U(), n)),
    sign = n => (n > 0 ? '+' : n < 0 ? '−' : '') + won(Math.abs(n));
  const day = s => esc(s.slice(5, 16)),
    left = due => {
      const h = (new Date(due.replace(' ', 'T') + '+09:00') - Date.now()) / 36e5;
      return h <= 0 ? '지금 찾을 수 있습니다' : h < 24 ? `${Math.ceil(h)}시간 뒤 만기` : `${Math.ceil(h / 24)}일 뒤 만기`;
    };

  /* 주가 흐름: 최근 기록을 한 줄로. 오르내림은 화살표와 글자로도 알려 줍니다. */
  W.spark = h => {
    if (h.length < 2) return '';
    const p = h.map(x => x.p),
      a = Math.min(...p),
      b = Math.max(...p),
      X = i => 3 + (i / (p.length - 1)) * 94,
      Y = v => 27 - (b === a ? 0.5 : (v - a) / (b - a)) * 24;
    return `<svg class="spark" viewBox="0 0 100 30" preserveAspectRatio="none" role="img" aria-label="주가 기록 ${p.length}번, 가장 낮을 때 ${a}, 가장 높을 때 ${b}"><polyline points="${p.map((v, i) => X(i).toFixed(1) + ',' + Y(v).toFixed(1)).join(' ')}"/></svg>`;
  };
  W.change = h => {
    const n = h.length;
    if (n < 2) return '';
    const d = h[n - 1].p - h[n - 2].p;
    return d ? `<b class="${d > 0 ? 'up' : 'down'}">${d > 0 ? '▲' : '▼'} ${num(Math.abs(d))}</b>` : '<b class="flat">변동 없음</b>';
  };

  // 실제 주식의 진짜 가격 한 줄. 미국 종목의 시각은 현지 시각입니다.
  W.price = r => (r.cur === 'KRW' ? num(r.price) + '원' : r.cur === 'USD' ? '$' + num(r.price) : num(r.price) + ' ' + r.cur);
  W.google = c => 'https://www.google.com/finance/quote/' + encodeURIComponent(c.split(':').reverse().join(':')) + '?hl=ko';
  W.real = r =>
    r
      ? `<p class="real"><span class="chip open">실제</span> ${esc(W.price(r))} <b class="${r.pct > 0 ? 'up' : r.pct < 0 ? 'down' : 'flat'}">${r.pct > 0 ? '▲' : r.pct < 0 ? '▼' : ''}${Math.abs(r.pct)}%</b> <small>${esc(String(r.at).slice(5, 16))}${r.cur === 'KRW' ? '' : ' 현지'} 기준${QT.DEMO ? ' · 연습용 숫자' : ''}</small> <a href="${esc(W.google(r.code))}" target="_blank" rel="noopener noreferrer">구글 금융</a></p>`
      : '';

  // 위쪽 단추 줄의 금액. 경제를 새로 열었거나 닫았으면 단추 구성도 바꿉니다.
  UI.setMoney = e => {
    const was = !!QT.me.econ;
    QT.me.econ = e;
    if (was !== !!e) UI.hud();
    else UI.hudMe();
  };
  function take(d) {
    W.data = d;
    UI.setMoney(d.on ? { unit: d.cfg.unit, front: d.cfg.front, cash: d.cash } : null);
    return d;
  }
  // 창 하나: 자료를 받아 그리고, 일을 마치면 새 자료로 다시 그립니다.
  function room(title, view, size = '') {
    if (QT.me.role !== 'student') return UI.console('econ');
    const m = UI.modal({ title, size });
    const paint = () => {
      const y = m.el.scrollTop;
      if (!W.data.on) {
        m.set('<p class="empty">아직 문을 열지 않았습니다. 선생님이 학급 경제를 켜면 열립니다.</p>');
        return;
      }
      m.set(view.html(W.data));
      view.bind?.(m.el, W.data, act);
      m.el.scrollTop = y;
    };
    // 서버가 돌려준 새 지갑으로 창을 다시 그립니다.
    const act = async (name, body, msg, sound = 'ok') => {
      const before = W.data.cash,
        d = take(await QT.api(name, body));
      paint();
      QT.sfx(sound);
      if (msg) QT.toast(msg + (d.cash !== before ? ` (${d.cash > before ? '+' : '−'}${QT.money(d.cfg, Math.abs(d.cash - before))})` : ''));
    };
    UI.load(m, async () => {
      take(await QT.api('wallet', view.fresh ? { market: 1 } : {}));
      paint();
    });
    return m;
  }
  const purse = d => `<p class="purse"><span>가진 돈</span><strong>${won(d.cash)}</strong></p>`,
    rows = (l, none) =>
      l.length
        ? `<ul class="log">${l.map(x => `<li><div><b>${esc(x.kind)}</b><small>${esc(x.memo)}</small></div><div><b class="${x.amt < 0 ? 'out' : 'in'}">${sign(x.amt)}</b><small>${day(x.at)}</small></div></li>`).join('')}</ul>`
        : `<p class="empty">${none}</p>`;
  const coupons = d => {
    const l = d.buys.filter(b => b.status !== '환불' && b.status !== '사용완료');
    return l.length
      ? `<ul class="cards">${l.map(b => `<li><div><h3>${esc(b.name)}</h3><p>${day(b.at)}에 삼</p></div>${b.status === '보관' ? `<button type="button" data-use="${esc(b.buyId)}" data-n="${esc(b.name)}">쓰기</button>` : '<span class="chip wait">선생님 확인 중</span>'}</li>`).join('')}</ul>`
      : '<p class="empty">가진 쿠폰이 없습니다.</p>';
  };
  const bindUse = (el, act) =>
    el.querySelectorAll('[data-use]').forEach(b =>
      UI.act(b, async () => {
        if (await UI.confirm('지금 쓸까요?', `${QT.josa(b.dataset.n, '을', '를')} 쓰겠다고 선생님께 알립니다.`, '쓰기', false))
          await act('useItem', { buyId: b.dataset.use }, '선생님께 알렸습니다.');
      })
    );

  /* ===== 지갑 ===== */
  let tab = 'log';
  UI.wallet = () =>
    room('내 지갑', {
      html(d) {
        const dep = d.deps.reduce((s, x) => s + x.amt, 0),
          st = d.stocks.reduce((s, x) => s + x.qty * x.price, 0),
          job = d.jobs.find(j => j.jobId === d.jobId);
        return `${purse(d)}<dl class="trio"><div><dt>예금</dt><dd>${won(dep)}</dd></div><div><dt>주식</dt><dd>${won(st)}</dd></div><div><dt>모두 합해</dt><dd>${won(d.cash + dep + st)}</dd></div></dl>
        <p class="lead">${job ? `맡은 일: ${esc(job.name)} · 급여 ${won(job.pay)}` : '아직 맡은 일이 없습니다. 일자리에서 신청해 보세요.'}</p>
        <div class="row go">${[
          ['bank', '은행'],
          ['mart', '마트'],
          ['jobs', '일자리'],
          ['market', '거래소'],
          ['hall', '회의소']
        ]
          .map(([k, n]) => `<button type="button" class="ghost" data-go="${k}">${n} 가기</button>`)
          .join('')}</div>
        <nav class="tabs" role="tablist" aria-label="지갑">${[['log', '내역'], ['use', '쿠폰함'], ...(d.cfg.send ? [['send', '보내기']] : []), ['fund', '학급 국고']].map(([k, n]) => `<button type="button" role="tab" aria-selected="${k === tab}" data-k="${k}">${n}</button>`).join('')}</nav>
        <div>${tab === 'log' ? rows(d.log, '아직 돈이 오간 적이 없습니다. 퀴즈를 완주하거나 미션을 승인받으면 돈을 벌 수 있습니다.') : tab === 'use' ? coupons(d) : tab === 'send' && d.cfg.send ? `<form><label>받을 친구<select name="uid" required><option value="">고르기</option>${d.friends.map(f => `<option value="${esc(f.uid)}">${esc(f.nick)}</option>`).join('')}</select></label><label>보낼 돈<input type="number" name="amt" min="1" max="${d.cfg.sendMax}" inputmode="numeric" required><small>하루에 ${won(d.cfg.sendMax)}까지. 선생님이 모든 내역을 볼 수 있습니다.</small></label><label>남길 말 (선택)<input name="memo" maxlength="40" autocomplete="off"></label><p class="err" role="alert"></p><button type="submit" class="main">보내기</button></form>` : `<p class="purse"><span>국고에 모인 돈</span><strong>${won(d.fund)}</strong></p><p class="keys">급여의 ${d.cfg.tax}%, 마트 물건값의 ${d.cfg.vat}%가 세금으로 모여 학급을 위해 쓰입니다.</p><button type="button" data-hall>국고 회의 보기</button>${rows(d.fundLog, '아직 국고 기록이 없습니다.')}`}</div>`;
      },
      bind(el, d, act) {
        el.querySelectorAll('[data-k]').forEach(b => {
          b.onclick = () => {
            tab = b.dataset.k;
            el.innerHTML = this.html(d);
            this.bind(el, d, act);
            el.querySelector(`[data-k=${tab}]`).focus({ preventScroll: true });
          };
        });
        el.querySelectorAll('[data-go]').forEach(b => {
          b.onclick = () => {
            const s = w.spots.find(x => x.id === b.dataset.go);
            UI.closeAll();
            G.walkTo(s.tx, s.ty, false, s);
          };
        });
        bindUse(el, act);
        const hall = el.querySelector('[data-hall]');
        if (hall)
          hall.onclick = () => {
            UI.closeAll();
            UI.hall();
          };
        const f = el.querySelector('form');
        if (f)
          UI.form(f, async v => {
            const to = d.friends.find(x => x.uid === v.uid);
            if (await UI.confirm('돈을 보낼까요?', `${to?.nick}에게 ${QT.money(d.cfg, v.amt)}. 보낸 돈은 되돌릴 수 없습니다.`, '보내기'))
              await act('send', { uid: v.uid, amt: v.amt, memo: v.memo }, `${to.nick}에게 보냈습니다.`);
          });
      }
    });

  /* ===== 은행 ===== */
  UI.bank = () =>
    room('은행', {
      html: d => `${purse(d)}${d.cfg.deps.length ? `<form><fieldset class="choice radio"><legend>예금 고르기</legend>${d.cfg.deps.map((p, i) => `<label><input type="radio" name="days" value="${p.d}" ${i ? '' : 'checked'}><span><b>${p.d}일 맡기기</b><small>만기에 이자 ${p.r}%</small></span></label>`).join('')}</fieldset><label>맡길 돈<input type="number" name="amt" min="1" max="${Math.min(d.cash, d.cfg.depMax)}" inputmode="numeric" required><small id="b-gain">예금은 모두 합해 ${won(d.cfg.depMax)}까지 맡길 수 있습니다.</small></label><p class="err" role="alert"></p><button type="submit" class="main">맡기기</button></form>` : '<p class="empty">지금은 예금 상품이 없습니다.</p>'}
      <h3>내 예금</h3>${d.deps.length ? `<ul class="cards">${d.deps.map(x => `<li><div><h3>${won(x.amt)}</h3><p>${x.days}일 · 이자 ${won(x.gain)} · ${left(x.due)}</p></div><button type="button" class="${x.ripe ? 'main' : 'ghost'}" data-d="${esc(x.depId)}" data-ripe="${x.ripe ? 1 : ''}">${x.ripe ? `${won(x.amt + x.gain)} 찾기` : '중간에 찾기'}</button></li>`).join('')}</ul>` : '<p class="empty">맡긴 돈이 없습니다.</p>'}`,
      bind(el, d, act) {
        const f = el.querySelector('form');
        if (f) {
          const g = el.querySelector('#b-gain'),
            say = () => {
              const p = d.cfg.deps.find(x => x.d === +f.elements.days.value),
                a = Math.floor(+f.elements.amt.value);
              g.textContent =
                a > 0 && p
                  ? `${p.d}일 뒤 ${QT.josa(QT.money(d.cfg, a + Math.round((a * p.r) / 100)), '을', '를')} 받습니다.`
                  : `예금은 모두 합해 ${QT.money(d.cfg, d.cfg.depMax)}까지 맡길 수 있습니다.`;
            };
          f.oninput = say;
          UI.form(f, v => act('deposit', { amt: v.amt, days: v.days }, '예금했습니다.'));
        }
        el.querySelectorAll('[data-d]').forEach(b =>
          UI.act(b, async () => {
            const ripe = !!b.dataset.ripe;
            if (!ripe && !(await UI.confirm('만기 전에 찾을까요?', '이자는 받지 못하고 맡긴 돈만 돌아옵니다.', '찾기'))) return;
            await act('withdraw', { depId: b.dataset.d, early: !ripe }, ripe ? '이자까지 받았습니다.' : '예금을 찾았습니다.', ripe ? 'big' : 'ok');
          })
        );
      }
    });

  /* ===== 마트 ===== */
  UI.mart = () =>
    room(
      '마트',
      {
        html: d =>
          `${purse(d)}${
            d.goods.length
              ? `<ul class="cards goods">${d.goods
                  .map(g => {
                    const full = g.max && g.mine >= g.max,
                      no = g.stock < 1 ? '다 팔림' : full ? '한도까지 삼' : g.price > d.cash ? `${won(g.price - d.cash)} 모자람` : '';
                    return `<li><div><h3>${esc(g.name)}</h3><p>${esc(g.desc)}</p><p>남은 수 ${g.stock}${g.max ? ` · 한 사람 ${g.max}개` : ''}</p></div><button type="button" class="${no ? 'ghost' : 'main'}" data-i="${esc(g.itemId)}" ${no ? 'disabled' : ''}>${no || won(g.price)}</button></li>`;
                  })
                  .join('')}</ul><p class="keys">값에는 소비세 ${d.cfg.vat}%가 들어 있습니다.</p>`
              : '<p class="empty">진열된 물건이 없습니다.</p>'
          }<h3>내 쿠폰함</h3>${coupons(d)}`,
        bind(el, d, act) {
          el.querySelectorAll('[data-i]').forEach(b =>
            UI.act(b, async () => {
              const g = d.goods.find(x => x.itemId === b.dataset.i);
              if (
                await UI.confirm(
                  `${g.name}`,
                  `${QT.money(d.cfg, g.price)}에 살까요? 사고 나면 ${QT.josa(QT.money(d.cfg, d.cash - g.price), '이', '가')} 남습니다.`,
                  '사기',
                  false
                )
              )
                await act('buy', { itemId: g.itemId, price: g.price }, `${QT.josa(g.name, '을', '를')} 샀습니다.`);
            })
          );
          bindUse(el, act);
        }
      },
      'wide'
    );

  /* ===== 일자리 ===== */
  UI.jobs = () =>
    room('일자리', {
      html: d =>
        `<p class="lead">신청하면 선생님이 보고 정합니다. 급여에서 소득세 ${d.cfg.tax}%를 뗍니다.</p>${
          d.jobs.length
            ? `<ul class="cards">${d.jobs
                .map(j => {
                  const mine = j.jobId === d.jobId,
                    want = j.jobId === d.want,
                    full = j.n >= j.seats;
                  return `<li><div><h3>${esc(j.name)}</h3><p>${esc(j.duty)}</p><p>급여 ${won(j.pay)} · 자리 ${j.n}/${j.seats}</p></div>${mine ? '<span class="chip good">내가 맡은 일</span>' : want ? '<button type="button" class="ghost" data-j="">신청 취소</button>' : `<button type="button" ${full ? 'class="ghost" disabled' : ''} data-j="${esc(j.jobId)}">${full ? '자리 없음' : d.want ? '이 일로 바꿔 신청' : '신청'}</button>`}</li>`;
                })
                .join('')}</ul>`
            : '<p class="empty">아직 일자리가 없습니다.</p>'
        }`,
      bind(el, d, act) {
        el.querySelectorAll('[data-j]').forEach(b =>
          UI.act(b, () => act('applyJob', { jobId: b.dataset.j }, b.dataset.j ? '신청했습니다.' : '신청을 취소했습니다.'))
        );
      }
    });

  /* ===== 거래소: 사고팔기와 내 투자 일지 ===== */
  let mk = 'shop';
  UI.market = () => {
    mk = 'shop';
    return room(
      '거래소',
      {
        fresh: true,
        html: d =>
          `${purse(d)}<nav class="tabs" role="tablist" aria-label="거래소">${[
            ['shop', '사고팔기'],
            ['diary', '내 투자 일지']
          ]
            .map(([k, n]) => `<button type="button" role="tab" aria-selected="${k === mk}" data-mk="${k}">${n}</button>`)
            .join('')}</nav>${mk === 'diary' ? QT.diary.mine(d.diary || [], d.cfg) : shop(d)}`,
        bind(el, d, act) {
          el.querySelectorAll('[data-mk]').forEach(b => {
            b.onclick = () => {
              mk = b.dataset.mk;
              el.innerHTML = this.html(d);
              this.bind(el, d, act);
              el.querySelector(`[data-mk=${mk}]`).focus({ preventScroll: true });
            };
          });
          if (mk === 'diary')
            return QT.diary.bindMine(el, d.diary || [], async v => {
              d.diary = (await QT.api('saveLook', v)).diary;
              el.innerHTML = this.html(d);
              this.bind(el, d, act);
              QT.sfx('ok');
              QT.toast('돌아보기를 저장했습니다.');
            });
          bindShop(el, d, act);
        }
      },
      'wide'
    );
  };
  const shop = d =>
    `${
      d.stocks.length
        ? `<ul class="cards stocks">${d.stocks
            .map(s => {
              const n = s.hist.at(-1),
                gain = s.qty * s.price - s.cost,
                can = s.open ? Math.floor(d.cash / s.price) : 0;
              return `<li data-s="${esc(s.stockId)}"><div class="shead"><div><h3>${esc(s.name)}</h3><p>${esc(s.desc)}</p></div>${W.spark(s.hist)}<div class="price"><strong>${won(s.price)}</strong>${W.change(s.hist)}</div></div>${W.real(s.real)}${n?.t ? `<p class="news">${esc(n.t)}</p>` : ''}${s.qty ? `<p>가진 주식 ${num(s.qty)}주 · 산 값 ${won(s.cost)} · <b class="${gain > 0 ? 'up' : gain < 0 ? 'down' : 'flat'}">${gain ? sign(gain) : '이익 없음'}</b></p>` : ''}<form class="trade"><label><span class="sr">${esc(s.name)} 수량</span><input type="number" name="qty" min="1" inputmode="numeric" placeholder="몇 주" required></label><button type="submit" class="main" ${can ? '' : 'disabled'}>사기</button><button type="button" class="ghost" data-sell ${s.qty ? '' : 'disabled'}>팔기</button><small>${s.open ? `${num(can)}주까지 살 수 있습니다` : '지금은 팔기만 할 수 있습니다'}</small><p class="err" role="alert"></p></form></li>`;
            })
            .join(
              ''
            )}</ul><p class="keys">'실제' 표시가 있는 회사는 진짜 주식시장을 따라 움직이고, 나머지는 선생님이 소식과 함께 바꿉니다. 값이 내려가면 돈을 잃을 수 있습니다.</p>`
        : '<p class="empty">거래하는 회사가 없습니다.</p>'
    }`;
  function bindShop(el, d, act) {
    el.querySelectorAll('[data-s]').forEach(li => {
      const s = d.stocks.find(x => x.stockId === li.dataset.s),
        f = li.querySelector('form'),
        now = () => W.data.stocks.find(x => x.stockId === s.stockId) || s,
        send = (side, qty, more = {}) =>
          act(
            'trade',
            { stockId: s.stockId, side, qty, price: now().price, ...more },
            `${s.name} ${num(qty)}주를 ${side === 'buy' ? '샀습니다' : '팔았습니다'}.`
          ),
        go = (side, qty) => {
          if (!d.cfg.why) return send(side, qty);
          // 서버도 다시 확인하지만, 이유를 다 쓴 뒤에 막히지 않도록 먼저 살펴봅니다.
          if (side === 'buy' && qty * now().price > W.data.cash) throw new Error('가진 돈보다 많이 살 수 없습니다.');
          if (side === 'sell' && qty > now().qty) throw new Error('가진 주식보다 많이 팔 수 없습니다.');
          QT.diary.ask({
            title: `${s.name} ${num(qty)}주 ${side === 'buy' ? '사기' : '팔기'}`,
            ok: side === 'buy' ? '이 이유로 사기' : '이 이유로 팔기',
            min: d.cfg.whyMin,
            info() {
              const n = now(),
                sum = n.price * qty,
                gain = side === 'sell' && n.qty ? sum - Math.round((n.cost * qty) / n.qty) : 0;
              return `<p class="purse"><span>${side === 'buy' ? '낼 돈' : '받을 돈'}</span><strong>${won(sum)}</strong></p>${side === 'sell' ? `<p class="keys">산 값과 견주면 ${gain ? `<b class="${gain > 0 ? 'up' : 'down'}">${sign(gain)}</b>` : '이익도 손해도 없습니다'}</p>` : `<p class="keys">사고 나면 ${won(W.data.cash - sum)} 남습니다.</p>`}`;
            },
            async run(v) {
              try {
                await send(side, qty, v);
              } catch (e) {
                if (/바뀌었/.test(e.message)) {
                  take(await QT.api('wallet', { market: 1 }));
                  throw new Error('주가가 바뀌어 새 값으로 고쳤습니다. 확인하고 다시 눌러 주세요.');
                }
                throw e;
              }
            }
          });
        };
      UI.form(f, v => go('buy', +v.qty));
      UI.act(f.querySelector('[data-sell]'), async () => {
        if (!f.reportValidity()) return;
        try {
          await go('sell', +f.elements.qty.value);
        } catch (e) {
          f.querySelector('.err').textContent = e.message;
        }
      });
    });
  }
})();
