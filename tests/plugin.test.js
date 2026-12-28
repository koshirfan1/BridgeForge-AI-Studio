const test = require('node:test'), assert = require('node:assert');
const fs = require('fs'), os = require('os'), path = require('path');
const { spawnSync } = require('child_process');

const skip = ['ffmpeg', 'ffprobe'].some(bin => spawnSync(bin, ['-version']).error) && 'FFmpeg is not installed';

test('Claude Bridge plugin edits a project', { skip }, t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bfplugin-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const plugin = path.join(dir, 'plugin'), root = path.join(dir, 'root');
  fs.mkdirSync(plugin);
  fs.mkdirSync(root);
  fs.copyFileSync(path.join(__dirname, '../bridge-plugin/index.mjs'), path.join(plugin, 'index.mjs'));
  fs.copyFileSync(path.join(__dirname, '../shared/timeline.js'), path.join(plugin, 'timeline.cjs'));
  spawnSync('ffmpeg', ['-v', 'error', '-f', 'lavfi', '-i', 'color=red:s=64x64:d=4', path.join(root, 'a.mp4')]);

  const call = (tool, args) => spawnSync(process.execPath, [path.join(plugin, 'index.mjs')],
    { input: JSON.stringify({ tool, args: { project: 'p.bfproj', ...args }, root }), encoding: 'utf8' });
  const ok = (tool, args) => { const r = call(tool, args); assert.equal(r.status, 0, r.stderr); return r.stdout; };

  ok('create_project');
  ok('import_media', { file: 'a.mp4' });
  ok('add_clip', { file: 'a.mp4' });
  ok('cut_clip', { clip: 1, at: 2 });
  ok('add_effect', { clip: 2, effect: 'cinematic' });
  ok('delete_clip', { clip: 1, ripple: true });
  const saved = JSON.parse(fs.readFileSync(path.join(root, 'p.bfproj'), 'utf8'));
  assert.deepEqual(saved.timeline.clips.map(c => [c.id, c.start, c.fx.cinematic]), [[2, 0, true]]);
  assert.equal(call('cut_clip', { clip: 2, at: 99 }).status, 1);
  assert.equal(call('import_media', { file: '../outside.mp4' }).status, 1);
  assert.equal(call('show_project', { project: '../x.bfproj' }).status, 1);
});
