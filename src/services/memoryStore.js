'use strict';

const path = require('path');
const { app } = require('electron');
const { safeReadJson, safeWriteJson, errorHandler } = require('./errorHandler');

class MemoryStore {
  constructor() {
    this.messages = [];
    this.maxMessages = parseInt(process.env.MAX_MEMORY_MESSAGES || '100', 10);
    this.filePath = path.join(app.getPath('userData'), 'conversations.json');
    this.load();
  }

  load() {
    const saved = safeReadJson(this.filePath, { messages: [] });
    this.messages = Array.isArray(saved.messages) ? saved.messages : [];
    this.trim();
  }

  persist() {
    safeWriteJson(this.filePath, { messages: this.messages, updatedAt: new Date().toISOString() });
  }

  trim() {
    if (this.messages.length > this.maxMessages) {
      this.messages = this.messages.slice(-this.maxMessages);
    }
  }

  getMessages() {
    return [...this.messages];
  }

  addMessage(role, content, meta = {}) {
    const message = {
      role,
      content,
      timestamp: new Date().toISOString(),
      ...meta,
    };
    this.messages.push(message);
    this.trim();
    this.persist();
    return message;
  }

  addUserMessage(text) {
    return this.addMessage('user', text);
  }

  addAssistantMessage(text) {
    return this.addMessage('assistant', text);
  }

  addSystemNote(text) {
    return this.addMessage('system', text);
  }

  clear() {
    this.messages = [];
    this.persist();
  }

  toApiMessages(includeSystem = true) {
    return this.messages
      .filter((m) => includeSystem || m.role !== 'system')
      .map((m) => ({
        role: m.role,
        content: m.content,
      }));
  }
}

let storeInstance = null;

function getMemoryStore() {
  if (!storeInstance) {
    storeInstance = new MemoryStore();
  }
  return storeInstance;
}

module.exports = { MemoryStore, getMemoryStore };
