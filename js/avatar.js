/* 캐릭터: 부품 목록과 그리기. 번호의 최댓값과 잠금은 backend/Code.gs의 AV_MAX, AV_LOCK과 같아야 합니다. */
(function () {
  'use strict';
  const SKIN = ['#fde3c8', '#f7d3ae', '#f0c49a', '#e2ae80', '#cf9464', '#b07748', '#8a5834', '#64402a'];
  QT.AV = {
    PARTS: [
      { k: 's', n: '피부', swatch: SKIN },
      {
        k: 'h',
        n: '머리',
        o: ['짧은 머리', '단발', '긴 머리', '하나로 묶기', '양 갈래', '틀어 올리기', '곱슬', '투블럭', '땋은 머리', '바가지', '물결 머리', '스포츠'],
        c: 'hc'
      },
      { k: 'e', n: '눈', o: ['동그란 눈', '웃는 눈', '졸린 눈', '반짝이는 눈', '점 눈', '속눈썹'] },
      { k: 'm', n: '입', o: ['미소', '활짝', '무표정', '깜짝', '삐죽'] },
      { k: 'b', n: '볼', o: ['맨얼굴', '발그레'] },
      { k: 't', n: '윗옷', o: ['저고리', '티셔츠', '교복 셔츠', '후드', '줄무늬', '조끼', '두루마기'], c: 'tc' },
      { k: 'p', n: '아래옷', o: ['치마', '바지', '반바지', '긴 치마'], c: 'pc' },
      { k: 'a', n: '모자', o: ['없음', '갓', '비니', '야구 모자', '밀짚모자', '화관', '고깔', '학사모', '왕관'], c: 'ac' },
      { k: 'g', n: '안경', o: ['없음', '동그란 안경', '네모 안경', '색안경'] },
      { k: 'k', n: '등', o: ['없음', '책가방', '망토', '나비 날개', '등불'], c: 'kc' }
    ],
    LOCK: { a: { 6: 10, 7: 20, 8: 30 }, k: { 3: 15, 4: 25 } },
    COLORS: [
      '#2b2523',
      '#4a2f20',
      '#8a5a30',
      '#d9a441',
      '#f3e3b8',
      '#ffffff',
      '#d8402f',
      '#e3823c',
      '#e3b02c',
      '#7a9c3f',
      '#2f8f78',
      '#4d8fc4',
      '#27505c',
      '#5b5f97',
      '#c9577a',
      '#8f8b80'
    ]
  };
  const pick = a => a[(Math.random() * a.length) | 0];
  QT.AV.random = stars => {
    const a = { z: 94 + ((Math.random() * 13) | 0), w: 94 + ((Math.random() * 13) | 0), sc: '#3a2c26' };
    for (const p of QT.AV.PARTS) {
      const n = (p.o || p.swatch).length;
      do a[p.k] = (Math.random() * n) | 0;
      while ((QT.AV.LOCK[p.k]?.[a[p.k]] || 0) > stars);
      if (p.c) a[p.c] = pick(p.k === 'h' ? QT.AV.COLORS.slice(0, 5) : QT.AV.COLORS);
    }
    if (Math.random() < 0.5) a.a = 0;
    if (Math.random() < 0.6) {
      a.g = 0;
      a.k = 0;
    }
    return a;
  };
  QT.AV.base = () => ({
    s: 1,
    h: 0,
    e: 0,
    m: 0,
    b: 1,
    t: 0,
    p: 1,
    a: 0,
    g: 0,
    k: 0,
    hc: '#2b2523',
    tc: '#d8402f',
    pc: '#27505c',
    sc: '#3a2c26',
    ac: '#27505c',
    kc: '#e3823c',
    z: 100,
    w: 100
  });
  const mix = (h, f) => {
    const n = parseInt(h.slice(1), 16),
      g = v => Math.max(0, Math.min(255, f < 0 ? v * (1 + f) : v + (255 - v) * f)) | 0;
    return `rgb(${g(n >> 16)},${g((n >> 8) & 255)},${g(n & 255)})`;
  };
  QT.mix = mix;
  const E = (c, x, y, a, b, r = 0) => {
    c.beginPath();
    c.ellipse(x, y, a, b, r, 0, 7);
    c.fill();
  };
  const R = (c, x, y, w, h, r) => {
    c.beginPath();
    c.roundRect(x, y, w, h, r);
    c.fill();
  };

  /* 발밑 가운데가 (0,0). d: 0 아래, 1 왼쪽, 2 오른쪽, 3 위. w: 걸음 위상 */
  QT.person = (c, a, d, w, mv) => {
    a = a || QT.AV.base();
    const s = mv ? Math.sin(w) : 0,
      sd = d === 1 ? -1 : 1,
      skin = SKIN[a.s] || SKIN[1],
      side = d === 1 || d === 2;
    c.fillStyle = '#0d343c55';
    E(c, 1, 0, 12, 5);
    c.save();
    c.scale(a.w / 100, a.z / 100);
    c.translate(0, mv ? -Math.abs(Math.cos(w)) * 2 : 0);
    const back = () => {
      // 등에 메는 것
      c.fillStyle = a.kc;
      if (a.k === 1) {
        R(c, side ? -14 * sd - 4 : -9, -27, side ? 9 : 18, 18, 5);
        c.fillStyle = mix(a.kc, -0.25);
        if (d === 3) R(c, -6, -18, 12, 7, 3);
      } else if (a.k === 2) {
        c.beginPath();
        c.moveTo(-9, -26);
        c.lineTo(9, -26);
        c.quadraticCurveTo(17 + s * 2, -10, 13 - (side ? sd * 5 : 0), -3);
        c.lineTo(-13 - (side ? sd * 5 : 0), -3);
        c.quadraticCurveTo(-17 + s * 2, -10, -9, -26);
        c.fill();
      } else if (a.k === 3) {
        const f = 1 + Math.sin(performance.now() / 260) * 0.12;
        for (const q of side ? [-sd] : [-1, 1]) {
          c.save();
          c.scale(q * f, 1);
          c.fillStyle = a.kc;
          E(c, 15, -27, 10, 8, -0.5);
          c.fillStyle = mix(a.kc, 0.35);
          E(c, 13, -15, 7, 6, 0.5);
          c.restore();
        }
      } else if (a.k === 4) {
        const x = side ? -13 * sd : 13;
        c.strokeStyle = '#6d4a2f';
        c.lineWidth = 2;
        c.beginPath();
        c.moveTo(x * 0.5, -18);
        c.lineTo(x, -44);
        c.stroke();
        const g = c.createRadialGradient(x, -40, 1, x, -40, 15);
        g.addColorStop(0, '#ffe9a8');
        g.addColorStop(1, '#ffe9a800');
        c.fillStyle = g;
        E(c, x, -40, 15, 15);
        c.fillStyle = a.kc;
        E(c, x, -40, 5.5, 6.5);
      }
    };
    if (d !== 3) back();
    // 뒤로 늘어지는 머리
    c.fillStyle = a.hc;
    const H = a.h;
    if (d !== 3) {
      if (H === 2 || H === 10) {
        R(c, side && sd < 0 ? 0 : -13, -42, side ? 13 : 26, 27, 8);
      }
      if (H === 3 && side) E(c, -14 * sd, -33 + s, 5, 11, 0.3 * sd);
      if (H === 8 && side) for (let i = 0; i < 4; i++) E(c, -11 * sd, -30 + i * 6, 3.6 - i * 0.3, 4);
    }
    // 다리와 신발
    const leg = (x, o) => {
      c.fillStyle = a.p === 1 ? a.pc : a.p === 2 ? skin : '#fffaf0';
      R(c, x - 3.2, -11 + o, 6.4, 9, 2);
      c.fillStyle = a.sc;
      R(c, x - 4, -4 + o, 8, 5, 2.5);
    };
    leg(-4.6, -Math.max(0, s) * 4);
    leg(4.6, -Math.max(0, -s) * 4);
    c.fillStyle = a.pc;
    if (a.p === 0 || a.p === 3) {
      const b = a.p === 3 ? -3 : -7,
        q = a.p === 3 ? 13 : 11.5;
      c.beginPath();
      c.moveTo(-8, -19);
      c.lineTo(8, -19);
      c.quadraticCurveTo(q + 1, -12, q, b);
      c.lineTo(-q, b);
      c.quadraticCurveTo(-q - 1, -12, -8, -19);
      c.fill();
      c.fillStyle = mix(a.pc, -0.18);
      c.fillRect(-q + 1, b - 1.6, q * 2 - 2, 1.6);
    } else R(c, -9, -17, 18, a.p === 2 ? 9 : 8, 3);
    // 몸통과 팔
    const T = a.t,
      tc = a.tc;
    c.fillStyle = tc;
    const arm = (x, r, m) => {
      c.save();
      c.translate(x, -23);
      c.rotate(r);
      c.fillStyle = T === 5 ? '#fffaf0' : tc;
      R(c, -3, 0, 6, T === 1 || T === 4 ? 7 : 11, 3);
      c.fillStyle = skin;
      E(c, 0, T === 1 || T === 4 ? 9.5 : 12, 2.6, 3);
      c.restore();
    };
    if (T === 6) {
      c.beginPath();
      c.moveTo(-9, -26);
      c.lineTo(9, -26);
      c.quadraticCurveTo(13, -14, 12, -6);
      c.lineTo(-12, -6);
      c.quadraticCurveTo(-13, -14, -9, -26);
      c.fill();
    } else R(c, -9, -27, 18, 13, 5);
    if (T === 4) {
      c.fillStyle = '#fffaf0';
      for (const y of [-24, -20, -16.5]) c.fillRect(-8.5, y, 17, 1.8);
    }
    if (T === 5) {
      c.fillStyle = '#fffaf0';
      R(c, -9, -27, 18, 13, 5);
      c.fillStyle = tc;
      if (d === 3) R(c, -8, -26, 16, 12, 3);
      else {
        c.fillRect(-9, -26, 6, 12);
        c.fillRect(3, -26, 6, 12);
      }
    }
    arm(-9, 0.25 + s * 0.5);
    arm(9, -0.25 + s * 0.5);
    if (d !== 3) {
      if (T === 0 || T === 6) {
        c.strokeStyle = '#fffaf0';
        c.lineWidth = 2.2;
        c.beginPath();
        c.moveTo(-4, -27);
        c.lineTo(sd, -20);
        c.lineTo(4, -27);
        c.stroke();
        c.fillStyle = mix(tc, -0.35);
        c.fillRect(1, -20, 2.4, T === 6 ? 11 : 8);
      }
      if (T === 2) {
        c.fillStyle = '#fffaf0';
        c.beginPath();
        c.moveTo(-5, -27);
        c.lineTo(5, -27);
        c.lineTo(0, -21);
        c.fill();
        c.fillStyle = '#27505c';
        c.beginPath();
        c.moveTo(-1.6, -24);
        c.lineTo(1.6, -24);
        c.lineTo(2, -17);
        c.lineTo(0, -15);
        c.lineTo(-2, -17);
        c.fill();
      }
      if (T === 3) {
        c.fillStyle = mix(tc, -0.22);
        E(c, 0, -26, 8, 3);
        c.strokeStyle = '#fffaf0';
        c.lineWidth = 1.2;
        c.beginPath();
        c.moveTo(-2.5, -24);
        c.lineTo(-2.5, -19);
        c.moveTo(2.5, -24);
        c.lineTo(2.5, -19);
        c.stroke();
      }
    }
    if (d === 3) back();
    // 얼굴
    c.fillStyle = skin;
    E(c, 0, -37, 12.5, 12);
    if (side) E(c, -5 * sd, -35, 2.4, 3);
    if (d !== 3) {
      const ex = side ? [2.6 * sd, 8.6 * sd] : [-4.8, 4.8],
        cx = side ? 5.6 * sd : 0;
      c.fillStyle = c.strokeStyle = '#2a2222';
      c.lineWidth = 1.5;
      c.lineCap = 'round';
      for (const x of ex) {
        if (a.e === 1) {
          c.beginPath();
          c.arc(x, -34, 2.4, Math.PI * 1.1, Math.PI * 1.9);
          c.stroke();
        } else if (a.e === 2) {
          c.beginPath();
          c.moveTo(x - 2.3, -35.4);
          c.lineTo(x + 2.3, -35.4);
          c.stroke();
          E(c, x, -34.4, 1.5, 1.3);
        } else {
          E(c, x, -35, a.e === 4 ? 1.2 : a.e === 3 ? 2.3 : 1.7, a.e === 4 ? 1.2 : a.e === 3 ? 3 : 2.4);
          if (a.e === 3 || a.e === 0) {
            c.fillStyle = '#fff';
            E(c, x + 0.6, -36, 0.8, 0.9);
            c.fillStyle = '#2a2222';
          }
          if (a.e === 5) {
            c.beginPath();
            const q = side ? -sd : Math.sign(x);
            c.moveTo(x + 1.4 * q, -35.6);
            c.lineTo(x + 3.5 * q, -36.6);
            c.moveTo(x + 1.4 * q, -34.6);
            c.lineTo(x + 3.2 * q, -34.6);
            c.stroke();
          }
        }
      }
      if (a.b) {
        c.fillStyle = '#e5674f55';
        for (const x of ex) E(c, x + (side ? 0 : Math.sign(x) * 3), -31.4, 2.4, 1.8);
      }
      c.strokeStyle = '#8c3b32';
      c.lineWidth = 1.3;
      c.beginPath();
      if (a.m === 0) {
        c.arc(cx, -32, 2.2, 0.3, Math.PI - 0.3);
        c.stroke();
      } else if (a.m === 1) {
        c.fillStyle = '#a83a32';
        c.arc(cx, -31.6, 2.6, 0, Math.PI);
        c.fill();
      } else if (a.m === 2) {
        c.moveTo(cx - 1.8, -30.2);
        c.lineTo(cx + 1.8, -30.2);
        c.stroke();
      } else if (a.m === 3) {
        c.fillStyle = '#a83a32';
        E(c, cx, -30, 1.4, 1.8);
      } else {
        c.arc(cx, -28.6, 2, Math.PI * 1.2, Math.PI * 1.8);
        c.stroke();
      }
      if (a.g) {
        c.strokeStyle = '#2a2222';
        c.lineWidth = 1.2;
        for (const x of ex) {
          c.beginPath();
          a.g === 1 ? c.arc(x, -35, 3.7, 0, 7) : c.roundRect(x - 3.8, -38, 7.6, 5.6, 1.4);
          if (a.g === 3) {
            c.fillStyle = '#17333acc';
            c.fill();
          } else {
            c.fillStyle = '#ffffff33';
            c.fill();
          }
          c.stroke();
        }
        c.beginPath();
        c.moveTo(ex[0] + 3, -35.4);
        c.lineTo(ex[1] - 3, -35.4);
        if (!side) c.stroke();
      }
    }
    // 앞머리와 머리 모양
    c.fillStyle = a.hc;
    if (d === 3) {
      E(c, 0, -39, 13.5, H === 11 ? 11 : 13);
      if (H === 1 || H === 9) R(c, -13, -40, 26, H === 1 ? 14 : 9, 7);
      if (H === 2 || H === 10) R(c, -13, -41, 26, 27, 9);
      if (H === 3) E(c, s, -27, 5, 13);
      if (H === 8) for (let i = 0; i < 5; i++) E(c, s * 0.5, -30 + i * 5, 4 - i * 0.3, 3.6);
    } else {
      c.beginPath();
      if (H === 11) c.arc(0, -39, 13, Math.PI * 1.04, Math.PI * 1.96);
      else {
        c.arc(0, -39, 13.6, Math.PI * 0.98, Math.PI * 2.02);
        if (H === 9) c.quadraticCurveTo(0, -39, -13.6, -38);
        else if (H === 7) c.quadraticCurveTo(4 * sd, -48, -13.6, -41);
        else {
          c.quadraticCurveTo(8, -42, d === 0 ? 0 : 6 * sd, -45);
          c.quadraticCurveTo(-8, -41, -13.5, -38);
        }
      }
      c.fill();
      if (side && H !== 11 && H !== 7) E(c, -8.5 * sd, -38, 5.5, 10);
      if (H === 1 || H === 2 || H === 10) {
        if (side) R(c, sd > 0 ? -13.4 : 4.4, -41, 9, H === 1 ? 14 : 22, 5);
        else for (const x of [-1, 1]) R(c, x < 0 ? -14 : 9.4, -41, 4.6, H === 1 ? 13 : 22, 2.4);
      }
      if (H === 10) for (const x of side ? [-10 * sd] : [-12, 12]) for (const y of [-26, -21]) E(c, x, y, 3.6, 3.4);
    }
    if (H === 4)
      for (const x of side ? [-12 * sd] : [-14.5, 14.5]) {
        c.fillStyle = a.hc;
        E(c, x, -30 + s * 0.6, 4.6, 8.5, x > 0 ? -0.2 : 0.2);
        c.fillStyle = '#e5674f';
        E(c, x * 0.95, -37.4, 2.2, 2.2);
      }
    c.fillStyle = a.hc;
    if (H === 5) {
      E(c, side ? -3 * sd : 0, -53, 6.4, 6);
      c.fillStyle = '#d8402f';
      R(c, (side ? -3 * sd : 0) - 5, -50.4, 10, 2.6, 1);
    }
    if (H === 6)
      for (const [x, y] of [
        [-11, -43],
        [-6, -49],
        [1, -51],
        [7, -48],
        [12, -42],
        [-13, -37],
        [13, -37]
      ])
        E(c, x, y, 5, 5);
    // 모자
    c.fillStyle = a.ac;
    const hd = mix(a.ac, -0.25);
    if (a.a === 1) {
      c.fillStyle = '#20262a';
      E(c, 0, -46, 21, 5);
      R(c, -8, -61, 16, 16, 3);
      c.fillStyle = a.ac;
      c.fillRect(-8, -49, 16, 2.4);
    }
    if (a.a === 2) {
      c.beginPath();
      c.arc(0, -42, 14, Math.PI, 0);
      c.fill();
      c.fillStyle = hd;
      R(c, -14.5, -45, 29, 5, 2.5);
      c.fillStyle = '#fffaf0';
      E(c, 0, -57, 3.6, 3.6);
    }
    if (a.a === 3) {
      c.beginPath();
      c.arc(0, -42, 14, Math.PI, 0);
      c.fill();
      c.fillStyle = hd;
      if (d === 0) E(c, 0, -42, 12, 3.6);
      else if (side) R(c, sd > 0 ? 6 : -22, -44, 16, 4, 2);
    }
    if (a.a === 4) {
      c.fillStyle = '#e4c070';
      E(c, 0, -45, 21, 5.4);
      E(c, 0, -50, 11, 7);
      c.fillStyle = a.ac;
      c.fillRect(-11, -49.5, 22, 3);
    }
    if (a.a === 5)
      for (let i = 0; i < 7; i++) {
        c.fillStyle = i % 2 ? a.ac : mix(a.ac, 0.5);
        const t = Math.PI * (1.06 + i * 0.147);
        E(c, Math.cos(t) * 13, -41 + Math.sin(t) * 9, 3.4, 3.4);
        c.fillStyle = '#ffe08a';
        E(c, Math.cos(t) * 13, -41 + Math.sin(t) * 9, 1.2, 1.2);
      }
    if (a.a === 6) {
      c.beginPath();
      c.moveTo(-10, -48);
      c.lineTo(0, -71);
      c.lineTo(10, -48);
      c.fill();
      c.fillStyle = '#fffaf0';
      E(c, 0, -71, 3.4, 3.4);
      c.fillRect(-7, -54, 14, 2.4);
    }
    if (a.a === 7) {
      c.fillStyle = '#20262a';
      R(c, -10, -52, 20, 8, 3);
      c.beginPath();
      c.moveTo(0, -62);
      c.lineTo(19, -54);
      c.lineTo(0, -47);
      c.lineTo(-19, -54);
      c.fill();
      c.strokeStyle = a.ac;
      c.lineWidth = 1.8;
      c.beginPath();
      c.moveTo(0, -55);
      c.lineTo(13, -53);
      c.lineTo(13, -45);
      c.stroke();
    }
    if (a.a === 8) {
      c.fillStyle = '#f2bd3a';
      c.beginPath();
      c.moveTo(-11, -47);
      c.lineTo(-13, -60);
      c.lineTo(-5, -54);
      c.lineTo(0, -63);
      c.lineTo(5, -54);
      c.lineTo(13, -60);
      c.lineTo(11, -47);
      c.fill();
      c.fillStyle = a.ac;
      E(c, 0, -51, 2.4, 2.4);
      E(c, -7, -50, 1.6, 1.6);
      E(c, 7, -50, 1.6, 1.6);
    }
    c.restore();
  };
})();
