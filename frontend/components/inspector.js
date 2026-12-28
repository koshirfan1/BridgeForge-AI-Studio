const EFFECTS = ['cinematic', 'loudness'];
// Slider name and its neutral value.
const SLIDERS = { brightness: 0, contrast: 1, saturation: 1, volume: 1 };

function inspect() {
  const c = clip();
  $('info').textContent = c
    ? `${c.name} on ${c.track}. Starts ${c.start.toFixed(2)} s, lasts ${T.len(c).toFixed(2)} s (source ${c.in.toFixed(2)} to ${c.out.toFixed(2)}).`
    : 'Select a clip on the timeline.';
  const picked = tl().markers.includes(marker);
  $('markerBox').hidden = !picked;
  if (picked) {
    $('markerTime').textContent = T.timecode(marker);
    $('markerName').value = tl().labels?.[marker]?.name || '';
    $('markerColor').value = tl().labels?.[marker]?.color || '#ffb347';
  }
  for (const key of EFFECTS) {
    $(key).disabled = c?.track[0] !== 'V';
    $(key).checked = !!c?.fx[key];
  }
  for (const [key, neutral] of Object.entries(SLIDERS)) {
    // Colour belongs to V1; volume also works on the audio tracks.
    $(key).disabled = !(c?.track[0] === 'V' || (key === 'volume' && c?.track[0] === 'A'));
    $(key).value = c?.fx[key] ?? neutral;
  }
  const keys = c?.fx.volumeKeys?.length || 0;
  $('addKey').disabled = !c;
  $('clearKeys').disabled = !keys;
  $('keyInfo').textContent = keys ? `${keys} volume keyframe(s). They replace the Volume slider.` : '';
  const lines = tl().transcripts?.[c?.path] || [];
  $('captionList').replaceChildren(...lines.flatMap(([a, b, text], i) => {
    if (b <= c.in || a >= c.out) return [];
    const box = Object.assign(el('input', 'captionLine'), { value: text, dir: 'auto' });
    box.onchange = () => { apply(T.editCaption(tl(), c.path, i, box.value.trim())); seek(playhead); };
    return [box];
  }));
}

$('markerName').onchange = () => apply(T.editMarker(tl(), marker, { name: $('markerName').value }));
$('markerColor').onchange = () => apply(T.editMarker(tl(), marker, { color: $('markerColor').value }));
$('markerDelete').onclick = () => apply(T.removeMarker(tl(), marker));

for (const key of Object.keys(SLIDERS)) {
  $(key).onchange = () => {
    const c = clip();
    if (c) apply(T.change(tl(), c.id, { fx: { ...c.fx, [key]: Number($(key).value) } }));
    seek(playhead);
  };
}

$('addKey').onclick = () => {
  const c = clip();
  if (c && !apply(T.setKey(tl(), c.id, playhead, Number($('volume').value)))) say('Put the playhead inside the selected clip.');
};
$('clearKeys').onclick = () => {
  const c = clip();
  if (!c) return;
  const { volumeKeys, ...fx } = c.fx;
  apply(T.change(tl(), c.id, { fx }));
};

for (const key of EFFECTS) {
  $(key).onchange = () => {
    const c = clip();
    if (c) apply(T.change(tl(), c.id, { fx: { ...c.fx, [key]: $(key).checked } }));
  };
}
