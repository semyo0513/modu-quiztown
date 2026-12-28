/* 오픈 월드: 지형, 길, 구역, 건물, 등불 자리. 난수 씨앗이 고정되어 모든 기기에서 같은 마을이 만들어집니다. */
(function () {
  'use strict';
  const T = 32,
    W = 160,
    H = 120;
  let seed = 20261227;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  // 완만한 곡선으로 잇기: 그림과 충돌 판정이 같은 점을 씁니다.
  function curve(p) {
    const o = [];
    for (let i = 0; i < p.length - 1; i++) {
      const a = p[i - 1] || p[i],
        b = p[i],
        c = p[i + 1],
        d = p[i + 2] || c,
        n = Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]));
      for (let k = 0; k < n; k++) {
        const t = k / n,
          u = t * t,
          v = u * t,
          f = j => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * u + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * v);
        o.push([f(0), f(1)]);
      }
    }
    o.push(p[p.length - 1]);
    return o;
  }
  const near = (ps, x, y) => {
    let m = 1e9;
    for (const p of ps) {
      const d = (p[0] - x) ** 2 + (p[1] - y) ** 2;
      if (d < m) m = d;
    }
    return Math.sqrt(m);
  };

  const ZONES = [
    { n: '등불 광장', x: 60, y: 60, r: 12, c: '#d8c39a' },
    { n: '장터 거리', x: 60, y: 84, r: 12, c: '#cda775' },
    { n: '서당 마을', x: 30, y: 57, r: 13, c: '#8fb878' },
    { n: '솔숲', x: 27, y: 89, r: 14, c: '#3f7a58' },
    { n: '황금 들녘', x: 64, y: 31, r: 15, c: '#dcb650' },
    { n: '돌탑 고개', x: 24, y: 19, r: 15, c: '#9aa08f' },
    { n: '포구 마을', x: 125, y: 91, r: 14, c: '#e3cf9d' },
    { n: '대숲 가마터', x: 128, y: 57, r: 13, c: '#9dba55' },
    { n: '모둠 캠프', x: 44, y: 73, r: 8, c: '#a9b96f' }
  ];
  const ORDER = [0, 1, 2, 4, 3, 7, 5, 6]; // 광장에서 가까운 차례
  const RIVER = curve([
      [95, -3],
      [91, 12],
      [97, 27],
      [92, 44],
      [88, 58],
      [93, 72],
      [91, 86],
      [96, 100],
      [97, 118]
    ]),
    RH = 3.1;
  const ROADS = [
    [
      [60, 60],
      [46, 60],
      [30, 58]
    ],
    [
      [60, 60],
      [60, 72],
      [60, 84]
    ],
    [
      [60, 84],
      [44, 89],
      [28, 88]
    ],
    [
      [30, 58],
      [24, 72],
      [28, 88]
    ],
    [
      [60, 60],
      [58, 46],
      [64, 32]
    ],
    [
      [64, 32],
      [46, 25],
      [24, 20]
    ],
    [
      [30, 58],
      [21, 40],
      [24, 20]
    ],
    [
      [60, 60],
      [76, 58],
      [100, 58],
      [128, 58]
    ],
    [
      [128, 58],
      [133, 74],
      [124, 90]
    ],
    [
      [60, 84],
      [76, 86],
      [104, 86],
      [124, 90]
    ],
    [
      [128, 58],
      [119, 44],
      [109, 32],
      [108, 24]
    ],
    [
      [64, 32],
      [80, 27],
      [104, 27],
      [108, 24]
    ],
    [
      [60, 72],
      [46, 74]
    ],
    [
      [106, 24],
      [111, 24]
    ],
    [
      [46, 60],
      [44, 73]
    ]
  ].map(curve);
  const LAKE = { x: 131, y: 24, a: 20, b: 14, ia: 8.5, ib: 6 };
  const BRIDGES = [
      { x: 91, y: 26, w: 12, h: 3 },
      { x: 82, y: 57, w: 13, h: 3 },
      { x: 85, y: 85, w: 13, h: 3 }
    ],
    FINAL = { x: 110, y: 23, w: 14, h: 3 };
  const sm = v => {
    v = Math.max(0, Math.min(1, v));
    return v * v * (3 - 2 * v);
  };
  const coast = x => 112 + 2 * Math.sin(x / 7) + 1.1 * Math.sin(x / 3.1) - 9 * sm((x - 96) / 40);
  const inR = (b, x, y) => x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h;

  // 칸 종류: 0 풀 1 길 2 물 3 다리 4 모래 5 논
  const kind = new Uint8Array(W * H),
    solid = new Uint8Array(W * H),
    at = (x, y) => y * W + x;
  const PADDY = [];
  for (const [a, b] of [
    [51, 20],
    [51, 27],
    [51, 34],
    [66, 20],
    [74, 20],
    [72, 33],
    [66, 40],
    [74, 40]
  ])
    PADDY.push({ x: a, y: b, w: 6, h: 5 });
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const X = x + 0.5,
        Y = y + 0.5;
      let k = 0;
      const l = ((X - LAKE.x) / LAKE.a) ** 2 + ((Y - LAKE.y) / LAKE.b) ** 2,
        is = ((X - LAKE.x) / LAKE.ia) ** 2 + ((Y - LAKE.y) / LAKE.ib) ** 2,
        s = coast(X);
      if (Y > s - 5.5) k = 4;
      if (PADDY.some(p => inR(p, x, y))) k = 5;
      if (ROADS.some(r => near(r, X, Y) < 1.35)) k = 1;
      if (near(RIVER, X, Y) < RH || (l < 1 && is > 1) || Y > s) k = 2;
      if (BRIDGES.some(b => inR(b, x, y))) k = 3;
      kind[at(x, y)] = k;
      solid[at(x, y)] = k === 2 || x < 2 || y < 2 || x > W - 3 || y > H - 2 ? 1 : 0;
    }

  /* 물건 놓기. objs: { k: 그림 이름, x, y: 발밑 px, r?: 막는 칸 } */
  const objs = [],
    keep = new Uint8Array(W * H);
  const free = (x, y, w = 1, h = 1) => {
    for (let j = y; j < y + h; j++)
      for (let i = x; i < x + w; i++)
        if (i < 1 || j < 1 || i >= W - 1 || j >= H - 1 || solid[at(i, j)] || keep[at(i, j)] || kind[at(i, j)] === 1 || kind[at(i, j)] === 3)
          return false;
    return true;
  };
  const put = (k, x, y, w = 1, h = 1, block = true) => {
    if (block) for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) solid[at(i, j)] = 1;
    const o = { k, x: (x + w / 2) * T, y: (y + h) * T - 5 };
    objs.push(o);
    return o;
  };
  const guard = (x, y, r) => {
    for (let j = y - r; j <= y + r; j++) for (let i = x - r; i <= x + r; i++) if (i >= 0 && j >= 0 && i < W && j < H) keep[at(i, j)] = 1;
  };

  // 쓸모 있는 건물: 앞에 서면 열립니다.
  const spots = [];
  const spot = (id, n, k, x, y, w, h) => {
    const o = put(k, x, y, w, h);
    const s = { id, n, o, x: (x + w / 2) * T, y: (y + h) * T + 14, tx: x + (w >> 1), ty: y + h };
    for (let i = x - 1; i <= x + w; i++) for (let j = y + h; j < y + h + 2; j++) keep[at(i, j)] = 1;
    spots.push(s);
    return s;
  };
  put('tower', 59, 55, 3, 2);
  guard(60, 58, 3);
  guard(60, 63, 3); // 탑 앞과 시작점 둘레는 비워 둡니다
  spot('board', '미션 게시판', 'board', 52, 54, 3, 1);
  spot('office', '교무실 제출함', 'house4a', 66, 52, 4, 3);
  spot('rank', '랭킹 전광판', 'rank', 66, 64, 3, 1);
  spot('help', '도움방', 'house3b', 51, 64, 3, 3);
  for (let i = 0; i < 10; i++) spot('camp', '모둠방', 'tent' + (i % 5), 33 + (i % 5) * 4, i < 5 ? 67 : 77, 2, 2);
  // 장터 거리의 학급 경제 건물
  spot('bank', '은행', 'house4c', 49, 82, 4, 3);
  spot('mart', '마트', 'house4d', 70, 88, 4, 3);
  spot('market', '거래소', 'house3c', 70, 78, 3, 3);
  spot('jobs', '일자리', 'jobs', 63, 76, 3, 1);
  spot('hall', '마을 회의소', 'house4e', 56, 92, 4, 3);
  spot('final', '달빛 누각', 'pavilion', 130, 20, 5, 3);
  guard(132, 25, 2);
  // 구역마다 눈에 띄는 건물
  for (const [k, x, y, w, h] of [
    ['house4b', 20, 50, 4, 3],
    ['house4a', 27, 48, 4, 3],
    ['house3a', 35, 50, 3, 3],
    ['house4b', 18, 60, 4, 3],
    ['house3b', 26, 63, 3, 3],
    ['house4a', 34, 62, 4, 3],
    ['well', 31, 54, 2, 1],
    ['stall0', 53, 81, 2, 1],
    ['stall1', 56, 80, 2, 1],
    ['stall2', 63, 80, 2, 1],
    ['stall3', 66, 81, 2, 1],
    ['stall1', 52, 88, 2, 1],
    ['stall2', 55, 89, 2, 1],
    ['stall0', 63, 89, 2, 1],
    ['stall3', 66, 90, 2, 1],
    ['mill', 78, 32, 3, 3],
    ['scare', 54, 25, 1, 1],
    ['scare', 69, 26, 1, 1],
    ['hay', 60, 26, 2, 1],
    ['hay', 70, 37, 2, 1],
    ['hay', 58, 39, 2, 1],
    ['stones', 20, 14, 1, 1],
    ['stones', 23, 12, 1, 1],
    ['stones', 28, 14, 1, 1],
    ['stones', 18, 22, 1, 1],
    ['stones', 30, 22, 1, 1],
    ['cliff', 10, 9, 4, 2],
    ['cliff', 32, 8, 4, 2],
    ['cliff', 12, 27, 4, 2],
    ['light', 138, 92, 2, 2],
    ['house3a', 115, 84, 3, 3],
    ['house3b', 130, 82, 3, 3],
    ['house3a', 116, 92, 3, 3],
    ['nets', 121, 95, 2, 1],
    ['kiln', 121, 51, 4, 3],
    ['kiln', 134, 50, 4, 3],
    ['jars', 126, 52, 2, 1],
    ['jars', 132, 61, 2, 1],
    ['house3a', 119, 61, 3, 3]
  ])
    if (free(x, y, w, h)) put(k, x, y, w, h);
  for (const [k, x, y] of [
    ['boat', 118, 108],
    ['boat', 128, 107],
    ['boat', 90, 92],
    ['boat', 97, 63]
  ])
    objs.push({ k, x: x * T, y: y * T });

  // 광장에서 걸어서 갈 수 있는 칸 (마지막 섬은 빼고)
  function reach() {
    const s = new Uint8Array(W * H),
      q = [at(60, 62)];
    s[q[0]] = 1;
    for (let k = 0; k < q.length; k++) {
      const i = q[k];
      for (const d of [1, -1, W, -W])
        if (!s[i + d] && !solid[i + d]) {
          s[i + d] = 1;
          q.push(i + d);
        }
    }
    return s;
  }
  let can = reach();
  // 등불 자리: 구역마다 5곳, 서로 떨어지게
  ZONES.slice(0, 8).forEach((z, zi) => {
    z.slots = [];
    for (let i = 0; i < 5; i++) {
      const a = i * 1.2566 + zi * 0.7,
        r = 6.5 + (i % 2) * 2.5,
        gx = z.x + Math.cos(a) * r,
        gy = z.y + Math.sin(a) * r * 0.8;
      let best = null,
        bd = 1e9;
      for (let y = 3; y < H - 3; y++)
        for (let x = 3; x < W - 3; x++) {
          const d = (x - gx) ** 2 + (y - gy) ** 2;
          if (
            d < bd &&
            d < 60 &&
            free(x, y) &&
            can[at(x, y)] &&
            can[at(x, y + 1)] &&
            kind[at(x, y)] !== 5 &&
            z.slots.every(s => Math.hypot(s[0] - x, s[1] - y) > 4)
          ) {
            bd = d;
            best = [x, y];
          }
        }
      if (best) {
        z.slots.push(best);
        guard(best[0], best[1], 1);
      }
    }
  });
  // 이정표
  const signs = ZONES.map((z, i) => {
    let b = null,
      bd = 1e9;
    for (let y = z.y - 6; y < z.y + 7; y++)
      for (let x = z.x - 7; x < z.x + 8; x++)
        if (free(x, y) && can[at(x, y)]) {
          const d = Math.abs(near(ROADS.flat(), x + 0.5, y + 0.5) - 2) * 3 + Math.hypot(x - z.x, y - z.y);
          if (d < bd) {
            bd = d;
            b = [x, y];
          }
        }
    if (b) {
      const o = put('sign', b[0], b[1]);
      o.text = z.n;
      guard(b[0], b[1], 1);
    }
    z.warp = b ? [b[0], b[1] + 1] : [z.x, z.y];
    return b;
  });
  // 나무와 풀꽃: 구역 성격에 맞춰 뿌림
  const zoneAt = (x, y) => {
    let b = -1,
      m = 1;
    ZONES.forEach((z, i) => {
      const d = Math.hypot(x - z.x, (y - z.y) * 1.1) / z.r;
      if (d < m) {
        m = d;
        b = i;
      }
    });
    return b;
  };
  const mix = {
    '-1': ['tree0', 'tree1', 'tree2', 'tree0', 'pine0', 'bush'],
    0: ['tree3', 'bush'],
    1: ['tree1', 'bush'],
    2: ['tree3', 'tree0', 'bush', 'jars'],
    3: ['pine0', 'pine1', 'pine0', 'rock0'],
    4: ['tree2', 'bush'],
    5: ['pine1', 'rock0', 'rock1', 'rock0', 'tree2'],
    6: ['pine0', 'rock0', 'bush'],
    7: ['bamboo', 'bamboo', 'bamboo', 'bush'],
    8: ['tree0', 'tree3', 'bush']
  };
  const dens = { '-1': 0.055, 0: 0.02, 1: 0.02, 2: 0.04, 3: 0.15, 4: 0.02, 5: 0.085, 6: 0.03, 7: 0.13, 8: 0.035 };
  for (let y = 2; y < H - 2; y++)
    for (let x = 2; x < W - 2; x++) {
      const z = zoneAt(x, y),
        k = kind[at(x, y)],
        edge = x < 4 || x > W - 5 || y < 4;
      if (k === 5 || k === 2) continue;
      let p = dens[z];
      if (edge) p = 0.5;
      if (k === 4) p *= 0.25;
      const r = rnd(),
        m = mix[z],
        pick = m[(rnd() * m.length) | 0];
      if (r < p && free(x, y)) put(k === 4 ? 'rock0' : pick, x, y);
    }
  // 막힌 구석이 생겼으면 그 칸은 못 가는 곳으로 두고, 별조각은 갈 수 있는 곳에만 놓습니다.
  can = reach();
  const stars = [];
  for (let g = 0; g < 60000 && stars.length < 60; g++) {
    const x = (4 + rnd() * (W - 8)) | 0,
      y = (4 + rnd() * (H - 8)) | 0,
      i = at(x, y);
    if (can[i] && kind[i] !== 1 && kind[i] !== 3 && !keep[i] && stars.every(s => Math.hypot(s[0] - x, s[1] - y) > 9)) stars.push([x, y]);
  }

  // 그릴 때 빨리 찾도록 512px 칸으로 나눠 담습니다.
  const G = 512,
    bins = new Map();
  for (const o of objs) {
    const k = ((o.x / G) | 0) + ',' + ((o.y / G) | 0);
    if (!bins.has(k)) bins.set(k, []);
    bins.get(k).push(o);
  }
  QT.world = {
    T,
    W,
    H,
    G,
    ZONES,
    ORDER,
    RIVER,
    RH,
    ROADS,
    LAKE,
    BRIDGES,
    FINAL,
    PADDY,
    coast,
    kind,
    solid,
    bins,
    spots,
    stars,
    at,
    zoneAt,
    spawn: [60.5 * T, 62.5 * T],
    blocked: (x, y) => x < 0 || y < 0 || x >= W || y >= H || solid[at(x, y)] === 1,
    setFinal(open) {
      for (let y = FINAL.y; y < FINAL.y + FINAL.h; y++)
        for (let x = FINAL.x; x < FINAL.x + FINAL.w; x++) solid[at(x, y)] = open ? 0 : kind[at(x, y)] === 2 ? 1 : 0;
    },
    setLamps(on, list) {
      for (const [x, y] of list) solid[at(x, y)] = on ? 1 : 0;
    },
    // 넓이 우선 길찾기. adj면 목표 칸 옆에서 멈춥니다.
    route(sx, sy, gx, gy, adj) {
      const st = at(sx, sy),
        prev = new Int32Array(W * H).fill(-1),
        q = [st];
      prev[st] = st;
      const B = QT.world.blocked;
      for (let k = 0; k < q.length; k++) {
        const i = q[k],
          x = i % W,
          y = (i / W) | 0;
        if (adj ? Math.abs(x - gx) + Math.abs(y - gy) === 1 : x === gx && y === gy) {
          const o = [];
          let j = i;
          while (j !== st) {
            o.unshift([j % W, (j / W) | 0]);
            j = prev[j];
          }
          return o;
        }
        for (const [a, b] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
          [1, 1],
          [1, -1],
          [-1, 1],
          [-1, -1]
        ]) {
          const X = x + a,
            Y = y + b,
            j = at(X, Y);
          if (B(X, Y) || prev[j] >= 0 || (a && b && (B(X, y) || B(x, Y)))) continue;
          prev[j] = i;
          q.push(j);
        }
      }
      return null;
    }
  };
})();
