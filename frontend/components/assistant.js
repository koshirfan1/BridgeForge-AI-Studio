$('ask').onclick = () => clip && job('Analyzing', async () => {
  const target = clip;
  const result = await forge.ask({ request: $('request').value, file: target.path });
  if (target !== clip) return;
  proposal = result.edit;
  const notes = result.notes.length ? result.notes : ['No matching edit found. Try “remove silence”, “cinematic” or “fix audio”.'];
  $('notes').replaceChildren(...notes.map(n => Object.assign(document.createElement('li'), { textContent: n })));
  $('apply').hidden = !result.notes.length;
});
$('apply').onclick = () => {
  Object.assign(clip.edit, proposal);
  $('apply').hidden = true;
  draw();
  $('status').textContent = 'Changes applied. Colour and audio show in the export.';
};
