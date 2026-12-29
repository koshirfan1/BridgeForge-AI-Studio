// Ripple trim, slide and zoom keyframes. The export check needs FFmpeg.
const test = require('node:test'), assert = require('node:assert');
const fs = require('fs'), os = require('os'), path = require('path');
const run = require('../backend/utils/run');
const probe = require('../backend/media/probe');
const exportTimeline = require('../backend/export/exporter');
const T = require('../shared/timeline');

const m = { path: 'C:\\v\\a.mp4', name: 'a', duration: 10 };
const starts = t => t.clips.map(c => c.start);

test('ripple trim closes the space and slide keeps the total length', () => {
  const two = T.add(T.add(T.create(), m, 'V1'), m, 'V1');
  assert.deepEqual(starts(T.rippleTrim(two, 1, 'end', 6)), [0, 6]);
  assert.deepEqual(starts(T.rippleTrim(two, 1, 'start', 4)), [0, 6]);
  let t = T.add(two, m, 'V1');
  t = T.trimEnd(t, 1, 8);
  t = T.move(T.move(t, 2, 8), 3, 18);
  t = T.trimStart(t, 3, 19);
  t = T.trimEnd(t, 2, 18);
  t = T.move(t, 3, 18);
  const slid = T.slide(t, 2, 1);
  assert.deepEqual(starts(slid), [0, 9, 19]);
  assert.equal(T.end(slid), T.end(t));
});

test('zoom keyframes interpolate and export', async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bridgeforge-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const file = path.join(dir, 'a.mp4'), out = path.join(dir, 'out.mp4');
  await run('ffmpeg', ['-y', '-v', 'error', '-f', 'lavfi', '-i', 'testsrc=s=320x240:d=2', file]);
  let tl = T.add(T.create(), { path: file, name: 'a.mp4', ...await probe(file) }, 'V1');
  tl = T.setMotion(T.setMotion(tl, 1, 0, [1, 0.5, 0.5]), 1, 2, [2, 0, 1]);
  assert.deepEqual(T.motionAt(tl.clips[0], 1), [1.5, 0.25, 0.75]);
  await exportTimeline(tl, out, 'draft');
  assert.ok(Math.abs((await probe(out)).duration - 2) < 0.2);
});
