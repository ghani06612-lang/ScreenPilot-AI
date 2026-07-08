'use strict';

const { contextBridge, ipcRenderer } = require('electron');

function subscribe(channel, callback) {
  const handler = (_event, data) => callback(data);
  ipcRenderer.on(channel, handler);
  return () => ipcRenderer.removeListener(channel, handler);
}

const api = {
  getConfig: () => ipcRenderer.invoke('app:get-config'),
  getSettings: () => ipcRenderer.invoke('settings:get'),
  setSettings: (partial) => ipcRenderer.invoke('settings:set', partial),

  sendMessage: (message, includeScreenshot = false) =>
    ipcRenderer.invoke('chat:send', { message, includeScreenshot }),
  sendWithScreen: (message) => ipcRenderer.invoke('chat:send-with-screen', { message }),

  requestScreenPermission: () => ipcRenderer.invoke('screen:request-permission'),
  grantScreenPermission: () => ipcRenderer.invoke('screen:grant-permission'),
  revokeScreenPermission: () => ipcRenderer.invoke('screen:revoke-permission'),
  getScreenPermission: () => ipcRenderer.invoke('screen:permission-status'),
  captureScreen: () => ipcRenderer.invoke('screen:capture'),
  startAnalysis: () => ipcRenderer.invoke('analysis:start'),
  stopAnalysis: () => ipcRenderer.invoke('analysis:stop'),
  analyzeScreenNow: (prompt) => ipcRenderer.invoke('screen:analyze-now', { prompt }),

  togglePanel: (visible) => ipcRenderer.invoke('window:toggle-panel', { visible }),
  prepareModal: () => ipcRenderer.invoke('window:prepare-modal'),
  restoreOverlays: () => ipcRenderer.invoke('window:restore-overlays'),

  voiceGetCatalog: () => ipcRenderer.invoke('voice:get-catalog'),
  voiceTranscribe: (payload) => ipcRenderer.invoke('voice:transcribe', payload),
  voiceSetUserSpeaking: (speaking) => ipcRenderer.invoke('voice:set-user-speaking', { speaking }),
  voiceSttStatus: () => ipcRenderer.invoke('voice:stt-status'),

  chatsList: (opts) => ipcRenderer.invoke('chats:list', opts),
  chatsCreate: (title) => ipcRenderer.invoke('chats:create', { title }),
  chatsSelect: (id) => ipcRenderer.invoke('chats:select', { id }),
  chatsRename: (id, title) => ipcRenderer.invoke('chats:rename', { id, title }),
  chatsPin: (id, pinned) => ipcRenderer.invoke('chats:pin', { id, pinned }),
  chatsArchive: (id, archived) => ipcRenderer.invoke('chats:archive', { id, archived }),
  chatsDelete: (id) => ipcRenderer.invoke('chats:delete', { id }),
  chatsExport: (id) => ipcRenderer.invoke('chats:export', { id }),
  chatsImport: (data) => ipcRenderer.invoke('chats:import', { data }),
  chatsMessages: (id) => ipcRenderer.invoke('chats:messages', { id }),
  chatsFolderCreate: (name) => ipcRenderer.invoke('chats:folder-create', { name }),

  authSession: () => ipcRenderer.invoke('auth:session'),
  authSignUp: (payload) => ipcRenderer.invoke('auth:signup', payload),
  authSignIn: (payload) => ipcRenderer.invoke('auth:signin', payload),
  authOAuth: (provider) => ipcRenderer.invoke('auth:oauth', { provider }),
  authLogout: () => ipcRenderer.invoke('auth:logout'),
  authForgotPassword: (email) => ipcRenderer.invoke('auth:forgot-password', { email }),
  authActivity: () => ipcRenderer.invoke('auth:activity'),

  subscriptionPlans: () => ipcRenderer.invoke('subscription:plans'),
  subscriptionSetPlan: (planId) => ipcRenderer.invoke('subscription:set-plan', { planId }),
  subscriptionCheckFeature: (feature) => ipcRenderer.invoke('subscription:check-feature', { feature }),

  onVoiceAudio: (cb) => subscribe('voice:audio', cb),
  onVoiceCancel: (cb) => subscribe('voice:cancel', cb),
  onAnalysisResult: (cb) => subscribe('analysis:result', cb),
  onScreenFrame: (cb) => subscribe('screen:frame', cb),
  onChatsChanged: (cb) => subscribe('chats:changed', cb),
  onSettingsChanged: (cb) => subscribe('settings:changed', cb),
  onScreenPermission: (cb) => subscribe('screen:permission', cb),
  onRequestConfirm: (cb) => subscribe('screen:request-confirm', cb),
  bubbleSetVisible: (visible) => ipcRenderer.invoke('bubble:set-visible', { visible }),
  getAppearance: () => ipcRenderer.invoke('appearance:get'),

  onNavigate: (cb) => subscribe('app:navigate', cb),
  onAppearanceChanged: (cb) => subscribe('appearance:changed', cb),
  onAuthChanged: (cb) => subscribe('auth:changed', cb),
  onError: (cb) => subscribe('app:error', cb),
};

contextBridge.exposeInMainWorld('screenPilot', api);
contextBridge.exposeInMainWorld('assistant', api);
