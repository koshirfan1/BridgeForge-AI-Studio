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
$('export').onclick = () => clip && job('Exporting', async () => {
  const out = await forge.export({ file: clip.path, edit: clip.edit, preset: $('preset').value });
  return out && 'Exported to ' + out;
});
