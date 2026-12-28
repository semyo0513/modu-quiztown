/* 마을 위에 떠 있는 단추들: 내 정보, 할 일 카드, 작은 지도, 조이스틱, 말풍선, 알림 */
(function () {
  'use strict';
  const { $, esc, ui: UI, icon, game: G, world: w } = QT;
  let questKey = '',
    saveT,
    dirty = false;
  const student = () => QT.me.role === 'student';

  // 화면 아래 줄 단추 구성: 학생과 교사가 다릅니다.
  const DOCK = {
    s: [
      ['quiz', '퀴즈', () => UI.quizzes()],
      ['mission', '미션', () => UI.missions()],
      ['map', '지도', () => UI.map()],
      ['say', '말하기', () => says()]
    ],
    t: [
      ['flag', '모이기', () => UI.gather()],
      ['quiz', '풀어 보기', () => UI.tryQuiz()],
      ['map', '지도', () => UI.map()],
      ['say', '말하기', () => says()],
      ['back', '관리', () => UI.console()]
    ]
  };
  UI.hud = () => {
    const d = [...DOCK[student() ? 's' : 't']];
    if (student() && QT.me.econ) d.splice(2, 0, ['purse', '지갑', () => UI.wallet()]);
    $('dock').innerHTML = d.map(([i, n], k) => `<button type="button" data-k="${k}">${icon[i]}<span>${n}</span></button>`).join('');
    $('dock')
      .querySelectorAll('button')
      .forEach(b => {
        b.onclick = () => d[b.dataset.k][2]();
      });
    document.body.dataset.stick = QT.pref.stick;
    $('says').hidden = true;
    UI.hudMe();
    questKey = '';
    UI.quest();
  };
  UI.hudMe = () => {
    const me = QT.me;
    if (!me) return;
    UI.face($('me-face'), me.avatar);
    $('me-nick').textContent = me.nick;
    $('me-sub').innerHTML = student()
      ? `<span class="st">${icon.star}${G.stars.size}</span>${me.econ ? `<span class="st co">${icon.coin}${Number(me.econ.cash).toLocaleString('ko-KR')}</span>` : ''}<span>${esc(me.groupName || '모둠 없음')}</span>`
      : esc(QT.village?.name || '교사');
  };

  /* 할 일 카드: 누르면 그곳까지 걸어갑니다. */
  UI.quest = () => {
    const n = G.next(),
      q = G.quiz,
      lit = G.litCount(),
      all = G.lamps.length,
      m = n ? Math.max(1, Math.round(G.dist(n) / 32)) : 0,
      key = [n?.label, m, lit, q?.score, q?.quizId, QT.quizzes?.length, G.zones.size].join('|');
    if (key === questKey) return;
    questKey = key;
    const b = $('h-quest');
    const title = n
        ? n.lamp
          ? `${n.lamp.i + 1}번 등불 · ${n.label}`
          : n.label
        : q
          ? '등불을 모두 켰습니다'
          : student()
            ? '어떤 모험을 할까요?'
            : '마을을 둘러보는 중',
      sub = n ? `${m}걸음 · 누르면 걸어갑니다` : q ? '누르면 결과를 봅니다' : student() ? '누르면 퀴즈를 고릅니다' : '';
    b.innerHTML = `<b>${esc(title)}</b>${sub ? `<small>${sub}</small>` : ''}${q ? `<span class="bar"><i style="width:${all ? (lit / all) * 100 : 0}%"></i></span><small>등불 ${lit}/${all} · ${q.score}점</small>` : ''}`;
  };

  function says() {
    const s = $('says');
    s.hidden = !s.hidden;
    if (s.hidden) return;
    s.innerHTML = QT.SAYS.slice(1)
      .map((t, i) => `<button type="button" data-i="${i + 1}">${t}</button>`)
      .join('');
    s.querySelectorAll('button').forEach(b => {
      b.onclick = () => {
        G.say(+b.dataset.i);
        s.hidden = true;
        QT.sfx('tap');
      };
    });
    s.querySelector('button').focus({ preventScroll: true });
  }

  /* 선생님 알림. '모두 모이기'면 그 자리로 갈 수 있는 단추가 붙습니다. */
  let nt;
  const nBox = $('notice');
  UI.notice = n => {
    // 회의소를 보고 있으면 알림 상자 대신 그 창을 새로 고칩니다.
    if (n.k === 'meet' && UI.onNotice) return UI.onNotice(n);
    const b = nBox;
    b.dataset.k = n.k || '';
    b.innerHTML = `<div><b>${esc(n.by)}</b><p>${esc(n.text || '모두 여기로 모여 주세요.')}</p></div>${n.x === undefined ? '' : '<button type="button" class="main" data-go>모이러 가기</button>'}<button type="button" class="ghost ic" aria-label="알림 닫기" data-x>${icon.close}</button>`;
    UI.raise(b);
    QT.sfx('open');
    const hide = () => UI.hide(b);
    b.querySelector('[data-x]').onclick = hide;
    const go = b.querySelector('[data-go]');
    if (go)
      go.onclick = () => {
        hide();
        UI.closeAll();
        G.warp(n.x + (Math.random() - 0.5) * 170, n.y + 40 + Math.random() * 70);
      };
    clearTimeout(nt);
    nt = setTimeout(hide, 40000);
  };

  let bt;
  const banner = (t, s) => {
    const b = $('banner');
    b.innerHTML = `<b>${esc(t)}</b>${s ? `<span>${esc(s)}</span>` : ''}`;
    b.hidden = false;
    b.classList.remove('go');
    void b.offsetWidth;
    b.classList.add('go');
    clearTimeout(bt);
    bt = setTimeout(() => {
      b.hidden = true;
    }, 2600);
  };
  // 별조각과 발견한 구역은 모아서 한 번에 저장합니다.
  const keep = () => {
    dirty = true;
    clearTimeout(saveT);
    saveT = setTimeout(UI.saveWorld, 2500);
  };
  UI.saveWorld = async () => {
    clearTimeout(saveT);
    if (!dirty || !QT.me) return;
    dirty = false;
    try {
      const r = await QT.api('saveWorld', { stars: [...G.stars], zones: [...G.zones] });
      QT.me.stars = r.stars;
      QT.me.zones = r.zones;
      if (r.pay && QT.me.econ) {
        QT.me.econ.cash += r.pay;
        UI.hudMe();
        QT.toast(`별조각 보상으로 ${QT.josa(QT.money(QT.me.econ, r.pay), '을', '를')} 받았습니다.`);
      }
    } catch {
      dirty = true;
    }
  };

  Object.assign(G.on, {
    near(o) {
      const b = $('act');
      b.disabled = !o;
      b.textContent = !o ? '다가가기' : o.q ? o.i + 1 + '번 풀기' : o.id === 'final' ? '올라가기' : '열기';
      b.classList.toggle('hot', !!o);
    },
    use(o) {
      if (o.q) return UI.question(o);
      if (o.id === 'final') return UI.finale();
      UI.spot(o.id);
    },
    star() {
      QT.sfx('star');
      UI.hudMe();
      const n = G.stars.size,
        open = Object.values(QT.AV.LOCK).flatMap(v => Object.values(v));
      QT.toast(open.includes(n) ? `별조각 ${n}개! 새 꾸미기가 열렸습니다.` : `별조각 ${n}개째`);
      QT.me.stars = [...G.stars];
      keep();
    },
    zone(z, first) {
      banner(w.ZONES[z].n, first ? '새로 발견했습니다' : '');
      if (first) keep();
    },
    tick() {
      UI.quest();
      G.drawMini($('mini'));
    },
    toast: QT.toast,
    key(c) {
      if (c === 'KeyM') UI.map();
      else if (c === 'KeyT') says();
      else if (c === 'KeyQ' && student()) UI.quizzes();
      else if (c === 'KeyB' && student()) UI.missions();
      else if (c === 'KeyP' && student() && QT.me.econ) UI.wallet();
    }
  });

  UI.bindHud = () => {
    $('act').onclick = () => G.use();
    $('h-map').onclick = () => UI.map();
    $('h-me').onclick = () => UI.profile();
    $('h-quest').onclick = () => {
      if (G.next()) G.goNext();
      else if (G.quiz) UI.finale();
      else if (student()) UI.quizzes();
    };
    // 조이스틱: 살짝 밀면 걷고 끝까지 밀면 뜁니다.
    const s = $('stick'),
      k = s.firstElementChild;
    let id = null;
    const move = e => {
      const b = s.getBoundingClientRect(),
        r = b.width / 2;
      let x = (e.clientX - b.left - r) / (r * 0.72),
        y = (e.clientY - b.top - r) / (r * 0.72);
      const l = Math.hypot(x, y);
      if (l > 1) {
        x /= l;
        y /= l;
      }
      k.style.transform = `translate(${x * r * 0.55}px,${y * r * 0.55}px)`;
      G.stick = l > 0.18 ? { x, y } : { x: 0, y: 0 };
    };
    s.onpointerdown = e => {
      id = e.pointerId;
      s.setPointerCapture(id);
      move(e);
      e.preventDefault();
    };
    s.onpointermove = e => {
      if (e.pointerId === id) move(e);
    };
    s.onpointerup =
      s.onpointercancel =
      s.onlostpointercapture =
        () => {
          id = null;
          G.stick = null;
          k.style.transform = '';
        };
    addEventListener('visibilitychange', () => {
      if (document.hidden) UI.saveWorld();
    });
  };

  /* 내 정보와 설정 */
  UI.profile = () => {
    const me = QT.me,
      m = UI.modal({
        title: '내 정보',
        body: `<div class="prof"><canvas width="84" height="118"></canvas><div><h3>${esc(me.nick)}</h3><p>${student() ? esc(me.className) + ' · ' + esc(me.groupName || '모둠 없음') : '교사'}</p>${student() ? `<p>별조각 ${G.stars.size}/60 · 발견한 곳 ${G.zones.size}/9</p>` : ''}<button type="button" class="main" data-w>캐릭터 꾸미기</button></div></div>
      <fieldset class="seg"><legend>화면 크기</legend>${[
        [0.8, '넓게'],
        [1, '보통'],
        [1.3, '크게']
      ]
        .map(([v, n]) => `<label><input type="radio" name="zoom" value="${v}" ${QT.pref.zoom === v ? 'checked' : ''}><span>${n}</span></label>`)
        .join('')}</fieldset>
      <fieldset class="seg"><legend>조이스틱 자리</legend>${[
        ['left', '왼쪽'],
        ['right', '오른쪽']
      ]
        .map(([v, n]) => `<label><input type="radio" name="stick" value="${v}" ${QT.pref.stick === v ? 'checked' : ''}><span>${n}</span></label>`)
        .join('')}</fieldset>
      <label class="check"><input type="checkbox" name="sound" ${QT.pref.sound ? 'checked' : ''}><span>소리 켜기</span></label><p class="keys">방향키나 WASD로 걷고 Shift로 뛰기, 스페이스로 열기, M 지도, P 지갑, T 말하기</p>
      <div class="row"><button type="button" class="ghost" data-p>비밀번호 바꾸기</button><button type="button" class="ghost" data-o>로그아웃</button></div>`
      });
    UI.face(m.el.querySelector('canvas'), me.avatar);
    m.el.onchange = e => {
      const { name, value, checked } = e.target;
      if (name === 'zoom') QT.pref.zoom = +value;
      if (name === 'stick') document.body.dataset.stick = QT.pref.stick = value;
      if (name === 'sound') QT.pref.sound = checked;
      QT.savePref();
      G.resize();
    };
    m.el.querySelector('[data-w]').onclick = () => {
      m.close();
      UI.wardrobe();
    };
    m.el.querySelector('[data-p]').onclick = () => {
      m.close();
      UI.password();
    };
    m.el.querySelector('[data-o]').onclick = () => {
      m.close();
      QT.logout();
    };
  };

  /* 큰 지도: 가 본 곳은 바로 이동하고, 안 가 본 곳은 걸어갑니다. */
  UI.map = () => {
    let raf;
    const m = UI.modal({
        title: '퀴즈타운 지도',
        size: 'wide',
        onclose: () => cancelAnimationFrame(raf),
        body: `<div class="map"><canvas></canvas>${w.ZONES.map((z, i) => {
          const k = G.zones.has(i);
          return `<button type="button" class="pin ${k ? '' : 'new'}" data-z="${i}" style="left:${(z.x / w.W) * 100}%;top:${((z.y + (i === 8 ? 3 : 0)) / w.H) * 100}%">${k ? z.n : '?'}</button>`;
        }).join(
          ''
        )}</div><p class="keys">이름을 누르면 바로 가고, 물음표를 누르면 걸어서 찾아갑니다. <b class="red">빨간 점</b>은 아직 안 켠 등불입니다.</p>`
      }),
      cv = m.el.querySelector('canvas');
    (function draw() {
      const W = cv.clientWidth,
        H = (W * w.H) / w.W,
        r = Math.min(2, devicePixelRatio || 1);
      if (W) {
        if (cv.width !== Math.round(W * r)) {
          cv.width = Math.round(W * r);
          cv.height = Math.round(H * r);
        }
        const x = cv.getContext('2d');
        x.setTransform(r, 0, 0, r, 0, 0);
        G.drawMap(x, W, H, { x: 0, y: 0, w: w.W, h: w.H }, true);
      }
      raf = requestAnimationFrame(draw);
    })();
    m.el.querySelectorAll('.pin').forEach(b => {
      b.onclick = () => {
        const i = +b.dataset.z,
          z = w.ZONES[i];
        m.close();
        if (G.zones.has(i)) {
          G.warp((z.warp[0] + 0.5) * w.T, (z.warp[1] + 0.5) * w.T);
          QT.sfx('open');
        } else G.walkTo(z.warp[0], z.warp[1]);
      };
    });
  };
})();
