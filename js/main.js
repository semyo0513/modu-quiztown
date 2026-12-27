/* 시작점: 화면 바꾸기, 로그인 뒤 갈 곳 정하기 */
(function () {
  'use strict';
  const { $, ui: UI, game: G } = QT;
  QT.me = null;
  QT.village = null;

  // 로그인한 사람을 역할에 맞는 화면으로 보냅니다.
  QT.enter = async me => {
    QT.me = me;
    if (me.must && !(await UI.password(true))) return QT.logout();
    if (me.role !== 'student') return UI.console();
    document.body.dataset.view = 'play';
    QT.village = null;
    G.play({ ...me, avatar: me.avatar || QT.AV.base() });
    UI.hud();
    QT.net.start(me.room);
    if (!me.avatar) await UI.wardrobe(true);
    UI.quizzes();
  };
  // 교사는 학급을 골라 그 학급 마을로 들어갑니다.
  QT.enterVillage = async (room, classId) => {
    if (!QT.me.avatar) {
      if (!(await UI.wardrobe())) return;
    }
    document.body.dataset.view = 'play';
    G.play(QT.me);
    UI.hud();
    QT.net.start(room, classId);
  };
  QT.logout = async () => {
    await UI.saveWorld();
    QT.net.stop();
    QT.setToken('');
    QT.me = null;
    UI.auth();
  };
  QT.onAuthLost = () => {
    QT.net.stop();
    QT.me = null;
    UI.auth();
    QT.toast('로그인 시간이 끝났습니다. 다시 들어와 주세요.');
  };

  async function start() {
    G.init($('cv'));
    UI.bindHud();
    UI.bindConsole();
    document.fonts?.load('16px Jua', '가').catch(() => {});
    if (QT.demoReady) await QT.demoReady;
    UI.auth();
    if (QT.hasToken())
      try {
        const r = await QT.api('me');
        await QT.enter(r.me);
      } catch {
        UI.auth();
      }
  }
  start();
})();
