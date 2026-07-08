'use strict';

const { ipcMain, BrowserWindow, app, nativeTheme } = require('electron');
const { LANGUAGES } = require('../shared/constants');
const { getMultilingualSystemPrompt } = require('../shared/systemPrompt');
const { getLanguageDetector } = require('../services/languageDetector');
const { registerVoiceHandlers, premiumSpeak } = require('./voiceHandlers');
const { getMeshClient } = require('../services/meshClient');
const { getMemoryStore } = require('../services/memoryStore');
const { getScreenService } = require('../services/screenService');
const { getSettingsStore } = require('../services/settingsStore');
const { getAnalysisEngine } = require('../services/analysisEngine');
const { errorHandler } = require('../services/errorHandler');
const { sendBubbleState, updateBubbleSize, setBubbleVisible, updateBubbleAppearance } = require('./bubbleWindow');
const { toggleFloatingPanel } = require('./floatingPanel');
const { refreshTrayMenu } = require('./tray');
const { buildAppearanceVars } = require('../shared/appearance');
const { registerChatAuthHandlers } = require('./chatAuthHandlers');
const { getChatStore } = require('../services/chatStore');

let mainWindow = null;
const windows = new Set();

function setMainWindow(win) {
  mainWindow = win;
  if (win) windows.add(win);
}

function broadcast(channel, payload) {
  for (const win of BrowserWindow.getAllWindows()) {
    if (!win.isDestroyed()) {
      win.webContents.send(channel, payload);
    }
  }
}

