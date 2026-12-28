const test = require('node:test'), assert = require('node:assert');
const T = require('../shared/timeline');
const m = { path: 'a.mp4', name: 'a', duration: 10 };

test('add, split, trim, move', () => {
  let t = T.add(T.add(T.create(), m, 'V1'), m, 'V1');
  assert.equal(t.clips[1].start, 10);
  assert.equal(T.move(t, 2, 5), t, 'overlap is rejected');
  assert.equal(T.move(t, 2, 0, 'A1'), t, 'video cannot go to audio track');
  t = T.split(t, 1, 4);
  assert.deepEqual(t.clips.map(c => [c.start, c.in, c.out]), [[0, 0, 4], [10, 0, 10], [4, 4, 10]]);
  assert.equal(T.trimEnd(t, 1, 3).clips[0].out, 3);
  assert.equal(T.trimStart(t, 1, 1).clips[0].in, 1);
});

test('keep closes gaps; undo and redo', () => {
  const t = T.add(T.add(T.create(), m, 'V1'), m, 'V1');
  const cut = T.keep(t, 1, [[0, 2], [5, 10]]);
  assert.equal(T.end(cut), 17);
  assert.equal(cut.clips.find(c => c.id === 2).start, 7);
  const h = T.commit(T.history(t), cut);
  assert.equal(T.undo(h).now, t);
  assert.equal(T.redo(T.undo(h)).now, cut);
});
