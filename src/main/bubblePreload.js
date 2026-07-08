'use strict';

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('bubble', {
  action: (name) => ipcRenderer.send('bubble:action', name),
  onState: (callback) => {
    const handler = (_event, data) => callback(data);
    ipcRenderer.on('bubble:state', handler);
    return () => ipcRenderer.removeListener('bubble:state', handler);
  },
  onSize: (callback) => {
    const handler = (_event, data) => callback(data);
    ipcRenderer.on('bubble:size', handler);
    return () => ipcRenderer.removeListener('bubble:size', handler);
  },
  onAppearance: (callback) => {
    const handler = (_event, data) => callback(data);
    ipcRenderer.on('bubble:appearance', handler);
    return () => ipcRenderer.removeListener('bubble:appearance', handler);
  },
});
