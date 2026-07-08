'use strict';

/**
 * Premium voice client — uses neural TTS/STT via main process.
 * No browser speechSynthesis or webkitSpeechRecognition.
 */
class PremiumVoiceEngine {
  constructor(options = {}) {
    this.api = options.api || window.screenPilot;
    this.onTranscript = options.onTranscript || (() => {});
    this.onPartial = options.onPartial || (() => {});
    this.onError = options.onError || (() => {});
    this.onListeningChange = options.onListeningChange || (() => {});

    this.outputEnabled = options.outputEnabled !== false;
    this.inputEnabled = options.inputEnabled !== false;
    this.activationEnabled = options.activationEnabled || false;
    this.volume = options.volume ?? 1;
    this.micSensitivity = options.micSensitivity ?? 50;

    this.audio = new Audio();
    this.audio.preload = 'auto';

    this.mediaStream = null;
    this.mediaRecorder = null;
    this.audioContext = null;
    this.analyser = null;
    this.chunks = [];
    this.isListening = false;
    this.isContinuous = false;
    this.isSpeaking = false;
    this.vadTimer = null;
    this.speechStarted = false;
    this.silenceMs = 0;
    this.unsubscribe = [];
    this.useBrowserStt = false;
    this.language = options.language || 'en-US';
    this.browserStt = new BrowserSttFallback({
      onTranscript: (text, isFinal) => this.onTranscript(text, isFinal),
      onError: (msg) => this.onError(msg),
    });
  }

  bindEvents() {
    this.unsubscribe.push(
      this.api.onVoiceAudio((data) => this.playAudio(data)),
      this.api.onVoiceCancel(() => this.stopPlayback())
    );
  }

  destroy() {
    this.stopContinuousListening();
    this.stopPlayback();
    this.browserStt?.stop();
    for (const off of this.unsubscribe) off();
    this.unsubscribe = [];
  }

  setOutputEnabled(v) {
    this.outputEnabled = v;
    if (!v) this.stopPlayback();
  }

  setInputEnabled(v) {
    this.inputEnabled = v;
    if (!v) this.stopContinuousListening();
  }

  setActivationEnabled(v) {
    this.activationEnabled = v;
    if (v && this.inputEnabled) this.startContinuousListening();
    else this.stopContinuousListening();
  }

  setVolume(v) {
    this.volume = Math.max(0, Math.min(2, v));
    this.audio.volume = Math.min(1, this.volume);
  }

  setMicSensitivity(v) {
    this.micSensitivity = v;
    this.silenceThreshold = 0.008 + ((100 - v) / 100) * 0.04;
  }

  async playAudio({ audioBase64, mimeType, volume }) {
    if (!this.outputEnabled || !audioBase64) return;
    this.stopPlayback();
    this.isSpeaking = true;
    this.audio.src = `data:${mimeType || 'audio/mpeg'};base64,${audioBase64}`;
    this.audio.volume = Math.min(1, volume ?? this.volume);
    try {
      await this.audio.play();
    } catch (error) {
      this.isSpeaking = false;
      this.onError(error.message);
    }
    this.audio.onended = () => {
      this.isSpeaking = false;
    };
  }

  stopPlayback() {
    this.audio.pause();
    this.audio.currentTime = 0;
    this.isSpeaking = false;
  }

  async speak(text, locale) {
    if (!this.outputEnabled) return;
    await this.api.voiceSpeak({ text, locale });
  }

  async startContinuousListening() {
    if (!this.inputEnabled || this.isContinuous) return;

    if (this.useBrowserStt && this.browserStt?.isSupported()) {
      this.isContinuous = true;
      this.onListeningChange(true);
      this.browserStt.start(this.language);
      return;
    }

    try {
      this.mediaStream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });

      this.audioContext = new AudioContext();
      const source = this.audioContext.createMediaStreamSource(this.mediaStream);
      this.analyser = this.audioContext.createAnalyser();
      this.analyser.fftSize = 512;
      source.connect(this.analyser);

