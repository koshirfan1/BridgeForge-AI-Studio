const showNotes = notes => $('notes').replaceChildren(...notes.map(n => el('li', '', n)));

$('ask').onclick = () => {
  const c = clip();
  if (!c) return say('Select a clip on the timeline first.');
  job('Analyzing', async () => {
    proposal = null;
    $('apply').hidden = true;
    const result = await forge.ask({ request: $('request').value, file: c.path, duration: c.duration, in: c.in, out: c.out });
    proposal = { ...result, id: c.id };
    showNotes(result.notes.length ? result.notes : ['No matching edit. Try “remove silence”, “cinematic” or “fix audio”.']);
    $('apply').hidden = !(result.keep || result.edit.cinematic || result.edit.loudness);
  });
};

// One undo step for the whole plan.
$('apply').onclick = () => {
  const c = tl().clips.find(o => o.id === proposal.id);
  $('apply').hidden = true;
  if (!c) return say('That clip changed. Ask again.');
  let next = tl();
  const { cinematic, loudness } = proposal.edit;
  if (c.track === 'V1' && (cinematic || loudness)) {
    next = T.change(next, c.id, { fx: { ...c.fx, ...(cinematic && { cinematic }), ...(loudness && { loudness }) } });
  }
  if (proposal.keep) next = T.keep(next, c.id, proposal.keep);
  say(apply(next) ? 'Plan applied. Colour and audio changes show in the export.' : 'Nothing to change on this clip.');
};
