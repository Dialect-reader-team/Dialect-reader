export const GAME_CONFIG = {
  passScore: 75,
  calibration: { ...window.REVISED.GAME_CAL, passScore: 75 }
};

// 기준 음성 듣기의 음량을 같은 스테이지의 부산 음성에 맞춥니다.
export const STAGES = [
  {
    id: 'stage1',
    referencePlaybackGainDb: 12,
    name: '대구역에서 엄마 마중',
    short: 'STAGE 01',
    startImage: 'assets/images/d_s1_title.png',
    background: 'assets/images/d_s1_scene.png',
    successBackground: 'assets/images/d_s1_success.png',
    failBackground: 'assets/images/d_s1_fail.png',
    failResultImage: 'assets/images/d_s1_fail_result.png',
    introLines: [
      '오랜만에 고향 대구 도착!',
      '대구역에 내려보니 엄마가 마중을 나와계신다. 인사해볼까?'
    ],
    line: '마이 기다맀나? 가방 내 도',
    setup: '대구역에 도착한 딸. 오랜만에 만난 엄마에게 자연스럽게 말을 건네보자.',
    success: '언지 개안타 그래 입고 니 안덥겠나?',
    fail: '니 먼데 남사시럽구로 짐 서울말 쓰나?',
    retry: '엄마가 못 알아들었나 봐. 한 번 더 또박또박 말해보자.'
  },
  {
    id: 'stage2',
    referencePlaybackGainDb: 8.5,
    name: '서문시장 상인',
    short: 'STAGE 02',
    startImage: 'assets/images/d_s2_title.png',
    background: 'assets/images/d_s2_scene.png',
    successBackground: 'assets/images/d_s2_success.png',
    failBackground: 'assets/images/d_s2_fail.png',
    failResultImage: 'assets/images/d_s2_fail_result.png',
    introLines: [
      '친구를 만나러 가는 길, 서문시장을 지나가게 됐다.',
      '엄마가 부탁한 반찬거리 심부름을 해볼까?',
      '어렸을 때 자주 왔던 단골 가게 아저씨에게 말을 걸어보자!'
    ],
    line: '아이씨! 억시 오랜만입니더\n요 오그락지랑 정구지 얼만교?',
    setup: '서문시장 반찬가게에 도착했다. 오그락지와 정구지 가격을 물어보자.',
    success: '맞나? 오처넌만 도.',
    fail: '야가 야가 서울가드만 고마 말투가 서울아가씨가 다됐네 간지럽구로.',
    retry: '상인이 못 알아들었어요. 한 번 더 대구 억양으로 말해보자.'
  },
  {
    id: 'bonus',
    referencePlaybackGainDb: 11.5,
    name: '컵볶이 값 깎기',
    short: 'BONUS',
    startImage: 'assets/images/d_sb_title.png',
    background: 'assets/images/d_sb_scene_nar.png',
    recordBackground: 'assets/images/d_sb_scene_rec.png',
    successBackground: 'assets/images/d_sb_success.png',
    failBackground: 'assets/images/d_sb_fail.png',
    introLines: [
      '엄마가 준 심부름값은 딱 오천원. 오랜만에 컵볶이가 하나 먹고 싶은데...',
      '어떻게 반찬값 오백원만 잘 깎아서 컵볶이를 먹어볼까?'
    ],
    line: '아이 지끼미 와이리 비싸짓는교\n오백원만 깎아주소',
    setup: '엄마가 준 오천원으로 컵볶이를 사려 한다. 오백원만 깎아 달라고 부탁해보자.',
    success: '마 내 기분이다 여 오백원!',
    fail: '야가 뭐라는기고 오그락지가 나온나~카면 뚝딱거리고 나오는줄아나 내 이거 팔아가 고마 인건비도 안나온다.',
    retry: '아지매가 못 알아들었나 봐. 정중하게 한 번 더 부탁해보자.'
  },
  {
    id: 'stage3',
    referencePlaybackGainDb: 11.7,
    name: '막창골목 이모님',
    short: 'STAGE 03',
    startImage: 'assets/images/d_s3_title.png',
    background: 'assets/images/d_s3_scene_nar.png',
    recordBackground: 'assets/images/d_s3_scene_rec.png',
    successBackground: 'assets/images/d_s3_success.png',
    failBackground: 'assets/images/d_s3_fail.png',
    failResultImage: 'assets/images/d_s3_fail_result.png',
    introLines: [
      '심부름을 마치고 친구랑 만나 막창골목에 왔다.',
      '이모님 파재래기는 너무 맛있어... 앗! 다 먹었네.',
      '...조금만 더 달라고 해볼까?'
    ],
    line: '이모 여 파재래기가 쪼까 모지란데예~',
    setup: '막창골목 단골집에서 파재래기를 더 달라고 부탁해보자.',
    success: '쪼매만 기다리라!',
    fail: '비루빡에 셀프라 써잇는기 안비나 아가 버르장머리가 없구로',
    retry: '이모님께 다시 한번 부탁해보자.'
  },
  {
    id: 'stage4',
    referencePlaybackGainDb: 6.9,
    name: '동성로에서 만난 언니',
    short: 'STAGE 04',
    startImage: 'assets/images/d_s4_title.png',
    background: 'assets/images/d_s4_scene.png',
    successBackground: 'assets/images/d_s4_success.png',
    failBackground: 'assets/images/d_s4_fail.png',
    failResultImage: 'assets/images/d_s4_fail_result.png',
    introLines: [
      '친구랑 헤어지고 야구를 보러 라이온즈 파크로 가는 길.',
      '오랜만에 왔더니 길이 헷갈리네... 앗, 저 언니는?'
    ],
    line: '어 언니야! 내다! 여 야구장 갈라믄\n어데로 가야되는지 아나?',
    setup: '라이온즈 파크로 가는 길을 헷갈렸다. 지나가던 언니에게 길을 물어보자.',
    success: '내도 짐 야구장 간다 따라온나',
    fail: '? 사람 잘못보셨고요, 저 교회다녀요',
    retry: '언니가 못 알아들었나 봐. 대구 말투로 다시 물어보자.'
  }
];

