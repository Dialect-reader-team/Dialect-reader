export class AudioService {
  constructor() {
    this.context = null;
    this.buffers = new Map();
    this.playback = null;
    this.permissionRequestId = 0;
    this.stream = null;
    this.recorder = null;
    this.chunks = [];
    this.source = null;
    this.analyser = null;
    this.silentGain = null;
    this.monitorFrame = 0;
  }

  async getContext() {
    if (!this.context) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) throw new Error('이 브라우저는 Web Audio API를 지원하지 않습니다. Chrome 또는 Edge를 사용해주세요.');
      this.context = new AudioContextClass();
    }
    if (this.context.state === 'suspended') await this.context.resume();
    return this.context;
  }

  async loadBuffer(url) {
    await this.getContext();
    if (!this.buffers.has(url)) {
      const pending = (async () => {
        // Resolve bundled media from this module's project location, not the
        // browser's current route (which may be nested or opened from a subpath).
        const assetUrl = new URL(url, new URL('../../', import.meta.url));
        let response;
        try {
          response = await fetch(assetUrl);
        } catch (error) {
          throw new Error(`음성 파일 요청에 실패했습니다: ${assetUrl.pathname}. 프로젝트 루트에서 로컬 서버를 실행해 localhost로 접속해주세요. (${error.message})`);
        }
        if (!response.ok) throw new Error(`음성 파일을 불러오지 못했습니다 (${response.status}): ${assetUrl.pathname}`);
        const bytes = await response.arrayBuffer();
        return this.context.decodeAudioData(bytes);
      })();
      this.buffers.set(url, pending);
      pending.catch(() => this.buffers.delete(url));
    }
    return this.buffers.get(url);
  }

  async playFile(url) {
    const buffer = await this.loadBuffer(url);
    return this.playBuffer(buffer);
  }

  async playBuffer(buffer, gainDb = 0) {
    const context = await this.getContext();
    this.stopPlayback();
    const source = context.createBufferSource();
    source.buffer = buffer;
    const gain = context.createGain();
    gain.gain.value = 10 ** (gainDb / 20);
    source.connect(gain);
    gain.connect(context.destination);
    source.onended = () => {
      gain.disconnect();
      if (this.playback === source) this.playback = null;
    };
    this.playback = source;
    source.start();
    return source;
  }

  stopPlayback() {
    if (!this.playback) return;
    try { this.playback.stop(); } catch {}
    try { this.playback.disconnect(); } catch {}
    this.playback = null;
  }

  async requestMicrophone() {
    if (!window.isSecureContext) {
      throw new Error('마이크는 보안 연결에서만 사용할 수 있습니다. 프로젝트 폴더에서 로컬 서버를 실행해 http://localhost:8000으로 접속해주세요.');
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error('이 브라우저에서 마이크 녹음을 사용할 수 없습니다. 최신 Chrome 또는 Edge로 열어주세요.');
    }

    const requestId = ++this.permissionRequestId;
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });

    if (requestId !== this.permissionRequestId) {
      stream.getTracks().forEach((track) => track.stop());
      throw new DOMException('녹음 요청이 취소되었습니다.', 'AbortError');
    }
    this.stream = stream;
    return stream;
  }

  async startRecording(onWaveform) {
    if (!this.stream) throw new Error('마이크가 연결되지 않았습니다. 녹음 버튼을 다시 눌러주세요.');
    if (!window.MediaRecorder) throw new Error('이 브라우저는 MediaRecorder를 지원하지 않습니다. 최신 Chrome 또는 Edge를 사용해주세요.');

    const supportedMime = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4']
      .find((mime) => MediaRecorder.isTypeSupported?.(mime));
    this.recorder = supportedMime
      ? new MediaRecorder(this.stream, { mimeType: supportedMime })
      : new MediaRecorder(this.stream);
    this.chunks = [];
    this.recorder.addEventListener('dataavailable', (event) => {
      if (event.data?.size) this.chunks.push(event.data);
    });
    this.recorder.start(200);
    this.getContext().then(() => {
      if (this.recorder?.state === 'recording') this.startWaveformMonitor(onWaveform);
    }).catch(() => {
      // The recording itself uses MediaRecorder; live visualization is optional.
    });
  }

  startWaveformMonitor(onWaveform) {
    const context = this.context;
    this.source = context.createMediaStreamSource(this.stream);
    this.analyser = context.createAnalyser();
    this.analyser.fftSize = 1024;
    this.silentGain = context.createGain();
    this.silentGain.gain.value = 0;
    this.source.connect(this.analyser);
    this.analyser.connect(this.silentGain);
    this.silentGain.connect(context.destination);
    const samples = new Uint8Array(this.analyser.fftSize);

    const update = () => {
      if (!this.analyser || this.recorder?.state !== 'recording') return;
      this.analyser.getByteTimeDomainData(samples);
      onWaveform?.(new Uint8Array(samples));
      this.monitorFrame = requestAnimationFrame(update);
    };
    update();
  }

  async stopRecording() {
    const recorder = this.recorder;
    if (!recorder) throw new Error('진행 중인 녹음이 없습니다.');

    if (recorder.state !== 'inactive') {
      await new Promise((resolve, reject) => {
        recorder.addEventListener('stop', resolve, { once: true });
        recorder.addEventListener('error', (event) => reject(event.error || new Error('녹음 파일을 저장하지 못했습니다.')), { once: true });
        recorder.stop();
      });
    }

    const blob = new Blob(this.chunks, { type: recorder.mimeType || 'audio/webm' });
    this.chunks = [];
    this.releaseMicrophone();
    if (blob.size === 0) throw new Error('녹음 파일이 비어 있습니다. 마이크 권한과 입력 장치를 확인해주세요.');
    return blob;
  }

  async decodeBlob(blob) {
    const context = await this.getContext();
    return context.decodeAudioData(await blob.arrayBuffer());
  }

  cancelRecording() {
    this.permissionRequestId++;
    if (this.recorder && this.recorder.state !== 'inactive') {
      try { this.recorder.stop(); } catch {}
    }
    this.releaseMicrophone();
    this.chunks = [];
  }

  releaseMicrophone() {
    if (this.monitorFrame) cancelAnimationFrame(this.monitorFrame);
    this.monitorFrame = 0;
    for (const node of [this.source, this.analyser, this.silentGain]) {
      try { node?.disconnect(); } catch {}
    }
    this.source = null; this.analyser = null; this.silentGain = null;
    this.stream?.getTracks().forEach((track) => track.stop());
    this.stream = null; this.recorder = null;
  }
}
