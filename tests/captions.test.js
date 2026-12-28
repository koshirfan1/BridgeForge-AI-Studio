const test = require('node:test'), assert = require('node:assert');
const fs = require('fs'), os = require('os'), path = require('path');
const { spawnSync } = require('child_process');
const T = require('../shared/timeline');
const probe = require('../backend/media/probe');
const exportTimeline = require('../backend/export/exporter');

const m = { path: 'C:\\v\\a.mp4', name: 'a', duration: 10 };
const said = [[1, 2, 'one'], [6, 7, 'دو']];

test('captions follow cuts and can be edited', () => {
  let t = T.setTranscript(T.add(T.create(), m, 'V1'), m.path, said);
  t = T.trimStart(t, 1, 5);
  assert.deepStrictEqual(T.captions(t), [[6, 7, 'دو']]);
  assert.deepStrictEqual(T.captions(T.move(t, 1, 0)), [[1, 2, 'دو']]);
  assert.deepStrictEqual(T.captions(T.editCaption(t, m.path, 1, '')), []);
  assert.throws(() => T.check({ ...t, transcripts: { x: [[0, 'a', 'b']] } }));
});

const skip = spawnSync('ffmpeg', ['-version']).error && 'FFmpeg is not installed';

test('captions are burned into the export', { skip }, async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bf-sub-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const src = path.join(dir, 'a.mp4');
  assert.equal(spawnSync('ffmpeg', ['-v', 'error', '-f', 'lavfi', '-i', 'color=black:s=640x360:d=2', '-pix_fmt', 'yuv420p', src]).status, 0);
  const clip = { id: 1, track: 'V1', path: src, start: 0, in: 0, out: 2, duration: 2, fx: {} };
  // Brightest pixel of one frame: black without captions, white text with them.
  const brightest = async (name, transcripts) => {
    const out = path.join(dir, name);
    await exportTimeline({ clips: [clip], markers: [], transcripts }, out, 'draft');
    assert.ok((await probe(out)).hasVideo);
    const frame = spawnSync('ffmpeg', ['-v', 'error', '-ss', '1', '-i', out, '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'gray', 'pipe:1'], { maxBuffer: 1 << 24 }).stdout;
    return frame.reduce((a, b) => Math.max(a, b), 0);
  };
  assert.ok(await brightest('plain.mp4') < 60);
  assert.ok(await brightest('text.mp4', { [src]: [[0, 2, 'ہیلو Hello']] }) > 180);
});
