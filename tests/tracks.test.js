// Extra video and audio tracks, including an overlay export. Needs FFmpeg.
const test = require('node:test'), assert = require('node:assert');
const fs = require('fs'), os = require('os'), path = require('path');
const run = require('../backend/utils/run');
const probe = require('../backend/media/probe');
const exportTimeline = require('../backend/export/exporter');
const T = require('../shared/timeline');

test('tracks are listed top video first', () => {
  const t = T.addTrack(T.addTrack(T.create(), 'V'), 'A');
  assert.deepEqual(T.tracks(t), ['V3', 'V2', 'V1', 'A1', 'A2', 'A3']);
});

test('an overlay longer than V1 exports at the full length', async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bridgeforge-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const make = async (name, args) => {
    const file = path.join(dir, name);
    await run('ffmpeg', ['-y', '-v', 'error', ...args, file]);
    return { path: file, name, ...await probe(file) };
  };
  const base = await make('base.mp4', ['-f', 'lavfi', '-i', 'color=red:s=640x360:d=2']);
  const over = await make('over.mp4', ['-f', 'lavfi', '-i', 'testsrc=s=320x240:d=3', '-f', 'lavfi', '-i', 'sine=d=3']);
  let tl = T.add(T.add(T.addTrack(T.create(), 'V'), base, 'V1'), over, 'V3');
  tl = T.move(tl, 2, 1);
  const out = path.join(dir, 'out.mp4');
  await exportTimeline(tl, out, 'draft');
  const info = await probe(out);
  assert.ok(Math.abs(info.duration - 4) < 0.2, `length was ${info.duration}`);
});
