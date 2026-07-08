'use strict';

/**
 * Premium Microsoft Edge neural voices — native accents per locale.
 * Each entry maps to a high-quality neural voice ID.
 */
const PREMIUM_VOICES = [
  { id: 'auto', label: 'Auto (Best for Language)', edgeVoice: null, locale: 'auto', gender: 'any' },

  { id: 'en-us-female-ava', label: 'Ava — English US (Female)', edgeVoice: 'en-US-AvaMultilingualNeural', locale: 'en-US', gender: 'female' },
  { id: 'en-us-male-andrew', label: 'Andrew — English US (Male)', edgeVoice: 'en-US-AndrewMultilingualNeural', locale: 'en-US', gender: 'male' },
  { id: 'en-gb-female-sonia', label: 'Sonia — English UK (Female)', edgeVoice: 'en-GB-SoniaNeural', locale: 'en-GB', gender: 'female' },
  { id: 'en-gb-male-ryan', label: 'Ryan — English UK (Male)', edgeVoice: 'en-GB-RyanNeural', locale: 'en-GB', gender: 'male' },

  { id: 'es-es-female-elvira', label: 'Elvira — Español España (Female)', edgeVoice: 'es-ES-ElviraNeural', locale: 'es-ES', gender: 'female' },
  { id: 'es-es-male-alvaro', label: 'Álvaro — Español España (Male)', edgeVoice: 'es-ES-AlvaroNeural', locale: 'es-ES', gender: 'male' },
  { id: 'es-mx-female-dalia', label: 'Dalia — Español México (Female)', edgeVoice: 'es-MX-DaliaNeural', locale: 'es-MX', gender: 'female' },

  { id: 'ur-female-uzma', label: 'Uzma — Urdu (Female)', edgeVoice: 'ur-PK-UzmaNeural', locale: 'ur-PK', gender: 'female' },
  { id: 'ur-male-asad', label: 'Asad — Urdu (Male)', edgeVoice: 'ur-PK-AsadNeural', locale: 'ur-PK', gender: 'male' },

  { id: 'hi-female-swara', label: 'Swara — Hindi (Female)', edgeVoice: 'hi-IN-SwaraNeural', locale: 'hi-IN', gender: 'female' },
  { id: 'hi-male-madhur', label: 'Madhur — Hindi (Male)', edgeVoice: 'hi-IN-MadhurNeural', locale: 'hi-IN', gender: 'male' },

  { id: 'ar-female-zariyah', label: 'Zariyah — Arabic (Female)', edgeVoice: 'ar-SA-ZariyahNeural', locale: 'ar-SA', gender: 'female' },
  { id: 'ar-male-hamed', label: 'Hamed — Arabic (Male)', edgeVoice: 'ar-SA-HamedNeural', locale: 'ar-SA', gender: 'male' },

  { id: 'fr-female-denise', label: 'Denise — Français (Female)', edgeVoice: 'fr-FR-DeniseNeural', locale: 'fr-FR', gender: 'female' },
  { id: 'fr-male-henri', label: 'Henri — Français (Male)', edgeVoice: 'fr-FR-HenriNeural', locale: 'fr-FR', gender: 'male' },

  { id: 'de-female-katja', label: 'Katja — Deutsch (Female)', edgeVoice: 'de-DE-KatjaNeural', locale: 'de-DE', gender: 'female' },
  { id: 'de-male-conrad', label: 'Conrad — Deutsch (Male)', edgeVoice: 'de-DE-ConradNeural', locale: 'de-DE', gender: 'male' },

  { id: 'it-female-elsa', label: 'Elsa — Italiano (Female)', edgeVoice: 'it-IT-ElsaNeural', locale: 'it-IT', gender: 'female' },
  { id: 'it-male-diego', label: 'Diego — Italiano (Male)', edgeVoice: 'it-IT-DiegoNeural', locale: 'it-IT', gender: 'male' },

  { id: 'pt-br-female-francisca', label: 'Francisca — Português BR (Female)', edgeVoice: 'pt-BR-FranciscaNeural', locale: 'pt-BR', gender: 'female' },
  { id: 'pt-br-male-antonio', label: 'Antonio — Português BR (Male)', edgeVoice: 'pt-BR-AntonioNeural', locale: 'pt-BR', gender: 'male' },

  { id: 'zh-female-xiaoxiao', label: 'Xiaoxiao — 中文 (Female)', edgeVoice: 'zh-CN-XiaoxiaoNeural', locale: 'zh-CN', gender: 'female' },
  { id: 'zh-male-yunxi', label: 'Yunxi — 中文 (Male)', edgeVoice: 'zh-CN-YunxiNeural', locale: 'zh-CN', gender: 'male' },

  { id: 'ja-female-nanami', label: 'Nanami — 日本語 (Female)', edgeVoice: 'ja-JP-NanamiNeural', locale: 'ja-JP', gender: 'female' },
  { id: 'ja-male-keita', label: 'Keita — 日本語 (Male)', edgeVoice: 'ja-JP-KeitaNeural', locale: 'ja-JP', gender: 'male' },

  { id: 'ko-female-sunhi', label: 'Sun-Hi — 한국어 (Female)', edgeVoice: 'ko-KR-SunHiNeural', locale: 'ko-KR', gender: 'female' },
  { id: 'ko-male-injoon', label: 'InJoon — 한국어 (Male)', edgeVoice: 'ko-KR-InJoonNeural', locale: 'ko-KR', gender: 'male' },

  { id: 'tr-female-emel', label: 'Emel — Türkçe (Female)', edgeVoice: 'tr-TR-EmelNeural', locale: 'tr-TR', gender: 'female' },
  { id: 'tr-male-ahmet', label: 'Ahmet — Türkçe (Male)', edgeVoice: 'tr-TR-AhmetNeural', locale: 'tr-TR', gender: 'male' },

  { id: 'ru-female-svetlana', label: 'Svetlana — Русский (Female)', edgeVoice: 'ru-RU-SvetlanaNeural', locale: 'ru-RU', gender: 'female' },
  { id: 'ru-male-dmitry', label: 'Dmitry — Русский (Male)', edgeVoice: 'ru-RU-DmitryNeural', locale: 'ru-RU', gender: 'male' },

  { id: 'bn-female-nabanita', label: 'Nabanita — Bengali (Female)', edgeVoice: 'bn-BD-NabanitaNeural', locale: 'bn-BD', gender: 'female' },
  { id: 'pa-female-vaani', label: 'Vaani — Punjabi (Female)', edgeVoice: 'pa-IN-VaaniNeural', locale: 'pa-IN', gender: 'female' },
  { id: 'fa-female-dilara', label: 'Dilara — Persian (Female)', edgeVoice: 'fa-IR-DilaraNeural', locale: 'fa-IR', gender: 'female' },
  { id: 'fa-male-farid', label: 'Farid — Persian (Male)', edgeVoice: 'fa-IR-FaridNeural', locale: 'fa-IR', gender: 'male' },
];

