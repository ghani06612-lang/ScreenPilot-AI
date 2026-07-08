'use strict';

const { contextBridge, ipcRenderer } = require('electron');

const api = {
  getConfig: () => ipcRenderer.invoke('app:get-config'),
  getSettings: () => ipcRenderer.invoke('settings:get'),
  setSettings: (partial) => ipcRenderer.invoke('settings:set', partial),
  sendMessage: (message) => ipcRenderer.invoke('chat:send', { message }),
  startAnalysis: () => ipcRenderer.invoke('analysis:start'),
  stopAnalysis: () => ipcRenderer.invoke('analysis:stop'),
  grantScreenPermission: () => ipcRenderer.invoke('screen:grant-permission'),
  showMain: () => ipcRenderer.invoke('window:show-main'),
  voiceGetCatalog: () => ipcRenderer.invoke('voice:get-catalog'),
  voiceSpeak: (payload) => ipcRenderer.invoke('voice:speak', payload),
  voiceCancel: () => ipcRenderer.invoke('voice:cancel'),
  voiceTranscribe: (payload) => ipcRenderer.invoke('voice:transcribe', payload),
  voiceSetUserSpeaking: (speaking) =>
    ipcRenderer.invoke('voice:set-user-speaking', { speaking }),
  onAnalysisResult: (cb) => subscribe('analysis:result', cb),
  onVoiceAudio: (cb) => subscribe('voice:audio', cb),
  onVoiceCancel: (cb) => subscribe('voice:cancel', cb),
  onError: (cb) => subscribe('app:error', cb),
};

function subscribe(channel, callback) {
  const handler = (_event, data) => callback(data);
  ipcRenderer.on(channel, handler);
  return () => ipcRenderer.removeListener(channel, handler);
}

contextBridge.exposeInMainWorld('screenPilot', api);
