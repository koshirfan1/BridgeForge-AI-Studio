$('import').onclick = () => job('Importing', async () => {
  const fresh = await forge.import();
  media.push(...fresh.filter(f => !media.some(m => m.path === f.path)));
  listMedia();
  if (media.length) changed();
});

$('open').onclick = () => job('Opening', async () => {
  const p = await forge.open();
  if (!p) return;
  clearTimeout(saveTimer);
  media = p.media; file = p.file; selected = null; proposal = null;
  hist = T.history(p.timeline || T.create());
  $('apply').hidden = true;
  listMedia(); render(); seek(0);
  return p.missing ? `${p.missing} media file(s) could not be found` : 'Project opened';
});

$('save').onclick = () => job('Saving', async () => {
  const saved = await forge.save({ file, data: data() });
  if (saved) { file = saved; return 'Project saved. Autosave is on.'; }
});

$('export').onclick = () => job('Exporting', async () => {
  const out = await forge.export({ timeline: tl(), preset: $('preset').value });
  return out && 'Exported to ' + out;
});

render();
