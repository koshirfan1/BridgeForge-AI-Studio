const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const thumbnail = require('../backend/media/thumbnail');
const encoder = require('../backend/export/encoder');

test('a waveform is drawn for sound, and not for pictures or silent files', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bf-wave-'));
  const src = path.join(dir, 'a.wav');
  execFileSync('ffmpeg', ['-v', 'error', '-f', 'lavfi', '-i', 'sine=d=1', src]);
  const out = await thumbnail.waveform(src, path.join(dir, 'cache'), { hasAudio: true });
  assert.ok(fs.statSync(out).size > 100);
  assert.strictEqual(await thumbnail.waveform(src, dir, { hasAudio: false }), null);
  fs.rmSync(dir, { recursive: true, force: true });
});

test('the chosen encoder really encodes', async () => {
  const args = await encoder(23);
  execFileSync('ffmpeg', ['-v', 'error', '-f', 'lavfi', '-i', 'testsrc2=s=640x360:d=0.5', ...args, '-f', 'null', '-']);
  console.log('encoder:', args[1]);
});
