'use strict';

const { getTtsService } = require('./ttsService');
const { getSttService } = require('./sttService');
const { getLanguageDetector } = require('./languageDetector');
const { getSettingsStore } = require('./settingsStore');
const { PREMIUM_VOICES } = require('../shared/voiceCatalog');
const { SUPPORTED_LOCALES } = require('../shared/languages');
const { errorHandler } = require('./errorHandler');

class VoiceOrchestrator {
  constructor() {
    this.listeners = new Set();
    this.isUserSpeaking = false;
    this.pendingSpeakQueue = [];
    this.isProcessingSpeak = false;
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
        errorHandler.handle(error, 'voiceOrchestrator.emit');
      }
    }
  }

  getVoiceSettings() {
    const s = getSettingsStore().getAll();
    return {
      voiceId: s.voiceId || 'auto',
      languageMode: s.languageMode || 'auto',
      voiceSpeed: s.voiceSpeed ?? 1,
      voicePitch: s.voicePitch ?? 0,
      voiceVolume: s.voiceVolume ?? 1,
      micSensitivity: s.micSensitivity ?? 50,
      voiceActivationEnabled: s.voiceActivationEnabled ?? false,
      voiceGender: s.voiceGender || 'female',
      voiceEnabled: s.voiceEnabled !== false,
      voiceInputEnabled: s.voiceInputEnabled !== false,
    };
  }

  resolveLocale(text, whisperLocale = null) {
    const settings = getSettingsStore().getAll();
    const detector = getLanguageDetector();

    if (whisperLocale) {
      detector.setConversationLocale(whisperLocale);
      return whisperLocale;
    }

    return detector.detectFromTextSync(text, settings.languageMode || settings.language || 'auto');
  }

  async resolveLocaleAsync(text, whisperLocale = null) {
    if (whisperLocale) {
      getLanguageDetector().setConversationLocale(whisperLocale);
      return whisperLocale;
    }
    const settings = getSettingsStore().getAll();
    return getLanguageDetector().detectFromText(text, settings.languageMode || settings.language || 'auto');
  }

  async speak(text, localeOverride = null) {
    const settings = this.getVoiceSettings();
    if (!settings.voiceEnabled || !text?.trim()) {
      return { ok: false, skipped: true };
    }

    while (this.isUserSpeaking) {
      await new Promise((r) => setTimeout(r, 100));
    }

    const locale = localeOverride || getLanguageDetector().getConversationLocale();

    try {
      getTtsService().cancel();
      const audio = await getTtsService().speak(text, {
        locale,
        voiceId: settings.voiceId,
        genderPreference: settings.voiceGender,
        rate: settings.voiceSpeed,
        pitch: settings.voicePitch,
        volume: settings.voiceVolume,
      });

      this.emit('audio', {
        ...audio,
        text,
        locale,
        volume: settings.voiceVolume,
      });

      return { ok: true, ...audio };
    } catch (error) {
      this.emit('error', { message: error.message });
      return { ok: false, error: error.message };
    }
  }

  async transcribeAudio(buffer, mimeType) {
    const settings = this.getVoiceSettings();
    const hint = settings.languageMode === 'auto' ? null : settings.languageMode;

    const result = await getSttService().transcribe(buffer, mimeType, hint);

    if (!result.ok) {
      return {
        ok: false,
        useFallback: true,
        error: result.error || 'Mesh speech recognition unavailable.',
      };
    }

    if (result.text) {
      await this.resolveLocaleAsync(result.text, result.language);
    }

    return { ok: true, text: result.text, language: result.language, source: result.source };
  }

  setUserSpeaking(speaking) {
    this.isUserSpeaking = speaking;
    if (speaking) {
      getTtsService().cancel();
      this.emit('cancel-playback', {});
    }
  }

  cancelSpeech() {
    getTtsService().cancel();
    this.emit('cancel-playback', {});
  }

  getCatalog() {
    return {
      voices: PREMIUM_VOICES,
      locales: SUPPORTED_LOCALES,
    };
  }
}

let instance = null;

function getVoiceOrchestrator() {
  if (!instance) instance = new VoiceOrchestrator();
  return instance;
}

module.exports = { VoiceOrchestrator, getVoiceOrchestrator };
