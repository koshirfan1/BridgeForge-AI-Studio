const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const T = require('../shared/timeline');
const { plan } = require('../backend/ai/planner');
const probe = require('../backend/media/probe');
const exportTimeline = require('../backend/export/exporter');

const clip = { id: 1, track: 'V1', path: 'C:\\v\\a.mp4', start: 0, in: 0, out: 4, duration: 4, fx: {} };

test('project values that could reach FFmpeg are checked', () => {
  assert.ok(T.check({ clips: [clip], markers: [1] }));
  for (const bad of [{ start: "0)':x" }, { in: '1' }, { track: 'V1;x' }, { path: 'http://x/a.mp4' }, { path: 'concat:a.mp4' }, { path: '\\\\server\\a.mp4' }, { path: 'C:\\v\\list.m3u8' }]) {
    assert.throws(() => T.check({ clips: [{ ...clip, ...bad }], markers: [] }), undefined, JSON.stringify(bad));
  }
});

test('removing silence cuts linked audio the same way', () => {
  const t = T.detach({ clips: [clip], markers: [], nextId: 2 }, 1);
  const next = T.keep(t, 1, [[0, 1], [2, 4]]);
  const on = v => next.clips.filter(c => c.track[0] === v).map(c => [c.start, c.in, c.out, c.link]);
  assert.strictEqual(on('V').length, 2);
  assert.deepStrictEqual(on('A'), on('V'));
});

test('the example request finds silence', () => {
  assert.ok(plan('Remove boring parts', { silences: [[1, 3]] }).edit.silences);
});

test('the reel preset exports a tall video', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bf-reel-'));
  const src = path.join(dir, 'a.mp4'), out = path.join(dir, 'r.mp4');
  execFileSync('ffmpeg', ['-v', 'error', '-f', 'lavfi', '-i', 'testsrc2=s=640x360:d=1', '-pix_fmt', 'yuv420p', src]);
  await exportTimeline({ clips: [{ ...clip, path: src, out: 1, duration: 1 }], markers: [] }, out, 'reel');
  const info = await probe(out);
  assert.deepStrictEqual([info.width, info.height], [1080, 1920]);
  fs.rmSync(dir, { recursive: true, force: true });
});
