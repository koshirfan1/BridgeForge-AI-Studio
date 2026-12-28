// Volume keyframes, plus a syntax check of the UI scripts (which the other tests never load).
const test = require('node:test'), assert = require('node:assert');
const fs = require('fs'), os = require('os'), path = require('path'), vm = require('vm');
const run = require('../backend/utils/run');
const probe = require('../backend/media/probe');
const exportTimeline = require('../backend/export/exporter');
const T = require('../shared/timeline');

test('every UI script parses', () => {
  for (const folder of ['components', 'scripts']) {
    const dir = path.join(__dirname, '../frontend', folder);
    for (const name of fs.readdirSync(dir).filter(n => n.endsWith('.js'))) {
      new vm.Script(fs.readFileSync(path.join(dir, name), 'utf8'), { filename: name });
    }
  }
});

test('volume keyframes interpolate and export', async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bridgeforge-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const file = path.join(dir, 'a.mp4');
  await run('ffmpeg', ['-y', '-v', 'error', '-f', 'lavfi', '-i', 'color=red:s=320x240:d=4', '-f', 'lavfi', '-i', 'sine=d=4', file]);
  let tl = T.add(T.create(), { path: file, name: 'a.mp4', ...await probe(file) }, 'V1');
  tl = T.setKey(T.setKey(tl, 1, 0, 0), 1, 2, 1);
  assert.equal(T.volumeAt(tl.clips[0], 1), 0.5);
  await exportTimeline(tl, path.join(dir, 'out.mp4'), 'draft');
});
