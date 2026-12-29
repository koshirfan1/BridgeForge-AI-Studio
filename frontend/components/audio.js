// Saves the selected clip's sound (only the part used on the timeline) as a new file.
$('extract').onclick = () => {
  const c = clip();
  if (!c) return say('Select a clip first.');
  job('Extracting audio', async () => {
    const out = await forge.extractAudio({ file: c.path, from: c.in, to: c.out, format: $('audioFormat').value, effect: $('audioEffect').value });
    return out ? 'Saved ' + out : 'Cancelled';
  });
};
