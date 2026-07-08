'use strict';

const path = require('path');
const { BrowserWindow, screen } = require('electron');
const { getSettingsStore } = require('../services/settingsStore');
const { buildAppearanceVars } = require('../shared/appearance');

let bubbleWindow = null;

function getDefaultPosition(size) {
  const display = screen.getPrimaryDisplay();
  const { width, height } = display.workArea;
  return {
    x: width - size - 24,
    y: height - size - 24,
  };
}

function snapToEdges(x, y, size) {
  const settings = getSettingsStore();
  if (!settings.get('bubbleSnapToEdges')) return { x, y };

  const display = screen.getDisplayNearestPoint({ x, y });
  const { x: dx, y: dy, width, height } = display.workArea;
  const margin = 16;
  let nx = x;
  let ny = y;

  if (x - dx < margin) nx = dx + 8;
  if (y - dy < margin) ny = dy + 8;
  if (dx + width - (x + size) < margin) nx = dx + width - size - 8;
  if (dy + height - (y + size) < margin) ny = dy + height - size - 8;

  return { x: nx, y: ny };
}

function sendAppearance() {
  if (!bubbleWindow || bubbleWindow.isDestroyed()) return;
  const settings = getSettingsStore().getAll();
  const appearance = buildAppearanceVars(settings);
  bubbleWindow.webContents.send('bubble:appearance', appearance.bubble);
}

function createBubbleWindow() {
  const settings = getSettingsStore();
  const size = settings.getBubblePixelSize();
  const savedPos = settings.get('bubblePosition');
  const pos = savedPos?.x != null ? savedPos : getDefaultPosition(size);

  bubbleWindow = new BrowserWindow({
    width: size,
    height: size,
    x: pos.x,
    y: pos.y,
    frame: false,
    transparent: true,
    alwaysOnTop: settings.get('alwaysOnTop') !== false,
    skipTaskbar: true,
    resizable: false,
    hasShadow: false,
    focusable: true,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'bubblePreload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  bubbleWindow.setAlwaysOnTop(true, 'screen-saver');
  bubbleWindow.loadFile(path.join(__dirname, '../renderer/bubble.html'));

  bubbleWindow.once('ready-to-show', () => {
    sendAppearance();
    if (settings.get('bubbleVisible')) {
      bubbleWindow.show();
    }
  });

  bubbleWindow.on('moved', () => {
    if (!bubbleWindow || bubbleWindow.isDestroyed()) return;
    const [x, y] = bubbleWindow.getPosition();
    const sizeNow = bubbleWindow.getSize()[0];
    const snapped = snapToEdges(x, y, sizeNow);
    if (snapped.x !== x || snapped.y !== y) {
      bubbleWindow.setPosition(snapped.x, snapped.y);
    }
    settings.set({ bubblePosition: { x: snapped.x, y: snapped.y } });
  });

  bubbleWindow.on('closed', () => {
    bubbleWindow = null;
  });

  return bubbleWindow;
}

function getBubbleWindow() {
  return bubbleWindow;
}

function updateBubbleSize() {
  if (!bubbleWindow || bubbleWindow.isDestroyed()) return;
  const size = getSettingsStore().getBubblePixelSize();
  const [x, y] = bubbleWindow.getPosition();
  bubbleWindow.setSize(size, size);
  bubbleWindow.setPosition(x, y);
  bubbleWindow.webContents.send('bubble:size', { size });
  sendAppearance();
}

function setBubbleVisible(visible) {
  if (!bubbleWindow || bubbleWindow.isDestroyed()) return;
  if (visible) {
    bubbleWindow.show();
  } else {
    bubbleWindow.hide();
  }
}

function sendBubbleState(state) {
  if (bubbleWindow && !bubbleWindow.isDestroyed()) {
    bubbleWindow.webContents.send('bubble:state', state);
  }
}

function updateBubbleAppearance() {
  sendAppearance();
}

module.exports = {
  createBubbleWindow,
  getBubbleWindow,
  updateBubbleSize,
  setBubbleVisible,
  sendBubbleState,
  updateBubbleAppearance,
};
