// Runs the real UI scripts, in index.html order, against a minimal fake page.
const test = require('node:test'), assert = require('node:assert');
const fs = require('fs'), path = require('path'), vm = require('vm');

const root = path.join(__dirname, '../frontend');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');

function element() {
  return {
    style: {}, dataset: {}, classList: { toggle() {} }, value: '', paused: true, children: [],
    replaceChildren(...c) { this.children = c; }, append(...c) { this.children.push(...c); },
    insertAdjacentHTML() {}, setAttribute() {}, pause() {}, load() {}, removeAttribute() {}, play: async () => {},
    getBoundingClientRect: () => ({ left: 0 })
  };
}

test('the UI starts and handles basic editing', () => {
  // Only ids that really exist in the page resolve, so a missing button fails here.
  const ids = new Map([...html.matchAll(/id="(\w+)"/g)].map(m => [m[1], element()]));
  const page = vm.createContext({
    console, setTimeout, clearTimeout, setInterval, clearInterval,
    window: {}, addEventListener() {}, removeEventListener() {}, confirm: () => true,
    requestAnimationFrame: () => 1, cancelAnimationFrame() {}, Audio: function () { return element(); },
    document: { getElementById: id => ids.get(id) || null, createElement: element, querySelectorAll: () => [] },
    forge: { check: async () => '', onProgress() {}, autosave: async () => {} }
  });
  for (const [, src] of html.matchAll(/<script src="([^"]+)"/g)) {
    vm.runInContext(fs.readFileSync(path.join(root, src), 'utf8'), page, { filename: src });
  }
  const run = code => vm.runInContext(code, page);

  run(`media = [{ path: 'a.mp4', name: 'a.mp4', url: 'file:///a.mp4', duration: 10 }]; listMedia(); addToTimeline(media[0]);`);
  ids.get('addVideo').onclick();
  run('seek(4)');
  ids.get('split').onclick();
  assert.equal(run('tl().clips.length'), 2);
  ids.get('rollForward').onclick();
  assert.ok(run('tl().clips[0].out') > 4);
  ids.get('volume').value = '0.5';
  run('seek(1)');
  ids.get('addKey').onclick();
  assert.equal(run('clip().fx.volumeKeys.length'), 1);
  ids.get('undo').onclick();
  assert.equal(run('clip().fx.volumeKeys'), undefined);

  // Detached audio moves and deletes with its video.
  run('media[0].hasAudio = true; extra.clear(); selected = tl().clips[0].id; render()');
  ids.get('detach').onclick();
  assert.equal(run('tl().clips.filter(c => c.link).length'), 2);
  run('seek(2)');
  ids.get('split').onclick();
  assert.equal(run('tl().clips.filter(c => c.link).length'), 4);
  ids.get('remove').onclick();
  assert.equal(run('tl().clips.length'), 3);

  // Bins are saved with the project and filter the media list.
  run("setBin(media[0], 'Interviews')");
  assert.equal(run("data().bins['a.mp4']"), 'Interviews');
  ids.get('binFilter').value = 'Interviews';
  run('listMedia()');
  assert.equal(ids.get('list').children.length, 1);
  run("setBin(media[0], '')");
  assert.equal(run('Object.keys(bins).length'), 0);
});
