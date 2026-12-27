/* 화면 공통 도구: 알림, 창, 확인 창, 양식, 아이콘, 소리, 캐릭터 그림 */
(function () {
  'use strict';
  const { $, esc } = QT,
    UI = (QT.ui = {});
  const svg = d => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
  QT.icon = {
    purse: svg('<path d="M4 8.5A2.5 2.5 0 0 1 6.500 6H17v3M4 8.500V17a2.500 2.500 0 0 0 2.500 2.500H20V9H6.500"/><path d="M16 14.200h.01"/>'),
    coin: svg('<circle cx="12" cy="12" r="8.500"/><path d="M9.500 9.500h5v5h-5z"/>'),
    quiz: svg('<path d="M12 3c4 3 6 6 6 9.500a6 6 0 0 1-12 0C6 9 8 6 12 3z"/><path d="M9.500 21h5M12 18.500V21"/>'),
    mission: svg('<rect x="4" y="5" width="16" height="13" rx="2"/><path d="M8 9.500h8M8 13.500h5M8 18v3M16 18v3"/>'),
    map: svg('<path d="M4 6l5-2 6 2 5-2v14l-5 2-6-2-5 2z"/><path d="M9 4v14M15 6v14"/>'),
    say: svg('<path d="M4 5h16v11h-9l-5 4v-4H4z"/>'),
    flag: svg('<path d="M6 21V4M6 5h12l-3 4 3 4H6"/>'),
    back: svg('<path d="M10 6l-6 6 6 6M4 12h16"/>'),
    left: svg('<path d="M15 5l-7 7 7 7"/>'),
    right: svg('<path d="M9 5l7 7-7 7"/>'),
    close: svg('<path d="M6 6l12 12M18 6L6 18"/>'),
    star: svg('<path d="M12 3.500l2.600 5.400 5.900.8-4.300 4.100 1 5.900-5.200-2.800-5.200 2.800 1-5.900L3.500 9.700l5.900-.8z"/>'),
    dice: svg(
      '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8.500 8.500h.01M15.500 15.500h.01M12 12h.01M15.500 8.500h.01M8.500 15.500h.01"/>'
    )
  };

  /* 떠 있는 알림(toast, notice)은 맨 위 창 안으로 옮겨 띄웁니다. 창 밖에 두면 창이 열린 동안 누를 수 없기 때문입니다. */
  const tops = () => [...document.querySelectorAll('dialog[open]')].at(-1) || document.body,
    isOn = el => {
      try {
        return el.matches(':popover-open');
      } catch {
        return !el.hidden;
      }
    };
  UI.hide = el => {
    try {
      el.hidePopover();
    } catch {}
    if (!el.showPopover) el.hidden = true;
  };
  UI.raise = el => {
    UI.hide(el);
    tops().append(el);
    if (el.showPopover) el.showPopover();
    else el.hidden = false;
  };
  const floats = [$('toast'), $('notice')],
    follow = fn => {
      const on = floats.filter(isOn);
      fn();
      on.forEach(UI.raise);
    };
  if (!floats[0].showPopover)
    floats.forEach(f => {
      f.hidden = true;
    });

  let tt;
  QT.toast = (msg, action) => {
    const el = floats[0];
    el.innerHTML = `<span>${esc(msg)}</span>${action ? `<button type="button">${esc(action.label)}</button>` : ''}`;
    if (action)
      el.querySelector('button').onclick = () => {
        hide();
        action.run();
      };
    const hide = () => UI.hide(el);
    UI.raise(el);
    clearTimeout(tt);
    tt = setTimeout(hide, action ? 7000 : 3200);
  };

  /* 창 하나. body는 HTML 글자열. 돌려받은 m.el에서 단추를 찾아 연결합니다.
   * size: '' | 'wide' | 'full', lock: 바깥을 눌러도 닫히지 않음, force: 닫을 수 없음 */
  UI.modal = ({ title, body = '', size = '', lock = false, force = false, onclose }) => {
    const d = document.createElement('dialog');
    d.className = 'win ' + size;
    d.innerHTML = `<header><h2>${esc(title)}</h2>${force ? '' : `<button type="button" class="x" aria-label="닫기">${QT.icon.close}</button>`}</header><div class="body">${body}</div>`;
    document.body.append(d);
    const m = {
      d,
      el: d.querySelector('.body'),
      close: () => d.open && d.close(),
      set: h => {
        m.el.innerHTML = h;
      },
      title: t => {
        d.querySelector('h2').textContent = t;
      }
    };
    if (!force) {
      d.querySelector('.x').onclick = m.close;
      if (!lock) {
        let out = false;
        d.onpointerdown = e => {
          out = e.target === d;
        };
        d.onclick = e => {
          if (out && e.target === d) m.close();
        };
      }
    }
    d.oncancel = e => {
      if (force) e.preventDefault();
    };
    d.onclose = () => {
      follow(() => {
        floats.forEach(f => {
          if (d.contains(f)) document.body.append(f);
        });
        d.remove();
      });
      onclose?.();
    };
    if (force) d.dataset.force = 1;
    QT.game.stop();
    follow(() => d.showModal());
    return m;
  };
  UI.closeAll = all =>
    document.querySelectorAll('dialog[open]').forEach(d => {
      if (all || !d.dataset.force) d.close();
    });
  // 확인 창: 되돌리기 어려운 일을 하기 전에 물어봅니다.
  UI.confirm = (title, text, ok, danger = true) =>
    new Promise(done => {
      let yes = false;
      const m = UI.modal({
        title,
        body: `<p>${esc(text)}</p><div class="row end"><button type="button" class="ghost" data-n>취소</button><button type="button" class="${danger ? 'main' : ''}" data-y>${esc(ok)}</button></div>`,
        onclose: () => done(yes)
      });
      m.el.querySelector('[data-n]').onclick = m.close;
      m.el.querySelector('[data-y]').onclick = () => {
        yes = true;
        m.close();
      };
    });

  // 양식: 두 번 눌러도 한 번만 보내고, 실패하면 이유를 양식 안에 보여 줍니다.
  UI.form = (f, fn) => {
    f.onsubmit = async e => {
      e.preventDefault();
      const b = f.querySelector('[type=submit]'),
        er = f.querySelector('.err');
      if (b.disabled) return;
      if (er) er.textContent = '';
      b.disabled = true;
      b.classList.add('busy');
      try {
        await fn(Object.fromEntries(new FormData(f)), f);
      } catch (x) {
        if (er) er.textContent = x.message;
        else QT.toast(x.message);
      } finally {
        b.disabled = false;
        b.classList.remove('busy');
      }
    };
  };
  // 단추 하나로 서버 일을 할 때
  UI.act = (b, fn) => {
    b.onclick = async () => {
      if (b.disabled) return;
      b.disabled = true;
      b.classList.add('busy');
      try {
        await fn(b);
      } catch (x) {
        QT.toast(x.message);
      } finally {
        b.disabled = false;
        b.classList.remove('busy');
      }
    };
  };
  UI.load = async (m, fn) => {
    m.set('<p class="wait" role="status">불러오는 중…</p>');
    try {
      await fn();
    } catch (x) {
      m.set(`<p class="err" role="alert">${esc(x.message)}</p><button type="button" data-re>다시 시도</button>`);
      m.el.querySelector('[data-re]').onclick = () => UI.load(m, fn);
    }
  };
  UI.copy = async text => {
    try {
      await navigator.clipboard.writeText(text);
      QT.toast('복사했습니다.');
    } catch {
      const m = UI.modal({ title: '복사하기', body: '<p>아래 글을 길게 눌러 복사해 주세요.</p><textarea rows="8" readonly></textarea>' }),
        t = m.el.querySelector('textarea');
      t.value = text;
      t.select();
    }
  };
  // 화폐 단위를 붙인 금액. u는 { unit, front }: 100냥, ₩100
  QT.money = (u, n) => {
    const v = Number(n).toLocaleString('ko-KR');
    return u?.front ? u.unit + v : v + (u?.unit || '');
  };
  // 받침에 맞춰 조사를 붙입니다: josa('솔','을','를') → 솔을. 숫자로 끝나면 읽는 소리에 맞춥니다.
  QT.josa = (word, a, b) => {
    const s = String(word),
      c = s.charCodeAt(s.length - 1) - 0xac00;
    if (/\d$/.test(s)) return s + ('013678'.includes(s.at(-1)) ? a : b);
    return s + (c >= 0 && c < 11172 && c % 28 ? a : b);
  };
  UI.time = s => {
    s = Math.round(s);
    return s < 60 ? s + '초' : Math.floor(s / 60) + '분 ' + (s % 60) + '초';
  };
  UI.link = u => (/^https:\/\//i.test(u) ? esc(u) : '#');

  // 캐릭터를 작은 그림으로
  UI.face = (el, a, d = 0) => {
    const r = Math.min(2, devicePixelRatio || 1),
      n = el.clientWidth || +el.getAttribute('width') || 48,
      h = el.clientHeight || +el.getAttribute('height') || n;
    el.width = n * r;
    el.height = h * r;
    const c = el.getContext('2d'),
      z = Math.min(n / 46, h / 78) * r;
    c.translate((n * r) / 2, h * r - 7 * z);
    c.scale(z, z);
    QT.person(c, a, d, 0, false);
  };

  /* 소리: 파일 없이 짧은 음을 만들어 냅니다. */
  let ac;
  const NOTES = {
    ok: [
      [523, 0, 0.18],
      [659, 0.1, 0.18],
      [784, 0.2, 0.35]
    ],
    half: [
      [440, 0, 0.16],
      [554, 0.1, 0.3]
    ],
    no: [
      [300, 0, 0.2],
      [240, 0.14, 0.3]
    ],
    star: [
      [988, 0, 0.1],
      [1319, 0.07, 0.22]
    ],
    open: [
      [523, 0, 0.12],
      [784, 0.1, 0.2]
    ],
    big: [
      [523, 0, 0.2],
      [659, 0.15, 0.2],
      [784, 0.3, 0.2],
      [1047, 0.45, 0.6]
    ],
    tap: [[660, 0, 0.07]]
  };
  QT.sfx = k => {
    if (!QT.pref.sound) return;
    try {
      ac ??= new (window.AudioContext || window.webkitAudioContext)();
      ac.resume();
      NOTES[k].forEach(([f, t, l]) => {
        const o = ac.createOscillator(),
          g = ac.createGain(),
          n = ac.currentTime + t;
        o.type = 'triangle';
        o.frequency.value = f;
        g.gain.setValueAtTime(0.0001, n);
        g.gain.exponentialRampToValueAtTime(0.14, n + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, n + l);
        o.connect(g).connect(ac.destination);
        o.start(n);
        o.stop(n + l + 0.05);
      });
    } catch {}
  };
})();
