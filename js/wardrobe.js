/* 캐릭터 꾸미기: 부품과 색을 고르면 큰 그림이 바로 바뀝니다. */
(function () {
  'use strict';
  const { esc, ui: UI, AV } = QT;
  UI.wardrobe = first =>
    new Promise(done => {
      let a = { ...(QT.me.avatar || AV.random(0)) },
        dir = 0,
        tab = 'h',
        saved = false,
        raf,
        ph = 0;
      const teacher = QT.me.role !== 'student',
        stars = teacher ? 99 : QT.me.stars.length;
      const m = UI.modal({
          title: first ? '내 캐릭터 만들기' : '캐릭터 꾸미기',
          size: 'wide',
          lock: true,
          force: first,
          onclose: () => {
            cancelAnimationFrame(raf);
            done(saved);
          },
          body: `
      <form class="ward"><div class="look"><canvas id="w-big" width="200" height="250" role="img" aria-label="내 캐릭터 미리보기"></canvas><div class="row mid"><button type="button" class="ghost ic" data-t="-1" aria-label="왼쪽으로 돌리기">${QT.icon.left}</button><button type="button" class="ghost" data-r>${QT.icon.dice} 무작위</button><button type="button" class="ghost ic" data-t="1" aria-label="오른쪽으로 돌리기">${QT.icon.right}</button></div>
      <label>별명<input id="w-nick" name="nick" maxlength="${teacher ? 10 : 8}" value="${esc(QT.me.nick)}" autocomplete="off" required></label></div>
      <div class="pick"><nav class="tabs" role="tablist" aria-label="꾸밀 곳"></nav><div class="opts"></div><div class="cols"></div></div>
      <div class="foot"><p class="err" role="alert"></p><button type="submit" class="main big">${first ? '이 모습으로 시작하기' : '저장하기'}</button></div></form>`
        }),
        $$ = s => m.el.querySelector(s);
      const big = $$('#w-big'),
        order = [0, 1, 3, 2];
      (function spin() {
        ph += 0.14;
        const r = Math.min(2, devicePixelRatio || 1);
        if (big.width !== 200 * r) {
          big.width = 200 * r;
          big.height = 250 * r;
        }
        const c = big.getContext('2d');
        c.setTransform(r, 0, 0, r, 0, 0);
        c.clearRect(0, 0, 200, 250);
        c.translate(100, 226);
        c.scale(3, 3);
        QT.person(c, a, order[dir], ph, true);
        raf = requestAnimationFrame(spin);
      })();
      const TABS = [...AV.PARTS.map(p => [p.k, p.n]), ['z', '체형']];
      function tabs() {
        $$('.tabs').innerHTML = TABS.map(
          ([k, n]) => `<button type="button" role="tab" aria-selected="${k === tab}" data-k="${k}">${n}</button>`
        ).join('');
        $$('.tabs')
          .querySelectorAll('button')
          .forEach(b => {
            b.onclick = () => {
              tab = b.dataset.k;
              tabs();
              opts();
            };
          });
      }
      function opts() {
        const p = AV.PARTS.find(q => q.k === tab),
          o = $$('.opts'),
          cl = $$('.cols');
        cl.innerHTML = '';
        if (!p) {
          o.className = 'opts body-size';
          o.innerHTML = `<label>키<input type="range" name="z" min="88" max="112" value="${a.z}"></label><label>몸집<input type="range" name="w" min="88" max="114" value="${a.w}"></label><b>신발 색</b>`;
          o.querySelectorAll('input').forEach(i => {
            i.oninput = () => {
              a[i.name] = +i.value;
            };
          });
          return colors('sc');
        }
        o.className = 'opts' + (p.swatch ? ' skin' : '');
        o.innerHTML = (p.swatch || p.o)
          .map((n, i) => {
            const need = AV.LOCK[p.k]?.[i] || 0,
              lock = need > stars;
            return p.swatch
              ? `<button type="button" class="sw" style="background:${n}" aria-label="피부색 ${i + 1}" aria-pressed="${a[p.k] === i}" data-i="${i}"></button>`
              : `<button type="button" aria-pressed="${a[p.k] === i}" data-i="${i}" ${lock ? 'disabled' : ''}><canvas width="54" height="78"></canvas><span>${n}</span>${need ? `<small>${lock ? '별조각 ' + need + '개' : '열림'}</small>` : ''}</button>`;
          })
          .join('');
        o.querySelectorAll('button').forEach(b => {
          const i = +b.dataset.i,
            c = b.querySelector('canvas');
          if (c) UI.face(c, { ...a, [p.k]: i, ...(p.k === 'h' ? { a: 0 } : {}) }, p.k === 'k' && i < 3 ? 3 : 0);
          b.onclick = () => {
            a[p.k] = i;
            QT.sfx('tap');
            opts();
            o.querySelector(`[data-i="${i}"]`).focus({ preventScroll: true });
          };
        });
        if (p.c) colors(p.c);
      }
      function colors(k) {
        const cl = $$('.cols');
        cl.innerHTML = AV.COLORS.map(
          v => `<button type="button" class="sw" style="background:${v}" aria-label="색 ${v}" aria-pressed="${a[k] === v}" data-v="${v}"></button>`
        ).join('');
        cl.querySelectorAll('button').forEach(b => {
          b.onclick = () => {
            a[k] = b.dataset.v;
            opts();
            m.el.querySelector(`[data-v="${a[k]}"]`)?.focus({ preventScroll: true });
          };
        });
      }
      m.el.querySelectorAll('[data-t]').forEach(b => {
        b.onclick = () => {
          dir = (dir + +b.dataset.t + 4) % 4;
        };
      });
      $$('[data-r]').onclick = () => {
        a = AV.random(stars);
        QT.sfx('tap');
        opts();
      };
      tabs();
      opts();
      UI.form($$('form'), async d => {
        const r = await QT.api('saveAvatar', { avatar: a, nick: d.nick });
        QT.me.avatar = QT.game.me.a = r.avatar;
        QT.me.nick = QT.game.me.n = r.nick;
        saved = true;
        UI.hudMe?.();
        m.close();
        QT.sfx('open');
      });
    });
})();
