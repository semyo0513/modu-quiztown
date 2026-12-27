/* 같은 마을 친구 위치. 기본은 몇 초마다 서버에 묻고, config.js에 Firebase를 넣으면 위치만 실시간으로 주고받습니다.
 * Firebase에는 회원 번호와 좌표만 보냅니다. 별명과 캐릭터는 항상 우리 서버에서 받습니다. */
(function () {
  'use strict';
  let timer,
    on = false,
    cls = '',
    room = '',
    fb = null,
    known = new Map(),
    live = new Map(),
    seen = '',
    run = 0;
  const me = () => QT.game.me,
    body = extra => ({ x: me().x, y: me().y, d: me().d, s: me().say, ...(cls ? { classId: cls } : {}), ...extra });

  async function poll(id) {
    if (!on || id !== run) return;
    const t = Date.now();
    let wait = fb ? 12000 : 3500;
    if (!document.hidden)
      try {
        const r = await QT.api('sync', body());
        if (!on || id !== run) return;
        known = new Map(r.list.map(p => [p.u, p]));
        // 서버가 느리거나 사람이 많으면 묻는 간격을 늘립니다.
        if (!fb) wait = Math.min(9000, Math.max(3500, (Date.now() - t) * 3, r.list.length * 160));
        show(wait);
        if (r.notice && r.notice.id !== seen) {
          seen = r.notice.id;
          QT.ui.notice(r.notice);
        }
      } catch (e) {
        if (e.code === 'AUTH') return;
        wait = 9000;
      }
    timer = setTimeout(poll, wait + Math.random() * 700, id);
  }
  function show(wait) {
    const now = Date.now();
    QT.game.setPeers(
      [...known.values()].map(p => {
        const l = live.get(p.u);
        return l && now - l.t < 15000 ? { ...p, x: l.x, y: l.y, d: l.d, s: l.s } : p;
      }),
      fb ? 0.35 : wait / 1000
    );
  }

  // Firebase 실시간 위치 (선택)
  async function realtime(id) {
    const V = 'https://www.gstatic.com/firebasejs/11.0.2/',
      [A, U, D] = await Promise.all(['app', 'auth', 'database'].map(n => import(V + 'firebase-' + n + '.js')));
    const app = A.getApps()[0] || A.initializeApp(QT.CFG.FIREBASE),
      db = D.getDatabase(app),
      { user } = await U.signInAnonymously(U.getAuth(app));
    if (!on || id !== run) return;
    const mine = D.ref(db, `rooms/${room}/${user.uid}`),
      all = D.ref(db, `rooms/${room}`);
    await D.onDisconnect(mine).remove();
    let lastSent = '',
      at = 0;
    const off = D.onValue(all, s => {
      live = new Map();
      s.forEach(c => {
        const v = c.val();
        if (v && c.key !== user.uid) live.set(v.u, { ...v, t: Date.now() });
      });
      show(300);
    });
    const tick = setInterval(() => {
      const m = me(),
        v = { u: QT.me.uid, x: Math.round(m.x), y: Math.round(m.y), d: m.d, s: m.say },
        k = JSON.stringify(v);
      if (k === lastSent && Date.now() - at < 8000) return;
      lastSent = k;
      at = Date.now();
      D.set(mine, { ...v, t: D.serverTimestamp() }).catch(() => {});
    }, 300);
    fb = {
      stop() {
        clearInterval(tick);
        off();
        D.remove(mine).catch(() => {});
      }
    };
  }

  QT.net = {
    // classId는 교사만 넘깁니다. 학생은 서버가 자기 학급으로 정합니다.
    start(roomKey, classId = '') {
      QT.net.stop();
      on = true;
      run++;
      room = roomKey;
      cls = classId;
      seen = '';
      poll(run);
      if (QT.CFG.FIREBASE && !QT.DEMO) realtime(run).catch(() => QT.toast('실시간 연결이 안 되어 몇 초마다 위치를 갱신합니다.'));
    },
    stop() {
      on = false;
      clearTimeout(timer);
      fb?.stop();
      fb = null;
      known.clear();
      live.clear();
    }
  };
})();
