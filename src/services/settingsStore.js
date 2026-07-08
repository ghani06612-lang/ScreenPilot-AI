'use strict';

const path = require('path');
const { app } = require('electron');
const { DEFAULT_SETTINGS, BUBBLE_SIZES } = require('../shared/constants');
const { safeReadJson, safeWriteJson } = require('./errorHandler');

class SettingsStore {
  constructor() {
    this.settings = { ...DEFAULT_SETTINGS };
    this.filePath = path.join(app.getPath('userData'), 'settings.json');
    this.listeners = new Set();
    this.load();
  }

  load() {
    const saved = safeReadJson(this.filePath, {});
    this.settings = { ...DEFAULT_SETTINGS, ...saved };
    this.persist();
  }

  persist() {
    safeWriteJson(this.filePath, this.settings);
  }

  getAll() {
    return { ...this.settings };
  }

  get(key) {
    return this.settings[key];
  }

  set(partial) {
    this.settings = { ...this.settings, ...partial };
    this.persist();
    this.notify();
    return this.getAll();
  }

  onChange(callback) {
    this.listeners.add(callback);
    return () => this.listeners.delete(callback);
  }

  notify() {
    for (const cb of this.listeners) {
      try {
        cb(this.getAll());
      } catch {
        /* ignore listener errors */
      }
    }
  }

  getBubblePixelSize() {
    return BUBBLE_SIZES[this.settings.bubbleSize] || BUBBLE_SIZES.medium;
  }
}

let instance = null;

function getSettingsStore() {
  if (!instance) {
    instance = new SettingsStore();
  }
  return instance;
}

module.exports = { SettingsStore, getSettingsStore };