      this.setMicSensitivity(this.micSensitivity);
      this.isContinuous = true;
      this.onListeningChange(true);
      this.runVadLoop();
    } catch (error) {
      this.onError(`Microphone access denied: ${error.message}`);
    }
  }

  stopContinuousListening() {
    this.isContinuous = false;
    this.browserStt?.stop();
    this.stopRecording();
    if (this.vadTimer) cancelAnimationFrame(this.vadTimer);
    if (this.mediaStream) {
      this.mediaStream.getTracks().forEach((t) => t.stop());
      this.mediaStream = null;
    }
    if (this.audioContext) {
      this.audioContext.close().catch(() => {});
      this.audioContext = null;
    }
    this.onListeningChange(false);
  }

  runVadLoop() {
    if (!this.isContinuous || !this.analyser) return;

    const data = new Uint8Array(this.analyser.fftSize);
    this.analyser.getByteTimeDomainData(data);

    let sum = 0;
    for (let i = 0; i < data.length; i += 1) {
      const v = (data[i] - 128) / 128;
      sum += v * v;
    }
    const rms = Math.sqrt(sum / data.length);
    const threshold = this.silenceThreshold || 0.02;

    if (rms > threshold) {
      if (!this.speechStarted && !this.isSpeaking) {
        this.speechStarted = true;
        this.startRecording();
        this.api.voiceSetUserSpeaking(true);
      }
      this.silenceMs = 0;
    } else if (this.speechStarted) {
      this.silenceMs += 32;
      if (this.silenceMs > 900) {
        this.speechStarted = false;
        this.finishRecording();
      }
    }

    this.vadTimer = requestAnimationFrame(() => this.runVadLoop());
  }

  startRecording() {
    if (this.isListening || !this.mediaStream) return;
    this.chunks = [];
    this.mediaRecorder = new MediaRecorder(this.mediaStream, { mimeType: 'audio/webm;codecs=opus' });
    this.mediaRecorder.ondataavailable = (e) => {
      if (e.data.size > 0) this.chunks.push(e.data);
    };
    this.mediaRecorder.start(200);
    this.isListening = true;
  }

  stopRecording() {
    if (this.mediaRecorder && this.mediaRecorder.state !== 'inactive') {
      this.mediaRecorder.stop();
    }
    this.isListening = false;
  }

  async finishRecording() {
    if (!this.mediaRecorder) return;

    await new Promise((resolve) => {
      this.mediaRecorder.onstop = resolve;
      this.stopRecording();
    });

    this.api.voiceSetUserSpeaking(false);

    if (!this.chunks.length) return;

    const blob = new Blob(this.chunks, { type: 'audio/webm' });
    this.chunks = [];
    const base64 = await blobToBase64(blob);

    const result = await this.api.voiceTranscribe({
      audioBase64: base64,
      mimeType: 'audio/webm',
    });

    if (result.ok && result.text) {
      this.onTranscript(result.text, true, result.language);
      return;
    }

    if (result.useFallback || !result.ok) {
      this.useBrowserStt = true;
      this.onError(
        result.error
          ? `Mesh STT unavailable: ${result.error}. Switched to browser speech recognition.`
          : 'Using browser speech recognition.'
      );
      this.browserStt?.start(this.language);
      return;
    }
  }

  /** Push-to-talk fallback */
  async startPushToTalk() {
    if (!this.inputEnabled) return;
    await this.startContinuousListening();
    this.speechStarted = true;
    this.startRecording();
    this.api.voiceSetUserSpeaking(true);
  }

  stopPushToTalk() {
    if (this.speechStarted) {
      this.speechStarted = false;
      this.finishRecording();
    }
  }
}

window.PremiumVoiceEngine = PremiumVoiceEngine;

class BrowserSttFallback {
  constructor({ onTranscript, onError, onReconnect }) {
    this.onTranscript = onTranscript;
    this.onError = onError;
    this.onReconnect = onReconnect;
    this.recognition = null;
    this.active = false;
    this.lang = 'en-US';
    this.init();
  }

  isSupported() {
    return Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);
  }

  init() {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) return;
    this.recognition = new SR();
    this.recognition.continuous = true;
    this.recognition.interimResults = true;

    this.recognition.onresult = (event) => {
      let transcript = '';
      let isFinal = false;
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        transcript += event.results[i][0].transcript;
        if (event.results[i].isFinal) isFinal = true;
      }
      if (transcript.trim()) this.onTranscript(transcript.trim(), isFinal);
    };

    this.recognition.onerror = (event) => {
      if (event.error !== 'aborted' && event.error !== 'no-speech') {
        this.onError(`Voice recognition: ${event.error}`);
      }
    };

    this.recognition.onend = () => {
      if (this.active) {
        try {
          this.recognition.start();
          this.onReconnect?.();
        } catch {
          setTimeout(() => this.active && this.start(this.lang), 800);
        }
      }
    };
  }

  start(lang) {
    if (!this.recognition) {
      this.onError('Browser speech recognition is not supported.');
      return;
    }
    this.lang = lang || 'en-US';
    this.recognition.lang = this.lang;
    this.active = true;
    try {
      this.recognition.start();
    } catch {
      setTimeout(() => {
        try {
          this.recognition.start();
        } catch (e) {
          this.onError(e.message);
        }
      }, 300);
    }
  }

  stop() {
    this.active = false;
    try {
      this.recognition?.stop();
    } catch {
      /* ignore */
    }
  }
}

function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result.split(',')[1]);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}
