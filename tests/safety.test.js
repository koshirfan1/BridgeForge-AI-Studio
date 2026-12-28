const test = require('node:test'), assert = require('node:assert');
const sameFile = require('../backend/utils/same-file');
const { plan } = require('../backend/ai/planner');

test('export target is compared without case on Windows only', () => {
  assert.ok(sameFile('media/Clip.mp4', 'media/clip.mp4', 'win32'));
  assert.ok(!sameFile('media/Clip.mp4', 'media/clip.mp4', 'linux'));
});

test('silence note counts only the part inside the clip', () => {
  const silences = [[1, 3], [10, 14]];
  assert.match(plan('remove silence', { silences }).notes[0], /5\.4 s/);
  assert.match(plan('remove silence', { silences, in: 0, out: 5 }).notes[0], /1\.7 s/);
  assert.deepStrictEqual(plan('remove silence', { silences, in: 4, out: 8 }).notes, []);
});
