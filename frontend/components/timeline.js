const head = el('div', 'head');
let playing = null;
let tool = 'select';
let snapping = true;
let copied = null;
let marker = null;
// Ctrl+click adds clips to the selection; `selected` stays the main one.
const extra = new Set();
const picked = () => [selected, ...extra];

// Add a copy of a clip and select it.
function place(source, at) {
  const id = tl().nextId;
  selected = id;
  apply(T.paste(tl(), source, at));
}
const snapped = (time, skip) => (snapping ? T.snap(tl(), time, 8 / scale, skip, [playhead]) : time);

// Snap whichever end of a dragged clip is closer to something.
function snapStart(start, id) {
  const c = tl().clips.find(c => c.id === id);
  if (!c) return start;
  const length = T.len(c);
  const moves = [snapped(start, id) - start, snapped(start + length, id) - start - length].filter(d => d);
  return moves.length ? start + moves.reduce((a, b) => (Math.abs(b) < Math.abs(a) ? b : a)) : start;
}

// Drag an edge: the clip follows the mouse, and one undo step is saved on release.
function startTrim(e, c, box, edge) {
  e.preventDefault();
  e.stopPropagation();
  box.draggable = false;
  selected = c.id;
  const [min, max] = T.trimRange(tl(), c.id, edge);
  const stop = c.start + T.len(c), was = edge === 'start' ? c.start : stop;
  let at = was;
  const drag = ev => {
    at = Math.min(max, Math.max(min, snapped(timeAt(ev), c.id)));
    if (edge === 'start') box.style.left = at * scale + 'px';
    box.style.width = (edge === 'start' ? stop - at : at - c.start) * scale + 'px';
  };
  const done = () => {
    removeEventListener('pointermove', drag);
    removeEventListener('pointerup', done);
    removeEventListener('pointercancel', done);
    if (at === was || !apply((edge === 'start' ? T.trimStart : T.trimEnd)(tl(), c.id, at))) render();
  };
  addEventListener('pointermove', drag);
  addEventListener('pointerup', done);
  addEventListener('pointercancel', done);
}

const timeAt = e => Math.max(0, (e.clientX - $('tracks').getBoundingClientRect().left) / scale);
const moveHead = () => {
  head.style.left = playhead * scale + 'px';
  $('caption').textContent = T.captions(tl()).filter(([a, b]) => playhead >= a && playhead < b).map(l => l[2]).join(' ');
  $('time').textContent = T.timecode(playhead);
};

function drawTimeline() {
  const width = Math.max(T.end(tl()) + 30, 60) * scale + 'px';
  const lanes = T.tracks(tl()).map(track => {
    const lane = el('div', 'lane');
    lane.dataset.track = track;
    lane.style.width = width;
    lane.onclick = e => seek(timeAt(e));
    lane.ondragover = e => e.preventDefault();
    lane.ondrop = e => {
      e.preventDefault();
      const [id, grab] = e.dataTransfer.getData('text').split(',').map(Number);
      if (id !== selected && !extra.has(id)) extra.clear();
      selected = id;
      if (!apply(T.moveGroup(tl(), picked(), id, snapStart(timeAt(e) - grab, id), track))) say('That spot is taken, or the track type does not match.');
    };
    for (const c of tl().clips.filter(c => c.track === track)) {
      const box = el('div', c.id === selected || extra.has(c.id) ? 'clip on' : 'clip', c.name);
      box.style.left = c.start * scale + 'px';
      box.style.width = T.len(c) * scale + 'px';
      const source = media.find(m => m.path === c.path);
      if (track[0] === 'V' && source?.thumb) box.style.backgroundImage = `url("${source.thumb}")`;
      // The waveform covers the whole file; shift it so the clip shows its own part.
      if (track[0] === 'A' && source?.wave) {
        box.style.backgroundImage = `url("${source.wave}")`;
        box.style.backgroundSize = `${source.duration * scale}px 100%`;
        box.style.backgroundPosition = `${-c.in * scale}px 0`;
      }
      box.draggable = tool === 'select';
      box.ondragstart = e => e.dataTransfer.setData('text', `${c.id},${timeAt(e) - c.start}`);
      box.onclick = e => {
        e.stopPropagation();
        if (e.ctrlKey && selected !== null && c.id !== selected) {
          if (!extra.delete(c.id)) extra.add(c.id);
          return render();
        }
        extra.clear();
        selected = c.id;
        if (tool === 'razor' && !apply(T.splitLinked(tl(), c.id, timeAt(e)))) say('Too close to the edge of the clip to cut.');
        seek(timeAt(e));
        render();
      };
      if (tool === 'select') {
        for (const edge of ['start', 'end']) {
          const handle = el('b', 'edge ' + edge);
          handle.onpointerdown = e => startTrim(e, c, box, edge);
          handle.onclick = e => e.stopPropagation();
          box.append(handle);
        }
      }
      lane.append(box);
    }
    return lane;
  });
  const marks = tl().markers.map(m => {
    const i = el('i', 'mark');
    i.style.left = m * scale + 'px';
    const label = tl().labels?.[m];
    if (label?.color) i.style.background = label.color;
    // The line lets clicks through; the small flag on top selects the marker.
    const flag = el('b', 'flag');
    flag.title = label?.name || 'Marker at ' + T.timecode(m);
    flag.onclick = e => { e.stopPropagation(); marker = m; seek(m); render(); };
    i.append(flag);
    return i;
  });
  $('tracks').replaceChildren(...lanes, ...marks, head);
  moveHead();
}

