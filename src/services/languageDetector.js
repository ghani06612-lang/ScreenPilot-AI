'use strict';

let francFn = null;

async function loadFranc() {
  if (!francFn) {
    const mod = await import('franc');
    francFn = mod.franc || mod.default;
  }
  return francFn;
}

class LanguageDetector {
  constructor() {
    this.conversationLocale = 'en-US';
  }

  async detectFromText(text, manualSetting = 'auto') {
    const manual = manualSetting && manualSetting !== 'auto' ? manualSetting : null;
    if (manual) {
      this.conversationLocale = manual;
      return manual;
    }

    if (!text || text.trim().length < 2) {
      return this.conversationLocale;
    }

    const franc = await loadFranc();
    const code = franc(text, { minLength: 2 });
    const { francToLocale } = require('../shared/languages');
    const locale = francToLocale(code);
    this.conversationLocale = locale;
    return locale;
  }

  detectFromTextSync(text, manualSetting = 'auto') {
    const manual = manualSetting && manualSetting !== 'auto' ? manualSetting : null;
    if (manual) {
      this.conversationLocale = manual;
      return manual;
    }
    if (!text || text.trim().length < 2) return this.conversationLocale;
    return this.conversationLocale;
  }

  getConversationLocale() {
    return this.conversationLocale;
  }

  setConversationLocale(locale) {
    if (locale && locale !== 'auto') {
      this.conversationLocale = locale;
    }
  }

  reset() {
    this.conversationLocale = 'en-US';
  }
}

let instance = null;

function getLanguageDetector() {
  if (!instance) instance = new LanguageDetector();
  return instance;
}

module.exports = { LanguageDetector, getLanguageDetector };
