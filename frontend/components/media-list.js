function listMedia() {
  $('list').replaceChildren(...media.map(m => {
    const size = m.width ? `, ${m.width}×${m.height}` : '';
    const b = el('button', 'item', m.missing ? `${m.name} (missing: click to relink)` : `${m.name} (${m.duration.toFixed(1)} s${size})`);
    b.onclick = () => (m.missing ? relink(m) : addToTimeline(m));
    return b;
  }));
}

function relink(old) {
  job('Relinking', async () => {
    const found = await forge.relink();
    if (!found) return;
    if (tl().clips.some(c => c.path === old.path && c.out > found.duration + 0.05)) return 'That file is shorter than the clips use. Pick the original file.';
    // Relinking is not an edit, so it applies to every undo step.
    const fix = t => T.relink(t, old.path, found);
    hist = { past: hist.past.map(fix), now: fix(hist.now), future: hist.future.map(fix) };
    media = media.filter(m => m === old || m.path !== found.path).map(m => (m === old ? found : m));
    listMedia();
    changed();
    return 'Relinked ' + found.name;
  });
}

function addToTimeline(m) {
  if (/\.(jpe?g|png)$/i.test(m.path)) {
    $('video').removeAttribute('src');
    $('video').poster = m.url;
    delete $('video').dataset.url;
    return say('Images cannot go on the timeline yet.');
  }
  const id = tl().nextId;
  const next = T.add(tl(), m, /\.(mp3|wav)$/i.test(m.path) ? 'A1' : 'V1');
  selected = id;
  apply(next);
  seek(next.clips.at(-1).start);
}
