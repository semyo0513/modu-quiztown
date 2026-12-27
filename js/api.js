/* 서버와 말하는 곳. QT.api('동작', {값}) → 결과를 돌려주고, 실패하면 이유가 담긴 Error를 던집니다. */
(function () {
  'use strict';
  QT.DEMO = !QT.CFG.GAS_URL;
  let token = '';
  try {
    token = sessionStorage.getItem('quiztown.token') || '';
  } catch {}
  // 학교 공용 컴퓨터를 생각해, 탭을 닫으면 로그인이 풀리는 저장소만 씁니다.
  QT.setToken = t => {
    token = t || '';
    try {
      t ? sessionStorage.setItem('quiztown.token', t) : sessionStorage.removeItem('quiztown.token');
    } catch {}
  };
  QT.hasToken = () => !!token;
  const wait = ms => new Promise(r => setTimeout(r, ms));
  async function send(body) {
    if (QT.DEMO) {
      await wait(50);
      return JSON.parse(window.doPost({ postData: { contents: JSON.stringify(body) } }).text);
    }
    // text/plain으로 보내야 앱스스크립트에서 사전 요청(CORS preflight) 없이 받습니다.
    const r = await fetch(QT.CFG.GAS_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body) });
    return r.json();
  }
  QT.api = async (action, data = {}) => {
    let r;
    for (let i = 0; ; i++) {
      try {
        r = await send({ ...data, action, token });
      } catch {
        const e = new Error('서버에 연결하지 못했습니다. 인터넷을 확인해 주세요.');
        e.code = 'NET';
        throw e;
      }
      if (r.ok || r.code !== 'BUSY' || i >= 2) break;
      await wait(700 + Math.random() * 1500); // 접속이 몰리면 조금씩 어긋나게 다시 시도
    }
    if (r.ok) return r.data;
    const e = new Error(r.error || '문제가 생겼습니다.');
    e.code = r.code;
    if (r.code === 'AUTH' && token && action !== 'login') {
      QT.setToken('');
      QT.onAuthLost?.();
    }
    throw e;
  };
  QT.esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  QT.$ = id => document.getElementById(id);
  // 기기마다 다른 설정(소리, 확대)만 localStorage에 둡니다.
  QT.pref = {
    sound: true,
    zoom: 1,
    stick: 'left',
    ...(() => {
      try {
        return JSON.parse(localStorage.getItem('quiztown.pref')) || {};
      } catch {
        return {};
      }
    })()
  };
  QT.savePref = () => {
    try {
      localStorage.setItem('quiztown.pref', JSON.stringify(QT.pref));
    } catch {}
  };
})();
