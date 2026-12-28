// Colour and volume controls, and still images on the timeline. Needs FFmpeg.
const test = require('node:test'), assert = require('node:assert');
const fs = require('fs'), os = require('os'), path = require('path');
const run = require('../backend/utils/run');
const probe = require('../backend/media/probe');
const exportTimeline = require('../backend/export/exporter');
const T = require('../shared/timeline');

test('an image with colour and volume changes exports', async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bridgeforge-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const file = name => path.join(dir, name);
  const make = (name, args) => run('ffmpeg', ['-y', '-v', 'error', ...args, file(name)]);
  await make('p.png', ['-f', 'lavfi', '-i', 'color=gray:s=320x240', '-frames:v', '1']);
  await make('m.mp3', ['-f', 'lavfi', '-i', 'sine=d=8']);
  const media = async name => ({ path: file(name), name, ...await probe(file(name)) });

  const picture = await media('p.png');
  assert.equal(picture.duration, 5);
  assert.equal((await media('m.mp3')).image, false);
  let tl = T.add(T.add(T.create(), picture, 'V1'), await media('m.mp3'), 'A1');
  tl = T.change(tl, 1, { fx: { brightness: 0.1, contrast: 1.2, saturation: 0.5 } });
  tl = T.change(tl, 2, { fx: { volume: 0.3 } });
  await exportTimeline(tl, file('out.mp4'), 'draft');
  const info = await probe(file('out.mp4'));
  assert.ok(Math.abs(info.duration - 5) < 0.2, `length was ${info.duration}`);
});