function registerIpcHandlers() {
  const mesh = getMeshClient();
  const memory = getMemoryStore();
  const screen = getScreenService();
  const settings = getSettingsStore();
  const analysis = getAnalysisEngine();

  function resolveChatLocale(message) {
    const mode = settings.get('languageMode') || settings.get('language') || 'auto';
    return getLanguageDetector().detectFromTextSync(message, mode);
  }

  async function speakReply(text, userMessage) {
    if (!settings.get('voiceEnabled')) return;
    const locale = resolveChatLocale(userMessage || text);
    await premiumSpeak(broadcast, text, locale);
  }

  registerVoiceHandlers(broadcast);
  registerChatAuthHandlers(broadcast);

  analysis.onEvent((event) => {
    if (event.type === 'analysis') {
      broadcast('analysis:result', event);
      if (event.autoSpeak) {
        speakReply(event.reply, event.reply);
      }
      sendBubbleState({ analyzing: false, speaking: event.autoSpeak });
    } else if (event.type === 'status') {
      sendBubbleState({ analyzing: event.analyzing });
    } else if (event.type === 'frame') {
      broadcast('screen:watch-frame', event);
    } else if (event.type === 'error') {
      broadcast('app:error', { message: event.message, context: 'analysis' });
    }
  });

  ipcMain.handle('app:get-config', () => {
    const all = settings.getAll();
    const appearance = buildAppearanceVars(all, nativeTheme.shouldUseDarkColors);
    return {
      appName: 'ScreenPilot AI',
      model: mesh.model,
      apiConfigured: mesh.isConfigured(),
      languages: LANGUAGES,
      ...all,
      resolvedTheme: appearance.theme,
      appearanceCss: appearance.css,
      screenPermission: screen.hasPermission(),
      analysis: analysis.getStatus(),
      maxMemoryMessages: memory.maxMessages,
    };
  });

  ipcMain.handle('appearance:get', () => {
    const all = settings.getAll();
    return { ok: true, ...buildAppearanceVars(all, nativeTheme.shouldUseDarkColors) };
  });

  ipcMain.handle('bubble:set-visible', (_e, { visible }) => {
    settings.set({ bubbleVisible: visible });
    setBubbleVisible(visible);
    refreshTrayMenu();
    return { ok: true, visible };
  });

  ipcMain.handle('settings:get', () => settings.getAll());

  ipcMain.handle('settings:set', (_event, partial) => {
    const updated = settings.set(partial);
    if (partial.bubbleSize) updateBubbleSize();
    if (partial.bubbleVisible != null) {
      setBubbleVisible(partial.bubbleVisible);
      refreshTrayMenu();
    }
    if (partial.floatingPanelVisible != null) {
      toggleFloatingPanel(partial.floatingPanelVisible);
    }
    if (
      partial.themeMode != null ||
      partial.accentColor != null ||
      partial.backgroundBlur != null ||
      partial.roundedCorners != null ||
      partial.windowTransparency != null ||
      partial.fontSize != null ||
      partial.uiScale != null ||
      partial.chatWidth != null ||
      partial.sidebarWidth != null ||
      partial.bubbleOpacity != null
    ) {
      const appearance = buildAppearanceVars(updated, nativeTheme.shouldUseDarkColors);
      broadcast('appearance:changed', appearance);
      updateBubbleAppearance();
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.setOpacity(Number(appearance.css['--window-opacity']) || 1);
      }
    }
    if (partial.screenMonitoring === false) {
      analysis.stop();
    } else if (partial.screenMonitoring === true && screen.hasPermission()) {
      analysis.start();
    }
    refreshTrayMenu();
    return { ok: true, settings: updated };
  });

  ipcMain.handle('screen:request-permission', async () => {
    return { ok: true, needsConfirmation: true };
  });

  ipcMain.handle('screen:grant-permission', async () => {
    try {
      screen.grantPermission();
      const shot = await screen.capturePrimaryScreen();
      broadcast('screen:frame', shot);
      broadcast('screen:permission', { granted: true });
      return { ok: true, granted: true };
    } catch (error) {
      screen.revokePermission();
      const entry = errorHandler.handle(error, 'screen:grant-permission');
      return { ok: false, error: entry.message, denied: true };
    }
  });

  ipcMain.handle('screen:revoke-permission', async () => {
    analysis.stop();
    settings.set({ screenMonitoring: false });
    screen.revokePermission();
    broadcast('screen:permission', { granted: false });
    return { ok: true, granted: false };
  });

  ipcMain.handle('screen:permission-status', () => ({
    ok: true,
    granted: screen.hasPermission(),
  }));

  ipcMain.handle('memory:get', () => memory.getMessages());

  ipcMain.handle('memory:clear', () => {
    memory.clear();
    return { ok: true };
  });

  ipcMain.handle('chat:send', async (_event, { message, includeScreenshot = false }) => {
    try {
      const chatStore = getChatStore();
      const activeChat = chatStore.getActiveChat();
      const mode = settings.get('languageMode') || settings.get('language') || 'auto';
      const locale = await getLanguageDetector().detectFromText(message, mode);

      chatStore.addMessage(activeChat.id, 'user', message);
      const history = chatStore.getMessages(activeChat.id).map((m) => ({
        role: m.role,
        content: m.content,
      }));
      let reply;

      if (includeScreenshot) {
        const shot = await screen.capturePrimaryScreen();
        broadcast('screen:frame', shot);
        reply = await mesh.chatWithScreenshot(history, shot.base64, message, locale);
      } else {
        const lastShot = screen.getLastScreenshot();
        if (lastShot && /screen|see|look|showing/i.test(message)) {
          reply = await mesh.chatWithScreenshot(history, lastShot.base64, message, locale);
        } else {
          reply = await mesh.chat([
            { role: 'system', content: getMultilingualSystemPrompt(locale) },
            ...history.filter((m) => m.role !== 'system'),
          ]);
        }
      }

      chatStore.addMessage(activeChat.id, 'assistant', reply);
      memory.addUserMessage(message);
      memory.addAssistantMessage(reply);
      await speakReply(reply, message);
      broadcast('chats:changed', chatStore.getSnapshot());
      return { ok: true, reply, locale, chatId: activeChat.id };
    } catch (error) {
      const entry = errorHandler.handle(error, 'chat:send');
      return { ok: false, error: entry.message };
    }
  });

  ipcMain.handle('chat:send-with-screen', async (_event, { message }) => {
    try {
      const chatStore = getChatStore();
      const activeChat = chatStore.getActiveChat();
      const mode = settings.get('languageMode') || settings.get('language') || 'auto';
      const locale = await getLanguageDetector().detectFromText(message, mode);

      chatStore.addMessage(activeChat.id, 'user', `[Screen] ${message}`);
      const history = chatStore.getMessages(activeChat.id).map((m) => ({
        role: m.role,
        content: m.content,
      }));
      const shot = await screen.capturePrimaryScreen();
      broadcast('screen:frame', shot);
      const reply = await mesh.chatWithScreenshot(history, shot.base64, message, locale);
      chatStore.addMessage(activeChat.id, 'assistant', reply);
      memory.addUserMessage(`[Screen capture] ${message}`);
      memory.addAssistantMessage(reply);
      await speakReply(reply, message);
      broadcast('chats:changed', chatStore.getSnapshot());
      return { ok: true, reply, screenshot: shot.dataUrl, locale, chatId: activeChat.id };
    } catch (error) {
      const entry = errorHandler.handle(error, 'chat:send-with-screen');
      return { ok: false, error: entry.message };
    }
  });

  ipcMain.handle('screen:capture', async () => {
    try {
      const shot = await screen.capturePrimaryScreen();
      broadcast('screen:frame', shot);
      return { ok: true, ...shot };
    } catch (error) {
      const entry = errorHandler.handle(error, 'screen:capture');
      return { ok: false, error: entry.message };
    }
  });

  ipcMain.handle('screen:get-sources', async () => {
    try {
      return { ok: true, sources: await screen.getSources() };
    } catch (error) {
      const entry = errorHandler.handle(error, 'screen:get-sources');
      return { ok: false, error: entry.message };
    }
  });

  ipcMain.handle('screen:start-watch', async () => {
    if (!screen.hasPermission()) {
      return { ok: false, error: 'Screen permission required.' };
    }
    try {
      const status = screen.startWatching((frame) => broadcast('screen:watch-frame', frame));
      return { ok: true, ...status };
    } catch (error) {
      const entry = errorHandler.handle(error, 'screen:start-watch');
      return { ok: false, error: entry.message };
    }
  });

  ipcMain.handle('screen:stop-watch', async () => {
    try {
      return { ok: true, ...screen.stopWatching() };
    } catch (error) {
      const entry = errorHandler.handle(error, 'screen:stop-watch');
      return { ok: false, error: entry.message };
    }
  });

  ipcMain.handle('screen:watch-status', () => ({
    ok: true,
    ...screen.getWatchStatus(),
  }));

  ipcMain.handle('screen:analyze-now', async (_event, { prompt }) => {
    try {
      const result = await analysis.analyzeOnce();
      return { ok: true, ...result };
    } catch (error) {
      const entry = errorHandler.handle(error, 'screen:analyze-now');
      return { ok: false, error: entry.message };
    }
  });

  ipcMain.handle('analysis:start', async () => {
    if (!screen.hasPermission()) {
      return { ok: false, error: 'Grant screen permission before starting monitoring.' };
    }
    try {
      settings.set({ screenMonitoring: true });
      const status = analysis.start();
      sendBubbleState({ monitoring: true });
      return { ok: true, ...status };
    } catch (error) {
      const entry = errorHandler.handle(error, 'analysis:start');
      return { ok: false, error: entry.message };
    }
  });

  ipcMain.handle('analysis:stop', async () => {
    settings.set({ screenMonitoring: false });
    analysis.stop();
    sendBubbleState({ monitoring: false });
    return { ok: true, running: false };
  });

  ipcMain.handle('analysis:status', () => ({
    ok: true,
    ...analysis.getStatus(),
    screenMonitoring: settings.get('screenMonitoring'),
  }));

  ipcMain.handle('window:toggle-panel', (_event, { visible }) => {
    toggleFloatingPanel(visible);
    settings.set({ floatingPanelVisible: visible });
    return { ok: true };
  });

  ipcMain.handle('window:show-main', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.show();
      mainWindow.focus();
    }
    return { ok: true };
  });

  ipcMain.handle('window:prepare-modal', () => {
    toggleFloatingPanel(false);
    setBubbleVisible(false);
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.show();
      mainWindow.focus();
    }
    return { ok: true };
  });

  ipcMain.handle('window:restore-overlays', () => {
    const s = settings.getAll();
    setBubbleVisible(s.bubbleVisible);
    if (s.floatingPanelVisible) {
      toggleFloatingPanel(true);
    }
    return { ok: true };
  });

  ipcMain.handle('errors:get-recent', () => ({
    ok: true,
    errors: errorHandler.getRecentErrors(),
  }));

  ipcMain.on('internal:toggle-monitor', () => {
    if (settings.get('screenMonitoring')) {
      settings.set({ screenMonitoring: false });
      analysis.stop();
      sendBubbleState({ monitoring: false });
    } else if (screen.hasPermission()) {
      settings.set({ screenMonitoring: true });
      analysis.start();
      sendBubbleState({ monitoring: true });
    } else {
      broadcast('screen:request-confirm', {});
    }
  });

  ipcMain.on('bubble:action', (_event, action) => {
    const chatStore = getChatStore();
    if (action === 'open-panel') toggleFloatingPanel(true);
    else if (action === 'open-main' && mainWindow) {
      mainWindow.show();
      mainWindow.focus();
    } else if (action === 'toggle-monitor') {
      ipcMain.emit('internal:toggle-monitor');
    } else if (action === 'hide-bubble') {
      settings.set({ bubbleVisible: false });
      setBubbleVisible(false);
      refreshTrayMenu();
    } else if (action === 'show-bubble') {
      settings.set({ bubbleVisible: true });
      setBubbleVisible(true);
      refreshTrayMenu();
    } else if (action === 'start-screen') {
      if (!screen.hasPermission()) {
        broadcast('screen:request-confirm', {});
        if (mainWindow) { mainWindow.show(); mainWindow.focus(); }
      } else {
        settings.set({ screenMonitoring: true });
        analysis.start();
        sendBubbleState({ monitoring: true });
      }
    } else if (action === 'stop-screen') {
      settings.set({ screenMonitoring: false });
      analysis.stop();
      sendBubbleState({ monitoring: false });
    } else if (action === 'toggle-voice') {
      const next = !settings.get('voiceEnabled');
      settings.set({ voiceEnabled: next });
      broadcast('settings:changed', settings.getAll());
    } else if (action === 'new-chat') {
      chatStore.createChat('New Chat');
      broadcast('chats:changed', chatStore.getSnapshot());
      broadcast('app:navigate', { view: 'chat', action: 'new-chat' });
      if (mainWindow) { mainWindow.show(); mainWindow.focus(); }
    } else if (action === 'open-settings') {
      broadcast('app:navigate', { view: 'settings' });
      if (mainWindow) { mainWindow.show(); mainWindow.focus(); }
    } else if (action === 'exit') {
      const { setQuitting } = require('./tray');
      setQuitting(true);
      app.quit();
    }
  });

  errorHandler.onError((entry) => broadcast('app:error', entry));
}

module.exports = { registerIpcHandlers, setMainWindow, broadcast, sendToRenderer: broadcast };
