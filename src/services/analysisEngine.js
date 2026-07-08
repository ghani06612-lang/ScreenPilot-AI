'use strict';

const { getMeshClient } = require('./meshClient');
const { getMemoryStore } = require('./memoryStore');
const { getSettingsStore } = require('./settingsStore');
const { getScreenService } = require('./screenService');
const { getContinuousAnalysisPrompt } = require('../shared/systemPrompt');
const { getLanguageDetector } = require('./languageDetector');
const { errorHandler } = require('./errorHandler');

class AnalysisEngine {
  constructor() {
    this.timer = null;
    this.isRunning = false;
    this.isAnalyzing = false;
    this.listeners = new Set();
    this.lastSummary = '';
  }

  onEvent(callback) {
    this.listeners.add(callback);
    return () => this.listeners.delete(callback);
  }

  emit(type, payload) {
    for (const cb of this.listeners) {
      try {
        cb({ type, ...payload });
      } catch (error) {
        errorHandler.handle(error, 'analysisEngine.emit');
      }
    }
  }

  async analyzeOnce() {
    const screen = getScreenService();
    if (!screen.hasPermission()) {
      throw new Error('Screen permission not granted.');
    }

    if (this.isAnalyzing) {
      return null;
    }

    this.isAnalyzing = true;
    this.emit('status', { analyzing: true });

    try {
      const settings = getSettingsStore().getAll();
      const locale = getLanguageDetector().getConversationLocale();
      const shot = await screen.capturePrimaryScreen();
      const mesh = getMeshClient();
      const memory = getMemoryStore();

      const prompt = getContinuousAnalysisPrompt(
        settings.languageMode === 'auto' ? 'auto' : locale
      );
      const contextNote = this.lastSummary
        ? `\nPrevious summary: ${this.lastSummary.slice(0, 200)}`
        : '';

      const reply = await mesh.chatWithScreenshot(
        memory.toApiMessages(true),
        shot.base64,
        prompt + contextNote,
        settings.languageMode === 'auto' ? locale : settings.languageMode || locale
      );

      this.lastSummary = reply;
      memory.addSystemNote('[Auto screen analysis]');
      memory.addAssistantMessage(reply);

      const result = {
        reply,
        screenshot: shot.dataUrl,
        capturedAt: shot.capturedAt,
        autoSpeak: settings.voiceEnabled,
      };

      this.emit('analysis', result);
      return result;
    } finally {
      this.isAnalyzing = false;
      this.emit('status', { analyzing: false });
    }
  }

  start() {
    const screen = getScreenService();
    const settings = getSettingsStore().getAll();

    if (!screen.hasPermission()) {
      throw new Error('Screen permission required before starting analysis.');
    }

    if (this.isRunning) {
      return { running: true, intervalMs: settings.analysisIntervalMs };
    }

    this.isRunning = true;
    const intervalMs = settings.analysisIntervalMs || 8000;

    const tick = async () => {
      if (!this.isRunning || !getSettingsStore().get('screenMonitoring')) {
        return;
      }
      try {
        await this.analyzeOnce();
      } catch (error) {
        errorHandler.handle(error, 'analysisEngine.tick');
        this.emit('error', { message: error.message });
      }
    };

    tick();
    this.timer = setInterval(tick, intervalMs);
    screen.startWatching((frame) => this.emit('frame', frame));

    this.emit('started', { intervalMs });
    return { running: true, intervalMs };
  }

  stop() {
    this.isRunning = false;
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    getScreenService().stopWatching();
    this.emit('stopped', {});
    return { running: false };
  }

  getStatus() {
    return {
      running: this.isRunning,
      analyzing: this.isAnalyzing,
      intervalMs: getSettingsStore().get('analysisIntervalMs'),
    };
  }
}

let instance = null;

function getAnalysisEngine() {
  if (!instance) {
    instance = new AnalysisEngine();
  }
  return instance;
}

module.exports = { AnalysisEngine, getAnalysisEngine };
