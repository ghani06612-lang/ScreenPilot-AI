'use strict';

/** ISO 639-1 from Whisper → BCP-47 locale */
const ISO_TO_LOCALE = {
  en: 'en-US', es: 'es-ES', ur: 'ur-PK', hi: 'hi-IN', ar: 'ar-SA',
  fr: 'fr-FR', de: 'de-DE', it: 'it-IT', pt: 'pt-BR', zh: 'zh-CN',
  ja: 'ja-JP', ko: 'ko-KR', tr: 'tr-TR', ru: 'ru-RU', bn: 'bn-BD',
  pa: 'pa-IN', fa: 'fa-IR', nl: 'nl-NL', pl: 'pl-PL', sv: 'sv-SE',
  id: 'id-ID', vi: 'vi-VN', th: 'th-TH', uk: 'uk-UA', el: 'el-GR',
  he: 'he-IL', ms: 'ms-MY', ta: 'ta-IN', te: 'te-IN', mr: 'mr-IN',
  gu: 'gu-IN', kn: 'kn-IN', ml: 'ml-IN', sw: 'sw-KE', ro: 'ro-RO',
  cs: 'cs-CZ', hu: 'hu-HU', fi: 'fi-FI', da: 'da-DK', no: 'no-NO',
};

function whisperLangToLocale(code) {
  if (!code) return null;
  return ISO_TO_LOCALE[code.toLowerCase()] || null;
}

module.exports = { ISO_TO_LOCALE, whisperLangToLocale };