// The clip on the highest track at a time. The small allowance covers rounding where two clips touch.
function topAt(time, prefer) {
  const here = tl().clips.filter(c => time >= c.start - 1e-6 && time < c.start + T.len(c) - 1e-6);
  return here.find(c => c.id === prefer) || T.tracks(tl()).map(t => here.find(c => c.track === t)).find(Boolean);
}
const urlOf = c => media.find(m => m.path === c.path)?.url;

// The monitor shows one clip at the playhead, not a composite of all tracks.
function seek(time, c) {
  playhead = Math.max(0, time);
  moveHead();
  c ||= topAt(playhead, selected);
  playing = c?.id;
  const video = $('video');
  // Show the colour sliders in the monitor. The export is the accurate result.
  const fx = c?.fx || {};
  video.style.filter = `brightness(${1 + (fx.brightness ?? 0)}) contrast(${fx.contrast ?? 1}) saturate(${fx.saturation ?? 1})`;
  if (!c) return video.pause();
  const url = urlOf(c);
  if (!url) { video.pause(); return say('Media file is missing: ' + c.path); }
  // A still image is shown as the poster; playback does not run through it yet.
  if (/\.(jpe?g|png)$/i.test(c.path)) {
    video.pause();
    video.removeAttribute('src');
    delete video.dataset.url;
    video.load();
    video.poster = url;
    return;
  }
  if (video.dataset.url !== url) { video.removeAttribute('poster'); video.src = url; video.dataset.url = url; }
  video.currentTime = c.in + playhead - c.start;
}

// The video element plays one clip. Other audio clips get their own player, kept in step with the playhead.
const sounds = new Map();
function syncSound() {
  const video = $('video');
  // A media element cannot go above 100%; louder levels are heard in the export.
  const level = c => Math.min(1, Math.max(0, T.volumeAt(c, playhead)));
  const main = tl().clips.find(c => c.id === playing);
  // Preview the zoom keyframes by showing only part of the picture.
  const [z, x, y] = main ? T.motionAt(main, playhead) : [1, 0.5, 0.5];
  const cut = 100 * (1 - 1 / z);
  video.style.objectViewBox = z > 1 ? `inset(${cut * y}% ${cut * (1 - x)}% ${cut * (1 - y)}% ${cut * x}%)` : 'none';
  if (main) video.volume = level(main);
  const live = video.paused ? [] : tl().clips.filter(c => c.track[0] === 'A' && c.id !== playing && urlOf(c) &&
    playhead >= c.start && playhead < c.start + T.len(c));
  for (const [id, sound] of sounds) if (!live.some(c => c.id === id)) { sound.pause(); sounds.delete(id); }
  for (const c of live) {
    if (!sounds.has(c.id)) sounds.set(c.id, new Audio(urlOf(c)));
    const sound = sounds.get(c.id), want = c.in + playhead - c.start;
    sound.playbackRate = video.playbackRate;
    sound.volume = level(c);
    if (Math.abs(sound.currentTime - want) > 0.3) sound.currentTime = want;
    if (sound.paused) sound.play().catch(() => {});
  }
}

// Runs every frame during playback: follow the video, move on to the next clip and skip gaps.
let frame = null;
function tick() {
  const video = $('video'), c = tl().clips.find(c => c.id === playing);
  if (video.paused && !video.ended) return syncSound();
  if (!c) return video.pause();
  const stopAt = c.start + T.len(c);
  let now = c.start + video.currentTime - c.in;
  if (video.ended || now >= stopAt - 1e-3) now = stopAt;
  let next = topAt(now);
  if (!next) {
    const later = tl().clips.map(o => o.start).filter(s => s >= now - 1e-6);
    if (later.length) next = topAt(now = Math.min(...later));
  }
  playhead = now;
  if (!next) { video.pause(); moveHead(); return syncSound(); }
  if (next.id === c.id) moveHead();
  else {
    const rate = video.playbackRate;
    seek(now, next);
    if (!urlOf(next)) return syncSound();
    video.playbackRate = rate;
    video.play().catch(() => {});
  }
  syncSound();
  frame = requestAnimationFrame(tick);
}
$('video').onplay = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(tick); };
$('video').onpause = syncSound;

