/* 체험판 자료: 견본 학급, 학생, 퀴즈, 미션을 만들고 친구 몇 명이 마을을 걸어 다니게 합니다. */
QT.demoReady = new Promise(resolve =>
  addEventListener(
    'DOMContentLoaded',
    async () => {
      'use strict';
      const call = (action, d = {}, token) => {
        const r = JSON.parse(window.doPost({ postData: { contents: JSON.stringify({ ...d, action, token }) } }).text);
        if (!r.ok) throw new Error(action + ': ' + r.error);
        return r.data;
      };
      const P = PropertiesService.getScriptProperties(),
        PW = 'demo1234',
        NICK = ['하늘', '도토리', '새벽별', '감자', '물결', '모래', '단풍', '호두', '유자', '바람', '참새', '구름'],
        w = QT.world,
        T = w.T;
      // 실제 시세 흉내: 종목마다 정해 둔 연습용 숫자이며 진짜 주가가 아닙니다.
      window.__demoQuote = code => {
        const known = QT.STOCKS.find(x => x[0] === code);
        if (!known) return null;
        const h = [...code].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 9973, 7),
          us = /^N/.test(code),
          tick = Math.floor(Date.now() / 6e5),
          move = (((h + tick * 37) % 61) - 30) / 10; // 10분마다 -3% ~ +3%
        const base = us ? 40 + (h % 300) : (20 + (h % 180)) * 1000;
        return {
          name: known[1],
          price: us ? +(base * (1 + move / 100)).toFixed(2) : Math.round((base * (1 + move / 100)) / 100) * 100,
          changepct: move,
          currency: us ? 'USD' : 'KRW',
          tradetime: new Date(tick * 6e5)
        };
      };
      if (P.getProperty('SEEDED') !== '6') {
        window.__demoReset();
        const quiet = Logger.log;
        Logger.log = () => {};
        setup();
        Logger.log = quiet;
        call('signupTeacher', {
          id: 'teacher',
          pw: PW,
          nick: '체험 선생님',
          name: '체험 교사',
          school: '견본중학교',
          code: P.getProperty('ADMIN_CODE')
        });
        call('signupTeacher', { id: 'newteacher', pw: PW, nick: '새 선생님', name: '김견본', school: '견본중학교' });
        const t = call('login', { id: 'teacher', pw: PW }).token,
          c = call('saveClass', { name: '1학년 3반', open: true, auto: false }, t);
        set_('classes', find_('classes', 'classId', c.classId), { code: 'DEMO24' });
        NICK.forEach((n, i) => {
          call('signupStudent', { code: 'DEMO24', id: i ? 'demo' + (10 + i) : 'haneul', pw: PW, nick: n, no: i + 1, agree: true });
        });
        let d = call('classDetail', { classId: c.classId }, t);
        call('setStudent', { op: 'approve', uids: d.students.slice(0, 11).map(s => s.uid) }, t);
        ['1모둠', '2모둠', '3모둠'].forEach(name => call('saveGroups', { classId: c.classId, name }, t));
        d = call('classDetail', { classId: c.classId }, t);
        d.students.slice(0, 11).forEach((s, i) => call('setStudent', { op: 'group', uid: s.uid, groupId: d.groups[i % 3].groupId }, t));
        call('saveEcon', { classId: c.classId, starter: true }, t); // 퀴즈·미션 보상이 쌓이도록 먼저 켭니다
        const q1 = call('saveQuiz', { title: '국어 한 바퀴', open: true, wide: true, classIds: [c.classId], qs: QT.SAMPLE }, t).quizId;
        call(
          'saveQuiz',
          {
            title: '맞춤법 등불길',
            open: true,
            wide: false,
            classIds: [c.classId],
            qs: [
              { t: 'ox', q: "'설거지'는 맞는 표기이다.", o: [], a: 'O', h: "'설겆이'와 견주어 보세요.", x: "'설거지'가 표준어입니다." },
              {
                t: 'mc',
                q: '맞는 표기는 어느 것인가요?',
                o: ['몇일', '며칠', '몇 일', '며일'],
                a: 1,
                h: '소리 나는 대로 적습니다.',
                x: "언제나 '며칠'로 적습니다."
              },
              {
                t: 'short',
                q: "맞는 말을 쓰세요.\n'아직 숙제를 (안 / 않) 했다.'",
                o: [],
                a: '안',
                h: "'아니'로 바꾸어 읽어 보세요.",
                x: "'안'은 '아니'가 줄어든 말입니다."
              },
              {
                t: 'mc',
                q: "빈칸에 알맞은 말은?\n'소문이 (   ) 퍼졌다.'",
                o: ['금새', '금세', '금쇠', '금시애'],
                a: 1,
                h: "'금시에'가 줄어든 말입니다.",
                x: "'금시에'가 줄어 '금세'가 되었습니다."
              },
              {
                t: 'short',
                q: "맞는 말을 쓰세요.\n'그러면 안 (되 / 돼).'",
                o: [],
                a: '돼',
                h: "'되어'를 넣어 보세요.",
                x: "'되어'가 줄어들면 '돼'로 적습니다."
              }
            ]
          },
          t
        );
        const m1 = call(
          'saveMission',
          {
            classId: c.classId,
            title: '우리 모둠 이름의 뜻',
            desc: '모둠 이름을 새로 정하고, 왜 그렇게 정했는지 세 문장으로 써 주세요.',
            type: '텍스트입력형',
            points: 50,
            open: true,
            links: []
          },
          t
        ).missionId;
        call(
          'saveMission',
          {
            classId: c.classId,
            title: '우리 동네 소리 모으기',
            desc: '학교 둘레에서 들리는 소리를 30초 동안 녹음하고, 그 소리를 흉내 내는 말을 세 가지 찾아 적어 주세요.',
            type: '음성제출형',
            points: 100,
            open: true,
            after: m1,
            links: []
          },
          t
        );
        call(
          'saveMission',
          {
            classId: c.classId,
            title: '고칠 곳 찾는 편집부',
            desc: '학급 게시판에서 맞춤법이 틀린 곳을 찾아 바르게 고친 문서를 내 주세요.',
            type: '문서제출형',
            points: 80,
            open: true,
            links: []
          },
          t
        );
        call(
          'saveMission',
          {
            classId: c.classId,
            title: '10초 책 광고',
            desc: '친구에게 권하고 싶은 책을 10초 영상으로 소개해 주세요.',
            type: '영상제출형',
            points: 120,
            open: false,
            links: []
          },
          t
        );
        // 학생들의 기록: 몇 명은 완주, 몇 명은 풀던 중
        let s = 7;
        const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647,
          RATE = [0.8, 0.55, 0.9, 0.7, 0.5, 0.65, 0.75, 0.85],
          tk = {};
        for (let i = 0; i < 11; i++) {
          const id = i ? 'demo' + (10 + i) : 'haneul',
            k = (tk[i] = call('login', { id, pw: PW }).token);
          call('saveAvatar', { avatar: i ? QT.AV.random(0) : { ...QT.AV.base(), k: 1, kc: '#4d8fc4', t: 3, tc: '#e3b02c' } }, k);
          if (!i) continue;
          call('quizStart', { quizId: q1 }, k);
          const qs = JSON.parse(find_('quizzes', 'quizId', q1).qs),
            n = i < 8 ? 8 : 2 + (i % 4);
          let sec = 0;
          qs.slice(0, n).forEach((q, j) => {
            const good = String(q.a),
              ok = rnd() < RATE[j],
              miss = q.t === 'ox' ? 'O' : q.t === 'short' ? ['명사', '웬지'][j > 5 ? 1 : 0] : String((q.a + 1 + (rnd() < 0.3 ? 1 : 0)) % q.o.length);
            sec += (20 + rnd() * 40) | 0;
            if (!ok) call('answer', { quizId: q1, qid: q.id, v: miss, sec }, k);
            if (ok || q.t !== 'ox') call('answer', { quizId: q1, qid: q.id, v: good, sec }, k);
          });
          if (n === 8) call('quizFinish', { quizId: q1, sec }, k);
        }
        call(
          'submit',
          {
            missionId: m1,
            text: '우리 모둠은 물결입니다. 남강의 물결처럼 멈추지 않고 나아가자는 뜻입니다. 서로 부딪혀도 다시 하나가 됩니다.',
            did: '이름 뜻을 정리해서 썼습니다'
          },
          tk[1]
        );
        call(
          'submit',
          {
            missionId: m1,
            text: '우리 모둠은 등불입니다. 어두운 곳에서도 서로를 비추자는 뜻입니다. 작은 불빛이 모이면 길이 됩니다.',
            did: '세 문장을 다듬었습니다'
          },
          tk[3]
        );
        const r = call('reviews', { classId: c.classId }, t).list.find(x => x.nick === NICK[3]);
        call('review', { subId: r.subId, ok: true, score: 50, memo: '뜻이 잘 드러납니다. 마지막 문장이 특히 좋아요.' }, t);
        call('chatSend', { text: '소리 모으기는 점심시간에 같이 나가자' }, tk[3]);
        call('chatSend', { text: '좋아! 분수대 쪽부터 가 보자' }, tk[6]);
        call('ask', { text: '의인법과 활유법은 어떻게 달라요?' }, tk[4]);
        // 학급 경제: 직업, 급여, 주가 소식, 마트 신청까지 조금 진행된 상태
        const eco = (a, x) => call(a, { classId: c.classId, ...x }, t);
        let e = eco('tEcon');
        const who = n => e.list.find(x => x.nick === n).uid,
          jid = n => e.jobs.find(x => x.name === n).jobId;
        eco('grant', { uids: e.list.map(x => x.uid), amt: 300, memo: '첫 용돈' });
        [
          ['도토리', '은행원'],
          ['새벽별', '우체부'],
          ['감자', '도서 관리인'],
          ['물결', '환경 지킴이'],
          ['모래', '학급 기자']
        ].forEach(([n, j]) => eco('setJob', { uid: who(n), jobId: jid(j) }));
        eco('payday');
        for (let i = 0; i < 3; i++) eco('payday', { again: true }); // 지난 급여들: 국고에 소득세가 모입니다
        call('applyJob', { jobId: jid('환경 지킴이') }, tk[8]);
        // 투자 일지: 산 이유 → 주가가 움직인 뒤 돌아보기
        const stock = n => e.stocks.find(x => x.name === n),
          trade = (i, n, side, qty, kind, why) => call('trade', { stockId: stock(n).stockId, side, qty, kind, why }, tk[i]).diary[0].diaryId;
        const y1 = trade(1, '등불전기', 'buy', 2, '소식을 보고', '학교 축제가 다가온다고 해서 등불 주문이 늘 것 같다'),
          y2 = trade(3, '솔숲제지', 'buy', 2, '회사가 하는 일', '공책을 만드는 회사라서 새 학기에 많이 팔릴 것 같다');
        trade(5, '포구수산', 'buy', 1, '느낌으로', '바다가 좋아서 골랐다. 다음에는 소식도 읽어 보겠다');
        trade(4, '등불전기', 'buy', 1, '주가 흐름', '아직 값이 처음과 같아서 오르기 전에 사 두려고 한다');
        [
          ['등불전기', 108, '밤 산책하는 사람이 늘었습니다'],
          ['솔숲제지', 74, '종이 아껴 쓰기 운동이 시작됐습니다'],
          ['등불전기', 121, '축제에 쓸 등불을 주문받았습니다'],
          ['포구수산', 112, '바람이 세서 배가 쉬었습니다'],
          ['등불전기', 115, '재료값이 조금 올랐습니다']
        ].forEach(([n, price, news]) => {
          const k = e.stocks.find(x => x.name === n);
          e = eco('saveStock', { stockId: k.stockId, name: k.name, desc: k.desc, price, news });
        });
        eco('saveStock', { code: 'KRX:005930', name: '삼성전자', desc: '반도체와 휴대전화를 만드는 회사', price: 100 });
        trade(1, '등불전기', 'sell', 1, '내 계획', '이익이 났을 때 하나는 팔아서 예금에 넣기로 했다');
        call('saveLook', { diaryId: y1, look: '축제 주문 소식이 나와서 예상대로 올랐다. 소식을 먼저 읽은 것이 도움이 됐다' }, tk[1]);
        call('saveLook', { diaryId: y2, look: '종이를 아껴 쓰자는 소식에 내렸다. 반대되는 소식도 찾아봐야겠다' }, tk[3]);
        eco('saveNote', { diaryId: y1, note: '소식을 근거로 들고 결과까지 견주어 본 점이 좋습니다.', prize: 30 });
        const shop = call('wallet', {}, tk[2]);
        trade(2, '등불전기', 'buy', 1, '주가 흐름', '며칠 동안 꾸준히 올라서 조금 더 오를 것 같다');
        call('deposit', { amt: 100, days: 7 }, tk[1]);
        const got = call('buy', { itemId: shop.goods.find(x => x.name === '신청곡 재생권').itemId }, tk[2]);
        call('useItem', { buyId: got.buys[0].buyId }, tk[2]);
        // 국고 회의: 제안을 받아 투표하는 중. 체험 학생은 아직 투표하지 않았습니다.
        eco('meet', { op: 'open', title: '국고를 어디에 쓸까요?' });
        [
          [2, '비 오는 날 할 보드게임', 150, '밖에 나가지 못하는 날에도 모둠끼리 어울려 놀 수 있습니다'],
          [4, '교실 창가 화분', 80, '돌아가며 물을 주면 교실이 환해지고 책임감도 생깁니다'],
          [7, '학급 문집 표지 인쇄', 120, '우리가 쓴 글을 책으로 묶으면 오래 간직할 수 있습니다'],
          [9, '과자 잔치', 200, '시험이 끝난 날 다 함께 먹으면 즐겁습니다']
        ].forEach(([i, title, amt, why]) => call('propose', { title, amt, why }, tk[i]));
        const mt = eco('council').now,
          pk = mt.props.slice(0, 3).map(p => p.propId);
        eco('meet', { op: 'start', picks: pk });
        [0, 2, 1, 0, 0, 2, 9].forEach((v, i) => call('vote', { meetId: mt.meetId, round: 1, pick: pk[v] || '-' }, tk[i + 1]));
        cache_().remove('n:' + c.classId);
        P.setProperty('SEEDED', '6');
      }
      // 바깥 '미션 교실' 흉내
      window.__demoFetch = u => {
        const q = new URL(u).searchParams,
          a = q.get('action');
        return JSON.stringify(
          a === 'verifyClassCode'
            ? q.get('code') === 'MC2026'
              ? { success: true, data: { 반ID: 'C1', 반이름: '견본 미션 교실' } }
              : { success: false }
            : {
                success: true,
                data:
                  a === 'getMissions'
                    ? [
                        { 미션ID: 'M1', 제목: '지역 축제 소개 글 쓰기', 과제유형: '텍스트입력형', 배점: 100, 마감일시: '', 첨부예시링크: '' },
                        {
                          미션ID: 'M2',
                          제목: '인터뷰 녹음하기',
                          과제유형: '음성제출형',
                          배점: 80,
                          마감일시: '',
                          첨부예시링크: 'https://example.com/guide'
                        }
                      ]
                    : [{ 모둠ID: 'G4', 모둠명: '4모둠' }]
              }
        );
      };
      // 걸어 다니는 견본 친구
      const cl = rows_('classes')[0],
        bots = filter_('users', u => u.role === 'student' && u.status === '승인')
          .slice(1, 8)
          .map((u, i) => {
            const z = w.ZONES[[0, 0, 1, 2, 0, 4, 8][i]].warp;
            return { u, x: z[0], y: z[1], path: [], say: 0 };
          }),
        room = cl.classId,
        dirOf = (a, b) => (b[0] < a[0] ? 1 : b[0] > a[0] ? 2 : b[1] < a[1] ? 3 : 0);
      function stroll() {
        const c = CacheService.getScriptCache(),
          ids = JSON.parse(c.get('r:' + room) || '[]');
        bots.forEach(b => {
          let d = 0;
          if (!b.path.length && Math.random() < 0.5) {
            const z = w.ZONES[(Math.random() * 5) | 0],
              x = z.x + ((Math.random() * 14 - 7) | 0),
              y = z.y + ((Math.random() * 12 - 6) | 0);
            if (!w.blocked(x, y)) b.path = w.route(b.x, b.y, x, y) || [];
          }
          const go = b.path.splice(0, 14);
          if (go.length) {
            d = dirOf([b.x, b.y], go.at(-1));
            [b.x, b.y] = go.at(-1);
          }
          b.say = Math.random() < 0.12 ? 1 + ((Math.random() * 11) | 0) : 0;
          c.put(
            'p:' + room + ':' + b.u.uid,
            JSON.stringify({
              u: b.u.uid,
              n: b.u.nick,
              r: 0,
              g: b.u.groupId,
              a: JSON.parse(b.u.avatar || 'null'),
              x: ((b.x + 0.5) * T) | 0,
              y: ((b.y + 0.6) * T) | 0,
              d,
              s: b.say,
              t: Date.now()
            }),
            25
          );
          if (!ids.includes(b.u.uid)) ids.push(b.u.uid);
        });
        c.put('r:' + room, JSON.stringify(ids), 21600);
      }
      stroll();
      setInterval(stroll, 3400);
      resolve();
    },
    { once: true }
  )
);
