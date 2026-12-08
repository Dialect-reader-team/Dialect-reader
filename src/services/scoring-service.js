export class ScoringService {
  constructor(audioService, referenceFiles, calibration) {
    this.audio = audioService;
    this.referenceFiles = referenceFiles;
    this.calibration = calibration;
    this.referencePromise = null;
  }

  async loadReferences() {
    if (!this.referencePromise) {
      this.referencePromise = Promise.allSettled(this.referenceFiles.map(async (file) => {
        const buffer = await this.audio.loadBuffer(file);
        const analysis = this.analyzeBuffer(buffer);
        if (!analysis.contour) throw new Error(`${file}: 기준 피치를 찾지 못했습니다.`);
        return { ...analysis, buffer, file };
      })).then((results) => {
        const references = results.filter((item) => item.status === 'fulfilled').map((item) => item.value);
        if (!references.length) {
          const reason = results.find((item) => item.status === 'rejected')?.reason;
          throw new Error(reason?.message || '기준 음성을 분석하지 못했습니다.');
        }
        return references;
      }).catch((error) => {
        this.referencePromise = null;
        throw error;
      });
    }
    return this.referencePromise;
  }

  analyzeBuffer(buffer) {
    return window.REVISED.analyze(this.toMono(buffer), buffer.sampleRate);
  }

  async scoreBlob(blob) {
    const buffer = await this.audio.decodeBlob(blob);
    return this.scoreBuffer(buffer);
  }

  async scoreFile(file) {
    const buffer = await this.audio.loadBuffer(file);
    return this.scoreBuffer(buffer);
  }

  async scoreBuffer(buffer) {
    const user = this.analyzeBuffer(buffer);
    
    // 잡음이 목소리만큼 크면 채점하지 않고 다시 녹음하게 함
   if (user.noiseDb > window.REVISED.NOISY_DB) {
  throw new Error('주변이 시끄러워요. 조용한 곳에서 다시 말해보세요.');
}
    if (!user.contour) throw new Error('목소리의 높낮이를 찾지 못했어요. 주변이 조용한 곳에서 다시 녹음해주세요.');
    let references;
    try {
      references = await this.loadReferences();
    } catch (error) {
      throw new Error(`녹음은 완료했지만 비교 음성을 불러오지 못했습니다. ${error.message}`);
    }
    const score = window.REVISED.score3(references, user, this.calibration);
    return { ...score, user, references };
  }

  toMono(buffer) {
    if (buffer.numberOfChannels === 1) return new Float32Array(buffer.getChannelData(0));
    const mono = new Float32Array(buffer.length);
    for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
      const source = buffer.getChannelData(channel);
      for (let i = 0; i < source.length; i++) mono[i] += source[i] / buffer.numberOfChannels;
    }
    return mono;
  }
}