export const DAEGU_REFERENCE_FILES = Object.fromEntries(
  STAGES.map(({ id }) => [
    id,
    [1, 2, 3, 4].map((speaker) =>
      `assets/audio/references/daegu/daegu-${id}-speaker${speaker}.m4a`
    )
  ])
);

// 부산 음성 파일의 suffix는 대사 순서이며, 파일 앞 번호는 화자 번호입니다.
// _01~_05 = 1스테이지, 2스테이지, 보너스, 3스테이지, 4스테이지
const busanStageOrder = ['stage1', 'stage2', 'bonus', 'stage3', 'stage4'];
export const BUSAN_REFERENCE_FILES = Object.fromEntries(
  busanStageOrder.map((stageId, index) => [
    stageId,
    [1, 2, 3, 4].map((speaker) =>
      `assets/audio/references/busan/busan-${stageId}-speaker${speaker}.m4a`
    )
  ])
);

export const BUSAN_STAGES = [
  {
    id: 'busan-stage1',
    name: '부산역 택시기사',
    short: 'STAGE 01',
    actor: '택시기사',
    startImage: 'assets/images/b_s1_title.png',
    background: 'assets/images/b_s1_scene.png',
    successBackground: 'assets/images/b_s1_success.png',
    failBackground: 'assets/images/b_s1_fail.png',
    failResultImage: 'assets/images/b_s1_fail_result.png',
    introLines: [
      '드디어 부산에 도착! 자갈치 시장으로 가기 위해 택시를 탔다.',
      '...여긴가? 이쯤에서 세워달라고 해보자.'
    ],
    line: '아이씨예~ 여 좀 널짜주이소',
    setup: '부산역에서 택시를 탔다. 기사님께 목적지를 말해보자.',
    success: '알것십니더 삼처넌만 주이소',
    fail: '서울아가? 내 특별히 오처넌만 받것소.',
    failureEnding: '돈을 다 썼다…',
    rewardLabel: '택시비 −3,000원',
    walletChange: -3000,
    failureWallet: 0,
    passScore: 75
  },
  {
    id: 'busan-stage2',
    name: '자갈치시장 아지매',
    short: 'STAGE 02',
    actor: '자갈치시장 아지매',
    startImage: 'assets/images/b_s2_title.png',
    background: 'assets/images/b_s2_scene.png',
    successBackground: 'assets/images/b_s2_success.png',
    failBackground: 'assets/images/b_s2_fail.png',
    failResultImage: 'assets/images/b_s2_fail_result.png',
    introLines: [
      '자갈치시장에 들어서니 맛있는 것이 한가득...',
      '정말 맛있어 보이는 전집을 발견했다! 얼말까?'
    ],
    line: '계십니까 이 찌지미 얼마라예?',
    setup: '자갈치시장 아지매께 찌지미 가격을 여쭤보자.',
    success: '이처넌! 데파주까?',
    fail: '사처넌요.',
    failureEnding: '돈이 부족하다…',
    rewardLabel: '찌지미 −2,000원',
    walletChange: -2000,
    passScore: 75
  },
  {
    id: 'busan-bonus',
    name: '자갈치시장 아지매 보너스',
    short: 'BONUS',
    actor: '자갈치시장 아지매',
    startImage: 'assets/images/b_sb_title.png',
    background: 'assets/images/b_sb_scene_nar.png',
    recordBackground: 'assets/images/b_sb_scene_rec.png',
    successBackground: 'assets/images/b_sb_success.png',
    failBackground: 'assets/images/b_sb_fail.png',
    introLines: [
      '남은 돈은 딱 2000원! 부산시장에서 어묵을 못 먹고 갈 순 없는데...',
      '어떻게 찌지미를 오백원만 깎아서 오뎅값을 남겨볼 순 없을까?'
    ],
    line: '아이 누님요 오백원만 쪼매 깎아주이소',
    setup: '자갈치시장 아지매께 오백 원만 깎아달라고 부탁해보자.',
    success: '머스마가 애살이 많네~ 그라믄 그라까?',
    fail: '야가 뭐라는기고 니 여 암만 싸돌아댕기바라 이돈 주고 이런 찌지미 사물 수 있나',
    rewardLabel: '흥정 성공 · +500원',
    walletChange: 500,
    passScore: 85
  },
  {
    id: 'busan-stage3',
    name: '돼지국밥집 사장님',
    short: 'STAGE 03',
    actor: '국밥집 사장님',
    startImage: 'assets/images/b_s3_title.png',
    background: 'assets/images/b_s3_scene.png',
    successBackground: 'assets/images/b_s3_success.png',
    failBackground: 'assets/images/b_s3_fail.png',
    failResultImage: 'assets/images/b_s3_fail_result.png',
    introLines: [
      '부산하면 돼지국밥! 뜨끈한 돼지국밥이 나왔다.',
      '앗, 양념장이 모자라. 더 달라고 해보자.'
    ],
    line: '사장님 여 다데기 쫌만 더 주이소',
    setup: '돼지국밥집 사장님께 다데기를 조금 더 부탁해보자.',
    success: '오야 내 지금 간다이',
    fail: '다데기를 옇나 안옇나 가가가다 고마하고 대충 처무라',
    failureEnding: '사장님께 박대당하고 말았다…',
    rewardLabel: '다데기 추가',
    passScore: 75
  },
  {
    id: 'busan-stage4',
    name: '사직야구장 옆자리 아재',
    short: 'STAGE 04',
    actor: '옆자리 아재',
    startImage: 'assets/images/b_s4_title.png',
    background: 'assets/images/b_s4_scene.png',
    successBackground: 'assets/images/b_s4_success.png',
    failResultImage: 'assets/images/b_s4_fail_result.png',
    introLines: [
      '부산에 온 최종 목적... 사직구장에 왔다.',
      '뭘 마시면 좋을까? 옆자리 아저씨께 여쭤보자.'
    ],
    line: '행님요 여 블루베리스무디 개안습니까?',
    setup: '사직야구장 옆자리 아재께 블루베리스무디가 괜찮은지 물어보자.',
    success: '어어어 영 파이다 내 미숫가리 가 왔는데 그기나 쪼매 태아주까?',
    fail: '안캐도 어제 아래 오늘 다 말아무삐가 환장하겠는데 뭔 서울아가 부산아맹키로 사투리를 쓰고 앉아가. 니 오늘 내한테 말걸지 마라',
    failureEnding: '아재가 말을 끊고 자리를 떠났다…',
    passScore: 75
  }
];
