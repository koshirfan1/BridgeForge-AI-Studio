const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const extract = require('../backend/audio/extract');
const probe = require('../backend/media/probe');

test('audio is extracted from a video with each change, and the length stays', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bf-audio-'));
  const src = path.join(dir, 'a.mp4');
  execFileSync('ffmpeg', ['-v', 'error', '-f', 'lavfi', '-i', 'testsrc2=s=320x240:d=4', '-f', 'lavfi', '-i', 'sine=d=4', '-shortest', '-pix_fmt', 'yuv420p', src]);
  for (const [format, effect] of [['mp3', 'none'], ['wav', 'clean'], ['mp3', 'loud'], ['wav', 'deep'], ['wav', 'high']]) {
    const out = await extract(src, path.join(dir, `${effect}.${format}`), { from: 1, to: 3, format, effect });
    const info = await probe(out);
    assert.ok(info.hasAudio && !info.hasVideo, effect);
    assert.ok(Math.abs(info.duration - 2) < 0.15, `${effect}: ${info.duration}`);
  }
  await assert.rejects(extract(src, path.join(dir, 'x.mp3'), { from: 1, to: 3, effect: 'x' }));
  fs.rmSync(dir, { recursive: true, force: true });
});
