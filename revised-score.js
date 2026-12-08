// 사투리 억양 점수 계산 v3 (VoiceScope 수정본에 추가)
// 곡선 비교 + 변화량(오르내림 모양) 비교 + 음절 단위 비교를 합쳐서 채점
(function () {
// ===== 사투리 억양 점수 계산 (브라우저와 Node 공용) =====
// 1) 피치 추출: YIN + 적응형 무음 기준 + 튀는 값 제거 + 짧은 조각 제거
// 2) 정규화: 반음 단위, 각자 중앙값 기준 (목소리 톤 차이 제거, 높낮이 폭은 유지)
// 3) 비교: DTW로 박자를 맞춘 뒤 (a) 평균 차이 (b) 모양 상관 (c) 높낮이 폭 비율
// 4) 점수: 세 지표를 합친 거리 D를, 문장별로 조정한 기준점에 맞춰 0~100점으로 변환
//    (조정 전 기본값은 합성음 실험 기준이고, 실제 녹음으로 calibrate() 하면 75점이 통과 경계가 됨)

const VS = {};

VS.downsample = function (x, sr, target = 16000) {
  const f = Math.max(1, Math.round(sr / target));
  if (f === 1) return { x, sr };
  const n = Math.floor(x.length / f), y = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    let s = 0;
    for (let k = 0; k < f; k++) s += x[i * f + k];
    y[i] = s / f;
  }
  return { x: y, sr: sr / f };
};

VS.yinFrame = function (frame, sr, fmin, fmax, thresh) {
  const tauMin = Math.floor(sr / fmax);
  const tauMax = Math.min(Math.floor(sr / fmin), Math.floor(frame.length / 2));
  const W = frame.length - tauMax;
  const d = new Float32Array(tauMax + 1);
  for (let tau = 1; tau <= tauMax; tau++) {
    let s = 0;
    for (let j = 0; j < W; j++) { const df = frame[j] - frame[j + tau]; s += df * df; }
    d[tau] = s;
  }
  const c = new Float32Array(tauMax + 1);
  c[0] = 1;
  let run = 0;
  for (let tau = 1; tau <= tauMax; tau++) { run += d[tau]; c[tau] = run > 0 ? (d[tau] * tau) / run : 1; }
  let tau = -1;
  for (let t = tauMin; t <= tauMax; t++) {
    if (c[t] < thresh) { while (t + 1 <= tauMax && c[t + 1] < c[t]) t++; tau = t; break; }
  }
  if (tau < 0) {
    // 기준을 못 넘었어도 전체 최솟값이 충분히 낮으면 채택 (숨 섞인 소리, 압축된 녹음 대응)
    let best = tauMin;
    for (let t = tauMin; t <= tauMax; t++) if (c[t] < c[best]) best = t;
    if (c[best] < 0.45) tau = best; else return NaN;
  }
  let better = tau;
  if (tau > 1 && tau < tauMax) {
    const a = c[tau - 1], b = c[tau], g = c[tau + 1], den = a + g - 2 * b;
    if (den !== 0) better = tau + (a - g) / (2 * den);
  }
  return sr / better;
};

VS.percentile = function (arr, p) {
  if (!arr.length) return NaN;
  const s = [...arr].sort((a, b) => a - b);
  const i = (p / 100) * (s.length - 1), lo = Math.floor(i), hi = Math.ceil(i);
  return s[lo] + (s[hi] - s[lo]) * (i - lo);
};
VS.median = a => VS.percentile(a, 50);

// 모음 대역(300~2500Hz) 소리 크기: 음절(모음) 위치를 찾는 데 씀
VS.bandEnvelope = function (x, sr) {
  const bq = (f, q, hp) => {
    const w = 2 * Math.PI * f / sr, al = Math.sin(w) / (2 * q), c = Math.cos(w), a0 = 1 + al;
    const b = hp ? [(1 + c) / 2, -(1 + c), (1 + c) / 2] : [(1 - c) / 2, 1 - c, (1 - c) / 2];
    return [b[0] / a0, b[1] / a0, b[2] / a0, (-2 * c) / a0, (1 - al) / a0];
  };
  const run = (sig, k) => {
    const y = new Float32Array(sig.length);
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    for (let i = 0; i < sig.length; i++) { const v = k[0] * sig[i] + k[1] * x1 + k[2] * x2 - k[3] * y1 - k[4] * y2; x2 = x1; x1 = sig[i]; y2 = y1; y1 = v; y[i] = v; }
    return y;
  };
  return run(run(x, bq(300, 0.7, true)), bq(2500, 0.7, false));
};

VS.extractPitch = function (samples, sampleRate, opts = {}) {
  const fmin = opts.fmin || 60, fmax = opts.fmax || 600;
  const { x, sr } = VS.downsample(samples, sampleRate);
  const frameLen = Math.round(sr * 0.064), hop = Math.round(sr * 0.01);
  const rms = [], raw = [], band = [];
  const bx = VS.bandEnvelope(x, sr), bl = Math.round(sr * 0.03);
  for (let i = 0; i + frameLen <= x.length; i += hop) {
    const fr = x.subarray(i, i + frameLen);
    let e = 0;
    for (let k = 0; k < fr.length; k++) e += fr[k] * fr[k];
    rms.push(Math.sqrt(e / fr.length));
    let be = 0;
    for (let k = i; k < i + bl; k++) be += bx[k] * bx[k];
    band.push(Math.sqrt(be / bl));
    raw.push(VS.yinFrame(fr, sr, fmin, fmax, 0.15));
  }
  // 적응형 무음 기준: 배경 소음(하위 10%)보다 충분히 크고, 가장 큰 소리의 4% 이상
  const floor = Math.max(VS.percentile(rms, 10) * 3, VS.percentile(rms, 98) * 0.03, 1e-4);
  let f0 = raw.map((v, i) => (rms[i] > floor ? v : NaN));
  f0 = VS.fixOctaves(f0);
  f0 = VS.fixRunOctaves(f0);
  f0 = VS.removeOutliers(f0);
  f0 = VS.removeShortRuns(f0, 4);
  f0 = VS.removeJumpIslands(f0);
  f0 = VS.removeEdgeIslands(f0, rms);
  f0 = VS.trimQuietEdges(f0, rms);
  f0 = VS.medianSmooth(f0, 5);
  return { f0, rms, band, times: f0.map((_, i) => i * 0.01) };
};

// 옥타브 튐 보정: 주변 중앙값 기준으로 두 배, 절반으로 잘못 잡힌 값 되돌리기
VS.fixOctaves = function (f0) {
  return f0.map((v, i) => {
    if (isNaN(v)) return v;
    const win = [];
    for (let k = i - 15; k <= i + 15; k++) if (k >= 0 && k < f0.length && !isNaN(f0[k])) win.push(f0[k]);
    if (win.length < 5) return v;
    const m = VS.median(win);
    let f = v;
    for (let k = 0; k < 2; k++) { if (f > m * 1.7) f /= 2; else if (f < m * 0.6) f *= 2; }
    return f;
  });
};

// 떨어져 있는 조각 단위 옥타브 보정: 앞뒤로 0.1초 넘게 떨어진 조각이 주변 0.8초 안 목소리의
// 2배(또는 절반) 높이면 되돌림. 앞 소리와 붙어서 올라가는 진짜 억양은 건드리지 않음
VS.fixRunOctaves = function (f0) {
  const runs = [];
  let i = 0;
  while (i < f0.length) {
    if (isNaN(f0[i])) { i++; continue; }
    let j = i;
    while (j < f0.length && !isNaN(f0[j])) j++;
    runs.push([i, j]);
    i = j;
  }
  const out = f0.slice();
  runs.forEach((r, k) => {
    const gapPrev = k > 0 ? r[0] - runs[k - 1][1] : Infinity;
    const gapNext = k < runs.length - 1 ? runs[k + 1][0] - r[1] : Infinity;
    if (gapPrev < 10 || gapNext < 10) return;
    const ctx = [];
    runs.forEach(o => { if (o !== r && o[1] >= r[0] - 80 && o[0] <= r[1] + 80) for (let q = o[0]; q < o[1]; q++) ctx.push(f0[q]); });
    if (ctx.length < 10) return;
    const ratio = VS.median(f0.slice(r[0], r[1])) / VS.median(ctx);
    const factor = ratio > 1.75 && ratio < 2.3 ? 0.5 : ratio > 0.43 && ratio < 0.57 ? 2 : 1;
    if (factor !== 1) for (let q = r[0]; q < r[1]; q++) out[q] = f0[q] * factor;
  });
  return out;
};

// 튀는 값 제거: 주변 9프레임 중앙값에서 3 MAD 이상, 2반음 이상 벗어나면 버림
VS.removeOutliers = function (f0) {
  const st = f0.map(v => (isNaN(v) ? NaN : 12 * Math.log2(v / 100)));
  return f0.map((v, i) => {
    if (isNaN(v)) return v;
    const win = [];
    for (let k = i - 4; k <= i + 4; k++) if (k >= 0 && k < st.length && !isNaN(st[k])) win.push(st[k]);
    if (win.length < 4) return v;
    const m = VS.median(win), mad = VS.median(win.map(w => Math.abs(w - m))) || 0.3;
    return Math.abs(st[i] - m) > Math.max(2, 3 * mad) ? NaN : v;
  });
};

// 문장 중간의 짧게 튀는 조각: 0.12초 미만이고, 앞뒤 0.6초 안의 목소리보다 5반음 넘게 동떨어지면 버림
// (마이크 잡음, 옥타브 오인식. 이런 조각 하나가 곡선을 크게 휘게 만들어 점수가 흔들림)
VS.removeJumpIslands = function (f0) {
  const runs = [];
  let i = 0;
  while (i < f0.length) {
    if (isNaN(f0[i])) { i++; continue; }
    let j = i;
    while (j < f0.length && !isNaN(f0[j])) j++;
    runs.push([i, j]);
    i = j;
  }
  const out = f0.slice();
  const pitch = r => VS.median(f0.slice(r[0], r[1]));
  const st = (a, b) => Math.abs(12 * Math.log2(a / b));
  for (let k = 1; k < runs.length - 1; k++) {
    const r = runs[k], a = runs[k - 1], b = runs[k + 1];
    if (r[1] - r[0] >= 12) continue;
    const p = pitch(r), pa = pitch(a), pb = pitch(b);
    // 앞뒤 둘 다와 동떨어져 있고 앞뒤끼리는 비슷함 → 혼자 튄 조각 (끝에서 올라가는 억양은 뒤 조각도 같이 높아서 해당 안 됨)
    if (st(p, pa) > 5 && st(p, pb) > 5 && st(pa, pb) < 3) for (let q = r[0]; q < r[1]; q++) out[q] = NaN;
  }
  return out;
};

// 너무 짧은 유성음 조각(40ms 미만)은 잡음일 가능성이 커서 버림
VS.removeShortRuns = function (f0, minLen) {
  const out = f0.slice();
  let i = 0;
  while (i < out.length) {
    if (isNaN(out[i])) { i++; continue; }
    let j = i;
    while (j < out.length && !isNaN(out[j])) j++;
    if (j - i < minLen) for (let k = i; k < j; k++) out[k] = NaN;
    i = j;
  }
  return out;
};

// 앞뒤 잡소리 제거: 문장 앞이나 뒤에 0.25초 이상 떨어져 있는 짧은 소리 조각(0.2초 미만)은
// 숨소리, "음", 입술 소리일 가능성이 커서 버림. 이게 남으면 곡선 전체가 밀려서 점수가 크게 흔들림
VS.removeEdgeIslands = function (f0, rms, maxLen = 20, minGap = 25) {
  const runs = [];
  let i = 0;
  while (i < f0.length) {
    if (isNaN(f0[i])) { i++; continue; }
    let j = i;
    while (j < f0.length && !isNaN(f0[j])) j++;
    runs.push([i, j]);
    i = j;
  }
  const out = f0.slice();
  if (runs.length < 2) return out;
  const loud = r => VS.median(rms.slice(r[0], r[1]));
  const body = VS.median(runs.flatMap(r => rms.slice(r[0], r[1])));
  const bodyPitch = VS.median(runs.flatMap(r => f0.slice(r[0], r[1])));
  const farPitch = r => Math.abs(12 * Math.log2(VS.median(f0.slice(r[0], r[1])) / bodyPitch)) > 6;
  // 짧은 조각이면서, 본문보다 확실히 작거나 음 높이가 6반음 넘게 동떨어지면 잡소리로 봄
  const isNoise = r => r[1] - r[0] < maxLen && (loud(r) < body * 0.6 || farPitch(r));
  const drop = r => { for (let k = r[0]; k < r[1]; k++) out[k] = NaN; };
  // 0.6초 넘게 떨어진 0.3초 미만 조각은 크기, 높이와 상관없이 문장 밖 소리로 봄
  const isFar = (r, gap) => gap >= 60 && r[1] - r[0] < 30;
  while (runs.length > 1) {
    const gap = runs[1][0] - runs[0][1];
    if ((isNoise(runs[0]) && gap >= minGap) || isFar(runs[0], gap)) drop(runs.shift()); else break;
  }
  while (runs.length > 1) {
    const a = runs[runs.length - 2], b = runs[runs.length - 1], gap = b[0] - a[1];
    if ((isNoise(b) && gap >= minGap) || isFar(b, gap)) drop(runs.pop()); else break;
  }
  return out;
};
  
  // 앞뒤 작은 목소리 조각 제거
VS.TRIM_RATIO = 0.3;
VS.trimQuietEdges = function (f0, rms, ratio = VS.TRIM_RATIO) {
  const runs = [];
  let i = 0;
  while (i < f0.length) {
    if (isNaN(f0[i])) {
      i++;
      continue;
    }
    
    let j = i;
    while (j < f0.length && !isNaN(f0[j])) j++;
    runs.push([i, j]);
    i = j;
  }

  if (runs.length < 2) return f0;

  const level = r => VS.median(rms.slice(r[0], r[1]));
  const loudest = Math.max(...runs.map(level));
  const out = f0.slice();
  const drop = r => {
    for (let k = r[0]; k < r[1]; k++) out[k] = NaN;
  };

  while (runs.length > 1 && level(runs[0]) < loudest * ratio) {
    drop(runs.shift());
  }
  while (runs.length > 1 && level(runs[runs.length - 1]) < loudest * ratio) {
    drop(runs.pop());
  }

  return out;
};

// 녹음 잡음 정도 계산
VS.NOISY_DB = -7;
VS.noiseLevelDb = function (rms) {
  const quiet = VS.percentile(rms, 20);
  const loud = VS.percentile(rms, 90);

  if (!(loud > 0)) return -Infinity;
  return 20 * Math.log10(Math.max(quiet, 1e-9) / loud);
};

VS.medianSmooth = function (arr, w) {
  const h = Math.floor(w / 2);
  return arr.map((v, i) => {
    if (isNaN(v)) return v;
    const win = [];
    for (let k = i - h; k <= i + h; k++) if (k >= 0 && k < arr.length && !isNaN(arr[k])) win.push(arr[k]);
    return VS.median(win);
  });
};

// 반음 정규화 + 무음 제거 + 점 n개로 리샘플링
VS.normalizeContour = function (f0, n = 100) {
  const first = f0.findIndex(v => !isNaN(v));
  if (first < 0) return null;
  const last = f0.length - 1 - [...f0].reverse().findIndex(v => !isNaN(v));
  const seg = f0.slice(first, last + 1);
  const voiced = seg.filter(v => !isNaN(v));
  if (voiced.length < 8) return null;
  const med = VS.median(voiced);
  const st = seg.map(v => (isNaN(v) ? NaN : 12 * Math.log2(v / med)));
  for (let i = 0; i < st.length; i++) {
    if (!isNaN(st[i])) continue;
    let j = i;
    while (j < st.length && isNaN(st[j])) j++;
    const a = st[i - 1], b = st[j];
    for (let k = i; k < j; k++) st[k] = a + ((b - a) * (k - i + 1)) / (j - i + 1);
    i = j;
  }
  const out = new Array(n);
  for (let i = 0; i < n; i++) {
    const p = (i * (st.length - 1)) / (n - 1), lo = Math.floor(p), hi = Math.min(lo + 1, st.length - 1);
    out[i] = st[lo] + (st[hi] - st[lo]) * (p - lo);
  }
  const sm = out.map((_, i) => {
    let s = 0, c = 0;
    for (let k = i - 2; k <= i + 2; k++) if (k >= 0 && k < n) { s += out[k]; c++; }
    return s / c;
  });
  const mean = sm.reduce((s, v) => s + v, 0) / n;
  return sm.map(v => v - mean);
};

// DTW: 정렬 경로까지 돌려줌 (경로 위에서 평균 차이와 모양 상관을 계산)
VS.dtwPath = function (a, b, band = 0.25) {
  const n = a.length, m = b.length, w = Math.max(Math.ceil(band * Math.max(n, m)), Math.abs(n - m));
  const D = Array.from({ length: n + 1 }, () => new Float64Array(m + 1).fill(Infinity));
  D[0][0] = 0;
  for (let i = 1; i <= n; i++) {
    for (let j = Math.max(1, i - w); j <= Math.min(m, i + w); j++) {
      D[i][j] = Math.abs(a[i - 1] - b[j - 1]) + Math.min(D[i - 1][j - 1], D[i - 1][j], D[i][j - 1]);
    }
  }
  const path = [];
  let i = n, j = m;
  while (i > 0 && j > 0) {
    path.push([i - 1, j - 1]);
    const diag = D[i - 1][j - 1], up = D[i - 1][j], left = D[i][j - 1];
    if (diag <= up && diag <= left) { i--; j--; } else if (up < left) i--; else j--;
  }
  return path.reverse();
};

VS.pearson = function (x, y) {
  const n = x.length, mx = x.reduce((s, v) => s + v, 0) / n, my = y.reduce((s, v) => s + v, 0) / n;
  let num = 0, dx = 0, dy = 0;
  for (let i = 0; i < n; i++) { num += (x[i] - mx) * (y[i] - my); dx += (x[i] - mx) ** 2; dy += (y[i] - my) ** 2; }
  return dx && dy ? num / Math.sqrt(dx * dy) : 0;
};

// 순위 상관(스피어만): 끝에서 크게 튀는 한 구간이 상관값을 좌우하지 않게 해서 점수 흔들림을 줄임
VS.spearman = function (x, y) {
  const rank = a => {
    const idx = a.map((v, i) => [v, i]).sort((p, q) => p[0] - q[0]);
    const r = new Array(a.length);
    idx.forEach(([, i], k) => (r[i] = k));
    return r;
  };
  return VS.pearson(rank(x), rank(y));
};

VS.span = c => VS.percentile(c, 90) - VS.percentile(c, 10);

// 정답(ref)과 사용자(user) 곡선의 거리 D와 세부 지표
VS.distance = function (ref, user) {
  const path = VS.dtwPath(ref, user);
  const ra = path.map(p => ref[p[0]]), ua = path.map(p => user[p[1]]);
  const diff = ra.reduce((s, v, k) => s + Math.abs(v - ua[k]), 0) / ra.length; // 평균 반음 차이
  const corr = VS.spearman(ra, ua);                                            // 박자 맞춘 뒤 모양 상관 (순위 기준)
  const rangeRatio = VS.span(user) / Math.max(VS.span(ref), 0.5);               // 높낮이 폭 비율
  // 폭 감점: 정답 폭의 20%보다 밋밋하거나 200%보다 과하면 감점 (반음 단위로 환산)
  // (처음엔 55%였는데, 정답 녹음이 과장돼 있으면 자연스럽게 말하는 경상도 사람도 감점돼서 완화)
  const flatPenalty = rangeRatio < 0.2 ? (0.2 - rangeRatio) * 5 : 0;
  const overPenalty = rangeRatio > 2.0 ? (rangeRatio - 2.0) * 1.5 : 0;
  const D = diff + 1.5 * (1 - Math.max(-1, corr)) + flatPenalty + overPenalty;
  return { D, diff, corr, rangeRatio };
};

// 거리 D를 점수로: 기준점 세 개를 잇는 꺾은선 (D=0 → 100점, dPass → 통과 점수(75점), dFail → 30점)
VS.PASS_SCORE = 75;
VS.DEFAULT_CAL = { dPass: 1.46, dFail: 2.63, passScore: 75 };
VS.toScore = function (D, cal = VS.DEFAULT_CAL) {
  const { dPass, dFail } = cal, P = cal.passScore || VS.PASS_SCORE;
  let s;
  if (D <= dPass) s = 100 - ((100 - P) * D) / dPass;
  else if (D <= dFail) s = P - ((P - 30) * (D - dPass)) / (dFail - dPass);
  else s = 30 - (30 * (D - dFail)) / dFail;
  return Math.max(0, Math.min(100, Math.round(s)));
};

// 정답 녹음이 여러 개면 가장 가까운 화자 기준으로 채점
VS.score = function (refs, user, cal) {
  const list = Array.isArray(refs[0]) ? refs : [refs];
  let best = null;
  list.forEach((r, i) => {
    const d = VS.distance(r, user);
    if (!best || d.D < best.D) best = { ...d, refIndex: i };
  });
  return { ...best, score: VS.toScore(best.D, cal) };
};

// 조정: 통과 점수(75점)가 되는 거리 dPass와 30점이 되는 거리 dFail을 정함
// - 따라하기 녹음(경상도 사람이 아닌 사람이 정답을 듣고 따라 한 것)이 있으면:
//   그중 목표 비율(기본 50%)이 통과하는 지점을 dPass로 둠
// - 없으면: 사투리 중앙값과 표준어 중앙값의 가운데를 dPass로 둠 (어설픈 따라하기가 대략 이 근처)
// - 어느 경우든 사투리 원어민은 대부분 통과하도록 최소한 원어민 90% 지점보다는 뒤에 둠
VS.calibrate = function (dialectDs, standardDs, learnerDs = [], targetRate = 0.5, passScore = VS.PASS_SCORE) {
  const nativeFloor = dialectDs.length ? VS.percentile(dialectDs, 90) * 1.1 : 0;
  let dPass, basis;
  if (learnerDs.length >= 3) {
    dPass = VS.percentile(learnerDs, targetRate * 100);
    basis = 'learner';
  } else {
    dPass = (VS.median(dialectDs) + VS.median(standardDs)) / 2;
    basis = 'midpoint';
  }
  // 표준어로 그냥 읽은 사람은 10% 넘게 통과하지 않도록 상한
  if (standardDs.length >= 2) dPass = Math.min(dPass, VS.percentile(standardDs, 10));
  dPass = Math.max(dPass, nativeFloor);
  const dFail = Math.max(standardDs.length ? VS.median(standardDs) : 0, dPass * 1.8);
  const passRate = a => (a.length ? Math.round((a.filter(d => d <= dPass).length / a.length) * 100) : null);
  return {
    dPass: +dPass.toFixed(3), dFail: +dFail.toFixed(3), passScore, basis,
    dialectPass: passRate(dialectDs), standardPass: passRate(standardDs), learnerPass: passRate(learnerDs),
    separable: dialectDs.length && standardDs.length ? VS.bestSeparation(dialectDs, standardDs).acc : null,
  };
};

// 두 집단을 가장 잘 가르는 거리값 (균형 정확도 기준)
VS.bestSeparation = function (dialectDs, standardDs) {
  const all = [...dialectDs.map(d => [d, 1]), ...standardDs.map(d => [d, 0])].sort((a, b) => a[0] - b[0]);
  let bestT = null, bestAcc = -1;
  for (let k = 0; k <= all.length; k++) {
    const t = k === 0 ? all[0][0] - 0.01 : k === all.length ? all[k - 1][0] + 0.01 : (all[k - 1][0] + all[k][0]) / 2;
    const tp = dialectDs.filter(d => d <= t).length / dialectDs.length;
    const tn = standardDs.filter(d => d > t).length / standardDs.length;
    const acc = (tp + tn) / 2;
    if (acc > bestAcc + 1e-9) { bestAcc = acc; bestT = t; }
  }
  return { t: bestT, acc: +bestAcc.toFixed(3) };
};


// ===== v3 추가: 음절 단위 비교 + 변화량(모양) 비교 =====

// 음절 찾기: 소리 크기 봉우리(모음 위치)마다 음절 하나로 보고, 그 주변 피치 중앙값을 음절 높이로 씀
VS.findSyllables = function (f0, rms) {
  const n = rms.length;
  const db = rms.map(r => 20 * Math.log10(r + 1e-9));
  const sm = db.map((_, i) => { let s = 0, c = 0; for (let k = i - 2; k <= i + 2; k++) if (k >= 0 && k < n) { s += db[k]; c++; } return s / c; });
  const top = Math.max(...sm);
  const voicedNear = i => { for (let k = i - 3; k <= i + 3; k++) if (k >= 0 && k < n && !isNaN(f0[k])) return true; return false; };
  let peaks = [];
  for (let i = 1; i < n - 1; i++) if (sm[i] >= sm[i - 1] && sm[i] > sm[i + 1] && sm[i] > top - 25 && voicedNear(i)) peaks.push(i);
  // 봉우리 사이 골이 2dB보다 얕으면 같은 음절로 합침, 너무 가까우면(70ms 미만) 큰 쪽만 남김
  let changed = true;
  while (changed && peaks.length > 1) {
    changed = false;
    for (let k = 0; k < peaks.length - 1; k++) {
      const a = peaks[k], b = peaks[k + 1];
      let lo = Infinity; for (let q = a; q <= b; q++) lo = Math.min(lo, sm[q]);
      if (b - a < 5 || Math.min(sm[a], sm[b]) - lo < 1) { peaks.splice(sm[a] >= sm[b] ? k + 1 : k, 1); changed = true; break; }
    }
  }
  const syl = [];
  peaks.forEach(p => {
    const v = [];
    for (let k = p - 4; k <= p + 4; k++) if (k >= 0 && k < n && !isNaN(f0[k])) v.push(f0[k]);
    if (v.length >= 2) syl.push({ t: p * 0.01, hz: VS.median(v) });
  });
  if (syl.length < 2) return null;
  const med = VS.median(syl.map(s => s.hz));
  return syl.map(s => ({ t: s.t, st: 12 * Math.log2(s.hz / med) }));
};

// 녹음 하나 분석: 곡선(점 100개) + 음절 높이 목록
VS.analyze = function (samples, sampleRate) {
  const p = VS.extractPitch(samples, sampleRate);
  return {
  contour: VS.normalizeContour(p.f0),
  syllables: VS.findSyllables(p.f0, p.band),
  noiseDb: VS.noiseLevelDb(p.rms)
};
};

// 음절끼리 비교: 음절 수가 달라도 DTW로 짝지은 뒤, 음절 높이 차이와 오르내림 방향 일치율을 봄
VS.syllableDistance = function (ref, user) {
  if (!ref || !user) return null;
  const n = ref.length, m = user.length;
  const D = Array.from({ length: n + 1 }, () => new Float64Array(m + 1).fill(Infinity));
  D[0][0] = 0;
  for (let i = 1; i <= n; i++) for (let j = 1; j <= m; j++)
    D[i][j] = Math.abs(ref[i - 1].st - user[j - 1].st) + Math.min(D[i - 1][j - 1], D[i - 1][j] + 0.5, D[i][j - 1] + 0.5);
  const pair = new Array(n);
  let i = n, j = m;
  while (i > 0 && j > 0) {
    if (pair[i - 1] === undefined) pair[i - 1] = j - 1;
    const d = D[i - 1][j - 1], u = D[i - 1][j] + 0.5, l = D[i][j - 1] + 0.5;
    if (d <= u && d <= l) { i--; j--; } else if (u < l) i--; else j--;
  }
  let diff = 0, moves = 0, agree = 0;
  for (let k = 0; k < n; k++) {
    diff += Math.abs(ref[k].st - user[pair[k] ?? 0].st);
    if (k > 0) {
      const dr = ref[k].st - ref[k - 1].st, du = user[pair[k] ?? 0].st - user[pair[k - 1] ?? 0].st;
      if (Math.abs(dr) >= 1.5) { moves++; if (Math.sign(dr) === Math.sign(du) && Math.abs(du) >= 0.5) agree++; }
    }
  }
  const dir = moves ? agree / moves : 1;
  const countGap = Math.abs(n - m) / Math.max(n, m);
  return { diff: diff / n, dir, S: diff / n + 2.5 * (1 - dir) + 1.5 * countGap, nRef: n, nUser: m };
};

// 변화량(기울기) 비교: 곡선을 미분해서 박자를 맞춘 뒤 오르내림 패턴의 상관을 봄
VS.slopeShape = function (ref, user) {
  const d = c => c.map((_, i) => (c[Math.min(i + 2, c.length - 1)] - c[Math.max(i - 2, 0)]) / 4);
  const a = d(ref), b = d(user);
  const path = VS.dtwPath(a, b);
  return VS.pearson(path.map(p => a[p[0]]), path.map(p => b[p[1]]));
};

// v3 거리: 곡선 비교(v2) + 변화량 상관 + 음절 비교를 합침
VS.distance3 = function (refA, userA, w = VS.W3) {
  const base = VS.distance(refA.contour, userA.contour);
  const slope = VS.slopeShape(refA.contour, userA.contour);
  const syl = VS.syllableDistance(refA.syllables, userA.syllables);
  let D = w.curve * base.D + w.slope * 2 * (1 - Math.max(-1, slope));
  if (syl) D += w.syl * syl.S; else D += w.syl * base.D;
  return { ...base, D, baseD: base.D, slope, syl };
};
VS.W3 = { curve: 0.5, slope: 0.25, syl: 0.35 };

VS.score3 = function (refs, user, cal) {
  let best = null;
  refs.forEach((r, i) => { const d = VS.distance3(r, user); if (!best || d.D < best.D) best = { ...d, refIndex: i }; });
  return { ...best, score: VS.toScore(best.D, cal) };
};


// ===== 팀에서 바꾸는 설정 =====
// 정답 녹음 목록: 여러 개 넣으면 플레이어와 가장 가까운 정답 기준으로 채점 (2명 x 2번 녹음 추천)
// 파일을 assets 폴더에 넣고 여기에 이름을 추가하면 됨
VS.GAME_REFS = [
  'assets/audio/references/benchmark1.m4a',
  'assets/audio/references/benchmark2.m4a',
  'assets/audio/references/benchmark3.m4a'
];
// 통과 기준 보정값: 조정 도구(tools/calibrate.html)에서 받은 JSON의 dPass, dFail로 바꾸면 됨
VS.GAME_CAL = { dPass: 1.46, dFail: 2.63, passScore: 75 };
if (typeof module !== 'undefined') module.exports = VS;
if (typeof window !== 'undefined') window.REVISED = VS;
})();
