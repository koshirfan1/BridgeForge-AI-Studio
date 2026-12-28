const { contextBridge, ipcRenderer } = require('electron');
const call = name => data => ipcRenderer.invoke(name, data);
contextBridge.exposeInMainWorld('forge', Object.fromEntries(
  ['import', 'open', 'save', 'autosave', 'ask', 'export'].map(n => [n, call(n)])));
