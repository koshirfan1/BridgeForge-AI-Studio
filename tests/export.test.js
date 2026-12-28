// Runs the real FFmpeg pipeline on small generated files. Skipped when FFmpeg is not installed.
const test = require('node:test'), assert = require('node:assert');
const fs = require('fs'), os = require('os'), path = require('path');
const { spawnSync } = require('child_process');
const run = require('../backend/utils/run');
const probe = require('../backend/media/probe');
const silences = require('../backend/analysis/silence');
const scenes = require('../backend/analysis/scenes');
const exportTimeline = require('../backend/export/exporter');
const T = require('../shared/timeline');

const skip = ['ffmpeg', 'ffprobe'].some(bin => spawnSync(bin, ['-version']).error) && 'FFmpeg is not installed';

test('export and analysis with real FFmpeg', { skip }, async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bridgeforge-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const file = name => path.join(dir, name);
  const make = (name, args) => run('ffmpeg', ['-y', '-v', 'error', ...args, file(name)]);
  const media = async name => ({ path: file(name), name, ...await probe(file(name)) });

  // Red then blue, with a tone for 2 s then silence. A second clip has a space in its name and no sound.
  await make('a.mp4', ['-f', 'lavfi', '-i', 'color=red:s=640x360:d=3:r=30', '-f', 'lavfi', '-i', 'color=blue:s=640x360:d=3:r=30',
    '-f', 'lavfi', '-i', 'sine=d=2', '-f', 'lavfi', '-i', 'anullsrc=r=44100:cl=mono:d=4',
    '-filter_complex', '[0][1]concat=n=2:v=1[v];[2][3]concat=n=2:v=0:a=1[a]', '-map', '[v]', '-map', '[a]']);
  await make('tall clip.mp4', ['-f', 'lavfi', '-i', 'testsrc=s=360x640:d=4:r=25']);
  await make('music.mp3', ['-f', 'lavfi', '-i', 'sine=f=220:d=20']);
  const a = await media('a.mp4');

  await t.test('finds the silence', async () => {
    const found = await silences(a.path);
    assert.equal(found.length, 1);
    assert.ok(Math.abs(found[0][0] - 2) < 0.3);
  });
  await t.test('finds the scene change', async () => {
    assert.ok((await scenes(a.path)).some(s => Math.abs(s - 3) < 0.2));
  });
  await t.test('exports a gap, effects, a silent clip and music', async () => {
    let tl = T.add(T.add(T.create(), a, 'V1'), await media('tall clip.mp4'), 'V1');
    tl = T.move(tl, 2, 8);
    tl = T.change(tl, 1, { fx: { cinematic: true, loudness: true } });
    tl = T.add(tl, await media('music.mp3'), 'A1');
    await exportTimeline(tl, file('out.mp4'), 'youtube');
    const info = await probe(file('out.mp4'));
    assert.equal(info.width, 1920);
    assert.ok(info.hasAudio);
    assert.ok(Math.abs(info.duration - 12) < 0.2, `length was ${info.duration}`);
  });
  await t.test('a cancelled export leaves nothing behind', async () => {
    const stop = new AbortController();
    const job = exportTimeline(T.add(T.create(), a, 'V1'), file('c.mp4'), 'youtube', { signal: stop.signal });
    setTimeout(() => stop.abort(), 100);
    await assert.rejects(job, /Cancelled/);
    assert.ok(!fs.readdirSync(dir).some(n => n.startsWith('c.mp4')));
  });
});
