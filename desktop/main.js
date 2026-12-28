const { app, BrowserWindow, ipcMain, dialog } = require('electron');
const fs = require('fs/promises');
const path = require('path');
const { pathToFileURL } = require('url');
const engine = require('../video-engine/ffmpeg');
const { plan } = require('../ai-agent/planner');

const json = [{ name: 'BridgeForge project', extensions: ['bfproj'] }];
const media = async p => ({ path: p, name: path.basename(p), url: pathToFileURL(p).href, ...(await engine.probe(p)) });

const handlers = {
  import: async () => {
    const r = await dialog.showOpenDialog({ properties: ['openFile', 'multiSelections'],
      filters: [{ name: 'Media', extensions: ['mp4', 'mov', 'mkv', 'wav', 'mp3', 'jpg', 'jpeg', 'png'] }] });
    return Promise.all(r.filePaths.map(media));
  },
  open: async () => {
    const r = await dialog.showOpenDialog({ filters: json });
    if (r.canceled) return null;
    const project = JSON.parse(await fs.readFile(r.filePaths[0], 'utf8'));
    const found = await Promise.allSettled(project.clips.map(async c => ({ ...(await media(c.path)), edit: c.edit })));
    return { file: r.filePaths[0], clips: found.filter(f => f.status === 'fulfilled').map(f => f.value),
      missing: found.filter(f => f.status === 'rejected').length };
  },
  save: async ({ file, clips }) => {
    const target = file || (await dialog.showSaveDialog({ filters: json })).filePath;
    if (!target) return null;
    await fs.writeFile(target, JSON.stringify({ version: 1, clips: clips.map(c => ({ path: c.path, edit: c.edit })) }, null, 2));
    return target;
  },
  ask: async ({ request, file }) => plan(request, { silences: await engine.silences(file) }),
  export: async ({ file, edit, preset }) => {
    const r = await dialog.showSaveDialog({ defaultPath: 'export.mp4', filters: [{ name: 'MP4', extensions: ['mp4'] }] });
    if (r.canceled) return null;
    if (path.resolve(r.filePath) === path.resolve(file)) throw new Error('Pick a different name from the source file.');
    return engine.exportVideo(file, r.filePath, edit, preset);
  }
};

app.whenReady().then(() => {
  for (const [name, fn] of Object.entries(handlers)) ipcMain.handle(name, (_e, data) => fn(data));
  const win = new BrowserWindow({ width: 1280, height: 800, backgroundColor: '#1b2028',
    autoHideMenuBar: true, webPreferences: { preload: path.join(__dirname, 'preload.js') } });
  win.loadFile(path.join(__dirname, '../frontend/index.html'));
});
app.on('window-all-closed', () => app.quit());
