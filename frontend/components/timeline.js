const head = el('div', 'head');
let playing = null;

const timeAt = e => Math.max(0, (e.clientX - $('tracks').getBoundingClientRect().left) / scale);
const moveHead = () => {
  head.style.left = playhead * scale + 'px';
  $('time').textContent = playhead.toFixed(2) + ' s';
};

function drawTimeline() {
  const width = Math.max(T.end(tl()) + 30, 60) * scale + 'px';
  const lanes = ['V2', 'V1', 'A1', 'A2'].map(track => {
    const lane = el('div', 'lane');
    lane.dataset.track = track;
    lane.style.width = width;
    lane.onclick = e => seek(timeAt(e));
    lane.ondragover = e => e.preventDefault();
    lane.ondrop = e => {
      e.preventDefault();
      const [id, grab] = e.dataTransfer.getData('text').split(',').map(Number);
      selected = id;
      if (!apply(T.move(tl(), id, timeAt(e) - grab, track))) say('That spot is taken, or the track type does not match.');
    };
    for (const c of tl().clips.filter(c => c.track === track)) {
      const box = el('div', c.id === selected ? 'clip on' : 'clip', c.name);
      box.style.left = c.start * scale + 'px';
      box.style.width = T.len(c) * scale + 'px';
      box.draggable = true;
      box.ondragstart = e => e.dataTransfer.setData('text', `${c.id},${timeAt(e) - c.start}`);
      box.onclick = e => { e.stopPropagation(); selected = c.id; seek(timeAt(e)); render(); };
      lane.append(box);
    }
    return lane;
  });
  const marks = tl().markers.map(m => {
    const i = el('i', 'mark');
    i.style.left = m * scale + 'px';
    return i;
  });
  $('tracks').replaceChildren(...lanes, ...marks, head);
  moveHead();
}

// The monitor shows one clip at the playhead, not a composite of all tracks.
function seek(time) {
  playhead = Math.max(0, time);
  moveHead();
  const here = tl().clips.filter(c => playhead >= c.start && playhead < c.start + T.len(c));
  const c = here.find(c => c.id === selected) || ['V2', 'V1', 'A1', 'A2'].map(t => here.find(c => c.track === t)).find(Boolean);
  playing = c?.id;
  const video = $('video');
  if (!c) return video.pause();
  const url = media.find(m => m.path === c.path)?.url;
  if (!url) return say('Media file is missing: ' + c.path);
  if (video.dataset.url !== url) { video.removeAttribute('poster'); video.src = url; video.dataset.url = url; }
  video.currentTime = c.in + playhead - c.start;
}

$('video').ontimeupdate = () => {
  const c = tl().clips.find(c => c.id === playing), video = $('video');
  if (!c || video.paused) return;
  playhead = c.start + video.currentTime - c.in;
  if (video.currentTime >= c.out) video.pause();
  moveHead();
};

const actions = {
  split: () => apply(T.split(tl(), selected, playhead)) || say('Put the playhead inside the selected clip.'),
  merge: () => apply(T.merge(tl(), selected)) || say('Select a clip that touches its other half (same file and effects).'),
  trimStart: () => apply(T.trimStart(tl(), selected, playhead)) || say('Cannot trim to the playhead.'),
  trimEnd: () => apply(T.trimEnd(tl(), selected, playhead)) || say('Cannot trim to the playhead.'),
  remove: () => clip() && apply(T.remove(tl(), selected)),
  mark: () => apply(T.mark(tl(), playhead)),
  scenes: () => {
    const c = clip();
    if (!c) return say('Select a clip on the timeline first.');
    job('Detecting scenes', async () => {
      const times = await forge.scenes({ file: c.path });
      return apply(T.markSource(tl(), c.id, times)) ? 'Scene markers added.' : 'No new scene changes found in this clip.';
    });
  },
  undo: () => { hist = T.undo(hist); changed(); },
  redo: () => { hist = T.redo(hist); changed(); }
};
for (const [id, run] of Object.entries(actions)) $(id).onclick = run;
$('zoom').oninput = () => { scale = +$('zoom').value; drawTimeline(); };

document.onkeydown = e => {
  if (e.target.matches('input, select')) return;
  const key = e.key.toLowerCase();
  const name = e.ctrlKey ? { z: 'undo', y: 'redo' }[key] : { s: 'split', j: 'merge', m: 'mark', delete: 'remove' }[key];
  if (name) { e.preventDefault(); actions[name](); }
};
