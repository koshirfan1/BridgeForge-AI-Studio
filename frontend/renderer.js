const $ = id => document.getElementById(id);
let clips = [], clip = null, file = null, proposal = null;

async function job(label, fn) {
  $('status').textContent = label + '…';
  document.querySelectorAll('button').forEach(b => b.disabled = true);
  try { $('status').textContent = (await fn()) || ''; }
  catch (e) { $('status').textContent = e.message; }
  document.querySelectorAll('button').forEach(b => b.disabled = false);
}

function list() {
  $('list').replaceChildren(...clips.map(c => {
    const b = document.createElement('button');
    b.className = 'clip' + (c === clip ? ' on' : '');
    b.textContent = `${c.name} (${c.duration.toFixed(1)} s${c.width ? `, ${c.width}×${c.height}` : ''})`;
    b.onclick = () => select(c);
    return b;
  }));
}

function select(c) {
  clip = c; proposal = null;
  $('notes').replaceChildren(); $('apply').hidden = true;
  const still = /\.(jpe?g|png)$/i.test(c.path);
  $('video').hidden = still; $('image').hidden = !still;
  $('video').src = still ? '' : c.url; $('image').src = still ? c.url : '';
  list(); draw();
}

// Timeline: amber is kept, dark is cut.
function draw() {
  $('line').querySelectorAll('i').forEach(n => n.remove());
  if (!clip?.duration) return;
  const e = clip.edit;
  const cuts = [...(e.silences || []), [0, e.in || 0], [e.out || clip.duration, clip.duration]];
  for (const [a, b] of cuts) {
    const i = document.createElement('i');
    i.style.left = a / clip.duration * 100 + '%';
    i.style.width = (b - a) / clip.duration * 100 + '%';
    $('line').append(i);
  }
}

const add = found => found.map(c => ({ ...c, edit: c.edit || {} }));
$('import').onclick = () => job('Importing', async () => {
  const fresh = add(await forge.import());
  clips.push(...fresh);
  if (fresh[0]) select(fresh[0]);
});
$('open').onclick = () => job('Opening', async () => {
  const p = await forge.open();
  if (!p) return;
  file = p.file; clips = add(p.clips); clip = null; list(); draw();
  if (clips[0]) select(clips[0]);
  return p.missing ? `${p.missing} media file(s) could not be found` : 'Project opened';
});
$('save').onclick = () => job('Saving', async () => {
  const saved = await forge.save({ file, clips });
  if (saved) { file = saved; return 'Project saved'; }
});
$('ask').onclick = () => clip && job('Analyzing', async () => {
  const target = clip;
  const result = await forge.ask({ request: $('request').value, file: target.path });
  if (target !== clip) return;
  proposal = result.edit;
  const notes = result.notes.length ? result.notes : ['No matching edit found. Try “remove silence”, “cinematic” or “fix audio”.'];
  $('notes').replaceChildren(...notes.map(n => Object.assign(document.createElement('li'), { textContent: n })));
  $('apply').hidden = !result.notes.length;
});
$('apply').onclick = () => { Object.assign(clip.edit, proposal); $('apply').hidden = true; draw(); $('status').textContent = 'Changes applied. Colour and audio show in the export.'; };
$('in').onclick = () => { if (clip) { clip.edit.in = $('video').currentTime; draw(); } };
$('out').onclick = () => { if (clip) { clip.edit.out = $('video').currentTime; draw(); } };
$('reset').onclick = () => { if (clip) { clip.edit = {}; draw(); } };
$('export').onclick = () => clip && job('Exporting', async () => {
  const out = await forge.export({ file: clip.path, edit: clip.edit, preset: $('preset').value });
  return out && 'Exported to ' + out;
});
$('video').ontimeupdate = () => { $('head').style.left = $('video').currentTime / clip?.duration * 100 + '%'; };
$('line').onclick = e => { if (clip?.duration) $('video').currentTime = e.offsetX / $('line').clientWidth * clip.duration; };
