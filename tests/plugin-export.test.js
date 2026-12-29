// The bundled plugin can build and export a project by itself. Needs FFmpeg.
const test = require('node:test'), assert = require('node:assert');
const fs = require('fs'), os = require('os'), path = require('path');
const { execFileSync } = require('child_process');

test('the plugin edits and exports', t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'bridgeforge-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  execFileSync('ffmpeg', ['-y', '-v', 'error', '-f', 'lavfi', '-i', 'testsrc=s=320x240:d=2', '-f', 'lavfi', '-i', 'sine=d=2', path.join(root, 'a.mp4')]);
  const call = (tool, args = {}) => execFileSync(process.execPath, [path.join(__dirname, '../bridge-plugin/index.mjs')],
    { input: JSON.stringify({ tool, args: { project: 'p.bfproj', ...args }, root }), encoding: 'utf8' });
  call('create_project');
  call('import_media', { file: 'a.mp4' });
  call('add_clip', { file: 'a.mp4' });
  call('set_zoom', { clip: 1, at: 0, zoom: 1.5 });
  call('detach_audio', { clip: 1 });
  call('set_captions', { file: 'a.mp4', lines: [[0, 1.5, 'Salam']] });
  call('add_clip', { file: 'a.mp4', track: 'A2' });
  call('set_volume', { clip: 3, at: 0, volume: 0.2 });
  call('set_fade', { clip: 1, in: 0.5, out: 0.5 });
  call('export_video', { output: 'out.mp4' });
  assert.ok(fs.statSync(path.join(root, 'out.mp4')).size > 1000);
});
