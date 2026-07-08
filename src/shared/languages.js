'use strict';

/** BCP-47 locales with native labels for settings UI */
const SUPPORTED_LOCALES = [
  { code: 'auto', label: 'Auto Detect' },
  { code: 'en-US', label: 'English (US)', franc: 'eng' },
  { code: 'en-GB', label: 'English (UK)', franc: 'eng' },
  { code: 'es-ES', label: 'Español (España)', franc: 'spa' },
  { code: 'es-MX', label: 'Español (México)', franc: 'spa' },
  { code: 'ur-PK', label: 'اردو (Urdu)', franc: 'urd' },
  { code: 'hi-IN', label: 'हिन्दी (Hindi)', franc: 'hin' },
  { code: 'ar-SA', label: 'العربية (Arabic)', franc: 'arb' },
  { code: 'fr-FR', label: 'Français', franc: 'fra' },
  { code: 'de-DE', label: 'Deutsch', franc: 'deu' },
  { code: 'it-IT', label: 'Italiano', franc: 'ita' },
  { code: 'pt-BR', label: 'Português (Brasil)', franc: 'por' },
  { code: 'pt-PT', label: 'Português (Portugal)', franc: 'por' },
  { code: 'zh-CN', label: '中文 (简体)', franc: 'cmn' },
  { code: 'zh-TW', label: '中文 (繁體)', franc: 'cmn' },
  { code: 'ja-JP', label: '日本語', franc: 'jpn' },
  { code: 'ko-KR', label: '한국어', franc: 'kor' },
  { code: 'tr-TR', label: 'Türkçe', franc: 'tur' },
  { code: 'ru-RU', label: 'Русский', franc: 'rus' },
  { code: 'bn-BD', label: 'বাংলা (Bengali)', franc: 'ben' },
  { code: 'pa-IN', label: 'ਪੰਜਾਬੀ (Punjabi)', franc: 'pan' },
  { code: 'fa-IR', label: 'فارسی (Persian)', franc: 'fas' },
  { code: 'nl-NL', label: 'Nederlands', franc: 'nld' },
  { code: 'pl-PL', label: 'Polski', franc: 'pol' },
  { code: 'sv-SE', label: 'Svenska', franc: 'swe' },
  { code: 'id-ID', label: 'Bahasa Indonesia', franc: 'ind' },
  { code: 'vi-VN', label: 'Tiếng Việt', franc: 'vie' },
  { code: 'th-TH', label: 'ไทย', franc: 'tha' },
  { code: 'uk-UA', label: 'Українська', franc: 'ukr' },
  { code: 'el-GR', label: 'Ελληνικά', franc: 'ell' },
  { code: 'he-IL', label: 'עברית', franc: 'heb' },
  { code: 'ms-MY', label: 'Bahasa Melayu', franc: 'msa' },
  { code: 'ta-IN', label: 'தமிழ் (Tamil)', franc: 'tam' },
  { code: 'te-IN', label: 'తెలుగు (Telugu)', franc: 'tel' },
  { code: 'mr-IN', label: 'मराठी (Marathi)', franc: 'mar' },
  { code: 'gu-IN', label: 'ગુજરાતી (Gujarati)', franc: 'guj' },
  { code: 'kn-IN', label: 'ಕನ್ನಡ (Kannada)', franc: 'kan' },
  { code: 'ml-IN', label: 'മലയാളം (Malayalam)', franc: 'mal' },
  { code: 'sw-KE', label: 'Kiswahili', franc: 'swa' },
  { code: 'ro-RO', label: 'Română', franc: 'ron' },
  { code: 'cs-CZ', label: 'Čeština', franc: 'ces' },
  { code: 'hu-HU', label: 'Magyar', franc: 'hun' },
  { code: 'fi-FI', label: 'Suomi', franc: 'fin' },
  { code: 'da-DK', label: 'Dansk', franc: 'dan' },
  { code: 'no-NO', label: 'Norsk', franc: 'nob' },
];

/** Map franc ISO 639-3 codes to preferred BCP-47 locale */
const FRANC_TO_LOCALE = {
  eng: 'en-US',
  spa: 'es-ES',
  urd: 'ur-PK',
  hin: 'hi-IN',
  arb: 'ar-SA',
  ara: 'ar-SA',
  fra: 'fr-FR',
  deu: 'de-DE',
  ita: 'it-IT',
  por: 'pt-BR',
  cmn: 'zh-CN',
  jpn: 'ja-JP',
  kor: 'ko-KR',
  tur: 'tr-TR',
  rus: 'ru-RU',
  ben: 'bn-BD',
  pan: 'pa-IN',
  fas: 'fa-IR',
  nld: 'nl-NL',
  pol: 'pl-PL',
  swe: 'sv-SE',
  ind: 'id-ID',
  vie: 'vi-VN',
  tha: 'th-TH',
  ukr: 'uk-UA',
  ell: 'el-GR',
  heb: 'he-IL',
  msa: 'ms-MY',
  tam: 'ta-IN',
  tel: 'te-IN',
  mar: 'mr-IN',
  guj: 'gu-IN',
  kan: 'kn-IN',
  mal: 'ml-IN',
  swa: 'sw-KE',
  ron: 'ro-RO',
  ces: 'cs-CZ',
  hun: 'hu-HU',
  fin: 'fi-FI',
  dan: 'da-DK',
  nob: 'no-NO',
};

function francToLocale(francCode) {
  if (!francCode || francCode === 'und') return 'en-US';
  return FRANC_TO_LOCALE[francCode] || 'en-US';
}

function localeFromManualSetting(setting) {
  if (!setting || setting === 'auto') return null;
  return setting;
}

module.exports = {
  SUPPORTED_LOCALES,
  FRANC_TO_LOCALE,
  francToLocale,
  localeFromManualSetting,
};
