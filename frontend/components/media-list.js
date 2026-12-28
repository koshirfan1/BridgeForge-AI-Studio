// One bin per file. Typing a new name creates the bin; an empty box takes the file out.
function setBin(m, name) {
  const { [m.path]: old, ...rest } = bins;
  bins = name ? { ...rest, [m.path]: name } : rest;
  listMedia();
  changed();
}

function listMedia() {
  const query = $('search').value.trim().toLowerCase();
  const names = [...new Set(media.map(m => bins[m.path]).filter(Boolean))].sort();
  const filter = $('binFilter'), picked = names.includes(filter.value) ? filter.value : '';
  const option = (value, text) => Object.assign(el('option', '', text), { value });
  filter.replaceChildren(option('', 'All bins'), ...names.map(n => option(n, n)));
  filter.value = picked;
  $('binNames').replaceChildren(...names.map(n => option(n, n)));
  const shown = media.filter(m => m.name.toLowerCase().includes(query) && (!picked || bins[m.path] === picked));
  $('list').replaceChildren(...shown.map(m => {
    const size = m.width ? `, ${m.width}×${m.height}` : '';
    const b = el('button', 'item');
    if (m.thumb) {
      const img = Object.assign(el('img', 'thumb'), { src: m.thumb, alt: '' });
      Object.assign(img.style, { display: 'block', width: '100%' });
      b.append(img);
    }
    b.append(el('span', '', m.missing ? `${m.name} (missing: click to relink)` : `${m.name} (${m.duration.toFixed(1)} s${size})`));
    b.onclick = () => (m.missing ? relink(m) : addToTimeline(m));
    const bin = Object.assign(el('input', 'bin'), { value: bins[m.path] || '', placeholder: 'Bin' });
    bin.setAttribute('list', 'binNames');
    bin.onchange = () => setBin(m, bin.value.trim());
    const row = el('div', 'media');
    row.append(b, bin);
    return row;
  }));
}
$('search').oninput = listMedia;
$('binFilter').onchange = listMedia;

function relink(old) {
  job('Relinking', async () => {
    const found = await forge.relink();
    if (!found) return;
    if (tl().clips.some(c => c.path === old.path && c.out > found.duration + 0.05)) return 'That file is shorter than the clips use. Pick the original file.';
    // Relinking is not an edit, so it applies to every undo step.
    const fix = t => T.relink(t, old.path, found);
    hist = { past: hist.past.map(fix), now: fix(hist.now), future: hist.future.map(fix) };
    if (bins[old.path]) bins = { ...bins, [found.path]: bins[old.path] };
    media = media.filter(m => m === old || m.path !== found.path).map(m => (m === old ? found : m));
    listMedia();
    changed();
    return 'Relinked ' + found.name;
  });
}

function addToTimeline(m) {
  const id = tl().nextId;
  const next = T.add(tl(), m, /\.(mp3|wav)$/i.test(m.path) ? 'A1' : 'V1');
  selected = id;
  apply(next);
  seek(next.clips.at(-1).start);
}
