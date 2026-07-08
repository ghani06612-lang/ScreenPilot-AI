'use strict';

const { ipcMain } = require('electron');
const { getChatStore } = require('../services/chatStore');
const { getAuthStore, getSubscriptionStore } = require('../services/authStore');
const { startOAuthLogin } = require('./oauthService');

function registerChatAuthHandlers(broadcast) {
  const chats = getChatStore();
  const auth = getAuthStore();
  const subs = getSubscriptionStore();

  ipcMain.handle('chats:list', (_e, opts) => ({
    ok: true,
    chats: chats.listChats(opts || {}),
    activeChatId: chats.data.activeChatId,
    folders: chats.data.folders,
    archived: chats.listChats({ includeArchived: true, query: '' }).filter((c) => c.archived),
  }));

  ipcMain.handle('chats:create', (_e, { title }) => {
    const chat = chats.createChat(title);
    broadcast('chats:changed', chats.getSnapshot());
    return { ok: true, chat };
  });

  ipcMain.handle('chats:select', (_e, { id }) => {
    const chat = chats.setActiveChat(id);
    broadcast('chats:changed', chats.getSnapshot());
    return { ok: true, chat };
  });

  ipcMain.handle('chats:rename', (_e, { id, title }) => {
    const chat = chats.renameChat(id, title);
    broadcast('chats:changed', chats.getSnapshot());
    return { ok: true, chat };
  });

  ipcMain.handle('chats:pin', (_e, { id, pinned }) => {
    const chat = chats.pinChat(id, pinned);
    broadcast('chats:changed', chats.getSnapshot());
    return { ok: true, chat };
  });

  ipcMain.handle('chats:archive', (_e, { id, archived }) => {
    const chat = chats.archiveChat(id, archived);
    broadcast('chats:changed', chats.getSnapshot());
    return { ok: true, chat };
  });

  ipcMain.handle('chats:delete', (_e, { id }) => {
    chats.deleteChat(id);
    broadcast('chats:changed', chats.getSnapshot());
    return { ok: true };
  });

  ipcMain.handle('chats:export', (_e, { id }) => {
    const data = chats.exportChat(id);
    return { ok: Boolean(data), data };
  });

  ipcMain.handle('chats:import', (_e, { data }) => {
    try {
      const chat = chats.importChat(data);
      broadcast('chats:changed', chats.getSnapshot());
      return { ok: true, chat };
    } catch (error) {
      return { ok: false, error: error.message };
    }
  });

  ipcMain.handle('chats:messages', (_e, { id }) => ({
    ok: true,
    messages: chats.getMessages(id || chats.data.activeChatId),
  }));

  ipcMain.handle('chats:folder-create', (_e, { name }) => {
    const folder = chats.createFolder(name);
    broadcast('chats:changed', chats.getSnapshot());
    return { ok: true, folder };
  });

  ipcMain.handle('auth:session', () => ({ ok: true, session: auth.getSession(), loggedIn: auth.isLoggedIn() }));

  ipcMain.handle('auth:signup', (_e, payload) => {
    try {
      const session = auth.signUp(payload);
      broadcast('auth:changed', session);
      return { ok: true, session };
    } catch (error) {
      return { ok: false, error: error.message };
    }
  });

  ipcMain.handle('auth:signin', (_e, payload) => {
    try {
      const session = auth.signIn(payload);
      broadcast('auth:changed', session);
      return { ok: true, session };
    } catch (error) {
      return { ok: false, error: error.message };
    }
  });

  ipcMain.handle('auth:oauth', async (_e, { provider }) => {
    try {
      const profile = await startOAuthLogin(provider);
      const session = auth.oauthSignIn(provider, profile);
      broadcast('auth:changed', session);
      return { ok: true, session };
    } catch (error) {
      return { ok: false, error: error.message };
    }
  });

  ipcMain.handle('auth:forgot-password', (_e, { email }) => {
    if (!email) return { ok: false, error: 'Enter your email address.' };
    return { ok: true, message: `If an account exists for ${email}, password reset instructions were sent.` };
  });

  ipcMain.handle('auth:activity', () => {
    const session = auth.getSession();
    if (!session) return { ok: true, activity: [] };
    return {
      ok: true,
      activity: [
        { action: 'Signed in', time: session.createdAt || new Date().toISOString() },
        { action: `Plan: ${session.plan || 'free'}`, time: new Date().toISOString() },
      ],
    };
  });

  ipcMain.handle('auth:logout', () => {
    auth.logout();
    broadcast('auth:changed', null);
    return { ok: true };
  });

  ipcMain.handle('auth:update-profile', (_e, partial) => {
    try {
      const session = auth.updateProfile(partial);
      return { ok: true, session };
    } catch (error) {
      return { ok: false, error: error.message };
    }
  });

  ipcMain.handle('subscription:plans', () => ({ ok: true, plans: subs.getPlans() }));

  ipcMain.handle('subscription:set-plan', (_e, { planId }) => {
    try {
      const session = auth.setPlan(planId);
      return { ok: true, session };
    } catch (error) {
      return { ok: false, error: error.message };
    }
  });

  ipcMain.handle('subscription:check-feature', (_e, { feature }) => {
    const plan = auth.getSession()?.plan || 'free';
    return { ok: true, locked: subs.isPremiumFeature(feature, plan), plan };
  });
}

module.exports = { registerChatAuthHandlers };
