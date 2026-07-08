'use strict';

const path = require('path');
const { app, BrowserWindow, shell, nativeTheme, session } = require('electron');
const { APP_NAME } = require('../shared/constants');
const { registerIpcHandlers, setMainWindow, broadcast } = require('./ipcHandlers');
const {
  createBubbleWindow,
  setBubbleVisible,
  updateBubbleSize,
  updateBubbleAppearance,
} = require('./bubbleWindow');
const { createFloatingPanel, toggleFloatingPanel } = require('./floatingPanel');
const { getScreenService } = require('../services/screenService');
const { getAnalysisEngine } = require('../services/analysisEngine');
const { getSettingsStore } = require('../services/settingsStore');
const { buildAppearanceVars } = require('../shared/appearance');
const { createTray, setTrayCallbacks, refreshTrayMenu, getIsQuitting } = require('./tray');
const { registerShortcuts, unregisterAll } = require('./shortcuts');
const { getChatStore } = require('../services/chatStore');

let mainWindow = null;

function createMainWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 840,
    minWidth: 960,
    minHeight: 680,
    title: APP_NAME,
    backgroundColor: '#090b10',
    show: false,
    autoHideMenuBar: true,
    icon: path.join(__dirname, '../../assets/icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  setMainWindow(mainWindow);

  mainWindow.once('ready-to-show', () => {
    applyWindowAppearance();
    mainWindow.show();
  });

  mainWindow.loadFile(path.join(__dirname, '../renderer/index.html'));

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });

  mainWindow.on('close', (e) => {
    if (!getIsQuitting()) {
      e.preventDefault();
      mainWindow.hide();
    }
  });

  mainWindow.on('closed', () => {
    getAnalysisEngine().stop();
    getScreenService().revokePermission();
    mainWindow = null;
    setMainWindow(null);
  });

  setTrayCallbacks({
    mainWindow,
    newChat: () => {
      getChatStore().createChat('New Chat');
      broadcast('chats:changed', getChatStore().getSnapshot());
      broadcast('app:navigate', { view: 'chat', action: 'new-chat' });
    },
    openSettings: () => broadcast('app:navigate', { view: 'settings' }),
  });
}

function applyWindowAppearance() {
  const settings = getSettingsStore().getAll();
  const appearance = buildAppearanceVars(settings, nativeTheme.shouldUseDarkColors);
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.setOpacity(Number(appearance.css['--window-opacity']) || 1);
  }
  broadcast('appearance:changed', appearance);
  updateBubbleAppearance();
}

function setupBubbleActions() {
  createBubbleWindow();
}

function applySettings(settings) {
  setBubbleVisible(settings.bubbleVisible);
  updateBubbleSize();
  if (settings.floatingPanelVisible) {
    toggleFloatingPanel(true);
  }
  applyWindowAppearance();
  refreshTrayMenu();
}

function setupScreenSessionPermissions() {
  const ses = session.defaultSession;

  ses.setPermissionCheckHandler((_webContents, permission) => {
    return permission === 'media' || permission === 'display-capture' || permission === 'mediaKeySystem';
  });

  ses.setPermissionRequestHandler((_webContents, permission, callback) => {
    const allowed = permission === 'media' || permission === 'display-capture' || permission === 'mediaKeySystem';
    callback(allowed);
  });
}

app.whenReady().then(() => {
  nativeTheme.themeSource = 'system';
  setupScreenSessionPermissions();
  registerIpcHandlers();
  createMainWindow();
  setupBubbleActions();
  createFloatingPanel();
  createTray();

  const settingsStore = getSettingsStore();
  applySettings(settingsStore.getAll());

  settingsStore.onChange((settings) => {
    applySettings(settings);
    broadcast('settings:changed', settings);
  });

  nativeTheme.on('updated', () => {
    applyWindowAppearance();
  });

  registerShortcuts({
    newChat: () => {
      getChatStore().createChat('New Chat');
      broadcast('chats:changed', getChatStore().getSnapshot());
      broadcast('app:navigate', { view: 'chat', action: 'new-chat' });
    },
  });

  app.on('activate', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.show();
    } else if (BrowserWindow.getAllWindows().length === 0) {
      createMainWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin' && getIsQuitting()) {
    app.quit();
  }
});

app.on('will-quit', () => {
  unregisterAll();
});

module.exports = { createMainWindow };
