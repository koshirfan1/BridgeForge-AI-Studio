const { contextBridge, ipcRenderer } = require('electron');
const call = name => data => ipcRenderer.invoke(name, data);
contextBridge.exposeInMainWorld('forge', {
  ...Object.fromEntries(['check', 'import', 'relink', 'open', 'save', 'autosave', 'ask', 'scenes', 'transcribe', 'extractAudio', 'export', 'cancel'].map(n => [n, call(n)])),
  onProgress: fn => ipcRenderer.on('progress', (_e, percent) => fn(percent))
});
