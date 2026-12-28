function listMedia() {
  $('list').replaceChildren(...media.map(m => {
    const size = m.width ? `, ${m.width}×${m.height}` : '';
    const b = el('button', 'item', `${m.name} (${m.duration.toFixed(1)} s${size})`);
    b.onclick = () => addToTimeline(m);
    return b;
  }));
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
