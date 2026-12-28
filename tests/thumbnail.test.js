const test = require('node:test'), assert = require('node:assert');
const fs = require('fs'), os = require('os'), path = require('path');
const { spawnSync } = require('child_process');
const probe = require('../backend/media/probe');
const thumbnail = require('../backend/media/thumbnail');

const skip = spawnSync('ffmpeg', ['-version']).error && 'FFmpeg is not installed';

test('thumbnails are made once for pictures and skipped for audio', { skip }, async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bf-thumb-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const file = name => path.join(dir, name);
  const make = (name, source, ...args) => assert.equal(spawnSync('ffmpeg', ['-v', 'error', '-f', 'lavfi', '-i', source, ...args, file(name)]).status, 0);
  make('v.mp4', 'testsrc=s=640x360:d=1');
  make('p.png', 'color=red:s=320x240', '-frames:v', '1');
  make('s.wav', 'sine=d=1');
  const get = async name => thumbnail(file(name), file('cache'), await probe(file(name)));
  for (const name of ['v.mp4', 'p.png']) {
    const first = await get(name);
    assert.equal((await probe(first)).width, 160);
    assert.equal(await get(name), first);
  }
  assert.equal(await get('s.wav'), null);
});
