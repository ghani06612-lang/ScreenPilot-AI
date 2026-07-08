'use strict';

const path = require('path');
const { Tray, Menu, app, nativeImage, BrowserWindow } = require('electron');
const { APP_NAME } = require('../shared/constants');
const { getSettingsStore } = require('../services/settingsStore');
const { setBubbleVisible } = require('./bubbleWindow');

let tray = null;
let mainWindowRef = null;
let onNewChat = null;
let onOpenSettings = null;
let isQuitting = false;

function setTrayCallbacks({ mainWindow, newChat, openSettings }) {
  mainWindowRef = mainWindow;
  onNewChat = newChat;
  onOpenSettings = openSettings;
}

function setQuitting(value) {
  isQuitting = value;
}

function getIsQuitting() {
  return isQuitting;
}

function buildMenu() {
  const settings = getSettingsStore();
  const bubbleVisible = settings.get('bubbleVisible');

  return Menu.buildFromTemplate([
    {
      label: `Open ${APP_NAME}`,
      click: () => showMainWindow(),
    },
    { type: 'separator' },
    {
      label: bubbleVisible ? 'Hide Bubble' : 'Show Bubble',
      click: () => {
        const next = !settings.get('bubbleVisible');
        settings.set({ bubbleVisible: next });
        setBubbleVisible(next);
      },
    },
    {
      label: 'New Chat',
      click: () => {
        showMainWindow();
        if (onNewChat) onNewChat();
      },
    },
    {
      label: 'Settings',
      click: () => {
        showMainWindow();
        if (onOpenSettings) onOpenSettings();
      },
    },
    { type: 'separator' },
    {
      label: 'Quit',
      click: () => {
        isQuitting = true;
        app.quit();
      },
    },
  ]);
}

function showMainWindow() {
  if (mainWindowRef && !mainWindowRef.isDestroyed()) {
    mainWindowRef.show();
    mainWindowRef.focus();
  }
}

function createTray() {
  if (tray) return tray;
  const iconPath = path.join(__dirname, '../../assets/icon.png');
  let icon = nativeImage.createFromPath(iconPath);
  if (icon.isEmpty()) {
    icon = nativeImage.createEmpty();
  } else {
    icon = icon.resize({ width: 16, height: 16 });
  }
  tray = new Tray(icon);
  tray.setToolTip(APP_NAME);
  tray.setContextMenu(buildMenu());
  tray.on('click', () => showMainWindow());
  tray.on('double-click', () => {
    const settings = getSettingsStore();
    const next = !settings.get('bubbleVisible');
    settings.set({ bubbleVisible: next });
    setBubbleVisible(next);
    tray.setContextMenu(buildMenu());
  });
  return tray;
}

function refreshTrayMenu() {
  if (tray) tray.setContextMenu(buildMenu());
}

function destroyTray() {
  if (tray) {
    tray.destroy();
    tray = null;
  }
}

module.exports = {
  createTray,
  refreshTrayMenu,
  destroyTray,
  showMainWindow,
  setTrayCallbacks,
  setQuitting,
  getIsQuitting,
};
