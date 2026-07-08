'use strict';

const path = require('path');
const { app } = require('electron');
const { safeReadJson, safeWriteJson } = require('./errorHandler');

function newChat(title = 'New Chat') {
  const now = new Date().toISOString();
  return {
    id: `chat_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    title,
    folderId: null,
    pinned: false,
    archived: false,
    createdAt: now,
    updatedAt: now,
    messages: [],
  };
}

class ChatStore {
  constructor() {
    this.filePath = path.join(app.getPath('userData'), 'chats.json');
    this.data = { chats: [], folders: [], activeChatId: null };
    this.load();
  }

  load() {
    this.data = safeReadJson(this.filePath, { chats: [], folders: [], activeChatId: null });
    if (!this.data.chats.length) {
      const chat = newChat('Welcome');
      chat.messages.push({
        role: 'assistant',
        content:
          'Welcome to ScreenPilot AI. I combine ChatGPT-style chat with live screen analysis. Try **New Chat**, share your screen, or ask me anything.',
        timestamp: new Date().toISOString(),
      });
      this.data.chats.push(chat);
      this.data.activeChatId = chat.id;
      this.persist();
    }
    if (!this.data.activeChatId && this.data.chats.length) {
      this.data.activeChatId = this.data.chats[0].id;
    }
  }

  persist() {
    safeWriteJson(this.filePath, this.data);
  }

  getActiveChat() {
    return this.data.chats.find((c) => c.id === this.data.activeChatId) || this.data.chats[0];
  }

  setActiveChat(id) {
    if (this.data.chats.some((c) => c.id === id)) {
      this.data.activeChatId = id;
      this.persist();
    }
    return this.getActiveChat();
  }

  listChats({ includeArchived = false, query = '' } = {}) {
    let chats = this.data.chats.filter((c) => includeArchived || !c.archived);
    if (query.trim()) {
      const q = query.toLowerCase();
      chats = chats.filter(
        (c) =>
          c.title.toLowerCase().includes(q) ||
          c.messages.some((m) => m.content?.toLowerCase().includes(q))
      );
    }
    return chats.sort((a, b) => {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      return new Date(b.updatedAt) - new Date(a.updatedAt);
    });
  }

  createChat(title) {
    const chat = newChat(title || 'New Chat');
    this.data.chats.unshift(chat);
    this.data.activeChatId = chat.id;
    this.persist();
    return chat;
  }

  renameChat(id, title) {
    const chat = this.data.chats.find((c) => c.id === id);
    if (!chat) return null;
    chat.title = title.trim() || chat.title;
    chat.updatedAt = new Date().toISOString();
    this.persist();
    return chat;
  }

  pinChat(id, pinned = true) {
    const chat = this.data.chats.find((c) => c.id === id);
    if (!chat) return null;
    chat.pinned = pinned;
    this.persist();
    return chat;
  }

  archiveChat(id, archived = true) {
    const chat = this.data.chats.find((c) => c.id === id);
    if (!chat) return null;
    chat.archived = archived;
    this.persist();
    return chat;
  }

  deleteChat(id) {
    this.data.chats = this.data.chats.filter((c) => c.id !== id);
    if (this.data.activeChatId === id) {
      this.data.activeChatId = this.data.chats[0]?.id || null;
    }
    this.persist();
  }

  addMessage(chatId, role, content, meta = {}) {
    const chat = this.data.chats.find((c) => c.id === chatId);
    if (!chat) return null;
    const msg = { role, content, timestamp: new Date().toISOString(), ...meta };
    chat.messages.push(msg);
    chat.updatedAt = msg.timestamp;
    if (role === 'user' && chat.title === 'New Chat') {
      chat.title = content.slice(0, 48) + (content.length > 48 ? '…' : '');
    }
    this.persist();
    return msg;
  }

  getMessages(chatId) {
    const chat = this.data.chats.find((c) => c.id === chatId);
    return chat ? [...chat.messages] : [];
  }

  clearChat(id) {
    const chat = this.data.chats.find((c) => c.id === id);
    if (!chat) return;
    chat.messages = [];
    this.persist();
  }

  exportChat(id) {
    const chat = this.data.chats.find((c) => c.id === id);
    return chat ? JSON.stringify(chat, null, 2) : null;
  }

  importChat(jsonStr) {
    const parsed = JSON.parse(jsonStr);
    if (!parsed.messages) throw new Error('Invalid chat export');
    parsed.id = `chat_${Date.now()}_import`;
    parsed.updatedAt = new Date().toISOString();
    this.data.chats.unshift(parsed);
    this.data.activeChatId = parsed.id;
    this.persist();
    return parsed;
  }

  createFolder(name) {
    const folder = { id: `folder_${Date.now()}`, name, createdAt: new Date().toISOString() };
    this.data.folders.push(folder);
    this.persist();
    return folder;
  }

  moveToFolder(chatId, folderId) {
    const chat = this.data.chats.find((c) => c.id === chatId);
    if (chat) {
      chat.folderId = folderId;
      this.persist();
    }
    return chat;
  }

  getSnapshot() {
    return JSON.parse(JSON.stringify(this.data));
  }
}

let instance = null;

function getChatStore() {
  if (!instance) instance = new ChatStore();
  return instance;
}

module.exports = { ChatStore, getChatStore, newChat };