const LOCALE_DEFAULT_VOICES = {
  'en-US': 'en-US-AvaMultilingualNeural',
  'en-GB': 'en-GB-SoniaNeural',
  'es-ES': 'es-ES-ElviraNeural',
  'es-MX': 'es-MX-DaliaNeural',
  'ur-PK': 'ur-PK-UzmaNeural',
  'hi-IN': 'hi-IN-SwaraNeural',
  'ar-SA': 'ar-SA-ZariyahNeural',
  'fr-FR': 'fr-FR-DeniseNeural',
  'de-DE': 'de-DE-KatjaNeural',
  'it-IT': 'it-IT-ElsaNeural',
  'pt-BR': 'pt-BR-FranciscaNeural',
  'pt-PT': 'pt-PT-RaquelNeural',
  'zh-CN': 'zh-CN-XiaoxiaoNeural',
  'zh-TW': 'zh-TW-HsiaoChenNeural',
  'ja-JP': 'ja-JP-NanamiNeural',
  'ko-KR': 'ko-KR-SunHiNeural',
  'tr-TR': 'tr-TR-EmelNeural',
  'ru-RU': 'ru-RU-SvetlanaNeural',
  'bn-BD': 'bn-BD-NabanitaNeural',
  'pa-IN': 'pa-IN-VaaniNeural',
  'fa-IR': 'fa-IR-DilaraNeural',
};

function getVoiceById(id) {
  return PREMIUM_VOICES.find((v) => v.id === id) || PREMIUM_VOICES[0];
}

function resolveEdgeVoice(voiceId, locale, genderPreference = 'female') {
  const selected = getVoiceById(voiceId);
  if (selected.edgeVoice) return selected.edgeVoice;

  const prefix = locale.split('-')[0];
  const matches = PREMIUM_VOICES.filter(
    (v) => v.edgeVoice && (v.locale === locale || v.locale.startsWith(`${prefix}-`))
  );

  if (genderPreference !== 'any') {
    const genderMatch = matches.filter((v) => v.gender === genderPreference);
    if (genderMatch.length) return genderMatch[0].edgeVoice;
  }

  if (matches.length) return matches[0].edgeVoice;
  return LOCALE_DEFAULT_VOICES[locale] || LOCALE_DEFAULT_VOICES['en-US'];
}

function addNaturalPauses(text) {
  return text
    .replace(/([.!?])\s+/g, '$1 <break time="350ms"/> ')
    .replace(/([,;:])\s+/g, '$1 <break time="180ms"/> ')
    .replace(/\n+/g, ' <break time="500ms"/> ');
}

function buildSsml(text, voiceName, { rate = 1, pitch = 0, volume = 1 }) {
  const safe = text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

  const withPauses = addNaturalPauses(safe);
  const ratePct = Math.round((rate - 1) * 100);
  const rateStr = ratePct >= 0 ? `+${ratePct}%` : `${ratePct}%`;
  const pitchHz = pitch >= 0 ? `+${pitch}Hz` : `${pitch}Hz`;
  const volPct = Math.round((volume - 1) * 100);
  const volStr = volPct >= 0 ? `+${volPct}%` : `${volPct}%`;

  return `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="en-US">
    <voice name="${voiceName}">
      <prosody rate="${rateStr}" pitch="${pitchHz}" volume="${volStr}">
        ${withPauses}
      </prosody>
    </voice>
  </speak>`;
}

module.exports = {
  PREMIUM_VOICES,
  LOCALE_DEFAULT_VOICES,
  getVoiceById,
  resolveEdgeVoice,
  buildSsml,
  addNaturalPauses,
};
