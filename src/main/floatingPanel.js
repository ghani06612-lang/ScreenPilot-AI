'use strict';

const path = require('path');
const { BrowserWindow, screen } = require('electron');

let panelWindow = null;

function createFloatingPanel() {
  const display = screen.getPrimaryDisplay();
  const { width } = display.workArea;

  panelWindow = new BrowserWindow({
    width: 380,
    height: 520,
    x: width - 400,
    y: 80,
    frame: false,
    transparent: true,
    alwaysOnTop: true,
    skipTaskbar: false,
    resizable: true,
    minWidth: 320,
    minHeight: 400,
    show: false,
    title: 'ScreenPilot AI',
    backgroundColor: '#00000000',
    webPreferences: {
      preload: path.join(__dirname, 'panelPreload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  panelWindow.setAlwaysOnTop(true, 'floating');
  panelWindow.loadFile(path.join(__dirname, '../renderer/panel.html'));

  panelWindow.on('closed', () => {
    panelWindow = null;
  });

  return panelWindow;
}

function getFloatingPanel() {
  return panelWindow;
}

function toggleFloatingPanel(show) {
  if (!panelWindow || panelWindow.isDestroyed()) {
    panelWindow = createFloatingPanel();
  }
  if (show) {
    panelWindow.show();
    panelWindow.focus();
  } else {
    panelWindow.hide();
  }
}

function sendToPanel(channel, payload) {
  if (panelWindow && !panelWindow.isDestroyed()) {
    panelWindow.webContents.send(channel, payload);
  }
}

module.exports = {
  createFloatingPanel,
  getFloatingPanel,
  toggleFloatingPanel,
  sendToPanel,
};
