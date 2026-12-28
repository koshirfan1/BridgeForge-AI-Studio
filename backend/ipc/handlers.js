const { ipcMain, dialog } = require('electron');
const path = require('path');
const { pathToFileURL } = require('url');
const probe = require('../media/probe');
const silences = require('../analysis/silence');
const keepRanges = require('../editing/ranges');
const exportTimeline = require('../export/exporter');
const store = require('../projects/project-store');
const { plan } = require('../ai/planner');

const json = [{ name: 'BridgeForge project', extensions: ['bfproj'] }];
const media = async p => ({ path: p, name: path.basename(p), url: pathToFileURL(p).href, ...(await probe(p)) });
const load = async paths => (await Promise.allSettled(paths.map(media))).filter(r => r.status === 'fulfilled').map(r => r.value);

const handlers = {
  import: async () => {
    const r = await dialog.showOpenDialog({ properties: ['openFile', 'multiSelections'],
      filters: [{ name: 'Media', extensions: ['mp4', 'mov', 'mkv', 'wav', 'mp3', 'jpg', 'jpeg', 'png'] }] });
    return load(r.filePaths);
  },
  open: async () => {
    const r = await dialog.showOpenDialog({ filters: json });
    if (r.canceled) return null;
    const p = await store.read(r.filePaths[0]);
    const paths = p.media || (p.clips || []).map(c => c.path);
    const found = await load(paths);
    return { file: r.filePaths[0], media: found, timeline: p.timeline, missing: paths.length - found.length };
  },
  save: async ({ file, data }) => {
    const target = file || (await dialog.showSaveDialog({ filters: json })).filePath;
    if (!target) return null;
    await store.write(target, data);
    return target;
  },
  // Writes beside the project so the saved file is only changed by Save.
  autosave: ({ file, data }) => store.write(file.replace(/(\.bfproj)?$/, '.autosave.bfproj'), data),
  ask: async ({ request, file, duration }) => {
    const result = plan(request, { silences: await silences(file) });
    if (result.edit.silences) result.keep = keepRanges(duration, result.edit);
    return result;
  },
  export: async ({ timeline, preset }) => {
    const r = await dialog.showSaveDialog({ defaultPath: 'export.mp4', filters: [{ name: 'MP4', extensions: ['mp4'] }] });
    if (r.canceled) return null;
    if (timeline.clips.some(c => path.resolve(c.path) === path.resolve(r.filePath))) throw new Error('Pick a different name from the source files.');
    return exportTimeline(timeline, r.filePath, preset);
  }
};

module.exports = () => {
  for (const [name, fn] of Object.entries(handlers)) ipcMain.handle(name, (_e, data) => fn(data));
};
