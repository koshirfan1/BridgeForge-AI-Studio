const { app, ipcMain, dialog } = require('electron');
const fs = require('fs/promises');
const path = require('path');
const { pathToFileURL } = require('url');
const run = require('../utils/run');
const sameFile = require('../utils/same-file');
const probe = require('../media/probe');
const thumbnail = require('../media/thumbnail');
const silences = require('../analysis/silence');
const keepRanges = require('../editing/ranges');
const scenes = require('../analysis/scenes');
const transcribe = require('../captions');
const extractAudio = require('../audio/extract');
const exportTimeline = require('../export/exporter');
const store = require('../projects/project-store');
const { plan } = require('../ai/planner');
const T = require('../../shared/timeline');

const json = [{ name: 'BridgeForge project', extensions: ['bfproj'] }];
const types = [{ name: 'Media', extensions: ['mp4', 'mov', 'mkv', 'wav', 'mp3', 'jpg', 'jpeg', 'png'] }];
const media = async p => {
  const info = await probe(p);
  // A failed thumbnail must not stop the import.
  const dir = path.join(app.getPath('userData'), 'thumbs');

  const thumb = await thumbnail(p, dir, info).catch(() => null);
    const wave = await thumbnail.waveform(p, dir, info).catch(() => null);
    return { path: p, name: path.basename(p), url: pathToFileURL(p).href, thumb: thumb && pathToFileURL(thumb).href, wave: wave && pathToFileURL(wave).href, ...info };
};
// Files that cannot be read stay in the list as "missing", so saving does not forget them.
const load = async paths => (await Promise.allSettled(paths.map(media))).map((r, i) =>
  r.status === 'fulfilled' ? r.value : { path: paths[i], name: path.basename(paths[i]), missing: true });
const autosavePath = file => file.replace(/(\.bfproj)?$/, '.autosave.bfproj');
const modified = async file => (await fs.stat(file).catch(() => null))?.mtimeMs || 0;
let exporting = null;
// Project files may not point at network paths (see T.local), so refuse them before they get in.
const NETWORK = 'network paths are not supported, map the folder to a drive letter';

const handlers = {
  // Returns '' when FFmpeg is ready, otherwise the message to show.
  check: async () => {
    try {
      for (const bin of ['ffmpeg', 'ffprobe']) await run(bin, ['-version']);
      return '';
    } catch (e) { return e.message; }
  },
  import: async () => {
    const r = await dialog.showOpenDialog({ properties: ['openFile', 'multiSelections'], filters: types });
    const all = await load(r.filePaths.filter(T.local));
    const failed = [...all.filter(m => m.missing).map(m => m.name), ...r.filePaths.filter(p => !T.local(p)).map(p => `${path.basename(p)} (${NETWORK})`)];
    return { media: all.filter(m => !m.missing), failed };
  },
  relink: async () => {
    const r = await dialog.showOpenDialog({ properties: ['openFile'], filters: types });
    if (r.canceled) return null;
    if (!T.local(r.filePaths[0])) throw new Error(`Cannot use this file: ${NETWORK}.`);
    return media(r.filePaths[0]);
  },
  open: async () => {
    const r = await dialog.showOpenDialog({ filters: json });
    if (r.canceled) return null;
    const file = r.filePaths[0];
    let source = file;
    if (await modified(autosavePath(file)) > await modified(file)) {
      const { response } = await dialog.showMessageBox({ type: 'question', message: 'A newer autosave exists for this project.',
        buttons: ['Recover autosave', 'Open saved version'], defaultId: 0, cancelId: 1 });
      if (response === 0) source = autosavePath(file);
    }
    const p = await store.read(source);
    const timeline = T.check(p.timeline);
    const found = await load((p.media || timeline.clips.map(c => c.path)).filter(T.local));
    const bins = Object.fromEntries(Object.entries(p.bins || {}).filter(([, name]) => typeof name === 'string'));
    return { file, media: found, bins, timeline, recovered: source !== file };
  },
  save: async ({ file, data }) => {
    const target = file || (await dialog.showSaveDialog({ filters: json })).filePath;
    if (!target) return null;
    await store.write(target, data);
    return target;
  },
  // Writes beside the project so the saved file is only changed by Save.
  autosave: ({ file, data }) => store.write(autosavePath(file), data),
  ask: async ({ request, file, duration, in: from, out: to }) => {
    const result = plan(request, { silences: await silences(file), in: from, out: to });
    if (result.edit.silences) result.keep = keepRanges(duration, result.edit);
    return result;
  },
  transcribe: ({ file }) => transcribe(file),
  extractAudio: async ({ file, from, to, format, effect }) => {
    if (!T.local(file)) throw new Error(`Cannot use this file: ${NETWORK}.`);
    const ext = format === 'wav' ? 'wav' : 'mp3';
    const r = await dialog.showSaveDialog({ defaultPath: `${path.parse(file).name}-audio.${ext}`, filters: [{ name: ext.toUpperCase(), extensions: [ext] }] });
    if (r.canceled) return null;
    if (sameFile(file, r.filePath)) throw new Error('Pick a different name from the source file.');
    return extractAudio(file, r.filePath, { from, to, format: ext, effect });
  },
  scenes: ({ file }) => scenes(file),
  export: async ({ timeline, media: imported = [], preset }, sender) => {
    const r = await dialog.showSaveDialog({ defaultPath: 'export.mp4', filters: [{ name: 'MP4', extensions: ['mp4'] }] });
    if (r.canceled) return null;
    const sources = [...imported, ...timeline.clips.map(c => c.path)];
    if (sources.some(p => sameFile(p, r.filePath))) throw new Error('Pick a different name from the source files.');
    exporting = new AbortController();
    return exportTimeline(timeline, r.filePath, preset, { signal: exporting.signal, onProgress: p => sender.send('progress', p) });
  },
  cancel: () => exporting?.abort()
};

module.exports = () => {
  for (const [name, fn] of Object.entries(handlers)) ipcMain.handle(name, (e, data) => fn(data, e.sender));
  app.on('will-quit', () => exporting?.abort());
};
