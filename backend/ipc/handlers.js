const { ipcMain, dialog } = require('electron');
const path = require('path');
const { pathToFileURL } = require('url');
const probe = require('../media/probe');
const silences = require('../analysis/silence');
const exportVideo = require('../export/exporter');
const store = require('../projects/project-store');
const { plan } = require('../ai/planner');

const json = [{ name: 'BridgeForge project', extensions: ['bfproj'] }];
const media = async p => ({ path: p, name: path.basename(p), url: pathToFileURL(p).href, ...(await probe(p)) });

const handlers = {
  import: async () => {
    const r = await dialog.showOpenDialog({ properties: ['openFile', 'multiSelections'],
      filters: [{ name: 'Media', extensions: ['mp4', 'mov', 'mkv', 'wav', 'mp3', 'jpg', 'jpeg', 'png'] }] });
    return Promise.all(r.filePaths.map(media));
  },
  open: async () => {
    const r = await dialog.showOpenDialog({ filters: json });
    if (r.canceled) return null;
    const project = await store.read(r.filePaths[0]);
    const found = await Promise.allSettled(project.clips.map(async c => ({ ...(await media(c.path)), edit: c.edit })));
    return { file: r.filePaths[0], clips: found.filter(f => f.status === 'fulfilled').map(f => f.value),
      missing: found.filter(f => f.status === 'rejected').length };
  },
  save: async ({ file, clips }) => {
    const target = file || (await dialog.showSaveDialog({ filters: json })).filePath;
    if (!target) return null;
    await store.write(target, clips);
    return target;
  },
  ask: async ({ request, file }) => plan(request, { silences: await silences(file) }),
  export: async ({ file, edit, preset }) => {
    const r = await dialog.showSaveDialog({ defaultPath: 'export.mp4', filters: [{ name: 'MP4', extensions: ['mp4'] }] });
    if (r.canceled) return null;
    if (path.resolve(r.filePath) === path.resolve(file)) throw new Error('Pick a different name from the source file.');
    return exportVideo(file, r.filePath, edit, preset);
  }
};

module.exports = () => {
  for (const [name, fn] of Object.entries(handlers)) ipcMain.handle(name, (_e, data) => fn(data));
};
