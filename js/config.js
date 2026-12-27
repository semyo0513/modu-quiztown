/* 모두의 퀴즈타운 · 배포할 때 고치는 곳은 이 파일뿐입니다. */
window.QT = {};
QT.CFG = {
  // 1) Code.gs를 웹 앱으로 배포하고 받은 주소(…/exec). 비워 두면 체험판으로 열립니다.
  GAS_URL: 'https://script.google.com/macros/s/AKfycbyPEic-vPu9NTryeYPujJeLy27dzZ5EUhalVD24ui6F34vVGPovvRkHr-XYq72OvNwh/exec',

  // 2) 선택: 친구 움직임을 실시간으로 보려면 Firebase 웹 앱 설정을 넣습니다. null이면 몇 초마다 갱신합니다.
  //    { apiKey: '…', authDomain: '…', databaseURL: 'https://….firebasedatabase.app', projectId: '…', appId: '…' }
  FIREBASE: null,

  // 3) 기존 '미션 교실'에서 미션을 가져올 때 미리 채워 둘 주소
  MISSION_URL: 'https://script.google.com/macros/s/AKfycbzG4x_3xf-yySGAVe4MokS4_fDeKSoXkZSRFvYyDcd1T20BBQQ6roJT5jqZjEDFp5_Y/exec'
};
