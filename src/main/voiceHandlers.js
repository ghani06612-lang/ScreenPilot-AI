'use strict';

const { ipcMain } = require('electron');
const { getVoiceOrchestrator } = require('../services/voiceOrchestrator');
const { getLanguageDetector } = require('../services/languageDetector');
const { getSttService } = require('../services/sttService');
const { errorHandler } = require('../services/errorHandler');

function registerVoiceHandlers(broadcast) {
  const voice = getVoiceOrchestrator();

  voice.onEvent((event) => {
    if (event.type === 'audio') {
      broadcast('voice:audio', event);
    } else if (event.type === 'cancel-playback') {
      broadcast('voice:cancel', {});
    } else if (event.type === 'error') {
      broadcast('app:error', { message: event.message, context: 'voice' });
    }
  });

  ipcMain.handle('voice:get-catalog', () => ({
    ok: true,
    ...voice.getCatalog(),
  }));

  ipcMain.handle('voice:speak', async (_event, { text, locale }) => {
    try {
      const result = await voice.speak(text, locale);
      return result;
    } catch (error) {
      const entry = errorHandler.handle(error, 'voice:speak');
      return { ok: false, error: entry.message };
    }
  });

  ipcMain.handle('voice:cancel', () => {
    voice.cancelSpeech();
    return { ok: true };
  });

  ipcMain.handle('voice:transcribe', async (_event, { audioBase64, mimeType }) => {
    try {
      const buffer = Buffer.from(audioBase64, 'base64');
      const result = await voice.transcribeAudio(buffer, mimeType || 'audio/webm');
      return result;
    } catch (error) {
      const entry = errorHandler.handle(error, 'voice:transcribe');
      return { ok: false, useFallback: true, error: entry.message };
    }
  });

  ipcMain.handle('voice:stt-status', async () => {
    return { ok: true, ...(await getSttService().getStatus()) };
  });

  ipcMain.handle('voice:set-user-speaking', (_event, { speaking }) => {
    voice.setUserSpeaking(Boolean(speaking));
    return { ok: true };
  });

  ipcMain.handle('voice:detect-language', async (_event, { text, manualMode }) => {
    const locale = await getLanguageDetector().detectFromText(text, manualMode || 'auto');
    return { ok: true, locale };
  });
}

/** Speak via premium TTS and broadcast audio to all windows */
async function premiumSpeak(broadcast, text, locale = null) {
  const voice = getVoiceOrchestrator();
  const result = await voice.speak(text, locale);
  return result;
}

module.exports = { registerVoiceHandlers, premiumSpeak };
