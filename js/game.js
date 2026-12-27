/* 마을 화면: 움직임, 카메라, 등불과 별조각, 빛, 작은 지도. 화면 단추와 창은 hud.js와 student.js가 맡고, 여기서는 QT.game.on에 담긴 함수로 알려 줍니다. */
(function () {
  'use strict';
  const w = QT.world,
    T = w.T,
    calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const SPEED = { walk: 175, run: 255 },
    KEYS = { ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1], ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0] };
  // 정해진 말풍선만 씁니다. 번호는 서버로 그대로 보냅니다(0은 말하지 않음).
  QT.SAYS = ['', '안녕!', '고마워!', '같이 가자', '이리 와 봐', '도와줘', '잘했어!', '알았다!', '잠깐만', '하하하', '힘내자', '좋아', '아니야'];

  const me = { x: 0, y: 0, d: 0, w: 0, mv: false, say: 0, sayT: 0, path: null, then: null };
  const G = (QT.game = {
    me,
    on: {},
    mode: 'off',
    quiz: null,
    lamps: [],
    stars: new Set(),
    zones: new Set(),
    peers: new Map(),
    goal: null,
    stick: null
  });
  let cv,
    c,
    W = 1,
    H = 1,
    dpr = 1,
    sharp = 2,
    slow = 0,
    zoom = 1,
    time = 0,
    last = 0,
    frame = 0,
    zone = -2,
    near = null,
    dark = 0,
    mark = null,
    camHold = null,
    view = { x: 0, y: 0, w: 1, h: 1 };
  const cam = { x: 60 * T, y: 60 * T },
    held = new Set(),
    bits = [],
    npcs = [];
  let shade, sc, glow, warm;

  /* ===== 시작과 끝 ===== */
  G.init = canvas => {
    cv = canvas;
    c = cv.getContext('2d');
    shade = document.createElement('canvas');
    sc = shade.getContext('2d');
    glow = document.createElement('canvas');
    glow.width = glow.height = 128;
    const g = glow.getContext('2d'),
      r = g.createRadialGradient(64, 64, 4, 64, 64, 64);
    r.addColorStop(0, '#fff');
    r.addColorStop(0.45, '#fffb');
    r.addColorStop(1, '#fff0');
    g.fillStyle = r;
    g.fillRect(0, 0, 128, 128);
    warm = document.createElement('canvas');
    warm.width = warm.height = 64;
    const h = warm.getContext('2d'),
      q = h.createRadialGradient(32, 32, 2, 32, 32, 32);
    q.addColorStop(0, '#ffb552');
    q.addColorStop(1, '#ffb55200');
    h.fillStyle = q;
    h.fillRect(0, 0, 64, 64);
    new ResizeObserver(G.resize).observe(cv);
    G.resize();
    bindInput();
    requestAnimationFrame(loop);
  };
  G.resize = () => {
    W = cv.clientWidth || 1;
    H = cv.clientHeight || 1;
    dpr = Math.min(sharp, devicePixelRatio || 1);
    cv.width = Math.round(W * dpr);
    cv.height = Math.round(H * dpr);
    shade.width = Math.ceil(W / 4);
    shade.height = Math.ceil(H / 4);
    zoom = Math.max(0.8, Math.min(1.2, Math.min(W / 470, H / 640))) * (G.mode === 'play' ? QT.pref.zoom : 1);
  };
  // 로그인 화면 뒤에서 천천히 도는 마을
  G.background = () => {
    G.mode = 'bg';
    G.peers.clear();
    G.setQuiz(null);
    G.resize();
    if (!npcs.length)
      for (let i = 0; i < 14; i++) {
        const z = w.ZONES[i % 5].warp;
        npcs.push({ x: (z[0] + 0.5) * T, y: (z[1] + 0.6) * T, d: 0, w: i, a: QT.AV.random(60), path: null, wait: Math.random() * 2 });
      }
  };
  G.play = user => {
    G.mode = 'play';
    npcs.length = 0;
    G.stars = new Set(user.stars);
    G.zones = new Set(user.zones);
    me.a = user.avatar;
    me.n = user.nick;
    me.r = user.role === 'student' ? 0 : 1;
    me.x = w.spawn[0];
    me.y = w.spawn[1];
    me.path = null;
    me.d = 0;
    cam.x = me.x;
    cam.y = me.y;
    zone = -2;
    w.setFinal(true);
    G.resize();
  };

  /* ===== 퀴즈와 등불 ===== */
  // 문제를 구역에 나눠 놓습니다. wide면 문제가 적어도 마을 전체에 흩어 놓습니다.
  G.setQuiz = q => {
    w.setLamps(
      false,
      G.lamps.map(l => [l.tx, l.ty])
    );
    G.lamps = [];
    G.quiz = q;
    if (!q) {
      w.setFinal(true);
      return;
    }
    const n = q.qs.length,
      k = q.wide ? Math.min(8, n) : Math.min(8, Math.ceil(n / 4)),
      used = {};
    q.qs.forEach((x, i) => {
      const z = w.ORDER[Math.floor((i * k) / n)],
        s = w.ZONES[z].slots[(used[z] = (used[z] ?? -1) + 1)];
      G.lamps.push({ q: x, i, z, tx: s[0], ty: s[1], x: (s[0] + 0.5) * T, y: (s[1] + 1) * T - 6, k: i % 4, col: QT.LCOL[i % 6] });
    });
    w.setLamps(
      true,
      G.lamps.map(l => [l.tx, l.ty])
    );
    w.setFinal(G.allLit());
    if (w.blocked((me.x / T) | 0, (me.y / T) | 0)) G.warp(...w.spawn);
  };
  G.res = l => G.quiz.res[l.q.id] || {};
  G.lit = l => !!G.res(l).end;
  G.litCount = () => G.lamps.filter(G.lit).length;
  G.allLit = () => G.lamps.every(G.lit);
  // 등불 하나가 켜진 뒤: 빛 조각을 뿌리고, 다 켜졌으면 다리를 놓고 잠깐 보여 줍니다.
  G.lampDone = (l, ok) => {
    burst(l.x, l.y - 40, l.col, ok ? 26 : 10);
    if (G.allLit()) {
      w.setFinal(true);
      camHold = { x: (w.FINAL.x + 7) * T, y: (w.FINAL.y + 1) * T, t: 3.4 };
    }
  };
  // 다음에 갈 곳
  G.next = () => {
    if (G.goal) return G.goal;
    if (!G.quiz) return null;
    const left = G.lamps.filter(l => !G.lit(l));
    if (!left.length) {
      if (G.quiz.finished) return null;
      const f = w.spots.find(s => s.id === 'final');
      return { x: f.x, y: f.y, tx: f.tx, ty: f.ty, label: f.n, spot: f };
    }
    const here = left.filter(l => l.z === left[0].z || l.z === zone),
      z = here.some(l => l.z === zone) ? zone : left[0].z,
      a = left.filter(l => l.z === z).sort((p, q) => dist(p) - dist(q))[0];
    return { x: a.x, y: a.y, tx: a.tx, ty: a.ty, adj: true, label: w.ZONES[a.z].n, lamp: a };
  };
  const dist = o => Math.hypot(o.x - me.x, o.y - me.y);
  G.dist = dist;
  G.goNext = () => {
    const n = G.next();
    if (n) G.walkTo(n.tx, n.ty, n.adj, n.lamp || n.spot);
  };

  /* ===== 움직이기 ===== */
  const free = (x, y) =>
    !w.blocked(((x - 9) / T) | 0, ((y - 8) / T) | 0) &&
    !w.blocked(((x + 9) / T) | 0, ((y - 8) / T) | 0) &&
    !w.blocked(((x - 9) / T) | 0, ((y + 1) / T) | 0) &&
    !w.blocked(((x + 9) / T) | 0, ((y + 1) / T) | 0);
  function step(vx, vy, d) {
    // 벽에 비스듬히 닿으면 미끄러지고, 모서리에서는 살짝 비켜 줍니다.
    const nx = me.x + vx * d,
      ny = me.y + vy * d;
    let ok = false;
    if (vx && free(nx, me.y)) {
      me.x = nx;
      ok = true;
    }
    if (vy && free(me.x, ny)) {
      me.y = ny;
      ok = true;
    }
    if (!ok)
      for (const s of [-1, 1]) {
        if (vx && !vy && free(nx, me.y + s * 12)) {
          if (free(me.x, me.y + s * d)) me.y += s * d;
          return;
        }
        if (vy && !vx && free(me.x + s * 12, ny)) {
          if (free(me.x + s * d, me.y)) me.x += s * d;
          return;
        }
      }
  }
  const face = (o, vx, vy) => {
    o.d = Math.abs(vx) > Math.abs(vy) ? (vx < 0 ? 1 : 2) : vy < 0 ? 3 : 0;
  };
  function follow(o, sp, dt) {
    // 정해진 길 따라가기
    let left = sp * dt;
    while (o.path?.length && left > 0) {
      const gx = (o.path[0][0] + 0.5) * T,
        gy = (o.path[0][1] + 0.6) * T,
        dx = gx - o.x,
        dy = gy - o.y,
        l = Math.hypot(dx, dy);
      if (l > 1) face(o, dx, dy);
      if (l <= left) {
        o.x = gx;
        o.y = gy;
        left -= l;
        o.path.shift();
      } else {
        o.x += (dx / l) * left;
        o.y += (dy / l) * left;
        left = 0;
      }
    }
    return !o.path?.length;
  }
  const nearestFree = (x, y) => {
    for (let r = 0; r < 7; r++)
      for (let j = -r; j <= r; j++)
        for (let i = -r; i <= r; i++) if (Math.max(Math.abs(i), Math.abs(j)) === r && !w.blocked(x + i, y + j)) return [x + i, y + j];
    return null;
  };
  // 길을 찾아 걸어갑니다. thing이 있으면 도착해서 바로 엽니다.
  G.walkTo = (tx, ty, adj, thing) => {
    if (!adj && w.blocked(tx, ty)) {
      const f = nearestFree(tx, ty);
      if (!f) return false;
      [tx, ty] = f;
    }
    const s = nearestFree((me.x / T) | 0, (me.y / T) | 0),
      p = s && w.route(s[0], s[1], tx, ty, adj);
    if (!p) {
      G.on.toast?.('그곳까지 걸어갈 길이 없습니다.');
      return false;
    }
    me.path = p;
    me.then = thing || null;
    mark = { x: (tx + 0.5) * T, y: (ty + 0.7) * T, t: 1 };
    if (!p.length) arrive();
    return true;
  };
  G.warp = (x, y) => {
    const f = nearestFree((x / T) | 0, (y / T) | 0) || [60, 62];
    me.x = (f[0] + 0.5) * T;
    me.y = (f[1] + 0.6) * T;
    me.path = null;
    cam.x = me.x;
    cam.y = me.y;
    camHold = null;
    burst(me.x, me.y - 24, '#ffe08a', 18);
  };
  function arrive() {
    me.path = null;
    const t = me.then;
    me.then = null;
    if (t) {
      face(me, t.x - me.x, t.y - 20 - me.y);
      G.on.use?.(t);
    }
  }
  G.stop = () => {
    me.path = null;
    me.then = null;
    held.clear();
    G.stick = null;
  };
  G.say = i => {
    me.say = i;
    me.sayT = 6;
  };
  const blockedByUi = () => G.mode !== 'play' || document.querySelector('dialog[open]');

  function bindInput() {
    addEventListener('keydown', e => {
      if (blockedByUi() || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || e.ctrlKey || e.metaKey || e.altKey) return;
      if (KEYS[e.code]) {
        held.add(e.code);
        e.preventDefault();
      } else if (e.code.startsWith('Shift')) held.add('run');
      else if ((e.code === 'Space' || e.code === 'Enter' || e.code === 'KeyE') && e.target.tagName !== 'BUTTON') {
        e.preventDefault();
        if (!e.repeat) G.use();
      } else if (!e.repeat) G.on.key?.(e.code);
    });
    addEventListener('keyup', e => {
      held.delete(e.code);
      if (e.code.startsWith('Shift')) held.delete('run');
    });
    addEventListener('blur', () => held.clear());
    let down = null;
    cv.addEventListener('pointerdown', e => {
      if (!blockedByUi()) down = { x: e.clientX, y: e.clientY, id: e.pointerId };
    });
    cv.addEventListener('pointerup', e => {
      if (!down || down.id !== e.pointerId || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 14 || blockedByUi()) return;
      down = null;
      const b = cv.getBoundingClientRect();
      tap(view.x + (e.clientX - b.left) / zoom, view.y + (e.clientY - b.top) / zoom);
    });
  }
  function tap(x, y) {
    // 누른 곳: 등불 → 건물 → 땅
    const l = G.lamps.find(l => !G.lit(l) && Math.abs(l.x - x) < 30 && y < l.y + 14 && y > l.y - 80);
    if (l) return G.walkTo(l.tx, l.ty, true, l);
    const s = w.spots.find(s => {
      const g = QT.sprite(s.o.k);
      return usable(s) && Math.abs(x - s.o.x) < g.ox - 6 && y < s.o.y + 6 && y > s.o.y - g.oy + 6;
    });
    if (s) return G.walkTo(s.tx, s.ty, false, s);
    G.walkTo((x / T) | 0, (y / T) | 0);
  }
  const usable = s => s.id !== 'final' || !G.quiz || G.allLit();
  G.use = () => {
    if (near) {
      G.stop();
      G.on.use?.(near);
    }
  };

  function update(dt) {
    let vx = 0,
      vy = 0,
      sp = held.has('run') ? SPEED.run : SPEED.walk;
    const ui = blockedByUi();
    if (!ui) {
      for (const k of held)
        if (KEYS[k]) {
          vx += KEYS[k][0];
          vy += KEYS[k][1];
        }
      if (G.stick) {
        vx = G.stick.x;
        vy = G.stick.y;
        sp = Math.min(1, Math.hypot(vx, vy)) * SPEED.run;
      }
    }
    const l = Math.hypot(vx, vy);
    me.mv = false;
    if (l > 0.15) {
      me.path = null;
      me.then = null;
      vx /= l;
      vy /= l;
      const x = me.x,
        y = me.y;
      step(Math.abs(vx) > 0.1 ? vx : 0, Math.abs(vy) > 0.1 ? vy : 0, sp * dt);
      face(me, vx, vy);
      me.mv = Math.hypot(me.x - x, me.y - y) > 0.2;
    } else if (me.path && !ui) {
      me.mv = true;
      if (follow(me, SPEED.run, dt)) arrive();
    }
    if (me.mv) me.w += dt * 13;
    if (me.sayT > 0 && (me.sayT -= dt) <= 0) me.say = 0;
    // 별조각, 구역, 가까운 물건
    w.stars.forEach((s, i) => {
      if (!G.stars.has(i) && Math.abs((s[0] + 0.5) * T - me.x) < 24 && Math.abs((s[1] + 0.6) * T - me.y) < 24) {
        G.stars.add(i);
        burst(me.x, me.y - 30, '#ffd34d', 20);
        G.on.star?.(i);
      }
    });
    const z = w.zoneAt(me.x / T, me.y / T);
    if (z !== zone) {
      zone = z;
      if (z >= 0) {
        const first = !G.zones.has(z);
        G.zones.add(z);
        G.on.zone?.(z, first);
      }
    }
    G.zone = zone;
    if (G.goal && dist(G.goal) < 70) G.goal = null;
    let b = null,
      bd = 60;
    for (const o of G.lamps)
      if (!G.lit(o) && dist(o) < bd) {
        b = o;
        bd = dist(o);
      }
    for (const o of w.spots)
      if (usable(o) && dist(o) < Math.min(bd, 52)) {
        b = o;
        bd = dist(o);
      }
    if (b !== near) {
      near = b;
      G.on.near?.(b);
    }
    if (G.quiz && !G.quiz.finished && !document.hidden) G.quiz.sec += dt;
  }
  function movePeers(dt) {
    G.peers.forEach(p => {
      const dx = p.tx - p.x,
        dy = p.ty - p.y,
        l = Math.hypot(dx, dy);
      p.mv = l > 3;
      if (l > 1100) {
        p.x = p.tx;
        p.y = p.ty;
      } else if (p.mv) {
        const v = Math.min(l, Math.max(SPEED.walk, l / (p.gap || 1)) * dt);
        p.x += (dx / l) * v;
        p.y += (dy / l) * v;
        if (l > 8) face(p, dx, dy);
        p.w += dt * 12;
      } else p.d = p.td;
    });
  }
  function moveNpcs(dt) {
    for (const n of npcs) {
      if (n.path) {
        n.mv = true;
        n.w += dt * 11;
        if (follow(n, 95, dt)) {
          n.path = null;
          n.wait = 1 + Math.random() * 3;
        }
      } else {
        n.mv = false;
        if ((n.wait -= dt) < 0) {
          const z = w.ZONES[(Math.random() * 5) | 0],
            f = nearestFree(z.x + ((Math.random() * 12 - 6) | 0), z.y + ((Math.random() * 10 - 5) | 0)),
            s = nearestFree((n.x / T) | 0, (n.y / T) | 0);
          n.path = f && s && w.route(s[0], s[1], f[0], f[1]);
          n.wait = 1;
        }
      }
    }
  }
  // 서버나 Firebase에서 받은 친구 위치. gap은 다음 소식이 올 때까지 걸리는 초
  G.setPeers = (list, gap) => {
    const seen = new Set();
    for (const p of list) {
      seen.add(p.u);
      const o = G.peers.get(p.u);
      if (o) Object.assign(o, { tx: p.x, ty: p.y, td: p.d, say: p.s, a: p.a, n: p.n, g: p.g, r: p.r, gap });
      else G.peers.set(p.u, { u: p.u, x: p.x, y: p.y, tx: p.x, ty: p.y, d: p.d, td: p.d, say: p.s, a: p.a, n: p.n, g: p.g, r: p.r, w: 0, gap });
    }
    for (const u of G.peers.keys()) if (!seen.has(u)) G.peers.delete(u);
  };

  /* ===== 그리기 ===== */
  function burst(x, y, col, n) {
    if (calm) n = 4;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 7,
        v = 40 + Math.random() * 130;
      bits.push({
        x,
        y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v - 60,
        t: 0.7 + Math.random() * 0.5,
        col: i % 3 ? col : '#fff6d8',
        r: 2 + Math.random() * 2.6
      });
    }
  }
  G.fireworks = () => {
    let n = 0;
    const go = () => {
      if (n++ > 14 || G.mode !== 'play') return;
      burst(me.x + (Math.random() - 0.5) * 420, me.y - 90 - Math.random() * 190, QT.LCOL[n % 6], 34);
      setTimeout(go, 260);
    };
    go();
  };
  const FONT = 'Jua,"Noto Sans KR",sans-serif',
    rr = (x, y, a, b, r) => {
      c.beginPath();
      c.roundRect(x, y, a, b, r);
      c.fill();
    };
  function tag(s, x, y, bg, fg, size = 13) {
    c.font = size + 'px ' + FONT;
    const l = c.measureText(s).width;
    c.fillStyle = bg;
    rr(x - l / 2 - 8, y - size + 1, l + 16, size + 8, 9);
    c.fillStyle = fg;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(s, x, y - size / 2 + 5.5);
  }
  function bubble(s, x, y) {
    c.font = '16px ' + FONT;
    const l = c.measureText(s).width + 22;
    c.fillStyle = '#fffaf0';
    rr(x - l / 2, y - 32, l, 30, 14);
    c.beginPath();
    c.moveTo(x - 6, y - 4);
    c.lineTo(x + 6, y - 4);
    c.lineTo(x, y + 6);
    c.fill();
    c.fillStyle = '#17333a';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(s, x, y - 16.5);
  }
  function star(x, y, r, col) {
    c.fillStyle = col;
    c.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5,
        q = i % 2 ? r * 0.48 : r;
      c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q);
    }
    c.closePath();
    c.fill();
  }
  function drawLamp(l, target) {
    const lit = G.lit(l),
      ok = G.res(l).ok;
    c.save();
    c.translate(l.x, l.y);
    c.fillStyle = '#0d343c55';
    c.beginPath();
    c.ellipse(3, 1, 18, 7, 0, 0, 7);
    c.fill();
    if (target) {
      const k = (time * 0.9) % 1;
      c.strokeStyle = `rgba(255,224,138,${1 - k})`;
      c.lineWidth = 3;
      c.beginPath();
      c.ellipse(0, 0, 18 + k * 26, 8 + k * 11, 0, 0, 7);
      c.stroke();
    }
    c.fillStyle = '#8f8b80';
    rr(-13, -9, 26, 10, 3);
    c.fillStyle = '#6d4a2f';
    c.fillRect(-3, -32, 6, 24);
    c.translate(0, -33);
    c.scale(1.3, 1.3);
    QT.lampShape(c, l.k, ok === false ? QT.mix(l.col, 0.45) : l.col, lit);
    c.restore();
    if (!lit) {
      const y = l.y - 82 + (calm ? 0 : Math.sin(time * 3 + l.i) * 3);
      c.fillStyle = target ? '#d8402f' : '#17606d';
      c.beginPath();
      c.arc(l.x, y, 13, 0, 7);
      c.fill();
      c.beginPath();
      c.moveTo(l.x - 5, y + 11);
      c.lineTo(l.x + 5, y + 11);
      c.lineTo(l.x, y + 18);
      c.fill();
      c.fillStyle = '#fff';
      c.font = '15px ' + FONT;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(l.i + 1, l.x, y + 1);
    }
  }
  function person(o, name, mine) {
    c.save();
    c.translate(o.x, o.y);
    c.scale(1.12, 1.12);
    QT.person(c, o.a, o.d, o.w, o.mv);
    c.restore();
    if (name) tag(name, o.x, o.y + 17, mine ? '#17606d' : o.r ? '#d8402f' : '#fffaf0e6', mine || o.r ? '#fff' : '#17333a');
  }

  function draw(dt) {
    const ease = k => 1 - Math.pow(1 - k, dt * 60),
      vw = W / zoom,
      vh = H / zoom;
    let tx, ty;
    if (G.mode === 'bg') {
      const a = time * 0.045;
      tx = (52 + Math.sin(a) * 24) * T;
      ty = (62 + Math.sin(a * 1.7) * 20) * T;
      if (W > 760) tx -= vw * 0.16;
      else ty += vh * 0.2;
    } else if (camHold) {
      tx = camHold.x;
      ty = camHold.y;
    } else {
      tx = me.x;
      ty = me.y - 14;
    }
    const k = G.mode === 'bg' ? 1 : ease(camHold ? 0.07 : 0.16);
    cam.x += (tx - cam.x) * k;
    cam.y += (ty - cam.y) * k;
    const x0 = (view.x = Math.max(0, Math.min(w.W * T - vw, cam.x - vw / 2))),
      y0 = (view.y = Math.max(0, Math.min(w.H * T - vh, cam.y - vh / 2)));
    view.w = vw;
    view.h = vh;
    const s = dpr * zoom;
    c.setTransform(s, 0, 0, s, Math.round(-x0 * s), Math.round(-y0 * s));
    QT.drawGround(c, x0, y0, vw, vh);
    if (!G.quiz || G.allLit()) QT.drawBridge(c, w.FINAL);
    if (!calm) {
      c.fillStyle = '#ffffff';
      for (let y = (y0 / T) | 0; y <= (y0 + vh) / T; y++)
        for (let x = (x0 / T) | 0; x <= (x0 + vw) / T; x++)
          if (w.kind[w.at(x, y)] === 2 && (x * 7 + y * 13) % 9 === 0) {
            const a = Math.sin(time * 1.6 + x * 1.3 + y);
            if (a > 0.1) {
              c.globalAlpha = a * 0.3;
              rr(x * T + a * 9, y * T + 12, 20, 2.4, 1.2);
            }
          }
      c.globalAlpha = 1;
    }
    if (mark && (mark.t -= dt * 1.2) > 0) {
      c.strokeStyle = `rgba(255,250,240,${mark.t})`;
      c.lineWidth = 3;
      c.beginPath();
      c.ellipse(mark.x, mark.y, 9 + (1 - mark.t) * 15, 5 + (1 - mark.t) * 8, 0, 0, 7);
      c.stroke();
    }
    // 발밑 높이 순서로 겹쳐 그리기
    const list = [],
      lights = [],
      inV = (x, y, m = 90) => x > x0 - m && x < x0 + vw + m && y > y0 - 20 && y < y0 + vh + 160,
      g = w.G;
    for (let j = Math.floor(y0 / g); j <= Math.floor((y0 + vh + 160) / g); j++)
      for (let i = Math.floor((x0 - 110) / g); i <= Math.floor((x0 + vw + 110) / g); i++)
        for (const o of w.bins.get(i + ',' + j) || []) if (inV(o.x, o.y, 110)) list.push(o);
    const nx = G.mode === 'play' ? G.next() : null;
    if (G.mode === 'play') {
      w.stars.forEach((q, i) => {
        const x = (q[0] + 0.5) * T,
          y = (q[1] + 0.8) * T;
        if (!G.stars.has(i) && inV(x, y))
          list.push({
            y,
            f() {
              const b = calm ? 0 : Math.sin(time * 2.6 + i) * 4;
              c.fillStyle = '#0d343c44';
              c.beginPath();
              c.ellipse(x, y, 9, 4, 0, 0, 7);
              c.fill();
              star(x, y - 20 + b, 13, '#fffaf0');
              star(x, y - 20 + b, 10, '#f2b61f');
            }
          });
        if (!G.stars.has(i) && inV(x, y)) lights.push([x, y - 18, 60, 0.5]);
      });
      for (const l of G.lamps) if (inV(l.x, l.y)) list.push({ y: l.y, f: () => drawLamp(l, nx?.lamp === l) });
      G.peers.forEach(p => {
        if (inV(p.x, p.y)) list.push({ y: p.y, f: () => person(p, p.n) });
      });
      list.push({ y: me.y, f: () => person(me, me.n, true) });
    }
    for (const n of npcs) if (inV(n.x, n.y)) list.push({ y: n.y, f: () => person(n) });
    list.sort((a, b) => a.y - b.y);
    for (const o of list) {
      if (o.f) {
        o.f();
        continue;
      }
      const p = QT.sprite(o.k);
      const hide = G.mode === 'play' && p.h > 60 && me.y < o.y && me.y > o.y - p.oy + 26 && Math.abs(me.x - o.x) < p.ox - 6;
      if (hide) c.globalAlpha = 0.45;
      c.drawImage(p.c, o.x - p.ox, o.y - p.oy, p.w, p.h);
      c.globalAlpha = 1;
      if (o.text) {
        c.fillStyle = '#3b2415';
        c.font = '14px ' + FONT;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(o.text, o.x - 1, o.y - 41);
      }
      if (/^house|^pavilion|^tent|^kiln|^stall/.test(o.k)) lights.push([o.x, o.y - 26, o.k === 'pavilion' ? 170 : o.k[0] === 'h' ? 112 : 78, 0.75]);
      if (o.k === 'tower' || o.k === 'light') lights.push([o.x, o.y - (o.k === 'light' ? 128 : 76), 190, 1]);
    }

    // 빛: 어두운 막을 씌우고 불 켜진 곳만 지웁니다. 퀴즈 중에는 등불을 켤수록 밝아집니다.
    const day = (Math.sin(time / 70 - 1.2) + 1) / 2,
      want = G.mode === 'bg' ? 0.5 : G.quiz ? 0.5 - 0.34 * (G.lamps.length ? G.litCount() / G.lamps.length : 0) : 0.42 * Math.max(0, day * 1.5 - 0.5);
    dark += (want - dark) * ease(0.02);
    if (!frame) dark = want;
    if (dark > 0.02) {
      sc.setTransform(1, 0, 0, 1, 0, 0);
      sc.globalCompositeOperation = 'source-over';
      sc.clearRect(0, 0, shade.width, shade.height);
      sc.fillStyle = `rgba(66,84,158,${Math.min(0.95, dark * 1.7)})`;
      sc.fillRect(0, 0, shade.width, shade.height);
      sc.globalCompositeOperation = 'destination-out';
      if (G.mode === 'play') {
        lights.push([me.x, me.y - 18, 120, 0.7]);
        G.peers.forEach(p => inV(p.x, p.y) && lights.push([p.x, p.y - 18, 60, 0.4]));
      }
      for (const l of G.lamps) if (inV(l.x, l.y, 220)) lights.push(G.lit(l) ? [l.x, l.y - 44, 210, 1] : [l.x, l.y - 44, 62, 0.6]);
      const q = zoom / 4;
      for (const [x, y, r, a] of lights) {
        sc.globalAlpha = a;
        sc.drawImage(glow, (x - x0 - r) * q, (y - y0 - r) * q, r * 2 * q, r * 2 * q);
      }
      sc.globalAlpha = 1;
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      c.imageSmoothingEnabled = true;
      c.globalCompositeOperation = 'multiply';
      c.drawImage(shade, 0, 0, W, H);
      c.setTransform(s, 0, 0, s, Math.round(-x0 * s), Math.round(-y0 * s));
      // 창문과 화로에서 번지는 따뜻한 빛
      c.globalCompositeOperation = 'lighter';
      c.globalAlpha = Math.min(0.3, dark * 0.55);
      for (const [x, y, r, a] of lights) if (a === 0.75 || a === 1) c.drawImage(warm, x - r * 0.8, y - r * 0.8, r * 1.6, r * 1.6);
      c.globalAlpha = 1;
      c.globalCompositeOperation = 'source-over';
    }
    for (const l of G.lamps)
      if (G.lit(l) && inV(l.x, l.y, 120)) {
        c.globalCompositeOperation = 'lighter';
        const r = c.createRadialGradient(l.x, l.y - 46, 4, l.x, l.y - 46, 96);
        r.addColorStop(0, l.col + '66');
        r.addColorStop(1, l.col + '00');
        c.fillStyle = r;
        c.fillRect(l.x - 100, l.y - 150, 200, 200);
        c.globalCompositeOperation = 'source-over';
      }
    for (let i = bits.length; i--;) {
      const b = bits[i];
      b.t -= dt;
      if (b.t <= 0) {
        bits.splice(i, 1);
        continue;
      }
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.vy += 200 * dt;
      c.globalAlpha = Math.min(1, b.t * 2);
      c.fillStyle = b.col;
      c.beginPath();
      c.arc(b.x, b.y, b.r, 0, 7);
      c.fill();
    }
    c.globalAlpha = 1;
    if (G.mode !== 'play') return;
    // 글자는 어두운 막 위에
    for (const o of w.spots)
      if (o.id !== 'camp' && inV(o.o.x, o.o.y)) tag(o.n, o.o.x, o.o.y - QT.sprite(o.o.k).oy - 4, near === o ? '#d8402f' : '#17333ad9', '#fff', 14);
    G.peers.forEach(p => {
      if (p.say && inV(p.x, p.y)) bubble(QT.SAYS[p.say] || '', p.x, p.y - 72);
    });
    if (me.say) bubble(QT.SAYS[me.say], me.x, me.y - 72);
    if (nx && !camHold && dist(nx) > 190) {
      const a = Math.atan2(nx.y - me.y, nx.x - me.x),
        r = 62 + (calm ? 0 : Math.sin(time * 4) * 4);
      c.save();
      c.translate(me.x + Math.cos(a) * r, me.y - 24 + Math.sin(a) * r);
      c.rotate(a);
      c.fillStyle = '#fffaf0';
      c.beginPath();
      c.moveTo(17, 0);
      c.lineTo(-10, -13);
      c.lineTo(-5, 0);
      c.lineTo(-10, 13);
      c.fill();
      c.fillStyle = '#d8402f';
      c.beginPath();
      c.moveTo(12, 0);
      c.lineTo(-6, -8.5);
      c.lineTo(-2.5, 0);
      c.lineTo(-6, 8.5);
      c.fill();
      c.restore();
    }
  }

  /* ===== 작은 지도와 전체 지도 ===== */
  // box: 보여 줄 범위(칸). 원 하나를 한 사람, 한 등불로 찍습니다.
  G.drawMap = (cx, sizeW, sizeH, box, big) => {
    const s = sizeW / box.w,
      X = v => (v / T - box.x) * s,
      Y = v => (v / T - box.y) * s,
      m = QT.mapImage,
      dot = (x, y, r, col, ring) => {
        cx.beginPath();
        cx.arc(X(x), Y(y), r, 0, 7);
        cx.fillStyle = col;
        cx.fill();
        if (ring) {
          cx.lineWidth = 2;
          cx.strokeStyle = ring;
          cx.stroke();
        }
      };
    cx.fillStyle = '#6ea077';
    cx.fillRect(0, 0, sizeW, sizeH);
    cx.imageSmoothingEnabled = true;
    cx.drawImage(m, box.x * 4, box.y * 4, box.w * 4, box.h * 4, 0, 0, sizeW, sizeH);
    if (!G.quiz || G.allLit()) {
      cx.fillStyle = '#a8713f';
      cx.fillRect(X(w.FINAL.x * T), Y(w.FINAL.y * T), w.FINAL.w * s, w.FINAL.h * s);
    }
    for (const l of G.lamps) dot(l.x, l.y, big ? 6 : 3.4, G.lit(l) ? '#ffd34d' : '#d8402f', '#fffaf0');
    G.peers.forEach(p => dot(p.x, p.y, big ? 4 : 2.6, p.r ? '#d8402f' : '#4d8fc4', big ? '#fffaf0' : null));
    const n = G.next();
    if (n && big) {
      cx.setLineDash([5, 5]);
      cx.strokeStyle = '#d8402f';
      cx.lineWidth = 2.5;
      cx.beginPath();
      cx.moveTo(X(me.x), Y(me.y));
      cx.lineTo(X(n.x), Y(n.y));
      cx.stroke();
      cx.setLineDash([]);
    }
    dot(me.x, me.y, big ? 7 : 4.4, '#17606d', '#fff');
  };
  G.drawMini = el => {
    const n = 96,
      r = Math.min(2, dpr);
    if (el.width !== n * r) el.width = el.height = n * r;
    const x = el.getContext('2d');
    x.setTransform(r, 0, 0, r, 0, 0);
    const v = 38;
    G.drawMap(x, n, n, { x: Math.max(0, Math.min(w.W - v, me.x / T - v / 2)), y: Math.max(0, Math.min(w.H - v, me.y / T - v / 2)), w: v, h: v });
  };

  function loop(now) {
    requestAnimationFrame(loop);
    if (G.mode === 'off' || document.hidden) {
      last = now;
      return;
    }
    const gap = now - last,
      dt = Math.min(0.05, gap / 1000 || 0);
    last = now;
    // 느린 기기에서는 그림의 촘촘함을 한 단계씩 낮춰 움직임을 부드럽게 지킵니다.
    if (gap > 30 && gap < 250) slow++;
    else if (slow > 0) slow -= 0.5;
    if (slow > 90 && sharp > 1) {
      sharp = sharp > 1.3 ? 1.25 : 1;
      slow = 0;
      G.resize();
    }
    time += dt;
    if (camHold && (camHold.t -= dt) <= 0) camHold = null;
    if (G.mode === 'play') {
      update(dt);
      movePeers(dt);
    } else moveNpcs(dt);
    draw(dt);
    if (G.mode === 'play' && frame % 8 === 0) G.on.tick?.();
    frame++;
  }
})();
