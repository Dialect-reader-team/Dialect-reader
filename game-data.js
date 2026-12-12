export const GAME_CONFIG = {
  passScore: 75,
  bonusAverageScore: 85,  // 1, 2스테이지 둘 다 이 점수 이상이면 보너스 등장
  bonusPassScore: 85,     // 보너스 통과 점수
  maxListens: 2,          // 문제당 기준 음성 듣기 최대 횟수 (재도전 포함)
  referenceFiles: window.REVISED.GAME_REFS,
  calibration: { ...window.REVISED.GAME_CAL, passScore: 75 }
};

export const STAGES = [
  {
    id: 'stage1',
    name: '대구역에서 엄마 마중',
    short: 'STAGE 01',
    background: 'assets/images/daegu-stage1-scene.png',
    firstFailBackground: 'assets/images/stage1-fail.png',
successBackground: 'assets/images/stage1-success.jpg',
failResultImage: 'assets/images/stage1-fail-result.jpg',
    line: '마이 기다맀나? 가방 내 도',
    setup: '대구역에 도착한 딸. 오랜만에 만난 엄마에게 자연스럽게 말을 건네보자.',
    success: '언지 개안타 그래 입고 니 안덥겠나?',
    fail: '니 먼데 남사시럽구로 짐 서울말 쓰나?',
    retry: '엄마가 못 알아들었나 봐. 한 번 더 또박또박 말해보자.'
  },
  {
    id: 'stage2',
    name: '서문시장 상인',
    short: 'STAGE 02',
    background: 'assets/images/daegu-stage2-scene.png',
    firstFailBackground: 'assets/images/stage2-fail.jpg',
successBackground: 'assets/images/stage2-success.jpg',
failResultImage: 'assets/images/stage2-fail-result(1).jpg',
    line: '아이씨! 억시 오랜만입니더\n요 오그락지랑 정구지 얼만교?',
    setup: '서문시장 반찬가게에 도착했다. 오그락지와 정구지 가격을 물어보자.',
    success: '맞나? 오처넌만 도.',
    fail: '야가 야가 서울가드만 고마 말투가 서울아가씨가 다됐네 간지럽구로.',
    retry: '상인이 못 알아들었어요. 한 번 더 대구 억양으로 말해보자.'
  },
  {
    id: 'bonus',
    name: '컵볶이 값 깎기',
    short: 'BONUS',
    background: 'assets/images/daegu-bonus-scene.png',
    line: '아지매, 이거 오백원만 깎아주이소. 오천원밖에 없는데예?',
    setup: '엄마가 준 오천원으로 컵볶이를 사려 한다. 오백원만 깎아 달라고 부탁해보자.',
    success: '아이고, 말은 야무지게 잘하네. 오백원 깎아주께!',
    fail: '오백원 깎아달라 카는 기 그리 어렵나?',
    retry: '아지매가 못 알아들었나 봐. 정중하게 한 번 더 부탁해보자.'
  },
  {
    id: 'stage3',
    name: '막창골목 이모님',
    short: 'STAGE 03',
    startImage: 'assets/images/daegu-stage3-start.png',
    background: 'assets/images/daegu-stage3-scene.png',
     firstFailBackground: 'assets/images/stage3-fail.jpg',
  successBackground: 'assets/images/stage3-success.jpg',
  failResultImage: 'assets/images/stage3-fail-result.png',
    line: '이모님, 파재래기 조금만 더 주이소. 너무 맛있네예!',
    setup: '막창골목 단골집에서 파재래기를 더 달라고 부탁해보자.',
    success: '아이고, 더 갖다 줄 테니 맛있게 무라!',
    fail: '파재래기 더 달라는 말도 와 이리 어렵노?',
    retry: '이모님께 다시 한번 부탁해보자.'
  },
  {
    id: 'stage4',
    name: '동성로에서 만난 언니',
    short: 'STAGE 04',
    startImage: 'assets/images/daegu-stage4-start.png',
    background: 'assets/images/daegu-stage4-scene.png',
       firstFailBackground: 'assets/images/stage4-fail.jpg',
  successBackground: 'assets/images/stage4-success (2).jpg',
  failResultImage: 'assets/images/success 4-fail-result.jpg',
    line: '언니야, 라이온즈 파크 갈라카는데\n어느 쪽으로 가야 됩니꺼?',
    setup: '라이온즈 파크로 가는 길을 헷갈렸다. 지나가던 언니에게 길을 물어보자.',
    success: '저짝으로 쭉 가면 된다. 야구 재밌게 보고 온나!',
    fail: '서울말 쓰는 거 보이 대구 사람은 아닌갑네.',
    retry: '언니가 못 알아들었나 봐. 대구 말투로 다시 물어보자.'
  }
];
