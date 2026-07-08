'use strict';

const { globalShortcut } = require('electron');
const { getSettingsStore } = require('../services/settingsStore');
const { setBubbleVisible } = require('./bubbleWindow');
const { showMainWindow } = require('./tray');

let registered = [];

function unregisterAll() {
  for (const accel of registered) {
    try {
      globalShortcut.unregister(accel);
    } catch {
      /* ignore */
    }
  }
  registered = [];
}

function registerShortcuts(handlers = {}) {
  unregisterAll();
  const settings = getSettingsStore().getAll();

  const bindings = [
    { accel: settings.shortcutToggleBubble, fn: () => {
      const store = getSettingsStore();
      const next = !store.get('bubbleVisible');
      store.set({ bubbleVisible: next });
      setBubbleVisible(next);
    }},
    { accel: settings.shortcutNewChat, fn: () => {
      showMainWindow();
      handlers.newChat?.();
    }},
    { accel: settings.shortcutShowMain, fn: () => showMainWindow() },
  ];

  for (const { accel, fn } of bindings) {
    if (!accel) continue;
    try {
      if (globalShortcut.register(accel, fn)) {
        registered.push(accel);
      }
    } catch {
      /* ignore invalid accelerator */
    }
  }
}

module.exports = { registerShortcuts, unregisterAll };
