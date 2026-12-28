const test = require('node:test'), assert = require('node:assert');
const T = require('../shared/timeline');

const m = { path: 'C:\\v\\a.mp4', name: 'a', duration: 10 };
// Video clip 1 with its sound detached, followed by a second video clip.
const pair = () => T.detach(T.add(T.create(), m, 'V1'), 1);
const spans = t => t.clips.map(c => [c.track, c.start, c.in, c.out]).sort();

test('trim and slip keep linked clips in step', () => {
  for (const t of [T.trimStart(pair(), 1, 2), T.trimEnd(pair(), 2, 7), T.slip(T.trimEnd(pair(), 1, 8), 1, 1)]) {
    const [a, v] = spans(t);
    assert.deepStrictEqual(a.slice(1), v.slice(1));
  }
  const t = pair();
  assert.equal(T.slip(t, 1, 1), t, 'neither moves when one cannot');
});

test('ripple delete removes the pair and moves later sound with its picture', () => {
  let t = T.add(T.add(T.create(), m, 'V1'), m, 'V1');
  t = T.rippleRemove(T.detach(t, 2), 1);
  assert.deepStrictEqual(spans(t), [['A1', 0, 0, 10], ['V1', 0, 0, 10]]);
  assert.deepStrictEqual(T.rippleRemove(pair(), 1).clips, []);
});
