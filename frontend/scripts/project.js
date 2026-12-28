$('import').onclick = () => job('Importing', async () => {
  const { media: fresh, failed } = await forge.import();
  media.push(...fresh.filter(f => !media.some(m => m.path === f.path)));
  listMedia();
  if (fresh.length) changed();
  return failed.length ? 'Could not import: ' + failed.join(', ') : '';
});

$('open').onclick = () => job('Opening', async () => {
  if (unsaved() && !confirm('Open another project? Unsaved changes will be lost.')) return;
  const p = await forge.open();
  if (!p) return;
  clearTimeout(saveTimer);
  media = p.media; bins = p.bins || {}; file = p.file; selected = null; proposal = null; copied = null; marker = null;
  hist = T.history(p.timeline || T.create());
  // A recovered autosave is not in the project file until the user saves.
  savedState = p.recovered ? '' : JSON.stringify(data());
  $('apply').hidden = true;
  listMedia(); render(); seek(0);
  const missing = media.filter(m => m.missing).length;
  if (missing) return `${missing} media file(s) missing. Click them in the list to relink.`;
  return p.recovered ? 'Autosave recovered. Save to keep it.' : 'Project opened';
});

$('save').onclick = () => job('Saving', async () => {
  const snapshot = data();
  const saved = await forge.save({ file, data: snapshot });
  if (saved) { file = saved; savedState = JSON.stringify(snapshot); return 'Project saved. Autosave is on.'; }
});

$('export').onclick = () => job('Exporting', async () => {
  $('cancel').hidden = false;
  $('cancel').disabled = false;
  try {
    const out = await forge.export({ timeline: tl(), media: data().media, preset: $('preset').value });
    return out && 'Exported to ' + out;
  } finally { $('cancel').hidden = true; }
});

$('cancel').onclick = () => forge.cancel();
forge.onProgress(percent => say(`Exporting… ${percent}%`));

window.onbeforeunload = () => (unsaved() ? false : undefined);

render();
forge.check().then(problem => problem && say(problem));
