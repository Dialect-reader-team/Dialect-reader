import { BUSAN_REFERENCE_FILES, BUSAN_STAGES, DAEGU_REFERENCE_FILES, GAME_CONFIG, STAGES } from './src/data/game-data.js';
import { AudioService } from './src/services/audio-service.js';
import { ScoringService } from './src/services/scoring-service.js';
import { drawComparison as renderComparisonChart, drawLiveChart as renderLiveChart } from './src/ui/audio-chart.js';

(() => {
  'use strict';

  const $ = (selector) => document.querySelector(selector);
  const app = $('#app');
  const GAME_CAL = GAME_CONFIG.calibration;
  const BONUS = 2;
  const PASS_SCORE = GAME_CONFIG.passScore ?? GAME_CAL.passScore ?? 75;
  const BONUS_ENTRY_FAILURE_LIMIT = 2;
  const BONUS_FAILURE_DISCOUNT = 2;
  const BONUS_PASS_SCORE = GAME_CONFIG.bonusPassScore ?? 85;
  const DAEGU_PREVIEW_SPEAKER = 3;
  const REFERENCE_PLAYBACK_BOOST_DB = 20 * Math.log10(2);
  // countdown.mp3에서 마지막 시작음이 들리기 시작하는 지점입니다.
  const COUNTDOWN_START_CUE_SECONDS = 3.05;
  const passScoreFor = (index) =>
    index === BONUS ? BONUS_PASS_SCORE : PASS_SCORE;
  const audio = new AudioService();
  let activeMode = 'daegu';
  let stages = STAGES;
  let scoring;

  // UX 효과음은 프로젝트 assets/audio/sfx 폴더의 파일을 사용합니다.
  const countdownSound = new Audio(new URL('./assets/audio/sfx/countdown.mp3', import.meta.url));
  const typingSound = new Audio(new URL('./assets/audio/sfx/typing_.mp3', import.meta.url));
  const retrySound = new Audio(new URL('./assets/audio/sfx/retry.mp3', import.meta.url));
  const failSound = new Audio(new URL('./assets/audio/sfx/fail.mp3', import.meta.url));
  const correctSound = new Audio(new URL('./assets/audio/sfx/correct.mp3', import.meta.url));
  const missionCompleteSound = new Audio(new URL('./assets/audio/sfx/mission-complete.mp3', import.meta.url));

  const daeguBgm = new Audio(
    new URL('./assets/audio/sfx/bgm/daegu-mode-bgm.mp3', import.meta.url)
  );
  const bonusBgm = new Audio(
    new URL('./assets/audio/sfx/bgm/bonus-stage-bgm.mp3', import.meta.url)
  );
  const busanBgm = new Audio(
  new URL('./assets/audio/sfx/bgm/busan mode bgm.mp3', import.meta.url)
);

  [daeguBgm, bonusBgm, busanBgm].forEach((bgm) => {
    bgm.loop = true;
    bgm.volume = 0.22;
    bgm.preload = 'auto';
  });

  let currentBgm = null;
  countdownSound.preload = 'auto';
  typingSound.preload = 'auto';
  typingSound.loop = true;
  let typingSoundStarted = false;
  retrySound.preload = 'auto';
  failSound.preload = 'auto';
  correctSound.preload = 'auto';
  missionCompleteSound.preload = 'auto';

  function playEffect(sound) {
    sound.currentTime = 0;
    sound.play().catch((error) => console.warn('효과음을 재생하지 못했습니다.', error));
  }
  function syncBgm() {
    // 첫 모드 선택 화면에서는 음악을 끕니다.
    if (view === 'home') {
      [daeguBgm, bonusBgm, busanBgm].forEach((bgm) => {
        bgm.pause();
        bgm.currentTime = 0;
      });
      currentBgm = null;
      return;
    }
    // stageIndex는 0부터 시작하므로 보너스 스테이지는 2입니다.
 const target = stageIndex === 2
  ? bonusBgm
  : isBusan()
    ? busanBgm
    : daeguBgm;
    //녹음중에는 BGM을 멈춥니다.
    const pauseForRecording = recording;
    if (currentBgm !== target) {
      currentBgm?.pause();
      target.currentTime = 0;
      currentBgm = target;
    }

    if (pauseForRecording) {
      target.pause();
      return;
    }

    if (target.paused) {
      target.play().catch((error) => {
        console.warn('배경 음악을 재생하지 못했습니다.', error);
      });
    }
  }

  function startTypingSound() {
    if (typingSoundStarted) return;
    typingSoundStarted = true;
    typingSound.currentTime = 0;
    typingSound.play().catch((error) => console.warn('키보드 효과음을 재생하지 못했습니다.', error));
  }

  function stopTypingSound() {
    if (!typingSoundStarted) return;
    typingSound.pause();
    typingSound.currentTime = 0;
    typingSoundStarted = false;
  }

  let view = 'home';
  let stageIndex = 0;
  let stageFailures = stages.map(() => 0);
  let bonusOutcome = 'skipped';
  let result = null;
  let referenceSource = null;
  let recording = false;
  let recordingSeconds = 4;
  let countdownValue = 0;
  let livePitch = [];
  let recordTimer = null;
  let countdownFrame = null;
  let recordingRequestId = 0;
  let recordingStartedAt = 0;
  let errorMessage = '';
  let introTypingTimer = null;
  let handleDialogueKey = null;

  const esc = (value) => String(value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const stage = () => stages[stageIndex];
  const isBusan = () => activeMode === 'busan';
  const earlyFailures = () => stageFailures[0] + stageFailures[1];
  const scorePassThreshold = () => isBusan()
    ? stage().passScore ?? (stageIndex === BONUS ? BONUS_PASS_SCORE : PASS_SCORE)
    : passScoreFor(stageIndex);

  function selectMode(mode) {
    activeMode = mode;
    stages = mode === 'busan' ? BUSAN_STAGES : STAGES;
    resetJourney();
    view = 'title';
    render();
  }

  function scoringForStage() {
    const { id } = stage();
    const files = isBusan()
      ? BUSAN_REFERENCE_FILES[id.replace(/^busan-/, '')]
      : DAEGU_REFERENCE_FILES[id];
    if (scoring?.referenceFiles !== files) {
      scoring = new ScoringService(audio, files, GAME_CAL);
    }
    return scoring;
  }

  function render() {
    window.clearTimeout(introTypingTimer);
    stopTypingSound();
    handleDialogueKey = null;
    syncBgm();
    if (view === 'home') return renderHome();
    if (view === 'title') return renderTitle();
    if (view === 'stageStart') return renderStageStart();
    if (view === 'intro') return renderNarrativeIntro();
    if (view === 'play') return renderPlay();
    if (view === 'analyzing') return renderAnalyzing();
    if (view === 'result') return renderResult();
    if (view === 'resultReveal') return renderResult();
    if (view === 'resultDialogue') return renderResultDialogue();
    if (view === 'failDialogue') return renderFailDialogue();
    if (view === 'failResult') return renderFailResult();
    if (view === 'complete') return renderComplete();
  }

  function renderHome() {
    app.innerHTML = `
      <section class="screen paper-screen" style="--scene-bg:url('assets/images/main.png')" aria-label="게임 모드 선택">
        <button class="home-hit daegu" id="chooseDaegu" aria-label="대구 모드 선택"></button>
        <button class="home-hit busan" id="chooseBusan" aria-label="부산 모드 선택"></button>
        <div class="home-hint">대구 또는 부산 모드를 선택하세요</div>
      </section>`;
    $('#chooseDaegu').addEventListener('click', () => selectMode('daegu'));
    $('#chooseBusan').addEventListener('click', () => selectMode('busan'));
  }

  // 상단 나가기가 없던 화면(타이틀, 인트로, 스테이지 시작, 실패 결과, 엔딩)에 같은 버튼을 띄웁니다.
  const cornerExit = () => '<button class="back-btn corner-exit" id="leaveGame">← 나가기</button>';
  const bindCornerExit = () => $('#leaveGame').addEventListener('click', restart);

  function renderTitle() {
    app.innerHTML = `
      <section class="screen title-screen" style="--scene-bg:url('${stage().startImage}')">
        ${cornerExit()}
        <div class="title-actions dialogue-reveal">
          <p>${isBusan() ? '부산 모드 · 1~4스테이지 + 보너스 미션' : '대구 모드 · 1~4스테이지 + 보너스 미션'}</p>
          <button class="btn primary" id="beginGame">${isBusan() ? '부산 여행 시작하기' : '대구 여행 시작하기'}</button>
          <button class="btn" id="titleBack">돌아가기</button>
        </div>
      </section>`;
    $('#beginGame').addEventListener('click', () => {
      view = 'intro'; render();
    });
    $('#titleBack').addEventListener('click', () => { view = 'home'; render(); });
    bindCornerExit();
  }

  function renderStageStart() {
    const selectedStage = stage();
    const isDaeguMarket = !isBusan() && stageIndex === 1;
    const label = isDaeguMarket ? '서문시장 가게 아저씨' : selectedStage.name;
    const startLabel = isDaeguMarket ? '시장으로 이동하기' : '이야기 시작하기';
    app.innerHTML = `
      <section class="screen poster-screen" style="--poster-bg:url('${selectedStage.startImage}')" aria-label="${selectedStage.short} 시작">
        ${cornerExit()}
        <div class="poster-actions">
          <p><strong>${selectedStage.short}</strong><span>${esc(label)}</span></p>
          <button class="btn primary" id="startNextStage">${startLabel} <span aria-hidden="true">▶</span></button>
        </div>
      </section>`;
    $('#startNextStage').addEventListener('click', () => {
      view = 'intro';
      render();
    });
    bindCornerExit();
  }

  function renderNarrativeIntro() {
    const currentStage = stage();
    const { background, name, introLines: lines } = currentStage;
    const selectors = lines.map((_, index) => `#narrativeLine${index + 1}`);
    app.innerHTML = `
      <section class="screen intro-screen" style="--scene-bg:url('${background}')" aria-label="${esc(name)} 장면 소개">
        ${cornerExit()}
        <div class="intro-dialogue dialogue-reveal">
          <div class="intro-text" aria-live="polite">
            ${lines.map((_, index) => `<p id="narrativeLine${index + 1}" class="intro-line"></p>`).join('')}
          </div>
          <button class="intro-next" id="narrativeNext" disabled aria-label="녹음 화면으로 이동">다음 <span aria-hidden="true">▶</span></button>
        </div>
      </section>`;
    $('#narrativeNext').addEventListener('click', () => {
      view = 'play';
      render();

      const status = $('#statusMsg');
      scoringForStage().loadReferences().catch((error) => {
        if (!status.isConnected) return;
        errorMessage = error.message;
        status.textContent = errorMessage;
      });
    });
    bindCornerExit();
    typeLines(lines, selectors, '#narrativeNext');
  }

  function typeLines(lines, selectors, buttonSelector) {
    const elements = selectors.map((selector) => $(selector));
    const nextButton = $(buttonSelector);
    const characters = lines.map((line) => Array.from(line));
    let lineIndex = 0;
    let charIndex = 0;

    function finishTyping() {
      window.clearTimeout(introTypingTimer);
      stopTypingSound();
      elements.forEach((element, index) => { element.textContent = lines[index]; });
      elements.at(-1).classList.add('done');
      nextButton.disabled = false;
      nextButton.classList.add('ready');
    }

    handleDialogueKey = (event) => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      if (event.defaultPrevented || event.isComposing || event.altKey || event.ctrlKey || event.metaKey) return;
      const focusedButton = event.target?.closest?.('button');
      if (focusedButton && focusedButton !== nextButton) return;
      event.preventDefault();
      if (event.repeat) return;
      if (nextButton.disabled) finishTyping();
      else nextButton.click();
    };

    function typeNext() {
      const chars = characters[lineIndex];
      if (charIndex < chars.length) {
        startTypingSound();
        elements[lineIndex].textContent += chars[charIndex++];
        introTypingTimer = window.setTimeout(typeNext, 48);
      } else if (lineIndex < lines.length - 1) {
        lineIndex++;
        charIndex = 0;
        introTypingTimer = window.setTimeout(typeNext, 220);
      } else {
        finishTyping();
      }
    }
    typeNext();
  }

  function header() {
    const { failures } = failureTotals();
    return `<header class="hud">
      <div class="hud-left"><button class="back-btn" id="leaveGame">← 나가기</button><span class="stage-chip"><span class="stage-chip-text">${stage().short}</span></span></div>
      <div class="progress-track" aria-label="${stages.length}개 미션 중 ${stageIndex + 1}번째">${stages.map((_, index) => `<span class="${index <= stageIndex ? 'on' : ''}"></span>`).join('')}</div>
      <span class="pill">누적 실패 ${failures}회</span>
    </header>`;
  }

  function renderPlay() {
    const s = stage();
    const recordingInProgress = recording || countdownValue > 0;
    app.innerHTML = `
      <section class="screen game-scene" style="--scene-bg:url('${s.recordBackground || s.background}')">
        ${header()}
        <div class="scene-content">
          <div class="story-tag">${isBusan() ? '부산' : '대구'} 모드 · ${s.short}</div>
          <section class="dialogue-panel play-panel dialogue-reveal">
            <div class="play-story">
            <div class="eyebrow">${esc(s.name)}</div>
            <h1>현지인처럼 말해보기</h1>
            <p class="setup">${esc(s.setup)}</p>
            <div class="speaker">내 대사</div>
            <p class="player-line">“${esc(s.line)}”</p>
        <div class="control-row">
        <button class="btn" id="listenRef" ${recordingInProgress ? 'disabled' : ''}>▶ 기준 음성 듣기</button>
        <button class="btn primary" id="recordBtn" ${recordingInProgress ? 'disabled' : ''}>● 녹음하기</button>
        <button class="btn" id="stopRecordBtn" ${recording ? '' : 'disabled'}>■ 녹음 중지</button>
            </div>
            </div>
            <div class="play-record">
            <div class="record-top"><strong>녹음 미리보기</strong><span id="timeLabel">대사 길이에 맞춰 약 ${recordingSeconds}초</span></div>
            <div class="meter" aria-hidden="true"><i id="recordMeter"></i></div>
            <div class="chart-wrap"><div class="chart-label">마이크 입력 흐름 · 결과 화면에서 기준 억양과 비교</div><canvas id="liveChart" width="900" height="360"></canvas></div>
            <p class="status" id="statusMsg" role="status">${errorMessage ? esc(errorMessage) : '기준 음성을 듣고 마이크 버튼을 눌러 대사를 말해보세요.'}</p>
            </div>
          </section>
        </div>
        ${countdownValue > 0 ? `<div class="countdown-layer"><div class="countdown-number" key="${countdownValue}">${countdownValue}</div></div>` : ''}
      </section>`;
    $('#leaveGame').addEventListener('click', () => { stopReference(); stopActiveRecording(); view = 'home'; render(); });
    $('#listenRef').addEventListener('click', playReference);
    $('#recordBtn').addEventListener('click', requestRecording);
    $('#stopRecordBtn').addEventListener('click', stopAndAnalyze);
    renderLiveChart($('#liveChart'), livePitch);
  }

  function renderAnalyzing() {
    app.innerHTML = `
     <section class="screen game-scene" style="--scene-bg:url('${stage().recordBackground || stage().background}')">
        ${header()}
        <div class="scene-content"><section class="dialogue-panel" style="text-align:center;padding:52px 20px">
          <div class="spinner" aria-hidden="true"></div><div class="eyebrow">ANALYZING</div>
          <h1>억양을 분석하고 있어요</h1><p class="setup">피치 흐름을 기준 음성과 비교하는 중입니다.</p>
        </section></div>
      </section>`;
    $('#leaveGame').addEventListener('click', () => { view = 'home'; render(); });
  }

  function renderResult() {
    const s = stage();
    const requiredScore = scorePassThreshold();
    const passed = result.score >= requiredScore;
    if (!passed) { view = 'failDialogue'; return renderFailDialogue(); }
    const reference = result.references[result.refIndex]?.contour;
    const nextLabels = ['스테이지 2로', '보너스 미션으로', '스테이지 3으로', '스테이지 4로', '최종 결과 보기'];
    if (stageIndex === 1 && !bonusUnlocked()) {
      nextLabels[1] = '스테이지 3으로';
    }
    if (view !== 'resultReveal') {
      view = 'resultDialogue';
      return renderResultDialogue();
    }
    app.innerHTML = `
      <section class="screen result-screen game-scene" style="--scene-bg:url('${s.successBackground || s.background}')">
        ${header()}
        <div class="result-chart-card">
          <div class="chart-label">내 억양과 기준 음성</div>
          <canvas id="resultChart" width="900" height="150"></canvas>
        </div>
        <div class="result-layout"><section class="dialogue-panel dialogue-reveal">
          <div class="eyebrow">${esc(s.short)} RESULT</div>
          <div class="result-card"><div><div class="score">${result.score}<small>점</small></div><p class="small">기준선 ${requiredScore}점 · 억양 흐름 유사도</p></div><div class="badge ${passed ? 'pass' : 'fail'}">${passed ? '통과' : '재도전 필요'}</div></div>
          <div class="control-row" style="margin-top:18px">
            <button class="btn primary" id="continueBtn">${nextLabels[stageIndex]} <span aria-hidden="true">▶</span></button>
          </div>
        </section></div>
      </section>`;
    $('#leaveGame').addEventListener('click', () => { view = 'home'; render(); });
    $('#continueBtn').addEventListener('click', continueAfterPass);
    renderComparisonChart($('#resultChart'), reference, result.user.contour);
  }

  function renderResultDialogue() {
    const s = stage();
    app.innerHTML = `
      <section class="screen result-screen game-scene" style="--scene-bg:url('${s.successBackground || s.background}')">
        ${header()}
        <div class="intro-dialogue result-dialogue dialogue-reveal">
          <div class="intro-text" aria-live="polite">
            <div class="speaker">${isBusan() ? esc(s.actor) : '현지인'}</div>
            <p id="resultReply" class="intro-line"></p>
          </div>
          <button class="intro-next" id="showScoreBtn" disabled>다음 <span aria-hidden="true">▶</span></button>
        </div>
      </section>`;
    retrySound.pause();
    retrySound.currentTime = 0;
    failSound.pause();
    failSound.currentTime = 0;
    playEffect(correctSound);
    $('#leaveGame').addEventListener('click', () => { view = 'home'; render(); });
    $('#showScoreBtn').addEventListener('click', () => { view = 'resultReveal'; render(); });
    typeLines([s.success], ['#resultReply'], '#showScoreBtn');
  }
  function renderFailDialogue() {
    const s = stage();
    const isBonus = stageIndex === BONUS;

    playEffect(retrySound);

    app.innerHTML = `
    <section class="screen result-screen game-scene" style="--scene-bg:url('${s.failBackground || s.background}')">
      ${header()}
      <div class="intro-dialogue result-dialogue dialogue-reveal">
        <div class="intro-text" aria-live="polite">
          <div class="speaker">${isBusan() ? esc(s.actor) : '현지인'}</div>
          <p id="failReply" class="intro-line"></p>
        </div>
        <button class="intro-next" id="failNext" disabled>다음 <span aria-hidden="true">▶</span></button>
      </div>
    </section>`;

    $('#leaveGame').addEventListener('click', () => {
      view = 'home';
      render();
    });

    $('#failNext').addEventListener('click', () => {
      if (isBonus) {
        goToStage(BONUS + 1);
        return;
      }
      view = 'failResult';
      render();
    });
    typeLines([s.fail], ['#failReply'], '#failNext');
  }

  function renderFailResult() {
    const s = stage();
    const message = s.retry || '대사를 한 번 더 말해보세요.';
    app.innerHTML = `
      <section class="screen poster-screen" style="--poster-bg:url('${s.failResultImage}')" aria-label="${s.short} 실패 결과">
        ${cornerExit()}
        <div class="poster-actions result-actions">
          <p><strong>${s.short} · ${result.score}점</strong><span>${esc(message)}</span></p>
          <div class="failure-actions">
            <button class="btn" id="retryBtn">재도전 <span aria-hidden="true">↻</span></button>
            <button class="btn" id="homeBtn">홈으로 돌아가기 <span aria-hidden="true">⌂</span></button>
          </div>
        </div>
      </section>`;
    retrySound.pause();
    retrySound.currentTime = 0;
    playEffect(failSound);
    $('#retryBtn').addEventListener('click', () => {
      result = null;
      errorMessage = '';
      livePitch = [];
      view = 'play';
      render();
    });
    $('#homeBtn').addEventListener('click', restart);
    bindCornerExit();
  }

  function completionImage(failures) {
    if (failures >= 8) return stages[0].failResultImage;
    if (failures >= 6) return stages[1].failResultImage;
    if (failures >= 4) return stages[BONUS + 1].failResultImage;

    const prefix = isBusan() ? 'b' : 'd';
    const rank = failures <= 2 ? 2 : 1;
    return `assets/images/${prefix}_s4_success_result${rank}.png`;
  }

  function failureTotals() {
    const bonusPassed = bonusOutcome === 'passed';
    const deduction = bonusPassed ? Math.min(BONUS_FAILURE_DISCOUNT, earlyFailures()) : 0;
    const failures = stageFailures.reduce((total, count) => total + count, 0) - deduction;
    return { failures, deduction };
  }

  function renderComplete() {
    const region = isBusan() ? '부산' : '대구';
    const regularFailures = stageFailures.filter((_, index) => index !== BONUS);
    const { failures, deduction } = failureTotals();
    const bonusStatus = { passed: '통과', failed: '미통과', skipped: '미진입' }[bonusOutcome];
    const deductionText = bonusOutcome === 'passed' && deduction < BONUS_FAILURE_DISCOUNT
      ? `최대 ${BONUS_FAILURE_DISCOUNT}회 차감 (적용 ${deduction}회)`
      : `${deduction}회 차감`;
    const stageSummary = regularFailures.map((count, index) => `스테이지 ${index + 1} 실패 ${count}회`).join(' · ');
    app.innerHTML = `
      <section class="screen poster-screen" style="--poster-bg:url('${completionImage(failures)}')" aria-label="${region} 미션 최종 결과">
        ${cornerExit()}
        <div class="poster-actions complete-actions">
          <p>
            <strong>${region} 여정 완료 · 총 실패 카운트 ${failures}회</strong>
            <span>보너스 ${bonusStatus} · ${deductionText}</span>
            <span>${stageSummary}</span>
          </p>
          <button class="btn primary" id="homeBtn">홈으로 돌아가기 <span aria-hidden="true">⌂</span></button>
        </div>
      </section>`;
    playEffect(missionCompleteSound);
    $('#homeBtn').addEventListener('click', restart);
    bindCornerExit();
  }

  function continueAfterPass() {
    if (stageIndex === stages.length - 1) {
      view = 'complete';
      render();
      return;
    }
    const nextIndex = stageIndex === 1 && !bonusUnlocked() ? BONUS + 1 : stageIndex + 1;
    goToStage(nextIndex);
  }

  function goToStage(index) {
    stageIndex = index;
    result = null;
    livePitch = [];
    errorMessage = '';
    view = 'stageStart';
    render();
  }

  function bonusUnlocked() {
    return earlyFailures() <= BONUS_ENTRY_FAILURE_LIMIT;
  }
  async function playReference(event) {
    if (recording || countdownValue > 0) return;
    const button = event.currentTarget;
    button.disabled = true;
    stopReference();
    try {
      const stageScoring = scoringForStage();
      const gainDb = (stage().referencePlaybackGainDb ?? 0) + REFERENCE_PLAYBACK_BOOST_DB;
      const buffer = isBusan()
        ? (await stageScoring.loadReferences())[0].buffer
        : await audio.loadBuffer(stageScoring.referenceFiles[DAEGU_PREVIEW_SPEAKER - 1]);
      if (!button.isConnected) return;
      const source = await audio.playBuffer(buffer, gainDb);
      if (!button.isConnected) {
        source.stop();
        return;
      }
      referenceSource = source;
      button.textContent = '♫ 기준 음성 재생 중';
      source.addEventListener('ended', () => {
        if (referenceSource !== source) return;
        referenceSource = null;
        button.textContent = '▶ 기준 음성 듣기';
      }, { once: true });
    } catch (error) {
      if (!button.isConnected) return;
      errorMessage = error.message;
      $('#statusMsg').textContent = errorMessage;
    } finally {
      button.disabled = false;
    }
  }

  function stopReference() {
    audio.stopPlayback();
    referenceSource = null;
  }

  async function requestRecording(event) {
    if (recording || countdownValue > 0) return;
    const button = event.currentTarget;
    button.disabled = true;
    const requestId = ++recordingRequestId;
    errorMessage = '';
    try {
      // 마이크 권한부터 요청합니다. 기준 음성 로딩은 녹음 시작을 막지 않습니다.
      await audio.requestMicrophone();
      if (requestId !== recordingRequestId) return;
      startCountdown(requestId);
    } catch (error) {
      if (requestId !== recordingRequestId) return;
      errorMessage = !navigator.mediaDevices?.getUserMedia
        ? '이 브라우저는 마이크 녹음을 지원하지 않습니다. Chrome 또는 Edge에서 localhost로 열어주세요.'
        : error.name === 'NotAllowedError' ? '마이크 권한이 필요합니다. 브라우저 주소창의 권한을 허용하고 다시 눌러주세요.'
          : error.message || '마이크를 시작하지 못했습니다.';
      const status = $('#statusMsg'); if (status) status.textContent = errorMessage;
      audio.cancelRecording();
    } finally {
      button.disabled = false;
    }
  }

  function startCountdown(requestId) {
    stopReference();

    recordingSeconds = Math.min(
      8,
      Math.max(4, Math.ceil(Array.from(stage().line).length / 5))
    );

    countdownValue = 3;
    render();

    let silentStart = null;
    countdownSound.currentTime = 0;
    countdownSound.play().catch((error) => {
      if (requestId !== recordingRequestId) return;
      console.warn('카운트다운 소리를 재생하지 못했습니다.', error);
      silentStart = performance.now();
    });

    function tick(now) {
      if (requestId !== recordingRequestId) return;
      const elapsed = silentStart === null ? countdownSound.currentTime : (now - silentStart) / 1000;
      const remaining = COUNTDOWN_START_CUE_SECONDS - elapsed;
      if (remaining <= 0) {
        countdownFrame = null;
        countdownValue = 0;
        beginRecording();
        return;
      }

      const nextValue = Math.min(3, Math.ceil(remaining));
      if (nextValue !== countdownValue) {
        countdownValue = nextValue;
        render();
      }
      countdownFrame = requestAnimationFrame(tick);
    }

    countdownFrame = requestAnimationFrame(tick);
  }

  async function beginRecording() {
    currentBgm?.pause();
    livePitch = [];
    try {
      await audio.startRecording((waveform) => {
        let energy = 0;
        for (const sample of waveform) energy += Math.abs((sample - 128) / 128);
        livePitch.push(Math.min(1, energy / waveform.length * 5));
        if (view === 'play' && recording) renderLiveChart($('#liveChart'), livePitch);
      });
      recording = true; recordingStartedAt = Date.now();
      view = 'play'; render();
      const status = $('#statusMsg'); if (status) status.textContent = '녹음 중이에요. 문장을 자연스럽게 말해보세요.';
      updateRecordMeter();
      recordTimer = window.setTimeout(stopAndAnalyze, recordingSeconds * 1000);
    } catch (error) {
      audio.cancelRecording(); errorMessage = error.message || '녹음을 시작하지 못했습니다.'; view = 'play'; render();
    }
  }

  function updateRecordMeter() {
    if (!recording) return;
    const elapsed = (Date.now() - recordingStartedAt) / 1000;
    const progress = Math.min(1, elapsed / recordingSeconds);
    const fill = $('#recordMeter'); if (fill) fill.style.width = `${progress * 100}%`;
    const label = $('#timeLabel'); if (label) label.textContent = `남은 시간 ${Math.max(0, Math.ceil(recordingSeconds - elapsed))}초`;
    requestAnimationFrame(updateRecordMeter);
  }

  async function stopAndAnalyze() {
    if (!recording) return;
    recording = false;
    countdownSound.pause();
    if (recordTimer) window.clearTimeout(recordTimer);
    recordTimer = null;
    const stageScoring = scoringForStage();
    view = 'analyzing'; render();
    const analyzingScreen = app.firstElementChild;
    try {
      const blob = await audio.stopRecording();
      if (!blob.size) throw new Error('녹음 데이터가 비어 있어요. 마이크 권한과 입력 장치를 확인한 뒤 다시 시도해주세요.');
      const scored = await stageScoring.scoreBlob(blob);
      if (!analyzingScreen.isConnected) return;
      const appliedScore = !isBusan() && stageIndex === 1
        ? { ...scored, score: Math.min(100, scored.score + 5) }
        : scored;
      result = appliedScore;
      const passed = appliedScore.score >= scorePassThreshold();
      if (stageIndex === BONUS) {
        bonusOutcome = passed ? 'passed' : 'failed';
      } else if (!passed) {
        stageFailures[stageIndex] += 1;
      }
      view = 'result'; render();
    } catch (error) {
      if (!analyzingScreen.isConnected) return;
      errorMessage = error.message || '음성을 분석하지 못했습니다.';
      view = 'play'; render();
      const status = $('#statusMsg'); if (status) status.textContent = `${errorMessage} 녹음을 다시 시작할 수 있어요.`;
    }
  }

  function stopActiveRecording() {
    recordingRequestId++;
    if (countdownFrame !== null) cancelAnimationFrame(countdownFrame);
    countdownFrame = null;
    countdownValue = 0;
    countdownSound.pause();
    recording = false;
    if (recordTimer) window.clearTimeout(recordTimer);
    audio.cancelRecording();
  }

  function toast(message) {
    const old = $('.toast'); old?.remove();
    const node = document.createElement('div'); node.className = 'toast'; node.textContent = message; document.body.append(node);
    window.setTimeout(() => node.remove(), 2600);
  }

  function resetJourney() {
    stageIndex = 0;
    stageFailures = stages.map(() => 0);
    bonusOutcome = 'skipped';
    result = null;
    livePitch = [];
    errorMessage = '';
  }

  function restart() {
    stopReference(); stopActiveRecording();
    resetJourney();
    view = 'home';
    render();
  }

  // ===== 과제전용 자동 리셋 =====
  // 클릭이나 키보드 입력이 IDLE_RESET_SECONDS 동안 없으면 홈 화면으로 돌아갑니다.
  // 녹음, 카운트다운, 분석, 기준 음성 재생 중에는 시간을 세지 않습니다.
  const IDLE_RESET_SECONDS = 30;
  const IDLE_WARNING_SECONDS = 10;
  let lastActivityAt = Date.now();

  function idlePaused() {
    return view === 'home' || view === 'analyzing' || recording || countdownValue > 0 || referenceSource !== null;
  }

  function hideIdleNotice() {
    $('.idle-toast')?.remove();
  }

  function markActivity() {
    lastActivityAt = Date.now();
    hideIdleNotice();
  }

  function checkIdle() {
    if (idlePaused()) {
      markActivity();
      return;
    }
    const remaining = IDLE_RESET_SECONDS - Math.floor((Date.now() - lastActivityAt) / 1000);
    if (remaining <= 0) {
      markActivity();
      restart();
      return;
    }
    if (remaining <= IDLE_WARNING_SECONDS) {
      let notice = $('.idle-toast');
      if (!notice) {
        notice = document.createElement('div');
        notice.className = 'toast idle-toast';
        notice.setAttribute('role', 'status');
        document.body.append(notice);
      }
      notice.textContent = `${remaining}초 뒤 처음 화면으로 돌아가요`;
    }
  }

  ['pointerdown', 'keydown'].forEach((type) => document.addEventListener(type, markActivity, true));
  window.setInterval(checkIdle, 1000);

  document.addEventListener('keydown', (event) => handleDialogueKey?.(event));
  render();
})();