// Shuttle: L plays forward (press again for 2x, 4x), J steps backwards, K stops.
let rewind = null, rewindSpeed = 0;
function stop() {
  clearInterval(rewind);
  rewind = null;
  rewindSpeed = 0;
  $('video').pause();
  $('video').playbackRate = 1;
}
function play(rate = 1) {
  stop();
  seek(playhead);
  if (!playing) return;
  $('video').playbackRate = rate;
  $('video').play().catch(() => {});
}
// A video element cannot play backwards, so reverse is a series of seeks.
function reverse() {
  const speed = Math.min(rewindSpeed * 2 || 1, 4);
  stop();
  rewindSpeed = speed;
  rewind = setInterval(() => {
    seek(playhead - 0.1 * speed);
    if (playhead === 0) stop();
  }, 100);
}
const step = frames => { stop(); seek(playhead + frames / 30); };
const keys = {
  ' ': () => (rewind || !$('video').paused ? stop() : play()),
  k: stop,
  l: () => play($('video').paused ? 1 : Math.min($('video').playbackRate * 2, 4)),
  j: reverse,
  arrowleft: () => step(-1),
  arrowright: () => step(1)
};

function setTool(name) {
  tool = name;
  for (const id of ['select', 'razor']) $(id).classList.toggle('on', id === tool);
  drawTimeline();
}

const actions = {
  captions: () => {
    const c = clip();
    if (!c) return say('Select a clip on the timeline first.');
    job('Transcribing (the first run downloads the model, this can take several minutes)', async () => {
      const lines = await forge.transcribe({ file: c.path });
      if (!lines.length) return 'No speech found in this file.';
      apply(T.setTranscript(tl(), c.path, lines));
      seek(playhead);
      return 'Captions added. Edit the text on the right.';
    });
  },
  select: () => setTool('select'),
  razor: () => setTool('razor'),
  copy: () => {
    if (!clip()) return say('Select a clip first.');
    copied = clip();
    say('Copied ' + copied.name);
  },
  paste: () => (copied ? place(copied, playhead) : say('Copy a clip first.')),
  duplicate: () => {
    const c = clip();
    if (!c) return say('Select a clip first.');
    place(c, c.start + T.len(c));
  },
  snap: () => { snapping = !snapping; $('snap').classList.toggle('on', snapping); },
  rippleRemove: () => clip() && apply(T.rippleRemove(tl(), selected)),
  split: () => apply(T.splitLinked(tl(), selected, playhead)) || say('Put the playhead inside the selected clip.'),
  merge: () => apply(T.merge(tl(), selected)) || say('Select a clip that touches its other half (same file and effects).'),
  trimStart: () => apply(T.trimStart(tl(), selected, playhead)) || say('Cannot trim to the playhead.'),
  trimEnd: () => apply(T.trimEnd(tl(), selected, playhead)) || say('Cannot trim to the playhead.'),
  remove: () => clip() && apply(T.removeMany(tl(), picked())),
  rippleStart: () => apply(T.rippleTrim(tl(), selected, 'start', playhead)) || say('Put the playhead inside the selected clip.'),
  rippleEnd: () => apply(T.rippleTrim(tl(), selected, 'end', playhead)) || say('Put the playhead inside the selected clip.'),
  slideBack: () => apply(T.slide(tl(), selected, -1 / 30)) || say('Slide needs unlinked clips touching both sides.'),
  slideForward: () => apply(T.slide(tl(), selected, 1 / 30)) || say('Slide needs unlinked clips touching both sides.'),
  addMotion: () => apply(T.setMotion(tl(), selected, playhead, ['zoom', 'panx', 'pany'].map(id => Number($(id).value)))) || say('Put the playhead inside the selected clip.'),
  clearMotion: () => {
    const c = clip();
    if (!c?.fx.motion) return;
    const { motion, ...fx } = c.fx;
    apply(T.change(tl(), c.id, { fx }));
  },
  detach: () => {
    const c = clip();
    if (!c || !media.find(m => m.path === c.path)?.hasAudio || !apply(T.detach(tl(), c.id))) say('Select a video clip that still has its sound.');
  },
  slipBack: () => apply(T.slip(tl(), selected, -1 / 30)) || say('No more source before this clip.'),
  slipForward: () => apply(T.slip(tl(), selected, 1 / 30)) || say('No more source after this clip.'),
  rollBack: () => apply(T.roll(tl(), selected, -1 / 30)) || say('Roll needs a clip touching the end of the selected one.'),
  rollForward: () => apply(T.roll(tl(), selected, 1 / 30)) || say('Roll needs a clip touching the end of the selected one.'),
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
$('addVideo').onclick = () => apply(T.addTrack(tl(), 'V'));
$('addAudio').onclick = () => apply(T.addTrack(tl(), 'A'));
$('zoom').oninput = () => { scale = +$('zoom').value; drawTimeline(); };

document.onkeydown = e => {
  if (e.target.matches('input, select')) return;
  const key = e.key.toLowerCase();
  const name = e.ctrlKey ? { z: 'undo', y: 'redo', j: 'merge', k: 'split', c: 'copy', v: 'paste', d: 'duplicate' }[key]
    : e.shiftKey && key === 'delete' ? 'rippleRemove'
    : { v: 'select', c: 'razor', s: 'snap', m: 'mark', delete: 'remove', ',': 'slipBack', '.': 'slipForward', '[': 'rollBack', ']': 'rollForward' }[key];
  const run = name ? actions[name] : !e.ctrlKey && keys[key];
  if (run) { e.preventDefault(); run(); }
};
