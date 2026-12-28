/* 마을 그림: 물건은 한 번만 그려 두고(sprite) 붙여 쓰며, 땅은 512px 조각으로 나눠 필요할 때 그립니다. */
(function () {
  'use strict';
  const w = QT.world,
    T = w.T,
    S = 2,
    cache = {};
  const E = (c, x, y, a, b, r = 0) => {
      c.beginPath();
      c.ellipse(x, y, a, b, r, 0, 7);
      c.fill();
    },
    R = (c, x, y, W, H, r = 0) => {
      c.beginPath();
      c.roundRect(x, y, W, H, r);
      c.fill();
    };
  const SH = '#0d343c4d';
  function roof(c, X, Y, W, H, col) {
    c.fillStyle = SH;
    c.fillRect(X + 14, Y + H, W - 28, 8);
    c.beginPath();
    c.moveTo(X + 16, Y + 6);
    c.quadraticCurveTo(X + W / 2, Y + 13, X + W - 16, Y + 6);
    c.quadraticCurveTo(X + W - 10, Y + H * 0.7, X + W + 4, Y + H - 7);
    c.quadraticCurveTo(X + W / 2, Y + H + 11, X - 4, Y + H - 7);
    c.quadraticCurveTo(X + 10, Y + H * 0.7, X + 16, Y + 6);
    c.closePath();
    c.fillStyle = col;
    c.fill();
    c.save();
    c.clip();
    c.strokeStyle = '#ffffff26';
    c.lineWidth = 3;
    for (let i = X; i < X + W; i += 10) {
      c.beginPath();
      c.moveTo(i + (X + W / 2 - i) * 0.12, Y);
      c.lineTo(i, Y + H + 10);
      c.stroke();
    }
    c.fillStyle = '#0000001f';
    c.fillRect(X - 5, Y + H * 0.62, W + 12, H);
    c.restore();
    c.strokeStyle = '#dfe6e2';
    c.lineWidth = 5;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(X + 15, Y + 5);
    c.quadraticCurveTo(X + W / 2, Y + 13, X + W - 15, Y + 5);
    c.stroke();
  }
  // mark를 주면 지붕 앞에 간판을 답니다: 은행 동전, 마트 바구니, 거래소 그래프
  const house = (n, col, mark) => ({
    w: n * T + 24,
    h: 3 * T + 30,
    f(c) {
      const W = n * T,
        X = -W / 2;
      c.fillStyle = SH;
      c.fillRect(X + 8, -8, W + 4, 12);
      c.fillStyle = '#8f8b80';
      c.fillRect(X + 4, -10, W - 8, 10);
      c.fillStyle = '#f3e8cf';
      c.fillRect(X + 8, -46, W - 16, 37);
      c.fillStyle = '#7a4a2c';
      for (let i = 0; i <= n; i++) c.fillRect(X + 8 + (i * (W - 22)) / n, -46, 6, 37);
      for (let i = 0; i < n; i++) {
        const a = X + 17 + (i * (W - 22)) / n,
          b = (W - 22) / n - 12;
        c.fillStyle = '#ffd98a';
        c.fillRect(a, -39, b, 22);
        c.strokeStyle = '#8a5a36';
        c.lineWidth = 1.4;
        for (let k = 0; k <= 3; k++) {
          c.beginPath();
          c.moveTo(a + (k * b) / 3, -39);
          c.lineTo(a + (k * b) / 3, -17);
          c.stroke();
        }
        c.strokeRect(a, -39, b, 22);
      }
      roof(c, X - 6, -112, W + 12, 72, col);
      if (!mark) return;
      c.fillStyle = '#5b3a28';
      E(c, 0, -60, 21, 21);
      c.fillStyle = '#fff5df';
      E(c, 0, -60, 18, 18);
      c.save();
      c.translate(0, -60);
      c.lineCap = c.lineJoin = 'round';
      mark(c);
      c.restore();
    }
  });
  const tree = (p, cherry) => ({
    w: 62,
    h: 76,
    f(c) {
      c.fillStyle = SH;
      E(c, 5, 0, 20, 8);
      c.fillStyle = '#6d4a2f';
      R(c, -4, -26, 8, 26, 2);
      for (const [a, b, r, k] of [
        [0, -34, 21, 0],
        [-10, -30, 14, 0],
        [11, -31, 14, 0],
        [0, -42, 18, 1],
        [-8, -38, 12, 1],
        [-5, -48, 9, 2]
      ]) {
        c.fillStyle = p[k];
        E(c, a, b, r, r);
      }
      if (cherry) {
        c.fillStyle = '#fff';
        for (const [a, b] of [
          [-12, -34],
          [6, -50],
          [12, -36],
          [-2, -30],
          [2, -42]
        ])
          E(c, a, b, 1.8, 1.8);
      }
    }
  });
  const pine = (a, b, s) => ({
    w: 60,
    h: 92,
    f(c) {
      c.fillStyle = SH;
      E(c, 5, 0, 18, 7);
      c.fillStyle = '#6a4630';
      R(c, -4, -20, 8, 20, 2);
      c.scale(s, s);
      for (const [y, r] of [
        [-16, 23],
        [-34, 19],
        [-50, 14]
      ]) {
        c.fillStyle = a;
        c.beginPath();
        c.moveTo(-r, y);
        c.quadraticCurveTo(0, y + 7, r, y);
        c.lineTo(0, y - r * 1.35);
        c.fill();
        c.fillStyle = b;
        c.beginPath();
        c.moveTo(-r, y);
        c.quadraticCurveTo(-r * 0.3, y + 4, -2, y + 2);
        c.lineTo(0, y - r * 1.35);
        c.fill();
      }
    }
  });
  const stall = col => ({
    w: 84,
    h: 78,
    f(c) {
      c.translate(-32, -24);
      c.fillStyle = SH;
      c.fillRect(6, 14, 64, 12);
      c.fillStyle = '#8a5a36';
      c.fillRect(3, -30, 5, 54);
      c.fillRect(56, -30, 5, 54);
      c.fillStyle = '#a8713f';
      c.fillRect(0, 2, 64, 22);
      c.fillStyle = '#c48a52';
      c.fillRect(0, -1, 64, 7);
      ['#f6c14f', '#e5674f', '#7fbf6a', '#f3e3b8', '#e5674f'].forEach((k, i) => {
        c.fillStyle = k;
        E(c, 9 + i * 11.5, -2, 6, 6);
      });
      for (let i = 0; i < 6; i++) {
        c.fillStyle = i % 2 ? '#fff5df' : col;
        c.beginPath();
        c.moveTo(-6 + i * 12.67, -38);
        c.lineTo(-6 + (i + 1) * 12.67, -38);
        c.lineTo(-6 + (i + 1) * 12.67, -20);
        c.arc(-6 + (i + 0.5) * 12.67, -20, 6.33, 0, Math.PI);
        c.closePath();
        c.fill();
      }
    }
  });
  const tent = col => ({
    w: 90,
    h: 84,
    f(c) {
      c.fillStyle = SH;
      E(c, 4, 0, 40, 9);
      c.fillStyle = QT.mix(col, -0.2);
      c.beginPath();
      c.moveTo(0, -66);
      c.lineTo(38, 0);
      c.lineTo(-38, 0);
      c.fill();
      c.fillStyle = col;
      c.beginPath();
      c.moveTo(0, -66);
      c.lineTo(16, 0);
      c.lineTo(-38, 0);
      c.fill();
      c.fillStyle = '#5b3a28';
      c.beginPath();
      c.moveTo(-10, -42);
      c.quadraticCurveTo(-22, -20, -24, 0);
      c.lineTo(4, 0);
      c.quadraticCurveTo(-2, -22, -10, -42);
      c.fill();
      c.fillStyle = '#ffd98a';
      E(c, -10, -9, 6, 8);
      c.strokeStyle = '#fffaf0';
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(0, -66);
      c.lineTo(0, -78);
      c.stroke();
      c.fillStyle = '#d8402f';
      c.beginPath();
      c.moveTo(1, -78);
      c.lineTo(15, -73);
      c.lineTo(1, -68);
      c.fill();
    }
  });
  const board = (col, draw) => ({
    w: 116,
    h: 92,
    f(c) {
      c.fillStyle = SH;
      c.fillRect(-42, -3, 92, 9);
      c.fillStyle = '#7a4a2c';
      c.fillRect(-42, -58, 7, 58);
      c.fillRect(35, -58, 7, 58);
      c.fillStyle = col;
      R(c, -48, -72, 96, 50, 5);
      draw(c);
      c.fillStyle = '#3d5560';
      c.beginPath();
      c.moveTo(-56, -68);
      c.lineTo(0, -88);
      c.lineTo(56, -68);
      c.fill();
    }
  });
  const DEF = {
    house3a: house(3, '#3d5560'),
    house3b: house(3, '#4b4a5c'),
    house4a: house(4, '#3d5560'),
    house4b: house(4, '#5a4a48'),
    house4c: house(4, '#2f6f5f', c => {
      c.fillStyle = '#f2b61f';
      E(c, 0, 0, 11, 11);
      c.fillStyle = '#fff5df';
      c.fillRect(-4, -4, 8, 8);
    }),
    house4d: house(4, '#a8452f', c => {
      c.strokeStyle = '#a8452f';
      c.lineWidth = 2.6;
      c.beginPath();
      c.arc(0, -2, 7, Math.PI, 0);
      c.stroke();
      c.fillStyle = '#d8402f';
      c.beginPath();
      c.moveTo(-11, -2);
      c.lineTo(11, -2);
      c.lineTo(8, 9);
      c.lineTo(-8, 9);
      c.fill();
    }),
    house4e: house(4, '#6a4a86', c => {
      // 투표함과 표
      c.fillStyle = '#fffaf0';
      c.strokeStyle = '#6a4a86';
      c.lineWidth = 2;
      c.fillRect(-5, -12, 10, 11);
      c.strokeRect(-5, -12, 10, 11);
      c.fillStyle = '#6a4a86';
      R(c, -11, -2, 22, 13, 2);
      c.fillStyle = '#fff5df';
      c.fillRect(-6, 0, 12, 2.4);
    }),
    house3c: house(3, '#3b5a8a', c => {
      c.strokeStyle = '#d8402f';
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(-10, 6);
      c.lineTo(-3, -2);
      c.lineTo(2, 3);
      c.lineTo(10, -8);
      c.stroke();
    }),
    jobs: board('#e3c08a', c => {
      for (const [x, k] of [
        [-40, '#cfe8f0'],
        [-12, '#fffaf0'],
        [16, '#ffe08a']
      ]) {
        c.fillStyle = k;
        R(c, x, -62, 24, 32, 2);
        c.fillStyle = '#17606d';
        E(c, x + 12, -54, 4.5, 4.5);
        c.fillStyle = '#17333a88';
        c.fillRect(x + 4, -45, 16, 2);
        c.fillRect(x + 4, -40, 16, 2);
        c.fillRect(x + 4, -35, 10, 2);
      }
    }),
    tree0: tree(['#2f6b4d', '#3f8560', '#58a077']),
    tree1: tree(['#a9572c', '#cd7436', '#ea9a4e']),
    tree2: tree(['#a98a2a', '#cdab3c', '#e9cd66']),
    tree3: tree(['#d58a9c', '#eaa9b6', '#f8cdd4'], true),
    pine0: pine('#24583f', '#33724f', 1),
    pine1: pine('#2c5f55', '#3f7c6d', 1.12),
    stall0: stall('#d8402f'),
    stall1: stall('#e3a02c'),
    stall2: stall('#2f8f78'),
    stall3: stall('#c9577a'),
    tent0: tent('#e3823c'),
    tent1: tent('#4d8fc4'),
    tent2: tent('#7a9c3f'),
    tent3: tent('#c9577a'),
    tent4: tent('#2f8f78'),
    board: board('#c99a62', c => {
      for (const [x, y, k, r] of [
        [-38, -62, '#fffaf0', -0.05],
        [-10, -64, '#ffe08a', 0.04],
        [18, -62, '#cfe8f0', -0.03],
        [-24, -44, '#f8cdd4', 0.05],
        [6, -43, '#fffaf0', -0.04]
      ]) {
        c.save();
        c.translate(x, y);
        c.rotate(r);
        c.fillStyle = k;
        c.fillRect(0, 0, 21, 16);
        c.fillStyle = '#17333a66';
        c.fillRect(3, 5, 14, 1.6);
        c.fillRect(3, 9, 10, 1.6);
        c.fillStyle = '#d8402f';
        E(c, 10, 1, 2, 2);
        c.restore();
      }
    }),
    rank: board('#24484f', c => {
      [
        ['#c8cdd0', -32, 20],
        ['#f2bd3a', -10, 32],
        ['#d08a4e', 12, 14]
      ].forEach(([k, x, h]) => {
        c.fillStyle = k;
        R(c, x, -26 - h, 20, h, 2);
      });
    }),
    bamboo: {
      w: 50,
      h: 104,
      f(c) {
        c.fillStyle = SH;
        E(c, 4, 0, 16, 6);
        for (const [x, h, k] of [
          [-10, 74, '#7d9c3c'],
          [0, 92, '#94b34a'],
          [9, 66, '#6f8f36']
        ]) {
          c.fillStyle = k;
          R(c, x - 2.5, -h, 5, h, 2);
          c.fillStyle = '#4d6a2a66';
          for (let y = 12; y < h; y += 14) c.fillRect(x - 3, -y, 6, 1.6);
          c.fillStyle = '#6fa045';
          for (let i = 0; i < 4; i++) E(c, x + (i % 2 ? 9 : -9), -h + 6 + i * 11, 9, 3, i % 2 ? 0.5 : -0.5);
        }
      }
    },
    bush: {
      w: 40,
      h: 30,
      f(c) {
        c.fillStyle = SH;
        E(c, 3, 0, 15, 5);
        c.fillStyle = '#3f7f55';
        E(c, -6, -8, 9, 8);
        E(c, 7, -7, 9, 7);
        c.fillStyle = '#5a9d68';
        E(c, 0, -11, 10, 8);
        c.fillStyle = '#ffd9df';
        for (const [x, y] of [
          [-7, -10],
          [1, -15],
          [8, -9]
        ])
          E(c, x, y, 1.9, 1.9);
      }
    },
    rock0: {
      w: 44,
      h: 34,
      f(c) {
        c.fillStyle = SH;
        E(c, 4, 0, 17, 6);
        c.fillStyle = '#7d8680';
        c.beginPath();
        c.moveTo(-16, 0);
        c.quadraticCurveTo(-17, -18, -3, -21);
        c.quadraticCurveTo(14, -20, 16, 0);
        c.fill();
        c.fillStyle = '#a5ada5';
        c.beginPath();
        c.moveTo(-13, -5);
        c.quadraticCurveTo(-12, -17, -2, -18);
        c.quadraticCurveTo(4, -17, 3, -9);
        c.fill();
      }
    },
    rock1: {
      w: 52,
      h: 56,
      f(c) {
        c.fillStyle = SH;
        E(c, 5, 0, 20, 7);
        c.fillStyle = '#6f7a76';
        c.beginPath();
        c.moveTo(-18, 0);
        c.lineTo(-13, -30);
        c.lineTo(-2, -42);
        c.lineTo(11, -31);
        c.lineTo(19, 0);
        c.fill();
        c.fillStyle = '#98a39c';
        c.beginPath();
        c.moveTo(-15, -4);
        c.lineTo(-11, -28);
        c.lineTo(-2, -39);
        c.lineTo(1, -18);
        c.fill();
      }
    },
    cliff: {
      w: 150,
      h: 104,
      f(c) {
        c.fillStyle = SH;
        E(c, 6, 0, 68, 12);
        c.fillStyle = '#69756f';
        c.beginPath();
        c.moveTo(-64, 0);
        c.lineTo(-50, -46);
        c.lineTo(-24, -62);
        c.lineTo(-6, -88);
        c.lineTo(18, -70);
        c.lineTo(44, -48);
        c.lineTo(64, 0);
        c.fill();
        c.fillStyle = '#8f9b92';
        c.beginPath();
        c.moveTo(-58, -4);
        c.lineTo(-46, -42);
        c.lineTo(-22, -58);
        c.lineTo(-6, -84);
        c.lineTo(-2, -40);
        c.lineTo(-20, -2);
        c.fill();
        c.fillStyle = '#eef3f0';
        c.beginPath();
        c.moveTo(-18, -68);
        c.lineTo(-6, -88);
        c.lineTo(11, -75);
        c.lineTo(2, -70);
        c.lineTo(-5, -74);
        c.lineTo(-10, -66);
        c.fill();
      }
    },
    stones: {
      w: 40,
      h: 60,
      f(c) {
        c.fillStyle = SH;
        E(c, 3, 0, 16, 6);
        [
          [0, -5, 15, 7, '#7d8680'],
          [1, -16, 12, 6, '#98a39c'],
          [-1, -26, 9.5, 5.5, '#838e88'],
          [0, -35, 7, 5, '#a5ada5'],
          [0, -43, 4.5, 4.5, '#8f9b92']
        ].forEach(([x, y, a, b, k]) => {
          c.fillStyle = k;
          E(c, x, y, a, b);
          c.fillStyle = '#ffffff33';
          E(c, x - a * 0.3, y - b * 0.4, a * 0.4, b * 0.3);
        });
      }
    },
    sign: {
      w: 90,
      h: 62,
      f(c) {
        c.fillStyle = SH;
        E(c, 3, 0, 12, 4);
        c.fillStyle = '#6d4a2f';
        c.fillRect(-3, -34, 6, 34);
        c.fillStyle = '#c99a62';
        c.beginPath();
        c.moveTo(-36, -52);
        c.lineTo(32, -52);
        c.lineTo(41, -42);
        c.lineTo(32, -32);
        c.lineTo(-36, -32);
        c.fill();
        c.fillStyle = '#e0b680';
        c.fillRect(-36, -52, 68, 3);
      }
    },
    hay: {
      w: 70,
      h: 52,
      f(c) {
        c.fillStyle = SH;
        E(c, 5, 0, 30, 8);
        c.fillStyle = '#c99a35';
        c.beginPath();
        c.moveTo(-28, 0);
        c.quadraticCurveTo(-26, -40, 0, -44);
        c.quadraticCurveTo(26, -40, 28, 0);
        c.fill();
        c.fillStyle = '#e6be58';
        c.beginPath();
        c.moveTo(-24, -2);
        c.quadraticCurveTo(-22, -36, 0, -41);
        c.quadraticCurveTo(6, -30, 2, -2);
        c.fill();
        c.fillStyle = '#a9792a';
        c.fillRect(-25, -20, 50, 3);
      }
    },
    scare: {
      w: 64,
      h: 74,
      f(c) {
        c.fillStyle = SH;
        E(c, 3, 0, 9, 4);
        c.fillStyle = '#7a4a2c';
        c.fillRect(-2, -44, 4, 44);
        c.fillRect(-26, -38, 52, 4);
        c.fillStyle = '#4d8fc4';
        R(c, -11, -40, 22, 22, 3);
        R(c, -24, -40, 48, 9, 3);
        c.fillStyle = '#f3e3b8';
        E(c, 0, -49, 9, 9);
        c.fillStyle = '#2a2222';
        E(c, -3, -49, 1.3, 1.6);
        E(c, 3, -49, 1.3, 1.6);
        c.fillStyle = '#c99a35';
        E(c, 0, -56, 16, 4);
        E(c, 0, -60, 8, 6);
      }
    },
    mill: {
      w: 116,
      h: 128,
      f(c) {
        c.fillStyle = SH;
        E(c, 6, 0, 46, 11);
        c.fillStyle = '#f3e8cf';
        c.beginPath();
        c.moveTo(-34, 0);
        c.lineTo(-24, -72);
        c.lineTo(24, -72);
        c.lineTo(34, 0);
        c.fill();
        c.fillStyle = '#d9ceb2';
        c.beginPath();
        c.moveTo(8, 0);
        c.lineTo(8, -72);
        c.lineTo(24, -72);
        c.lineTo(34, 0);
        c.fill();
        c.fillStyle = '#7a4a2c';
        R(c, -9, -26, 18, 26, 8);
        c.fillStyle = '#b8472f';
        c.beginPath();
        c.moveTo(-31, -70);
        c.quadraticCurveTo(-10, -112, 0, -114);
        c.quadraticCurveTo(10, -112, 31, -70);
        c.fill();
      }
    },
    well: {
      w: 72,
      h: 66,
      f(c) {
        c.fillStyle = SH;
        E(c, 4, 0, 28, 8);
        c.fillStyle = '#8f9b92';
        R(c, -24, -20, 48, 20, 6);
        c.fillStyle = '#17606d';
        E(c, 0, -20, 21, 7);
        c.fillStyle = '#7a4a2c';
        c.fillRect(-23, -48, 4, 32);
        c.fillRect(19, -48, 4, 32);
        c.fillStyle = '#5a4a48';
        c.beginPath();
        c.moveTo(-32, -44);
        c.lineTo(0, -62);
        c.lineTo(32, -44);
        c.fill();
      }
    },
    jars: {
      w: 68,
      h: 40,
      f(c) {
        c.fillStyle = SH;
        E(c, 4, 0, 26, 6);
        for (const [x, s] of [
          [-16, 0.9],
          [14, 1],
          [0, 1.1]
        ]) {
          c.fillStyle = '#6b3f2a';
          E(c, x, -11 * s, 11 * s, 12 * s);
          c.fillStyle = '#8a5638';
          E(c, x - 3, -14 * s, 4 * s, 6 * s);
          c.fillStyle = '#4f2d1d';
          E(c, x, -22 * s, 7 * s, 3 * s);
        }
      }
    },
    kiln: {
      w: 146,
      h: 84,
      f(c) {
        c.fillStyle = SH;
        E(c, 6, 0, 64, 10);
        c.fillStyle = '#a55d3c';
        c.beginPath();
        c.moveTo(-60, 0);
        c.quadraticCurveTo(-58, -52, -28, -52);
        c.quadraticCurveTo(-14, -62, 6, -56);
        c.quadraticCurveTo(40, -66, 60, 0);
        c.fill();
        c.fillStyle = '#c4784f';
        c.beginPath();
        c.moveTo(-56, -4);
        c.quadraticCurveTo(-52, -47, -28, -47);
        c.quadraticCurveTo(-6, -46, -4, -4);
        c.fill();
        c.fillStyle = '#3a1d14';
        R(c, -44, -26, 28, 26, 13);
        c.fillStyle = '#ff9d3c';
        E(c, -30, -7, 9, 8);
        c.fillStyle = '#ffe08a';
        E(c, -30, -5, 5, 5);
        c.fillStyle = '#8f8b80';
        c.fillRect(34, -74, 13, 38);
      }
    },
    light: {
      w: 84,
      h: 150,
      f(c) {
        c.fillStyle = SH;
        E(c, 6, 0, 34, 9);
        c.fillStyle = '#8f9b92';
        R(c, -30, -14, 60, 14, 4);
        for (let i = 0; i < 5; i++) {
          c.fillStyle = i % 2 ? '#d8402f' : '#fffaf0';
          const a = 20 - i * 2,
            b = a - 2,
            y = -14 - i * 20;
          c.beginPath();
          c.moveTo(-a, y);
          c.lineTo(a, y);
          c.lineTo(b, y - 20);
          c.lineTo(-b, y - 20);
          c.fill();
        }
        c.fillStyle = '#27505c';
        c.fillRect(-15, -120, 30, 6);
        c.fillStyle = '#ffe08a';
        c.fillRect(-9, -135, 18, 15);
        c.fillStyle = '#d8402f';
        c.beginPath();
        c.moveTo(-14, -135);
        c.lineTo(0, -147);
        c.lineTo(14, -135);
        c.fill();
      }
    },
    boat: {
      w: 100,
      h: 74,
      f(c) {
        c.fillStyle = '#ffffff40';
        E(c, 0, 2, 46, 8);
        c.fillStyle = '#8a5a36';
        c.beginPath();
        c.moveTo(-44, -12);
        c.lineTo(44, -12);
        c.quadraticCurveTo(34, 6, 24, 5);
        c.lineTo(-26, 5);
        c.quadraticCurveTo(-38, 5, -44, -12);
        c.fill();
        c.fillStyle = '#b57d4c';
        c.fillRect(-42, -14, 84, 5);
        c.fillStyle = '#6d4a2f';
        c.fillRect(-4, -66, 4, 54);
        c.fillStyle = '#fff5df';
        c.beginPath();
        c.moveTo(2, -64);
        c.quadraticCurveTo(36, -44, 30, -20);
        c.lineTo(2, -20);
        c.fill();
      }
    },
    nets: {
      w: 74,
      h: 50,
      f(c) {
        c.fillStyle = SH;
        E(c, 3, 0, 30, 5);
        c.fillStyle = '#7a4a2c';
        c.fillRect(-30, -40, 4, 40);
        c.fillRect(26, -40, 4, 40);
        c.strokeStyle = '#eef3f0';
        c.lineWidth = 1;
        for (let i = 0; i < 9; i++) {
          c.beginPath();
          c.moveTo(-28 + i * 7, -38);
          c.lineTo(-28 + i * 6 + 4, -8);
          c.moveTo(28 - i * 7, -38);
          c.lineTo(24 - i * 6, -8);
          c.stroke();
        }
      }
    },
    tower: {
      w: 120,
      h: 158,
      f(c) {
        c.fillStyle = SH;
        E(c, 6, 0, 50, 12);
        c.fillStyle = '#a7a294';
        R(c, -46, -14, 92, 14, 3);
        c.fillStyle = '#c4bfae';
        R(c, -36, -26, 72, 13, 3);
        const L = [
          ['#d8402f', -44, 30],
          ['#e3b02c', -76, 26],
          ['#2f8f78', -105, 21],
          ['#4d8fc4', -129, 15]
        ];
        for (const [k, y, r] of L) {
          c.fillStyle = k;
          E(c, 0, y, r, 16);
          c.fillStyle = '#ffffff40';
          E(c, -r * 0.3, y - 4, r * 0.35, 8);
          c.strokeStyle = '#00000022';
          c.lineWidth = 1.5;
          for (const q of [-0.5, 0, 0.5]) {
            c.beginPath();
            c.ellipse(0, y, Math.abs(r * q) + 0.1, 16, 0, 0, 7);
            c.stroke();
          }
        }
        c.fillStyle = '#f2bd3a';
        E(c, 0, -148, 5, 5);
      }
    },
    pavilion: {
      w: 220,
      h: 150,
      f(c) {
        const X = -80,
          W = 160;
        c.fillStyle = SH;
        c.fillRect(X + 4, -5, W + 6, 12);
        c.fillStyle = '#a7a294';
        c.fillRect(X - 4, -20, W + 8, 20);
        c.fillStyle = '#c4bfae';
        c.fillRect(X - 4, -20, W + 8, 6);
        c.fillStyle = '#5b3a28';
        c.fillRect(X + 8, -84, W - 16, 64);
        c.fillStyle = '#ffd98a88';
        c.fillRect(X + 14, -78, W - 28, 52);
        c.fillStyle = '#b23a2b';
        for (let i = 0; i < 6; i++) c.fillRect(X + 8 + (i * (W - 24)) / 5, -86, 8, 68);
        c.fillStyle = '#2f8f78';
        c.fillRect(X + 4, -90, W - 8, 9);
        c.fillStyle = '#b23a2b';
        c.fillRect(X + 4, -38, W - 8, 4);
        roof(c, X - 16, -146, W + 32, 62, '#33474f');
        c.fillStyle = '#d6d0bd';
        c.fillRect(-28, -8, 56, 12);
      }
    }
  };
  // 그림 한 장 만들기: 발밑 가운데가 기준점
  QT.sprite = k => {
    if (cache[k]) return cache[k];
    const d = DEF[k],
      c = document.createElement('canvas');
    c.width = d.w * S;
    c.height = (d.h + 14) * S;
    const g = c.getContext('2d');
    g.scale(S, S);
    g.translate(d.w / 2, d.h);
    d.f(g);
    return (cache[k] = { c, w: d.w, h: d.h + 14, ox: d.w / 2, oy: d.h });
  };

  // 등불 네 가지 모양
  QT.LCOL = ['#ff7a59', '#ffb02e', '#4fc3a1', '#ff8fa8', '#6fb7e9', '#ffd34d'];
  QT.lampShape = (c, k, col, lit) => {
    c.fillStyle = lit ? col : '#d8d6cc';
    c.strokeStyle = lit ? '#00000022' : '#9b9a90';
    c.lineWidth = 1.5;
    if (k === 0)
      for (const a of [-0.9, -0.45, 0, 0.45, 0.9]) {
        c.save();
        c.rotate(a);
        c.beginPath();
        c.ellipse(0, -10, 6.5, 14, 0, 0, 7);
        c.fill();
        c.stroke();
        c.restore();
      }
    else if (k === 1) {
      c.beginPath();
      c.ellipse(-2, -9, 15, 10, 0, 0, 7);
      c.fill();
      c.stroke();
      c.beginPath();
      c.moveTo(11, -9);
      c.lineTo(22, -18);
      c.lineTo(22, 0);
      c.closePath();
      c.fill();
      c.stroke();
      c.fillStyle = '#17333a';
      E(c, -10, -11, 2, 2);
    } else if (k === 2) {
      c.beginPath();
      c.ellipse(0, -11, 14, 13, 0, 0, 7);
      c.fill();
      c.stroke();
      c.beginPath();
      for (const a of [-6, 0, 6]) {
        c.moveTo(a * 0.6, -24);
        c.quadraticCurveTo(a * 2, -11, a * 0.6, 2);
      }
      c.stroke();
    } else {
      c.beginPath();
      c.roundRect(-13, -23, 26, 24, 5);
      c.fill();
      c.stroke();
      c.fillStyle = lit ? '#fff6' : '#fff3';
      c.fillRect(-13, -15, 26, 8);
    }
    c.fillStyle = '#5f341d';
    c.fillRect(-7, 1, 14, 4);
  };

  /* 땅 조각 */
  const G = w.G,
    chunks = new Map(),
    CS = Math.min(1.5, Math.max(1, (window.devicePixelRatio || 1) * 0.75));
  let sd = 77;
  const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  const dec = new Map();
  const addDec = (x, y, r, f) => {
    for (let i = ((x - r) / G) | 0; i <= (((x + r) / G) | 0); i++)
      for (let j = ((y - r) / G) | 0; j <= (((y + r) / G) | 0); j++) {
        const k = i + ',' + j;
        if (!dec.has(k)) dec.set(k, []);
        dec.get(k).push(f);
      }
  };
  const TINT = {
    '-1': ['#558860', '#67a070'],
    0: ['#c9b388', '#e2cfa6'],
    1: ['#c09d6b', '#d9b988'],
    2: ['#6aa05f', '#84b875'],
    3: ['#3a6f50', '#4b8560'],
    4: ['#8fa84e', '#a3b95c'],
    5: ['#7c8a74', '#97a48c'],
    6: ['#d8c28e', '#eedcb0'],
    7: ['#7fa048', '#98b85a'],
    8: ['#8fa85a', '#a9bf70']
  };
  for (let i = 0; i < 5200; i++) {
    const x = rnd() * w.W * T,
      y = rnd() * w.H * T,
      a = 10 + rnd() * 26,
      b = 6 + rnd() * 12,
      z = w.zoneAt(x / T, y / T),
      col = TINT[z][i % 2];
    addDec(x, y, a, c => {
      c.fillStyle = col;
      E(c, x, y, a, b);
    });
  }
  const tufts = [];
  for (let i = 0; i < 5200; i++) {
    const x = rnd() * w.W * T,
      y = rnd() * w.H * T,
      k = w.kind[w.at((x / T) | 0, (y / T) | 0)];
    if (k === 0) tufts.push([x, y, i]);
  }
  const line = (c, ps, lw, col) => {
    c.beginPath();
    ps.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](x * T, y * T));
    c.lineWidth = lw;
    c.strokeStyle = col;
    c.stroke();
  };
  const sea = (c, off) => {
    c.beginPath();
    c.moveTo(-50, w.H * T + 99);
    for (let x = -1; x <= w.W + 1; x++) c.lineTo(x * T, (w.coast(x) + off) * T);
    c.lineTo(w.W * T + 50, w.H * T + 99);
    c.closePath();
    c.fill();
  };
  const lake = (c, d, col) => {
      c.fillStyle = col;
      E(c, w.LAKE.x * T, w.LAKE.y * T, (w.LAKE.a + d) * T, (w.LAKE.b + d) * T);
    },
    isle = (c, d, col) => {
      c.fillStyle = col;
      E(c, w.LAKE.x * T, w.LAKE.y * T, (w.LAKE.ia + d) * T, (w.LAKE.ib + d) * T);
    };
  function bridge(c, b) {
    const X = b.x * T,
      Y = b.y * T,
      W = b.w * T,
      H = b.h * T;
    c.fillStyle = '#0d343c55';
    c.fillRect(X, Y + 10, W, H);
    for (let i = 0; i < W; i += 16) {
      c.fillStyle = (i / 16) % 2 ? '#a8713f' : '#b57d4c';
      c.fillRect(X + i, Y + 2, 15, H - 4);
    }
    c.fillStyle = '#7a4a2c';
    c.fillRect(X, Y - 3, W, 6);
    c.fillRect(X, Y + H - 4, W, 6);
    for (let i = 0; i <= W; i += 48) {
      c.fillRect(X + i - 3, Y - 12, 6, 14);
      c.fillRect(X + i - 3, Y + H - 12, 6, 14);
    }
  }
  QT.drawBridge = bridge;
  function paint(ix, iy) {
    const cv = document.createElement('canvas');
    cv.width = cv.height = Math.ceil(G * CS) + 1;
    const c = cv.getContext('2d');
    c.scale(CS, CS);
    c.translate(-ix * G, -iy * G);
    c.lineCap = c.lineJoin = 'round';
    c.fillStyle = '#5d9166';
    c.fillRect(ix * G - 2, iy * G - 2, G + 4, G + 4);
    w.ZONES.forEach((z, i) => {
      c.fillStyle = z.c;
      for (let k = 0; k < 9; k++) {
        const a = k * 0.698,
          r = z.r * (0.5 + ((k * 37 + i * 13) % 10) / 28);
        E(c, (z.x + Math.cos(a) * z.r * 0.5) * T, (z.y + Math.sin(a) * z.r * 0.42) * T, r * T, r * 0.82 * T);
      }
    });
    c.fillStyle = '#ead8a8';
    sea(c, -5.6);
    (dec.get(ix + ',' + iy) || []).forEach(f => f(c));
    for (const [x, y, i] of tufts)
      if (x > ix * G - 9 && x < ix * G + G + 9 && y > iy * G - 9 && y < iy * G + G + 9) {
        c.fillStyle = '#3f6f4c88';
        c.fillRect(x, y, 1.6, 6);
        c.fillRect(x + 3, y + 1, 1.6, 5);
        if (i % 4 === 0) {
          c.fillStyle = ['#fff2d0', '#f3b6b0', '#f6d25a'][i % 3];
          E(c, x + 2, y - 1, 2.6, 2.6);
        }
      }
    for (const p of w.PADDY) {
      c.fillStyle = '#7d6a3c';
      R(c, p.x * T, p.y * T, p.w * T, p.h * T, 8);
      c.fillStyle = '#e0b64a';
      R(c, p.x * T + 6, p.y * T + 6, p.w * T - 12, p.h * T - 12, 5);
      for (let j = 0; j < p.h * 2 - 1; j++)
        for (let i = 0; i < p.w * 3 - 1; i++) {
          c.fillStyle = (i + j) % 3 ? '#c99a35' : '#f2d377';
          c.fillRect(p.x * T + 13 + i * 10.4, p.y * T + 12 + j * 15, 3, 9);
        }
    }
    for (const [k, d] of [
      ['#a5865a', 8],
      ['#d9ba88', 0]
    ])
      for (const r of w.ROADS) line(c, r, 66 + d, k);
    c.fillStyle = '#a5865a';
    E(c, 60.5 * T, 59.5 * T, 7.4 * T, 5.9 * T);
    for (const [r, k] of [
      [7.2, '#d9cba9'],
      [5.6, '#c9b991'],
      [4, '#d9cba9'],
      [2.4, '#c9b991']
    ]) {
      c.fillStyle = k;
      E(c, 60.5 * T, 59.5 * T, r * T, r * 0.8 * T);
    }
    c.strokeStyle = '#a5865a55';
    c.lineWidth = 2;
    for (let a = 0; a < 12; a++) {
      c.beginPath();
      c.moveTo((60.5 + Math.cos(a * 0.5236) * 2.4) * T, (59.5 + Math.sin(a * 0.5236) * 1.9) * T);
      c.lineTo((60.5 + Math.cos(a * 0.5236) * 7.1) * T, (59.5 + Math.sin(a * 0.5236) * 5.7) * T);
      c.stroke();
    }
    line(c, w.RIVER, w.RH * 2 * T + 26, '#d8c59b');
    line(c, w.RIVER, w.RH * 2 * T, '#1c6b78');
    line(c, w.RIVER, w.RH * 1.1 * T, '#268795');
    lake(c, 0.5, '#d8c59b');
    lake(c, 0, '#1c6b78');
    lake(c, -2.4, '#268795');
    isle(c, 0.5, '#d8c59b');
    isle(c, 0, '#67a070');
    c.fillStyle = '#d9ba88';
    E(c, 126 * T, 24.5 * T, 3.4 * T, 1.4 * T);
    E(c, 131 * T, 24.3 * T, 4 * T, 1.3 * T);
    c.fillStyle = '#fff5dc';
    sea(c, -0.35);
    c.fillStyle = '#268795';
    sea(c, 0);
    c.fillStyle = '#1c6b78';
    sea(c, 3);
    c.fillStyle = '#17596a';
    sea(c, 6);
    w.BRIDGES.forEach(b => bridge(c, b));
    return cv;
  }
  // 화면에 보이는 조각을 그리고, 오래 안 쓴 조각은 버립니다. 한 화면에 새로 그리는 수를 제한해 끊김을 줄입니다.
  let tick = 0;
  QT.drawGround = (c, x, y, W, H) => {
    tick++;
    let made = 0;
    const X0 = Math.floor(x / G),
      X1 = Math.floor((x + W) / G),
      Y0 = Math.floor(y / G),
      Y1 = Math.floor((y + H) / G);
    for (let j = Y0; j <= Y1; j++)
      for (let i = X0; i <= X1; i++) {
        const k = i + ',' + j;
        let ch = chunks.get(k);
        if (!ch) {
          if (made > 1 && tick > 3) {
            c.fillStyle = '#5d9166';
            c.fillRect(i * G, j * G, G, G);
            continue;
          }
          ch = { c: paint(i, j) };
          chunks.set(k, ch);
          made++;
        }
        ch.t = tick;
        c.drawImage(ch.c, i * G, j * G, G + 1 / CS, G + 1 / CS);
      }
    if (chunks.size > 30) {
      const old = [...chunks].sort((a, b) => a[1].t - b[1].t).slice(0, chunks.size - 26);
      for (const [k, ch] of old)
        if (ch.t < tick) {
          ch.c.width = 0;
          chunks.delete(k);
        }
    }
  };

  // 작은 지도: 칸 하나를 점 하나로
  QT.mapImage = (() => {
    const c = document.createElement('canvas');
    c.width = w.W * 4;
    c.height = w.H * 4;
    const g = c.getContext('2d');
    g.scale(4 / T, 4 / T);
    g.lineCap = g.lineJoin = 'round';
    g.fillStyle = '#6ea077';
    g.fillRect(0, 0, w.W * T, w.H * T);
    w.ZONES.forEach(z => {
      g.fillStyle = z.c;
      E(g, z.x * T, z.y * T, z.r * 0.95 * T, z.r * 0.8 * T);
    });
    g.fillStyle = '#ead8a8';
    sea(g, -5.6);
    for (const r of w.ROADS) line(g, r, 60, '#fff1cf');
    line(g, w.RIVER, w.RH * 2 * T, '#2c7f8d');
    lake(g, 0, '#2c7f8d');
    isle(g, 0, '#8fb878');
    g.fillStyle = '#2c7f8d';
    sea(g, 0);
    for (const b of w.BRIDGES) {
      g.fillStyle = '#a8713f';
      g.fillRect(b.x * T, b.y * T, b.w * T, b.h * T);
    }
    w.bins.forEach(b =>
      b.forEach(o => {
        if (/^house|tower|pavilion|light|mill|kiln/.test(o.k)) {
          g.fillStyle = '#3d5560';
          R(g, o.x - 40, o.y - 70, 80, 66, 10);
        }
      })
    );
    return c;
  })();
})();
