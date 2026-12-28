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

test('merge rejoins a split clip from either side', () => {
  const t = T.add(T.create(), m, 'V1');
  const cut = T.split(t, 1, 4);
  for (const id of [1, 2]) {
    const [c, ...rest] = T.merge(cut, id).clips;
    assert.equal(rest.length, 0);
    assert.deepEqual([c.id, c.start, c.in, c.out], [id, 0, 0, 10]);
  }
  assert.equal(T.merge(t, 1), t, 'nothing to join');
  const graded = T.change(cut, 2, { fx: { cinematic: true } });
  assert.equal(T.merge(graded, 1), graded, 'different effects stay apart');
});

test('scene times become timeline markers inside the clip only', () => {
  const t = T.trimStart(T.add(T.create(), m, 'V1'), 1, 2);
  assert.deepEqual(T.markSource(t, 1, [1, 5, 12]).markers, [5]);
  assert.equal(T.markSource(t, 1, [1]), t);
});

test('relink moves every clip of a missing file to the new one', () => {
  const t = T.split(T.add(T.create(), m, 'V1'), 1, 4);
  const next = T.relink(t, 'a.mp4', { path: 'b.mp4', name: 'b', duration: 12 });
  assert.deepEqual(next.clips.map(c => [c.path, c.duration, c.out]), [['b.mp4', 12, 4], ['b.mp4', 12, 10]]);
});

test('timecode counts hours, minutes, seconds and frames', () => {
  assert.equal(T.timecode(0), '00:00:00:00');
  assert.equal(T.timecode(3661.5), '01:01:01:15');
  assert.equal(T.timecode(59.999), '00:01:00:00', 'rounds to the nearest frame');
});

test('ripple delete closes the space on the same track only', () => {
  const t = T.add(T.add(T.add(T.create(), m, 'V1'), m, 'V1'), m, 'A1');
  const later = T.move(t, 3, 12);
  assert.deepEqual(T.rippleRemove(later, 1).clips.map(c => [c.id, c.start]), [[2, 0], [3, 12]]);
  assert.equal(T.rippleRemove(later, 99), later);
});

test('trim range stops at the source and the neighbour; snap finds close edges', () => {
  const t = T.add(T.add(T.create(), m, 'V1'), m, 'V1');
  const cut = T.trimStart(t, 2, 12);
  assert.deepEqual(T.trimRange(cut, 2, 'start'), [10, 19.9]);
  assert.deepEqual(T.trimRange(cut, 1, 'end'), [0.1, 10]);
  assert.equal(T.snap(cut, 11.9, 0.2), 12);
  assert.equal(T.snap(cut, 11, 0.2), 11);
  assert.equal(T.snap(cut, 11.9, 0.2, 2), 11.9, 'a clip does not snap to itself');
});

test('paste uses the given time, or the end of the track when taken', () => {
  const t = T.add(T.create(), m, 'V1');
  const [first] = t.clips;
  assert.equal(T.paste(t, first, 20).clips[1].start, 20);
  const next = T.paste(t, first, 5);
  assert.deepEqual([next.clips[1].id, next.clips[1].start], [2, 10]);
  assert.notEqual(next.clips[1].fx, first.fx, 'effects are copied, not shared');
});

test('markers can be named, coloured and deleted', () => {
  const t = T.mark(T.mark(T.create(), 2), 5);
  const named = T.editMarker(T.editMarker(t, 5, { name: 'Intro' }), 5, { color: '#ff0000' });
  assert.deepEqual(named.labels[5], { name: 'Intro', color: '#ff0000' });
  assert.equal(T.editMarker(t, 9, { name: 'x' }), t);
  const gone = T.removeMarker(named, 5);
  assert.deepEqual([gone.markers, gone.labels], [[2], {}]);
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
